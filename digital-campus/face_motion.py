"""Server-side motion prompts for the localhost Face ID demonstration."""
from dataclasses import dataclass, field
from math import atan2, degrees, isfinite
from secrets import choice, token_urlsafe


DEMO_SECONDS = 40
MAX_CAPTURE_FRAMES = 180
MIN_FRAME_INTERVAL = 0.075


def new_motion(uid, now):
    turn = choice(('turnLeft', 'turnRight'))
    blink = ('closeEyes', 'openEyes')
    prompts = choice((('center', *blink, turn, 'center'), ('center', turn, 'center', *blink)))
    return token_urlsafe(32), Motion(uid, now + DEMO_SECONDS, prompts)


@dataclass
class Motion:
    uid: int
    expires: float
    prompts: tuple
    step: int = 0
    last_frame: float = 0
    frames: int = 0
    digests: set = field(default_factory=set)

    @property
    def prompt(self):
        return self.prompts[self.step]

    def advance(self):
        self.step += 1
        return self.step == len(self.prompts)

    def accepts_pose(self, yaw, blink):
        if not all(isfinite(value) for value in (yaw, *blink)):
            return False
        if self.prompt == 'turnLeft':
            return yaw >= 22
        if self.prompt == 'turnRight':
            return yaw <= -22
        if abs(yaw) > 12:
            return False
        if self.prompt == 'closeEyes':
            return min(blink) >= 0.55
        return max(blink) <= 0.35


class MotionModel:
    def __init__(self, asset, dependency_dir):
        import sys

        if dependency_dir.is_dir():
            sys.path.append(str(dependency_dir))
        import mediapipe as mp

        self.mp = mp
        options = mp.tasks.vision.FaceLandmarkerOptions(
            base_options=mp.tasks.BaseOptions(model_asset_path=str(asset)),
            num_faces=2,
            output_face_blendshapes=True,
            output_facial_transformation_matrixes=True,
        )
        self.landmarker = mp.tasks.vision.FaceLandmarker.create_from_options(options)

    def observe(self, rgb):
        result = self.landmarker.detect(self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=rgb))
        if (len(result.face_landmarks) != 1 or len(result.face_blendshapes) != 1
                or len(result.facial_transformation_matrixes) != 1):
            return None
        scores = {item.category_name: item.score for item in result.face_blendshapes[0]}
        matrix = result.facial_transformation_matrixes[0]
        yaw = degrees(atan2(float(matrix[0, 2]), float(matrix[2, 2])))
        return yaw, (scores.get('eyeBlinkLeft', float('nan')), scores.get('eyeBlinkRight', float('nan')))
