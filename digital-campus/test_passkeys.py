import hashlib
import importlib.util
import json
import secrets
import shutil
import sqlite3
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from http.client import HTTPConnection
from http.cookies import SimpleCookie
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

import cbor2
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec
from webauthn.helpers import base64url_to_bytes, bytes_to_base64url as b64

ROOT = Path(__file__).resolve().parent


def isolated_server(directory, origin):
    for name in ('server.py', 'events.json'):
        shutil.copyfile(ROOT / name, directory / name)
    spec = importlib.util.spec_from_file_location('isolated_campus', directory / 'server.py')
    server = importlib.util.module_from_spec(spec)
    with patch.dict('os.environ', {
        'RENDER':'false', 'CAMPUS_DB_PATH':'', 'CAMPUS_ORIGIN':origin,
        'CAMPUS_FACE_TEST':'0', 'ADMIN_EMAIL':'', 'HTTPS':'', 'MAPTILER_API_KEY':'',
    }):
        spec.loader.exec_module(server)
    server.ROOT = ROOT
    return server


class PasskeyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.temp.cleanup)
        cls.origin = 'http://localhost:8000'
        cls.host = 'localhost:8000'
        cls.campus = isolated_server(Path(cls.temp.name), cls.origin)

        class Handler(cls.campus.H):
            def log_message(self, *_):
                pass

        cls.http = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        cls.addClassCleanup(cls.http.server_close)
        threading.Thread(target=cls.http.serve_forever, daemon=True).start()
        cls.addClassCleanup(cls.http.shutdown)

    def setUp(self):
        self.cookies = SimpleCookie()
        self.private_key = ec.generate_private_key(ec.SECP256R1())
        self.credential_id = b64(secrets.token_bytes(32))
        self.account = {'name':'Test account', 'email':f'{uuid4()}@example.invalid', 'password':'local-test-password'}
        self.assertEqual(self.request('register', self.account)[0], 200)

    def request(self, path, data=None, origin=None, cookies=None):
        jar = self.cookies if cookies is None else cookies
        headers = {'Host':self.host}
        if jar:
            headers['Cookie'] = '; '.join(f'{key}={value.value}' for key, value in jar.items())
        if data is not None:
            headers.update({'Origin':self.origin if origin is None else origin, 'Content-Type':'application/json'})
        with closing(HTTPConnection('127.0.0.1', self.http.server_port, timeout=5)) as connection:
            connection.request('GET' if data is None else 'POST', '/api/'+path,
                               None if data is None else json.dumps(data), headers)
            response = connection.getresponse()
            cookie = response.getheader('Set-Cookie')
            if cookie:
                jar.load(cookie)
            return response.status, json.loads(response.read()), cookie

    def options(self, ceremony):
        status, data, _ = self.request(f'passkeys/{ceremony}/options', {})
        self.assertEqual(status, 200)
        return data

    def client_data(self, options, kind, **overrides):
        return json.dumps(dict({
            'type':'webauthn.'+kind, 'challenge':options['publicKey']['challenge'], 'origin':self.origin,
        }, **overrides)).encode()

    def credential(self, **response):
        return {'id':self.credential_id, 'rawId':self.credential_id, 'type':'public-key', 'response':response}

    def enroll(self, options, uv=True, **client_fields):
        public = self.private_key.public_key().public_numbers()
        cose = cbor2.dumps({1:2, 3:-7, -1:1, -2:public.x.to_bytes(32,'big'), -3:public.y.to_bytes(32,'big')})
        key_id = base64url_to_bytes(self.credential_id)
        flags = b'\x45' if uv else b'\x41'
        auth_data = hashlib.sha256(b'localhost').digest() + flags + bytes(20) + len(key_id).to_bytes(2,'big') + key_id + cose
        credential = self.credential(
            clientDataJSON=b64(self.client_data(options,'create',**client_fields)),
            attestationObject=b64(cbor2.dumps({'fmt':'none', 'authData':auth_data, 'attStmt':{}})),
        )
        return self.request('passkeys/register/verify', {'requestId':options['requestId'], 'credential':credential, 'label':'Test device'})

    def signed_assertion(self, options, handle, *, uv=True, rp_id='localhost', bad_signature=False, **client_fields):
        client = self.client_data(options,'get',**client_fields)
        auth_data = hashlib.sha256(rp_id.encode()).digest() + bytes([5 if uv else 1]) + (1).to_bytes(4,'big')
        signature = self.private_key.sign(auth_data+hashlib.sha256(client).digest(), ec.ECDSA(hashes.SHA256()))
        if bad_signature:
            signature = signature[:-1]+bytes([signature[-1] ^ 1])
        return {'requestId':options['requestId'], 'credential': self.credential(
            clientDataJSON=b64(client), authenticatorData=b64(auth_data), signature=b64(signature), userHandle=handle,
        )}

    def enroll_and_logout(self):
        options = self.options('register')
        self.assertEqual(self.enroll(options)[0], 200)
        self.assertEqual(self.request('logout', {})[0], 200)
        self.cookies.clear()
        return options['publicKey']['user']['id']

    def test_verified_passkey_opens_session_and_replay_fails(self):
        handle = self.enroll_and_logout()
        assertion = self.signed_assertion(self.options('login'), handle)
        status, _, cookie = self.request('passkeys/login/verify', assertion)
        self.assertEqual(status, 200)
        self.assertIn('HttpOnly', cookie)
        self.assertIn('SameSite=Strict', cookie)
        self.assertEqual(self.request('me')[1]['user']['email'], self.account['email'])
        self.assertEqual(self.request('state')[0], 200)
        self.assertEqual(self.request('logout', {})[0], 200)
        self.assertEqual(self.request('passkeys/login/verify', assertion)[1]['error'], 'passkeyExpired')
        self.assertIsNone(self.request('me')[1]['user'])

    def test_invalid_assertions_do_not_create_sessions_and_consume_their_challenges(self):
        handle = self.enroll_and_logout()
        cases = {
            'signature': {'bad_signature':True},
            'user verification': {'uv':False},
            'RP ID hash': {'rp_id':'wrong.invalid'},
            'client origin': {'origin':'https://wrong.invalid'},
            'cross-origin frame': {'crossOrigin':True},
            'embedded challenge': {'challenge':b64(bytes(32))},
            'credential owner': {},
        }
        for name, fields in cases.items():
            with self.subTest(name=name):
                options = self.options('login')
                bad_handle = b64(bytes(32)) if name=='credential owner' else handle
                assertion = self.signed_assertion(options, bad_handle, **fields)
                status, _, cookie = self.request('passkeys/login/verify', assertion)
                self.assertIn(status, (400,401))
                self.assertIsNone(cookie)
                self.assertIsNone(self.request('me')[1]['user'])
                retry = self.signed_assertion(options, handle)
                self.assertEqual(self.request('passkeys/login/verify', retry)[1]['error'], 'passkeyExpired')

    def test_login_challenge_bound_to_browser_and_http_origin(self):
        handle = self.enroll_and_logout()
        assertion = self.signed_assertion(self.options('login'), handle)
        self.assertEqual(self.request('passkeys/login/verify', assertion, cookies=SimpleCookie())[1]['error'], 'passkeyExpired')
        self.assertEqual(self.request('passkeys/login/verify', assertion, origin='https://wrong.invalid')[0], 403)
        self.assertEqual(self.request('passkeys/login/verify', assertion)[0], 200)

    def test_concurrent_verification_accepts_only_one_request(self):
        handle = self.enroll_and_logout()
        assertion = self.signed_assertion(self.options('login'), handle)
        cookie = self.campus.LOGIN_COOKIE
        flow = self.cookies[cookie].value

        def verify():
            return self.request('passkeys/login/verify', assertion, cookies=SimpleCookie({cookie:flow}))[0]

        with ThreadPoolExecutor(max_workers=2) as workers:
            pending = [workers.submit(verify) for _ in range(2)]
            self.assertEqual(sorted(job.result() for job in pending), [200,400])

    def test_enrollment_requires_active_session_and_user_verification(self):
        options = self.options('register')
        self.assertEqual(self.enroll(options, uv=False)[1]['error'], 'passkeyRejected')
        self.assertEqual(self.enroll(options)[1]['error'], 'passkeyExpired')
        options = self.options('register')
        self.assertEqual(self.request('logout', {})[0], 200)
        self.assertEqual(self.enroll(options)[0], 401)
        self.assertEqual(self.request('login', self.account)[0], 200)
        self.assertEqual(self.enroll(options)[1]['error'], 'passkeyExpired')

    def test_remove_credential_and_keep_password_login(self):
        options = self.options('register')
        self.assertEqual(self.enroll(options)[0], 200)
        self.assertEqual(self.request('passkeys/list', {})[1]['keys'][0]['label'], 'Test device')
        other_browser = SimpleCookie()
        other = dict(self.account, email=f'{uuid4()}@example.invalid')
        self.assertEqual(self.request('register', other, cookies=other_browser)[0], 200)
        self.assertEqual(self.request('passkeys/delete', {'id':self.credential_id}, cookies=other_browser)[0], 404)
        self.assertEqual(self.request('passkeys/delete', {'id':self.credential_id})[0], 200)
        self.assertEqual(self.request('passkeys/list', {})[1]['keys'], [])
        self.assertEqual(self.request('logout', {})[0], 200)
        assertion = self.signed_assertion(self.options('login'), options['publicKey']['user']['id'])
        self.assertEqual(self.request('passkeys/login/verify', assertion)[0], 401)
        self.assertIsNone(self.request('me')[1]['user'])
        self.assertEqual(self.request('login', self.account)[0], 200)

    def test_expired_challenge_does_not_create_session(self):
        handle = self.enroll_and_logout()
        options = self.options('login')
        with closing(sqlite3.connect(self.campus.DB)) as connection, connection:
            connection.execute('UPDATE passkey_challenges SET expires=0 WHERE id=?', (options['requestId'],))
        self.assertEqual(self.request('passkeys/login/verify', self.signed_assertion(options,handle))[1]['error'], 'passkeyExpired')
        self.assertIsNone(self.request('me')[1]['user'])
