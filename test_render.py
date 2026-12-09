import json
import os
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from contextlib import closing
from http.client import HTTPConnection
from http.cookies import SimpleCookie
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parent
PUBLIC_ORIGIN = 'https://campus.example.invalid'


class RenderStartupTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        self.database = self.folder / 'campus.sqlite3'
        with closing(socket.socket()) as listener:
            listener.bind(('127.0.0.1', 0))
            self.port = listener.getsockname()[1]
        self.env = dict(os.environ, RENDER='true', RENDER_EXTERNAL_URL=PUBLIC_ORIGIN,
                        PORT=str(self.port), CAMPUS_ORIGIN='', CAMPUS_DB_PATH=str(self.database),
                        CAMPUS_FACE_TEST='1', GOOGLE_CLIENT_ID='test-client',
                        GOOGLE_CLIENT_SECRET='test-secret', GOOGLE_REDIRECT_URI='',
                        MAPTILER_API_KEY='test-browser-key', ADMIN_EMAIL='', ADMIN_PASSWORD='', HTTPS='')

    def launch(self):
        process = subprocess.Popen(
            [sys.executable, '-B', '-u', 'server.py'], cwd=ROOT, env=self.env,
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, encoding='utf-8',
        )
        self.addCleanup(self.stop, process)
        for _ in range(120):
            if process.poll() is not None:
                self.fail(process.stdout.read())
            try:
                if self.request('/health')[:2] == (200, {'status':'ok'}):
                    return process
            except OSError:
                pass
            time.sleep(.05)
        self.fail('Campus process did not become healthy')

    @staticmethod
    def stop(process):
        if process.poll() is None:
            process.terminate()
        return process.communicate(timeout=5)[0]

    def request(self, path, data=None, cookie=''):
        headers = {'Host':urlsplit(PUBLIC_ORIGIN).netloc, 'Cookie':cookie}
        if data is not None:
            headers.update({'Origin':PUBLIC_ORIGIN,'Content-Type':'application/json'})
        with closing(HTTPConnection('127.0.0.1', self.port, timeout=3)) as client:
            client.request('GET' if data is None else 'POST', path,
                           None if data is None else json.dumps(data), headers)
            response = client.getresponse()
            body = response.read()
            return response.status, json.loads(body), response.getheader('Set-Cookie')

    def test_render_startup_disk_persists_and_https_services_use_canonical_domain(self):
        process = self.launch()
        # Render terminates TLS before forwarding to the Python listener.
        status,_,session = self.request('/api/register', {
            'email':'render-test@example.invalid','name':'Render test','password':'local-password',
        })
        self.assertEqual(status,200)
        self.assertIn('Secure',session)
        self.assertTrue(self.database.is_file())
        sid = 'sid='+SimpleCookie(session)['sid'].value
        listener = self.stop(process)
        self.assertIn(f'0.0.0.0:{self.port} for {PUBLIC_ORIGIN}',listener)
        self.launch()
        self.assertEqual(self.request('/api/me',cookie=sid)[1]['user']['name'],'Render test')
        self.assertEqual(self.request('/api/public-config')[1],{'maptilerKey':'test-browser-key'})
        status,oauth,flow = self.request('/api/auth/google/start',{'mode':'login'})
        self.assertEqual(status,200)
        self.assertIn('Secure',flow)
        query = parse_qs(urlsplit(oauth['authorizationUrl']).query)
        self.assertEqual(query['redirect_uri'],[PUBLIC_ORIGIN+'/api/auth/google/callback'])
        self.assertNotIn('client_secret',query)
        status,key,_ = self.request('/api/passkeys/register/options',{},sid)
        self.assertEqual(status,200)
        self.assertEqual(key['publicKey']['rp']['id'],urlsplit(PUBLIC_ORIGIN).netloc)
        self.assertEqual(self.request('/api/face-test/status')[0],404)

    def test_missing_disk_directory_refuses_to_start(self):
        self.env['CAMPUS_DB_PATH'] = str(self.folder/'missing-disk'/'campus.sqlite3')
        result = subprocess.run(
            [sys.executable,'-B','server.py'],cwd=ROOT,env=self.env,
            capture_output=True,text=True,timeout=10,
        )
        self.assertNotEqual(result.returncode,0)
        self.assertIn('existing directory outside public',result.stderr)
        self.assertFalse(self.database.exists())
