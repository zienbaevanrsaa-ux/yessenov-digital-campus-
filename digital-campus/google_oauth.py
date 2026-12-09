"""Google OpenID Connect and explicit linking to campus accounts."""
import base64
import hashlib
import hmac
import re
import secrets
import time
from functools import partial
from urllib.parse import urlencode

try:
    import requests
    from google.auth.exceptions import GoogleAuthError, TransportError
    from google.auth.transport.requests import Request
    from google.oauth2.id_token import verify_oauth2_token
except ImportError:
    verify_oauth2_token = None


START = '/api/auth/google/start'
CALLBACK = '/api/auth/google/callback'
COOKIE = 'campus_google_flow'
TIMEOUT = 600
TOKEN = re.compile(r'[A-Za-z0-9_-]{43}')
AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
TOKEN_URL = 'https://oauth2.googleapis.com/token'


class GoogleError(Exception):
    def __init__(self, code, status=400):
        self.code = code
        self.status = status


def digest(value):
    return hashlib.sha256(value.encode()).digest()


def initialize(connection):
    connection.executescript("""
        CREATE TABLE IF NOT EXISTS google_identities (
            subject TEXT PRIMARY KEY NOT NULL, uid INTEGER UNIQUE NOT NULL REFERENCES users(id)
        );
        CREATE TABLE IF NOT EXISTS google_oauth_flows (
            state BLOB PRIMARY KEY NOT NULL, browser BLOB NOT NULL,
            verifier TEXT NOT NULL, nonce TEXT NOT NULL,
            link_session TEXT, language TEXT, expires INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS google_oauth_expiry ON google_oauth_flows(expires);
    """)


class GoogleOAuth:
    def __init__(self, client_id, client_secret, redirect_uri, origin, host):
        self.client_id = client_id
        self.client_secret = client_secret
        self.redirect_uri = redirect_uri
        self.origin = origin
        self.host = host
        self.enabled = bool(
            client_id and client_secret and redirect_uri == origin + CALLBACK and verify_oauth2_token
        )

    def begin(self, connection, browser, language, link_session=None):
        state = secrets.token_urlsafe(32)
        nonce = secrets.token_urlsafe(32)
        verifier = secrets.token_urlsafe(48)
        challenge = base64.urlsafe_b64encode(digest(verifier)).rstrip(b'=').decode()
        now = int(time.time())
        connection.execute('DELETE FROM google_oauth_flows WHERE expires<=?', (now,))
        connection.execute(
            'INSERT INTO google_oauth_flows VALUES (?,?,?,?,?,?,?)',
            (digest(state), digest(browser), verifier, nonce, link_session, language, now+TIMEOUT),
        )
        return AUTHORIZE_URL + '?' + urlencode({
            'client_id':self.client_id, 'redirect_uri':self.redirect_uri,
            'response_type':'code', 'scope':'openid email profile', 'prompt':'select_account',
            'state':state, 'nonce':nonce, 'code_challenge':challenge, 'code_challenge_method':'S256',
        })

    def consume(self, connection, state, browser):
        if not state or not browser or not TOKEN.fullmatch(state) or not TOKEN.fullmatch(browser):
            raise GoogleError('state')
        row = connection.execute(
            'DELETE FROM google_oauth_flows WHERE state=? AND browser=? RETURNING *',
            (digest(state), digest(browser)),
        ).fetchone()
        connection.commit()
        if not row or row['expires'] <= time.time():
            raise GoogleError('state')
        return row

    def identity(self, code, flow):
        if not code or len(code) > 2048:
            raise GoogleError('failed')
        try:
            with requests.Session() as session:
                response = session.post(TOKEN_URL, data={
                    'code':code, 'client_id':self.client_id, 'client_secret':self.client_secret,
                    'redirect_uri':self.redirect_uri, 'code_verifier':flow['verifier'],
                    'grant_type':'authorization_code',
                }, timeout=8, allow_redirects=False)
                if response.status_code != 200:
                    raise GoogleError('failed')
                token = response.json()['id_token']
                if not isinstance(token, str) or not 0 < len(token) <= 16384:
                    raise GoogleError('failed')
                claims = verify_oauth2_token(token, partial(Request(session), timeout=8), audience=self.client_id)
        except (requests.RequestException, TransportError) as error:
            raise GoogleError('network') from error
        except (GoogleAuthError, ValueError, KeyError, TypeError) as error:
            raise GoogleError('failed') from error

        nonce = claims.get('nonce')
        subject = claims.get('sub')
        email = claims.get('email')
        if (
            not isinstance(nonce, str) or not hmac.compare_digest(nonce.encode(), flow['nonce'].encode()) or
            claims.get('azp', self.client_id) != self.client_id or
            not isinstance(subject, str) or not subject.isascii() or not 0 < len(subject) <= 255
        ):
            raise GoogleError('failed')
        if claims.get('email_verified') is not True or not isinstance(email, str) or not re.fullmatch(r'[^@\s]+@[^@\s]+', email) or len(email) > 254:
            raise GoogleError('email')
        name = claims.get('name')
        return subject, email.lower(), (name.strip()[:120] if isinstance(name, str) else '') or email


def resolve_account(connection, identity, link_session, password_hash):
    subject, email, name = identity
    linked = connection.execute(
        'SELECT u.id FROM google_identities g JOIN users u ON u.id=g.uid WHERE g.subject=?', (subject,),
    ).fetchone()
    if link_session:
        owner = connection.execute(
            '''SELECT u.id,u.email FROM sessions s JOIN users u ON u.id=s.uid
               WHERE s.token=? AND s.expires>?''',
            (link_session, time.time()),
        ).fetchone()
        if not owner:
            raise GoogleError('session')
        if owner['email'].lower() != email:
            raise GoogleError('differentEmail')
        existing = connection.execute('SELECT subject FROM google_identities WHERE uid=?', (owner['id'],)).fetchone()
        if (linked and linked['id'] != owner['id']) or (existing and existing['subject'] != subject):
            raise GoogleError('linkedElsewhere')
        if not existing:
            connection.execute('INSERT INTO google_identities VALUES (?,?)', (subject, owner['id']))
        return owner['id']
    if linked:
        return linked['id']
    if connection.execute('SELECT 1 FROM users WHERE email=? COLLATE NOCASE', (email,)).fetchone():
        raise GoogleError('existing')
    uid = connection.execute(
        'INSERT INTO users(email,name,pw) VALUES (?,?,?)', (email, name, password_hash(secrets.token_urlsafe(32))),
    ).lastrowid
    connection.execute('INSERT INTO google_identities VALUES (?,?)', (subject, uid))
    return uid
