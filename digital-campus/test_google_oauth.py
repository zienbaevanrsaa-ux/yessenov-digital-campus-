import base64
import hashlib
import json
import tempfile
import threading
import time
import unittest
from contextlib import closing
from datetime import datetime, timedelta, timezone
from http.client import HTTPConnection
from http.cookies import SimpleCookie
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
from urllib.parse import parse_qs, urlencode, urlsplit

import requests
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa

import google_oauth
from test_passkeys import isolated_server


def b64(data):
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode()


class GoogleOAuthTests(unittest.TestCase):
    origin = 'http://localhost:8000'
    callback = origin + google_oauth.CALLBACK

    @classmethod
    def setUpClass(cls):
        directory = tempfile.TemporaryDirectory()
        cls.addClassCleanup(directory.cleanup)
        with patch.dict('os.environ', {
            'GOOGLE_CLIENT_ID':'campus-test.example',
            'GOOGLE_CLIENT_SECRET':'test-placeholder',
            'GOOGLE_REDIRECT_URI':cls.callback,
        }):
            cls.campus = isolated_server(Path(directory.name), cls.origin)

        class Handler(cls.campus.H):
            def log_message(self, *_):
                pass

        cls.http = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        cls.addClassCleanup(cls.http.server_close)
        threading.Thread(target=cls.http.serve_forever, daemon=True).start()
        cls.addClassCleanup(cls.http.shutdown)
        cls.key = rsa.generate_private_key(public_exponent=65537,key_size=2048)
        name = x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME,'Local OAuth tests')])
        now = datetime.now(timezone.utc)
        cls.certificate = (x509.CertificateBuilder().subject_name(name).issuer_name(name)
            .public_key(cls.key.public_key()).serial_number(x509.random_serial_number())
            .not_valid_before(now-timedelta(days=1)).not_valid_after(now+timedelta(days=1))
            .sign(cls.key,hashes.SHA256()).public_bytes(serialization.Encoding.PEM).decode())

    def setUp(self):
        with closing(self.campus.db()) as db, db:
            for table in ('google_oauth_flows','google_identities','sessions','user_languages','users'):
                db.execute('DELETE FROM '+table)
        self.jar = SimpleCookie()
        self.exchanges = 0
        self.claim_overrides = {}
        self.bad_signature = False
        self.email = 'google-test@example.invalid'
        self.subject = 'test-subject'
        self.flow = None
        provider = patch.object(requests.Session,'request',side_effect=self.provider)
        provider.start()
        self.addCleanup(provider.stop)

    def provider(self, method, url, **kwargs):
        result = requests.Response()
        result.status_code = 200
        if method=='POST':
            self.exchanges += 1
            assert url==google_oauth.TOKEN_URL
            data = kwargs['data']
            assert data['code']=='test-code'
            assert data['redirect_uri']==self.callback and data['client_secret']=='test-placeholder'
            assert data['grant_type']=='authorization_code' and not kwargs['allow_redirects']
            assert b64(hashlib.sha256(data['code_verifier'].encode()).digest())==self.flow['code_challenge']
            now = int(time.time())
            claims = dict({
                'iss':'https://accounts.google.com','aud':'campus-test.example',
                'sub':self.subject,'email':self.email,'email_verified':True,
                'name':'Campus OAuth test','iat':now-5,'exp':now+300,'nonce':self.flow['nonce'],
            }, **self.claim_overrides)
            encoded = '.'.join(b64(json.dumps(part).encode()) for part in ({'alg':'RS256','kid':'local-key'},claims))
            signature = self.key.sign(encoded.encode(),padding.PKCS1v15(),hashes.SHA256())
            if self.bad_signature:
                signature = signature[:-1]+bytes([signature[-1]^1])
            body = {'id_token':encoded+'.'+b64(signature)}
        else:
            assert method=='GET' and url=='https://www.googleapis.com/oauth2/v1/certs'
            body = {'local-key':self.certificate}
        result._content = json.dumps(body).encode()
        return result

    def request(self, path, data=None, jar=None, origin=None):
        jar = self.jar if jar is None else jar
        headers = {'Host':'localhost:8000','Cookie':'; '.join(f'{k}={v.value}' for k,v in jar.items())}
        if data is not None:
            headers.update({'Origin':origin or self.origin,'Content-Type':'application/json'})
        with closing(HTTPConnection('127.0.0.1',self.http.server_port,timeout=10)) as connection:
            connection.request('GET' if data is None else 'POST',path,None if data is None else json.dumps(data),headers)
            response = connection.getresponse()
            cookie = response.getheader('Set-Cookie')
            if cookie:
                jar.load(cookie)
            content = response.read()
            return response.status,json.loads(content) if content else None,response.getheader('Location'),cookie

    def begin(self, mode='login', **fields):
        status,body,_,cookie = self.request(google_oauth.START,dict(mode=mode,language='ENG',**fields))
        self.assertEqual(status,200)
        self.assertIn('SameSite=Lax',cookie)
        parts = urlsplit(body['authorizationUrl'])
        self.assertEqual(parts.hostname,'accounts.google.com')
        self.flow = {key:values[0] for key,values in parse_qs(parts.query).items()}
        self.assertEqual(self.flow['code_challenge_method'],'S256')
        self.assertEqual(self.flow['scope'],'openid email profile')
        self.assertNotIn('client_secret',self.flow)

    def finish(self, jar=None, **fields):
        query = dict({'state':self.flow['state'],'code':'test-code'},**fields)
        return self.request(google_oauth.CALLBACK+'?'+urlencode(query),jar=jar)

    def user(self):
        return self.request('/api/me')[1]['user']

    def test_registration_login_by_subject_profile_and_logout(self):
        self.begin()
        status,_,location,cookie = self.finish()
        self.assertEqual((status,location),(303,'/?google=signedIn#profile'))
        self.assertIn('HttpOnly',cookie)
        self.assertIn('SameSite=Strict',cookie)
        uid = self.user()['id']
        self.assertTrue(self.user()['google_linked'])
        self.assertEqual(self.request('/api/state')[1]['language'],'ENG')
        self.assertEqual(self.request('/api/logout',{})[0],200)
        self.assertIsNone(self.user())
        self.email = 'new-address@example.invalid'
        self.begin()
        self.assertEqual(self.finish()[2],'/?google=signedIn#profile')
        self.assertEqual(self.user()['id'],uid)

    def test_state_browser_binding_expiry_and_replay(self):
        self.begin()
        self.assertEqual(self.finish(jar=SimpleCookie())[2],'/?google=state#profile')
        self.assertEqual(self.finish(state='wrong')[2],'/?google=state#profile')
        self.assertEqual(self.exchanges,0)
        self.assertEqual(self.finish()[2],'/?google=signedIn#profile')
        self.request('/api/logout',{})
        self.assertEqual(self.finish()[2],'/?google=state#profile')
        self.assertIsNone(self.user())
        self.begin()
        with closing(self.campus.db()) as db, db:
            db.execute('UPDATE google_oauth_flows SET expires=0')
        self.assertEqual(self.finish()[2],'/?google=state#profile')
        self.assertEqual(self.exchanges,1)

    def test_id_token_claims_and_signature(self):
        for field,value in (
            ('aud','another-client'),('iss','https://wrong.invalid'),('exp',1),
            ('nonce','not-the-nonce'),('azp','another-client'),('email_verified',False),('signature',None),
        ):
            with self.subTest(field=field):
                self.claim_overrides = {} if field=='signature' else {field:value}
                self.bad_signature = field=='signature'
                self.begin()
                expected = 'email' if field=='email_verified' else 'failed'
                self.assertEqual(self.finish()[2],f'/?google={expected}#profile')
                self.assertIsNone(self.user())

    def test_existing_email_requires_password_based_explicit_link(self):
        credentials = {'email':self.email,'name':'Existing','password':'local-password'}
        self.assertEqual(self.request('/api/register',credentials)[0],200)
        uid = self.user()['id']
        self.request('/api/logout',{})
        self.begin()
        self.assertEqual(self.finish()[2],'/?google=existing#profile')
        self.assertIsNone(self.user())
        self.request('/api/login',credentials)
        self.assertEqual(self.request(google_oauth.START,{'mode':'link','password':'wrong'})[1]['error'],'password')
        self.begin('link',password=credentials['password'])
        self.email = 'different@example.invalid'
        self.assertEqual(self.finish()[2],'/?google=differentEmail#profile')
        self.email = credentials['email']
        self.begin('link',password=credentials['password'])
        # Cross-site callback sends the Lax flow cookie without the Strict campus session cookie.
        callback_jar = SimpleCookie({google_oauth.COOKIE:self.jar[google_oauth.COOKIE].value})
        self.assertEqual(self.finish(jar=callback_jar)[2],'/?google=linked#profile')
        self.assertTrue(self.user()['google_linked'])
        self.request('/api/logout',{})
        self.begin()
        self.assertEqual(self.finish()[2],'/?google=signedIn#profile')
        self.assertEqual(self.user()['id'],uid)

    def test_link_is_rejected_after_logout_and_cancellation_consumes_state(self):
        credentials = {'email':self.email,'name':'Existing','password':'local-password'}
        self.request('/api/register',credentials)
        self.begin('link',password=credentials['password'])
        self.request('/api/logout',{})
        self.assertEqual(self.finish()[2],'/?google=session#profile')
        self.assertIsNone(self.user())
        self.begin()
        self.assertEqual(self.finish(error='access_denied')[2],'/?google=cancelled#profile')
        self.assertEqual(self.finish()[2],'/?google=state#profile')
        self.assertEqual(self.exchanges,1)

    def test_cross_origin_start_and_second_identity_link_are_rejected(self):
        self.assertEqual(self.request(google_oauth.START,{'mode':'login'},origin='https://other.invalid')[0],403)
        credentials = {'email':self.email,'name':'Existing','password':'local-password'}
        self.request('/api/register',credentials)
        self.begin('link',password=credentials['password'])
        self.assertEqual(self.finish()[2],'/?google=linked#profile')
        self.subject='different-google-subject'
        self.begin('link',password=credentials['password'])
        self.assertEqual(self.finish()[2],'/?google=linkedElsewhere#profile')
        self.assertTrue(self.user()['google_linked'])
