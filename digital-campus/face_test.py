"""Opt-in, localhost-only face comparison. This module never creates sessions."""
import hashlib
import hmac
import json
import os
import sys
import time
from pathlib import Path
from threading import Lock
from face_motion import DEMO_SECONDS, MAX_CAPTURE_FRAMES, MIN_FRAME_INTERVAL, MotionModel, new_motion

ROOT = Path(__file__).resolve().parent
MAX_FRAME = 512 * 1024
DIMENSIONS = 128
THRESHOLD = 0.363  # OpenCV SFace LFW cosine baseline, uncalibrated for campus use.


class FaceError(Exception):
    def __init__(self, code, status=400):
        self.code = code
        self.status = status


class FaceTest:
    def __init__(self, key):
        dependencies = ROOT / '.face-deps'
        if dependencies.is_dir():
            sys.path.insert(0, str(dependencies))
        os.environ.setdefault('OPENCV_IO_MAX_IMAGE_PIXELS', '1048576')
        import cv2
        import numpy as np
        from cryptography.fernet import Fernet, InvalidToken

        self.cv = cv2
        self.np = np
        self.cipher = Fernet(key)
        self.invalid_token = InvalidToken
        models = ROOT / '.face-models'
        self.detector = cv2.FaceDetectorYN.create(str(models / 'yunet.onnx'), '', (320, 320))
        self.recognizer = cv2.FaceRecognizerSF.create(str(models / 'sface.onnx'), '')
        self.lock = Lock()
        self.attempts = {}
        self.demo_starts = []
        self.challenges = {}
        self.motion = None
        motion_asset = models / 'face_landmarker.task'
        if motion_asset.is_file():
            try:
                self.motion = MotionModel(motion_asset, ROOT / '.face-landmarks')
            except (ImportError, RuntimeError, OSError, ValueError) as error:
                print(f'Face motion demo unavailable ({type(error).__name__}).')

    @staticmethod
    def initialize(connection):
        connection.execute('''CREATE TABLE IF NOT EXISTS face_test_templates (
            uid INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            encrypted_embedding BLOB NOT NULL
        )''')

    @staticmethod
    def allowed(handler):
        return (handler.client_address[0] == '127.0.0.1'
                and handler.headers.get('Host', '').split(':')[0].lower()
                in ('localhost', '127.0.0.1'))

    @staticmethod
    def require_origin(handler):
        host = handler.headers['Host']
        if handler.headers.get('Origin') not in (f'http://{host}', f'https://{host}'):
            raise FaceError('unavailable', 403)

    @staticmethod
    def read_body(handler, mime, limit):
        try:
            length = int(handler.headers.get('Content-Length', '0'))
        except ValueError:
            raise FaceError('invalidFrame') from None
        if handler.headers.get_content_type() != mime or not 0 < length <= limit:
            raise FaceError('invalidFrame')
        body = handler.rfile.read(length)
        if len(body) != length:
            raise FaceError('invalidFrame')
        return body

    def decode(self, frame):
        cv, np = self.cv, self.np
        if not frame.startswith(b'\xff\xd8'):
            raise FaceError('invalidFrame')
        try:
            image = cv.imdecode(np.frombuffer(frame, dtype=np.uint8),
                                cv.IMREAD_COLOR | cv.IMREAD_IGNORE_ORIENTATION)
            if image is None or max(image.shape[:2]) > 1024:
                raise FaceError('invalidFrame')
            return image
        except cv.error as error:
            raise FaceError('invalidFrame') from error

    def embedding(self, image):
        cv, np = self.cv, self.np
        try:
            height, width = image.shape[:2]
            self.detector.setInputSize((width, height))
            _, faces = self.detector.detect(image)
            if faces is None or len(faces) != 1 or min(faces[0][2:4]) < 55:
                raise FaceError('oneFace')
            aligned = self.recognizer.alignCrop(image, faces[0])
            vector = self.recognizer.feature(aligned).reshape(-1).astype('<f4')
        except cv.error as error:
            raise FaceError('invalidFrame') from error
        norm = np.linalg.norm(vector)
        if vector.size != DIMENSIONS or not np.isfinite(norm) or norm <= 0:
            raise FaceError('invalidFrame')
        return vector / norm

    def matches(self, uid, ciphertext, vector):
        owner = f'{uid}:sface-2021dec:'.encode()
        try:
            template = self.cipher.decrypt(ciphertext)
        except self.invalid_token:
            raise FaceError('templateError', 409) from None
        if not template.startswith(owner) or len(template) != len(owner) + 4 * DIMENSIONS:
            raise FaceError('templateError', 409)
        reference = self.np.frombuffer(template[len(owner):], dtype='<f4')
        return float(reference @ vector) >= THRESHOLD

    def demo(self, handler, connection, password_hash):
        path = handler.path
        if handler.command == 'GET' and path == '/api/face-test/demo/status':
            return {'available': self.motion is not None}
        if handler.command != 'POST' or self.motion is None:
            raise FaceError('unavailable', 404)
        self.require_origin(handler)
        if path == '/api/face-test/demo/start':
            return self.start_motion(handler, connection, password_hash)
        if path != '/api/face-test/demo/frame':
            raise FaceError('unavailable', 404)
        return self.check_motion(handler, connection)

    def start_motion(self, handler, connection, password_hash):
        try:
            credentials = json.loads(self.read_body(handler, 'application/json', 2048))
            email = credentials['email'].strip().lower()
            password = credentials['password']
            if not 1 <= len(email) <= 254 or not isinstance(password, str) or not 1 <= len(password) <= 512:
                raise ValueError
        except (ValueError, KeyError, TypeError, AttributeError):
            raise FaceError('demoCredentials', 401) from None
        now = time.monotonic()
        with self.lock:
            self.demo_starts = [(key, when) for key, when in self.demo_starts if when > now - 60]
            if len(self.demo_starts) >= 20 or sum(key == email for key, _ in self.demo_starts) >= 5:
                raise FaceError('limited', 429)
            self.demo_starts.append((email, now))
        account = connection.execute('SELECT id,pw FROM users WHERE email=?', (email,)).fetchone()
        salt = account['pw'].split(':', 1)[0] if account else '0' * 32
        candidate = password_hash(password, salt)
        if not account or not hmac.compare_digest(account['pw'], candidate):
            raise FaceError('demoCredentials', 401)
        uid = account['id']
        with self.lock:
            row = connection.execute('SELECT 1 FROM face_test_templates WHERE uid=?', (uid,)).fetchone()
            if not row:
                raise FaceError('notEnrolled', 409)
            now = time.monotonic()
            self.challenges = {key: value for key, value in self.challenges.items()
                               if value.expires > now and value.uid != uid}
            key, motion = new_motion(uid, now)
            self.challenges[key] = motion
        return {'challenge': key, 'prompt': motion.prompt, 'seconds': DEMO_SECONDS}

    def check_motion(self, handler, connection):
        token = handler.headers.get('X-Face-Challenge', '')
        if len(token) != 43:
            raise FaceError('challengeExpired', 410)
        frame = self.read_body(handler, 'image/jpeg', MAX_FRAME)
        with self.lock:
            now = time.monotonic()
            motion = self.challenges.get(token)
            if not motion or now >= motion.expires or motion.frames >= MAX_CAPTURE_FRAMES:
                self.challenges.pop(token, None)
                raise FaceError('challengeExpired', 410)
            if now - motion.last_frame < MIN_FRAME_INTERVAL:
                return {'prompt': motion.prompt}
            motion.last_frame = now
            motion.frames += 1
            digest = hashlib.sha256(frame).digest()
            if digest in motion.digests:
                return {'prompt': motion.prompt}
            motion.digests.add(digest)
            try:
                image = self.decode(frame)
                pose = self.motion.observe(self.cv.cvtColor(image, self.cv.COLOR_BGR2RGB))
                if pose is None or not motion.accepts_pose(*pose):
                    return {'prompt': motion.prompt}
                vector = self.embedding(image)
            except FaceError:
                return {'prompt': motion.prompt}
            row = connection.execute('SELECT encrypted_embedding FROM face_test_templates WHERE uid=?',
                                     (motion.uid,)).fetchone()
            if not row:
                self.challenges.pop(token, None)
                raise FaceError('notEnrolled', 409)
            if not self.matches(motion.uid, row['encrypted_embedding'], vector):
                self.challenges.pop(token, None)
                return {'matched': False}
            if motion.advance():
                self.challenges.pop(token, None)
                return {'matched': True}
            return {'prompt': motion.prompt}

    def handle(self, handler, connection, uid):
        query = 'SELECT encrypted_embedding FROM face_test_templates WHERE uid=?'
        path = handler.path
        if handler.command == 'GET' and path == '/api/face-test/status':
            return {'enrolled': connection.execute(query, (uid,)).fetchone() is not None}
        if handler.command != 'POST':
            raise FaceError('unavailable', 404)
        self.require_origin(handler)
        if path == '/api/face-test/delete':
            with self.lock:
                connection.execute('PRAGMA secure_delete=ON')
                connection.execute('DELETE FROM face_test_templates WHERE uid=?', (uid,))
                connection.commit()
                self.challenges = {key: value for key, value in self.challenges.items() if value.uid != uid}
            return {'enrolled': False}
        if path not in ('/api/face-test/enroll', '/api/face-test/compare'):
            raise FaceError('unavailable', 404)
        enrolling = path.endswith('/enroll')
        if enrolling and handler.headers.get('X-Face-Consent') != 'yes':
            raise FaceError('consentRequired')
        frame = self.read_body(handler, 'image/jpeg', MAX_FRAME)
        if not self.lock.acquire(blocking=False):
            raise FaceError('busy', 429)
        try:
            now = time.monotonic()
            self.attempts = {key: times for key, times in self.attempts.items() if times[-1] > now - 60}
            attempts = [when for when in self.attempts.get(uid, []) if when > now - 60]
            if len(attempts) >= 8:
                raise FaceError('limited', 429)
            self.attempts[uid] = [*attempts, now]
            row = connection.execute(query, (uid,)).fetchone()
            if enrolling and row:
                raise FaceError('alreadyEnrolled', 409)
            if not enrolling and not row:
                raise FaceError('notEnrolled', 409)
            vector = self.embedding(self.decode(frame))
            if enrolling:
                owner = f'{uid}:sface-2021dec:'.encode()
                ciphertext = self.cipher.encrypt(owner + vector.tobytes())
                connection.execute('INSERT INTO face_test_templates VALUES (?,?)', (uid, ciphertext))
                connection.commit()
                return {'enrolled': True}
            return {'matched': self.matches(uid, row['encrypted_embedding'], vector)}
        finally:
            self.lock.release()


def load():
    if os.environ.get('CAMPUS_FACE_TEST') != '1':
        return None
    try:
        return FaceTest(os.environ['CAMPUS_FACE_KEY'])
    except Exception as error:
        raise SystemExit(f'Face test setup failed ({type(error).__name__}). Check the models, dependencies and key.') from None
