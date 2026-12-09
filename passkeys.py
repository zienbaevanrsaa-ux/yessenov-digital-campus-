"""WebAuthn ceremonies for the configured campus origin."""
import hashlib
import json
import re
import secrets
import sqlite3
import time
from urllib.parse import urlsplit

try:
    from webauthn import (
        generate_authentication_options,
        generate_registration_options,
        options_to_json,
        verify_authentication_response,
        verify_registration_response,
    )
except ImportError:
    generate_authentication_options = None
else:
    from webauthn.helpers import base64url_to_bytes, bytes_to_base64url
    from webauthn.helpers.exceptions import WebAuthnException
    from webauthn.helpers.structs import (
        AuthenticatorAttachment,
        AuthenticatorSelectionCriteria,
        PublicKeyCredentialDescriptor,
        ResidentKeyRequirement,
        UserVerificationRequirement,
    )


TIMEOUT = 120
LOGIN_COOKIE = 'campus_passkey_flow'
TOKEN = re.compile(r'[A-Za-z0-9_-]{43}')
CREDENTIAL_ID = re.compile(r'[A-Za-z0-9_-]{1,1364}')


class PasskeyError(Exception):
    def __init__(self, code, status=400):
        self.code = code
        self.status = status


def initialize(connection):
    connection.executescript("""
        CREATE TABLE IF NOT EXISTS passkey_users (
            uid INTEGER PRIMARY KEY, handle BLOB UNIQUE NOT NULL
        );
        CREATE TABLE IF NOT EXISTS passkey_credentials (
            rp_id TEXT NOT NULL, id BLOB NOT NULL, uid INTEGER NOT NULL,
            public_key BLOB NOT NULL, sign_count INTEGER NOT NULL,
            label TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (rp_id, id)
        );
        CREATE INDEX IF NOT EXISTS passkey_credentials_owner ON passkey_credentials(uid, rp_id);
        CREATE TABLE IF NOT EXISTS passkey_challenges (
            id TEXT PRIMARY KEY, ceremony TEXT NOT NULL, origin TEXT NOT NULL,
            binding BLOB NOT NULL, challenge BLOB NOT NULL, expires INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS passkey_challenges_expiry ON passkey_challenges(expires);
    """)


class Passkeys:
    def __init__(self, origin):
        parsed = urlsplit(origin)
        if (
            not parsed.hostname or parsed.username is not None or
            origin != f'{parsed.scheme}://{parsed.netloc.lower()}' or
            (parsed.scheme != 'https' and (parsed.scheme, parsed.hostname) != ('http', 'localhost')) or
            (':' in parsed.netloc and not parsed.port) or
            (parsed.scheme == 'https' and parsed.port == 443) or
            (parsed.scheme == 'http' and parsed.port == 80)
        ):
            raise ValueError('CAMPUS_ORIGIN must be a canonical HTTPS origin or http://localhost[:port]')
        self.origin = origin
        self.host = parsed.netloc
        self.rp_id = parsed.hostname
        self.secure = parsed.scheme == 'https'

    def check_request(self, headers):
        if headers.get('Origin') != self.origin or headers.get('Host') != self.host:
            raise PasskeyError('passkeyOrigin', 403)
        if generate_authentication_options is None:
            raise PasskeyError('passkeyUnavailable', 503)

    def list_keys(self, connection, uid):
        return [
            {'id': bytes_to_base64url(row['id']), 'label': row['label'], 'created': row['created']}
            for row in connection.execute(
                'SELECT id,label,created FROM passkey_credentials WHERE uid=? AND rp_id=? ORDER BY created DESC,id',
                (uid, self.rp_id),
            )
        ]

    def begin(self, connection, ceremony, token, user=None):
        request_id = secrets.token_urlsafe(32)
        challenge = secrets.token_bytes(32)
        if ceremony == 'register':
            connection.execute(
                'INSERT OR IGNORE INTO passkey_users(uid,handle) VALUES (?,?)',
                (user['id'], secrets.token_bytes(32)),
            )
            handle = connection.execute('SELECT handle FROM passkey_users WHERE uid=?', (user['id'],)).fetchone()[0]
            descriptors = [
                PublicKeyCredentialDescriptor(id=row['id'])
                for row in connection.execute(
                    'SELECT id FROM passkey_credentials WHERE uid=? AND rp_id=?', (user['id'], self.rp_id),
                )
            ]
            options = generate_registration_options(
                rp_id=self.rp_id, rp_name='Yessenov Digital Campus', user_id=handle,
                user_name=user['email'], user_display_name=user['name'],
                challenge=challenge, timeout=TIMEOUT*1000, exclude_credentials=descriptors,
                authenticator_selection=AuthenticatorSelectionCriteria(
                    authenticator_attachment=AuthenticatorAttachment.PLATFORM,
                    resident_key=ResidentKeyRequirement.REQUIRED,
                    user_verification=UserVerificationRequirement.REQUIRED,
                ),
            )
        else:
            options = generate_authentication_options(
                rp_id=self.rp_id, challenge=challenge, timeout=TIMEOUT*1000,
                user_verification=UserVerificationRequirement.REQUIRED,
            )
        now = int(time.time())
        connection.execute('DELETE FROM passkey_challenges WHERE expires<=?', (now,))
        connection.execute(
            'INSERT INTO passkey_challenges VALUES (?,?,?,?,?,?)',
            (request_id, ceremony, self.origin, self.binding(token), challenge, now+TIMEOUT),
        )
        connection.commit()
        return {'requestId': request_id, 'publicKey': json.loads(options_to_json(options))}

    @staticmethod
    def binding(token):
        return hashlib.sha256(token.encode()).digest()

    def consume(self, connection, ceremony, token, request_id):
        if not token or not isinstance(request_id, str) or not TOKEN.fullmatch(request_id):
            raise PasskeyError('passkeyExpired')
        row = connection.execute(
            '''DELETE FROM passkey_challenges WHERE id=? AND ceremony=? AND origin=? AND binding=?
               RETURNING challenge,expires''',
            (request_id, ceremony, self.origin, self.binding(token)),
        ).fetchone()
        # Commit independently so an invalid response or a racing retry cannot reuse this challenge.
        connection.commit()
        if not row or row['expires'] <= time.time():
            raise PasskeyError('passkeyExpired')
        return row['challenge']

    def verification_args(self, credential, challenge):
        if not isinstance(credential, dict) or not isinstance(credential.get('response'), dict):
            raise PasskeyError('passkeyRejected')
        try:
            client = json.loads(base64url_to_bytes(credential['response']['clientDataJSON']))
            if not isinstance(client, dict) or client.get('crossOrigin', False) is not False or 'topOrigin' in client:
                raise PasskeyError('passkeyRejected')
        except (ValueError, TypeError, KeyError, AttributeError) as error:
            raise PasskeyError('passkeyRejected') from error
        return dict(
            credential=credential, expected_challenge=challenge,
            expected_rp_id=self.rp_id, expected_origin=self.origin, require_user_verification=True,
        )

    def register(self, connection, uid, data, challenge):
        label = data.get('label', '')
        if not isinstance(label, str) or len(label) > 60:
            raise PasskeyError('passkeyRejected')
        args = self.verification_args(data.get('credential'), challenge)
        try:
            result = verify_registration_response(**args)
            if bytes_to_base64url(result.credential_id) != args['credential'].get('rawId'):
                raise PasskeyError('passkeyRejected')
            connection.execute(
                'INSERT INTO passkey_credentials VALUES (?,?,?,?,?,?,?)',
                (self.rp_id, result.credential_id, uid, result.credential_public_key,
                 result.sign_count, label.strip(), int(time.time())),
            )
        except (WebAuthnException, ValueError, TypeError, KeyError, AttributeError, IndexError, sqlite3.IntegrityError) as error:
            raise PasskeyError('passkeyRejected') from error

    def authenticate(self, connection, credential, challenge):
        args = self.verification_args(credential, challenge)
        try:
            key = connection.execute(
                '''SELECT k.*,p.handle FROM passkey_credentials k
                   JOIN passkey_users p ON p.uid=k.uid JOIN users u ON u.id=k.uid
                   WHERE k.rp_id=? AND k.id=?''',
                (self.rp_id, base64url_to_bytes(credential['rawId'])),
            ).fetchone()
            handle = credential['response'].get('userHandle')
            if not key or not isinstance(handle, str) or not secrets.compare_digest(base64url_to_bytes(handle), key['handle']):
                raise PasskeyError('passkeyRejected', 401)
            result = verify_authentication_response(
                **args, credential_public_key=key['public_key'], credential_current_sign_count=key['sign_count'],
            )
        except (WebAuthnException, ValueError, TypeError, KeyError, AttributeError) as error:
            raise PasskeyError('passkeyRejected', 401) from error
        connection.execute(
            'UPDATE passkey_credentials SET sign_count=? WHERE rp_id=? AND id=?',
            (result.new_sign_count, self.rp_id, key['id']),
        )
        return key['uid']

    def delete(self, connection, uid, encoded_id):
        if not isinstance(encoded_id, str) or not CREDENTIAL_ID.fullmatch(encoded_id):
            raise PasskeyError('passkeyRejected')
        try:
            credential_id = base64url_to_bytes(encoded_id)
        except (ValueError, TypeError, AttributeError) as error:
            raise PasskeyError('passkeyRejected') from error
        if not connection.execute(
            'DELETE FROM passkey_credentials WHERE uid=? AND rp_id=? AND id=?',
            (uid, self.rp_id, credential_id),
        ).rowcount:
            raise PasskeyError('passkeyRejected', 404)
