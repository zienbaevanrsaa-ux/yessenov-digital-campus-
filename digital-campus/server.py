import os,json,sqlite3,secrets,hashlib,hmac,time
from contextlib import closing
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from http.cookies import CookieError,SimpleCookie
from urllib.parse import parse_qs
from face_test import FaceError, load as load_face_test
import google_oauth
from notifications import notify
from passkeys import LOGIN_COOKIE,TIMEOUT,PasskeyError,Passkeys,initialize as initialize_passkeys
ROOT=Path(__file__).resolve().parent
ON_RENDER=os.getenv('RENDER')=='true'
configured_db=os.getenv('CAMPUS_DB_PATH')
if ON_RENDER and (not configured_db or not Path(configured_db).is_absolute()):
 raise RuntimeError('Render requires an absolute CAMPUS_DB_PATH on the persistent disk')
DB=Path(configured_db or ROOT/'campus.sqlite3').resolve()
if DB.is_relative_to((ROOT/'public').resolve()) or not DB.parent.is_dir():
 raise RuntimeError('CAMPUS_DB_PATH must use an existing directory outside public')
PORT=int(os.getenv('PORT','8000'))
ORIGIN=os.getenv('CAMPUS_ORIGIN') or (os.getenv('RENDER_EXTERNAL_URL') if ON_RENDER else None)
if ON_RENDER and not (ORIGIN or '').startswith('https://'):
 raise RuntimeError('Render requires an HTTPS campus origin')
PASSKEYS=Passkeys(ORIGIN or 'http://localhost'+(f':{PORT}' if PORT!=80 else ''))
GOOGLE=google_oauth.GoogleOAuth(
 os.getenv('GOOGLE_CLIENT_ID'),os.getenv('GOOGLE_CLIENT_SECRET'),
 os.getenv('GOOGLE_REDIRECT_URI') or (PASSKEYS.origin+google_oauth.CALLBACK if ON_RENDER else None),
 PASSKEYS.origin,PASSKEYS.host,
)
MAPTILER_BROWSER_KEY=os.getenv('MAPTILER_API_KEY','').strip()
FACE_TEST=None if ON_RENDER else load_face_test()
EVENTS={str(event['id']):event for event in json.loads((ROOT/'events.json').read_text(encoding='utf-8-sig'))}
LANGUAGES=('KAZ','RUS','ENG','DEU')
def save_language(c,uid,language):
 if language in LANGUAGES:
  c.execute('INSERT INTO user_languages(uid,language) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET language=excluded.language',(uid,language))
def user_language(c,uid):
 row=c.execute('SELECT language FROM user_languages WHERE uid=?',(uid,)).fetchone()
 return row['language'] if row and row['language'] in LANGUAGES else 'KAZ'
def db():
 c=sqlite3.connect(DB); c.row_factory=sqlite3.Row; return c
with closing(db()) as c, c:
 c.executescript('CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,name TEXT,pw TEXT,role TEXT DEFAULT "user"); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,expires INTEGER); CREATE TABLE IF NOT EXISTS items(uid INTEGER,kind TEXT,val TEXT,PRIMARY KEY(uid,kind,val)); CREATE TABLE IF NOT EXISTS feedback(id INTEGER PRIMARY KEY,uid INTEGER,kind TEXT,message TEXT,status TEXT DEFAULT "received",reply TEXT DEFAULT "",created TEXT DEFAULT CURRENT_TIMESTAMP);')
 if FACE_TEST: FACE_TEST.initialize(c)
 c.execute('CREATE TABLE IF NOT EXISTS feedback_request_keys (uid INTEGER NOT NULL, request_key TEXT NOT NULL, PRIMARY KEY(uid, request_key))')
 c.execute('CREATE TABLE IF NOT EXISTS user_languages (uid INTEGER PRIMARY KEY, language TEXT NOT NULL)')
 # Preserve the interface language saved by earlier versions.
 if c.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='notification_preferences'").fetchone():
  c.execute('INSERT OR IGNORE INTO user_languages(uid,language) SELECT uid,language FROM notification_preferences')
 initialize_passkeys(c)
 google_oauth.initialize(c)
def pw(p,s=None):
 s=s or secrets.token_hex(16); return s+':'+hashlib.pbkdf2_hmac('sha256',p.encode(),s.encode(),600000).hex()
if os.getenv('ADMIN_EMAIL') and os.getenv('ADMIN_PASSWORD'):
 with closing(db()) as c, c: c.execute('INSERT OR IGNORE INTO users(email,name,pw,role) VALUES(?,?,?,?)',(os.environ['ADMIN_EMAIL'].lower(),'Admin',pw(os.environ['ADMIN_PASSWORD']),'admin'))
class H(SimpleHTTPRequestHandler):
 def __init__(self,*a,**k): super().__init__(*a,directory=str(ROOT/'public'),**k)
 def log_request(self,code='-',size='-'):
  if getattr(self,'path','').partition('?')[0]==google_oauth.CALLBACK:
   return self.log_message('"%s %s" %s %s',self.command,google_oauth.CALLBACK,code,size)
  return super().log_request(code,size)
 def out(self,data,status=200,cookie=None):
  b=json.dumps(data,ensure_ascii=False).encode(); self.send_response(status); self.send_header('Content-Type','application/json; charset=utf-8'); self.send_header('Cache-Control','no-store'); self.send_header('Content-Length',str(len(b))); 
  if cookie: self.send_header('Set-Cookie',cookie)
  self.end_headers(); self.wfile.write(b)
 def cookie(self,name):
  try: return SimpleCookie(self.headers.get('Cookie',''))[name].value
  except (CookieError,KeyError): return None
 def user(self,c):
  token=self.cookie('sid')
  if not token: return None
  return c.execute('SELECT users.id,email,name,role FROM users JOIN sessions ON users.id=sessions.uid WHERE token=? AND expires>?',(token,time.time())).fetchone()
 def auth_cookie(self,name,value,age,path='/',same_site='Strict'):
  secure=PASSKEYS.secure or os.getenv('HTTPS')
  return f'{name}={value}; HttpOnly; SameSite={same_site}; Path={path}; Max-Age={age}'+('; Secure' if secure else '')
 def session_cookie(self,c,uid):
  token=secrets.token_urlsafe(32)
  age=604800
  c.execute('INSERT INTO sessions VALUES(?,?,?)',(token,uid,int(time.time()+age)))
  c.commit()
  return self.auth_cookie('sid',token,age)
 def start_session(self,c,uid):
  return self.out({'ok':True},cookie=self.session_cookie(c,uid))
 def google_start(self):
  try:
   length=int(self.headers.get('Content-Length',0))
   if not 0<length<=8192 or self.headers.get_content_type()!='application/json':
    raise google_oauth.GoogleError('failed')
   self.connection.settimeout(8)
   body=self.rfile.read(length)
   if not GOOGLE.enabled:
    raise google_oauth.GoogleError('unavailable',503)
   if self.headers.get('Origin')!=GOOGLE.origin or self.headers.get('Host')!=GOOGLE.host:
    raise google_oauth.GoogleError('state',403)
   data=json.loads(body)
   if not isinstance(data,dict) or data.get('mode') not in ('login','link'):
    raise google_oauth.GoogleError('failed')
   with closing(db()) as c, c:
    link_session=None
    if data['mode']=='link':
     user=self.user(c)
     if not user:
      raise google_oauth.GoogleError('session',401)
     password=data.get('password')
     saved=c.execute('SELECT pw FROM users WHERE id=?',(user['id'],)).fetchone()[0]
     if not isinstance(password,str) or not hmac.compare_digest(saved,pw(password,saved.split(':')[0])):
      raise google_oauth.GoogleError('password',401)
     link_session=self.cookie('sid')
    browser=self.cookie(google_oauth.COOKIE)
    if not browser or not google_oauth.TOKEN.fullmatch(browser):
     browser=secrets.token_urlsafe(32)
    language=data.get('language')
    url=GOOGLE.begin(c,browser,language if language in LANGUAGES else None,link_session)
    c.commit()
   return self.out({'authorizationUrl':url},cookie=self.auth_cookie(
    google_oauth.COOKIE,browser,google_oauth.TIMEOUT,'/api/auth/google','Lax',
   ))
  except google_oauth.GoogleError as error:
   return self.out({'error':error.code},error.status)
  except (ValueError,TimeoutError,RecursionError):
   return self.out({'error':'failed'},400)
 def google_callback(self):
  cookie=None
  result='failed'
  try:
   if not GOOGLE.enabled:
    raise google_oauth.GoogleError('unavailable',503)
   if self.headers.get('Host')!=GOOGLE.host:
    raise google_oauth.GoogleError('state',403)
   query=parse_qs(self.path.partition('?')[2],keep_blank_values=True,max_num_fields=20)
   if any(len(query.get(field,[]))>1 for field in ('state','code','error')):
    raise google_oauth.GoogleError('state')
   with closing(db()) as c, c:
    flow=GOOGLE.consume(c,query.get('state',[None])[0],self.cookie(google_oauth.COOKIE))
    if 'error' in query:
     raise google_oauth.GoogleError('cancelled' if query['error']==['access_denied'] else 'failed')
    identity=GOOGLE.identity(query.get('code',[None])[0],flow)
    c.execute('BEGIN IMMEDIATE')
    uid=google_oauth.resolve_account(c,identity,flow['link_session'],pw)
    if flow['link_session']:
     c.commit()
     result='linked'
    else:
     if flow['language']:
      save_language(c,uid,flow['language'])
     cookie=self.session_cookie(c,uid)
     result='signedIn'
  except google_oauth.GoogleError as error:
   result=error.code
  except (ValueError,RecursionError,sqlite3.IntegrityError):
   pass
  self.send_response(303)
  self.send_header('Location','/?google='+result+'#profile')
  self.send_header('Cache-Control','no-store')
  self.send_header('Referrer-Policy','no-referrer')
  self.send_header('Content-Length','0')
  if cookie: self.send_header('Set-Cookie',cookie)
  self.end_headers()
 def passkeys(self):
  action=self.path.removeprefix('/api/passkeys/')
  try:
   length=int(self.headers.get('Content-Length',0))
   if self.headers.get_content_type()!='application/json' or not 0<length<=32768:
    raise PasskeyError('passkeyRejected')
   self.connection.settimeout(8)
   body=self.rfile.read(length)
   PASSKEYS.check_request(self.headers)
   data=json.loads(body)
   if not isinstance(data,dict):
    raise PasskeyError('passkeyRejected')
   with closing(db()) as c, c:
    if action=='login/options':
     flow=secrets.token_urlsafe(32)
     options=PASSKEYS.begin(c,'login',flow)
     return self.out(options,cookie=self.auth_cookie(LOGIN_COOKIE,flow,TIMEOUT,'/api/passkeys'))
    if action=='login/verify':
     challenge=PASSKEYS.consume(c,'login',self.cookie(LOGIN_COOKIE),data.get('requestId'))
     c.execute('BEGIN IMMEDIATE')
     uid=PASSKEYS.authenticate(c,data.get('credential'),challenge)
     save_language(c,uid,data.get('language'))
     return self.start_session(c,uid)
    user=self.user(c)
    if not user:
     raise PasskeyError('passkeySession',401)
    if action=='list':
     return self.out({'keys':PASSKEYS.list_keys(c,user['id'])})
    token=self.cookie('sid')
    if action=='register/verify':
     challenge=PASSKEYS.consume(c,'register',token,data.get('requestId'))
    if action in ('register/options','register/verify','delete'):
     c.execute('BEGIN IMMEDIATE')
     user=self.user(c)
     if not user:
      raise PasskeyError('passkeySession',401)
     if action=='register/options':
      return self.out(PASSKEYS.begin(c,'register',token,user))
     if action=='register/verify':
      PASSKEYS.register(c,user['id'],data,challenge)
     else:
      PASSKEYS.delete(c,user['id'],data.get('id'))
     c.commit()
     return self.out({'ok':True})
    raise PasskeyError('passkeyRejected',404)
  except PasskeyError as error:
   return self.out({'error':error.code},error.status)
  except TimeoutError:
   return self.out({'error':'passkeyExpired'},408)
  except (ValueError,RecursionError):
   return self.out({'error':'passkeyRejected'},400)
 def face_test(self):
  self.close_connection=True
  if not FACE_TEST or not FACE_TEST.allowed(self):
   return self.out({'error':'unavailable'},404)
  self.connection.settimeout(5)
  try:
   with closing(db()) as c:
    if self.path.startswith('/api/face-test/demo/'):
     result=FACE_TEST.demo(self,c,pw)
    else:
     user=self.user(c)
     if not user: return self.out({'error':'login'},401)
     result=FACE_TEST.handle(self,c,user['id'])
   return self.out(result)
  except FaceError as error:
   return self.out({'error':error.code},error.status)
  except TimeoutError:
   return self.out({'error':'invalidFrame'},408)
 def do_GET(self):
  if self.path=='/health':
   try:
    with closing(sqlite3.connect(DB.as_uri()+'?mode=ro',uri=True,timeout=1)) as c:
     c.execute('SELECT 1 FROM users LIMIT 1').fetchone()
   except sqlite3.Error:
    return self.out({'status':'unavailable'},503)
   return self.out({'status':'ok'})
  if self.path=='/api/public-config':
   return self.out({'maptilerKey':MAPTILER_BROWSER_KEY})
  if self.path.partition('?')[0]==google_oauth.CALLBACK:return self.google_callback()
  if self.path.startswith('/api/face-test/'):return self.face_test()
  if not self.path.startswith('/api/'): return super().do_GET()
  if self.path=='/api/events': return self.out({'events':list(EVENTS.values())})
  with closing(db()) as c, c:
   u=self.user(c)
   if self.path=='/api/me':
    if not u:return self.out({'user':None})
    linked=c.execute('SELECT 1 FROM google_identities WHERE uid=?',(u['id'],)).fetchone()
    return self.out({'user':dict(u,google_linked=bool(linked))})
   if not u:return self.out({'error':'login'},401)
   if self.path=='/api/state':
    return self.out({'language':user_language(c,u['id']),'items':[dict(r) for r in c.execute('SELECT kind,val FROM items WHERE uid=?',(u['id'],))],'feedback':[dict(r) for r in c.execute('SELECT * FROM feedback WHERE uid=? ORDER BY id DESC',(u['id'],))]})
   if self.path=='/api/admin' and u['role']=='admin':return self.out({'feedback':[dict(r) for r in c.execute('SELECT feedback.*,users.email FROM feedback JOIN users ON uid=users.id ORDER BY feedback.id DESC')],'registrations':[dict(r) for r in c.execute('SELECT email,val FROM items JOIN users ON uid=users.id WHERE kind="event"')]})
   self.out({'error':'not found'},404)
 def do_POST(self):
  if self.path==google_oauth.START:return self.google_start()
  if self.path.startswith('/api/face-test/'):return self.face_test()
  if self.path.startswith('/api/passkeys/'):return self.passkeys()
  if not self.path.startswith('/api/'):return self.out({'error':'not found'},404)
  origin=self.headers.get('Origin'); host=self.headers.get('Host');
  if origin and origin not in ('http://'+host,'https://'+host):return self.out({'error':'origin'},403)
  try:
   n=int(self.headers.get('Content-Length',0)); assert 0<n<20000; d=json.loads(self.rfile.read(n)); assert isinstance(d,dict)
   with closing(db()) as c, c:
    path=self.path; u=self.user(c); notification=None
    if path in ['/api/register','/api/login']:
     email=str(d.get('email','')).strip().lower(); p=str(d.get('password','')); name=str(d.get('name','')).strip()
     if path.endswith('register'):
      if '@' not in email or len(p)<8 or not name:return self.out({'error':'Email / password (8+) / name'},400)
      try:c.execute('INSERT INTO users(email,name,pw) VALUES(?,?,?)',(email,name,pw(p)))
      except sqlite3.IntegrityError:return self.out({'error':'Email already exists'},409)
     r=c.execute('SELECT * FROM users WHERE email=?',(email,)).fetchone()
     if not r or not hmac.compare_digest(r['pw'],pw(p,r['pw'].split(':')[0])):return self.out({'error':'Invalid login'},401)
     save_language(c,r['id'],d.get('language'))
     return self.start_session(c,r['id'])
    if not u:return self.out({'error':'login'},401)
    if path=='/api/logout':
     token=self.cookie('sid');c.execute('DELETE FROM sessions WHERE token=?',(token,));c.commit();return self.out({'ok':True},cookie=self.auth_cookie('sid','',0))
    if path=='/api/item':
     k=str(d['kind']);v=str(d['val']);assert k in ['favorite','event','preference'];assert len(v)<100
     if k=='event' and d.get('on'):assert v in EVENTS
     if d.get('on'):
      inserted=c.execute('INSERT OR IGNORE INTO items VALUES(?,?,?)',(u['id'],k,v)).rowcount
      if inserted and k=='event':
       language=user_language(c,u['id'])
       event=EVENTS[v]
       notification=(u['email'],language,'event',event['n'][LANGUAGES.index(language)],event['starts'][:10],event['time'],event['p'])
     else:c.execute('DELETE FROM items WHERE uid=? AND kind=? AND val=?',(u['id'],k,v))
    elif path=='/api/language':
     assert d['language'] in LANGUAGES
     save_language(c,u['id'],d['language'])
    elif path=='/api/feedback':
     msg=str(d['message']).strip();assert 0<len(msg)<=4000
     kind=str(d['kind'])[:50]
     key=d.get('requestKey')
     if key is not None:
      assert isinstance(key,str) and len(key)==32 and all(ch in '0123456789abcdef' for ch in key)
      if not c.execute('INSERT OR IGNORE INTO feedback_request_keys VALUES(?,?)',(u['id'],key)).rowcount:
       return self.out({'ok':True})
     c.execute('INSERT INTO feedback(uid,kind,message) VALUES(?,?,?)',(u['id'],kind,msg))
    elif path=='/api/admin' and u['role']=='admin':
     status=d['status']; reply=str(d['reply'])[:4000]; feedback_id=int(d['id'])
     assert status in ['received','review','resolved']
     changed=c.execute('UPDATE feedback SET status=?,reply=? WHERE id=? AND (status<>? OR reply<>?) RETURNING uid',(status,reply,feedback_id,status,reply)).fetchone()
     if changed:
      recipient=c.execute('SELECT email FROM users WHERE id=?',(changed['uid'],)).fetchone()
      if recipient:
       notification=(recipient['email'],user_language(c,changed['uid']),'feedback',feedback_id,status,reply)
    else:return self.out({'error':'not found'},404)
    c.commit()
    if notification: notify(*notification)
    return self.out({'ok':True})
  except (ValueError,KeyError,AssertionError,TypeError):return self.out({'error':'Invalid input'},400)
if __name__=='__main__':
 host='0.0.0.0' if ON_RENDER or not (FACE_TEST or PASSKEYS.secure) else '127.0.0.1'
 print(f'Listening on {host}:{PORT} for {PASSKEYS.origin}',flush=True)
 ThreadingHTTPServer((host,PORT),H).serve_forever()
