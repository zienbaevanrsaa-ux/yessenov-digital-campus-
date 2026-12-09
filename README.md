# Yessenov Digital Campus

Жариялау үшін [Render нұсқаулығын](../README.md) қараңыз. Жергілікті карта қабатын қосу үшін PowerShell сеансында `$env:MAPTILER_API_KEY = Read-Host 'MapTiler browser key'` деп енгізіңіз. Жергілікті кілттің Allowed HTTP origins тізімінде `localhost` болуы керек.

## Google арқылы кіру

Google Cloud-та **Web application** түріндегі OAuth клиентін пайдаланыңыз. **Authorized JavaScript origins** тізіміне `http://localhost:8000`, ал **Authorized redirect URIs** тізіміне `http://localhost:8000/api/auth/google/callback` қосыңыз.

PowerShell пәрмендерін `digital-campus` қалтасынан орындаңыз. Жаңа көшірмеде алдымен `python -m venv .venv` пәрменін орындаңыз.

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:PORT = '8000'
$env:CAMPUS_ORIGIN = 'http://localhost:8000'
$env:GOOGLE_CLIENT_ID = Read-Host 'Google OAuth Client ID'
$googleSecret = Read-Host 'Google OAuth Client Secret' -AsSecureString
$env:GOOGLE_CLIENT_SECRET = [System.Net.NetworkCredential]::new('', $googleSecret).Password
Remove-Variable googleSecret
$env:GOOGLE_REDIRECT_URI = 'http://localhost:8000/api/auth/google/callback'
.\.venv\Scripts\python.exe server.py
```

`http://localhost:8000` мекенжайында **Google арқылы кіру** батырмасын басыңыз. Жаңа пайдаланушыға кампус аккаунты ашылып, жеке кабинет көрсетіледі. Бұрыннан кампус аккаунты бар пайдаланушы алдымен құпиясөзбен кіріп, жеке кабинетте **Google аккаунтын байланыстыру** тармағын ашады. Байланыстыру үшін кампус құпиясөзі мен сол email-ге тиесілі расталған Google аккаунты қажет. Кейін Google арқылы кіру осы кампус аккаунтын ашады.

Сервер Google Client Secret мәнін іске қосылған процестің ортасынан оқиды. Жарияланған сайтта `CAMPUS_ORIGIN` және `GOOGLE_REDIRECT_URI` бір канондық HTTPS мекенжайын қолдануы керек, ал толық callback URI Google Cloud-та тіркелуі керек. Кері проксиде callback сұрауларының query параметрлерін журналға жазбаңыз.

Google интеграциясының жергілікті тесттері уақытша SQLite дерекқорын және сынақ қолтаңбасы бар ID токендерін пайдаланады.

```powershell
.\.venv\Scripts\python.exe -B -m unittest test_google_oauth test_passkeys -v
```

## WebAuthn кіру кілттері

`digital-campus` қалтасында Python 3.10+ және SQLite 3.35+ пайдаланыңыз.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe server.py
```

1. `http://localhost:8000` мекенжайын ашып, email және құпиясөзбен кіріңіз.
2. Жеке кабинетте **Кіру кілтін қосу** батырмасын басыңыз. Бірнеше кілт қолдансаңыз, оларды ажырату үшін атау беріңіз.
3. Аккаунттан шығып, **Кіру кілтімен кіру** батырмасын басыңыз. Құрылғы баптауларына қарай бет тануды, саусақ ізін немесе экран құлпының PIN-кодын сұрайды. Email мен құпиясөз арқылы да бұрынғыдай кіруге болады.
4. Жеке кабинеттегі **Жою** әрекеті таңдалған кілттің осы сайтқа қайта кіру рұқсатын алып тастайды. Құрылғыда немесе кілт менеджерінде қалған көшірмені сол жерден өшіруге болады.

Сервер кілттің ашық бөлігін және оның аккаунтпен байланысын SQLite-те сақтайды. Жеке кілт пен биометриялық деректер құрылғыда немесе оның кілт менеджерінде қалады. Бір реттік сұраудың мерзімі екі минут. Сервер origin, RP ID, пайдаланушыны растау белгісі және кірудегі қолтаңбаны тексергеннен кейін ғана сессия ашады.

### HTTPS арқылы жариялау

Канондық мекенжайды серверді іске қосар алдында көрсетіңіз. Соңына қиғаш сызық қоспаңыз.

```powershell
$env:CAMPUS_ORIGIN = 'https://campus.example.edu'
$env:PORT = '8000'
.\.venv\Scripts\python.exe server.py
```

TLS сертификатын кері проксиде баптаңыз. Прокси сұрауларды `127.0.0.1:8000` мекенжайына өткізіп, бастапқы `Host` және `Origin` тақырыптарын сақтауы керек. HTTPS режимінде Python сервері тек loopback мекенжайын тыңдайды, ал сессия cookie-іне `Secure` жалаушасы қойылады. RP ID конфигурациядағы хост атауынан алынады. `localhost` пен жарияланған домен үшін кілтті әр мекенжайда жеке тіркеңіз.

Кілтті тексеру кітапханасы орнатылмаса, email және құпиясөз арқылы кіру қолжетімді болады.

Серверлік тесттер уақытша SQLite дерекқорын пайдаланады.

```powershell
.\.venv\Scripts\python.exe -B -m unittest test_passkeys -v
```

## Face ID сынағы

Сынақ әдепкіде өшірулі. Қосылғанда сервер тек `127.0.0.1` мекенжайын тыңдайды. Face ID сынағы жеке кабинетте, аккаунтқа кіргеннен кейін қолжетімді. Liveness/PAD толық тексерілмеген. Бет сәйкестігінің нәтижесі кіру сессиясына әсер етпейді.

Жобаға көшірілген кітапханалар мен модельдер бар болса, орнату қадамдарын өткізіңіз. Таза көшірмеде, `digital-campus` қалтасынан PowerShell арқылы орнатыңыз.

```powershell
python -m pip install --target .face-deps opencv-python-headless==5.1.0.95 cryptography==51.0.0
New-Item -ItemType Directory -Force .face-models
curl.exe -fL https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx -o .face-models/yunet.onnx
curl.exe -fL https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_recognition_sface/face_recognition_sface_2021dec.onnx -o .face-models/sface.onnx
```

Бірінші іске қосқанда шифрлау кілтін жасаңыз. Үлгілерді келесі іске қосуларда оқу үшін осы кілтті құпия сақтау орнында сақтап, сол мәнді `CAMPUS_FACE_KEY` айнымалысына беріңіз.

```powershell
$env:CAMPUS_FACE_KEY = python -c "import os,base64; print(base64.urlsafe_b64encode(os.urandom(32)).decode())"
$env:CAMPUS_FACE_TEST = '1'
python server.py
```

1. `http://localhost:8000` ашып, аккаунтқа кіріңіз.
2. Жеке кабинетте **Face ID қосу** батырмасын басып, келісім беріңіз. Камераға рұқсат беріп, бетіңізді ортаға туралап, **Растау** батырмасын басыңыз.
3. **Бетпен растаңыз** батырмасымен өз бетіңізді салыстырыңыз. Кадр бос немесе бірнеше бет көрінсе, жүйе қайта түсіруді сұрайды. Бір аккаунтқа минутына 8 өңдеу әрекеті беріледі.
4. **Биометриялық үлгіні өшіру** батырмасын басыңыз. Интерфейсте қайтадан **Face ID қосу** көрсетіледі.

Кадр жергілікті Python процесінің жадында өңделеді. `campus.sqlite3` ішіндегі `face_test_templates` кестесіне пайдаланушы идентификаторы мен Fernet арқылы шифрланған 128 өлшемді SFace үлгісі жазылады. Өшіру белсенді дерекқордағы жазбаны жояды. Бұрын жасалған резервтік көшірмелер бөлек басқарылады. Сынақты сөндіру үшін серверді тоқтатып, `Remove-Item Env:CAMPUS_FACE_TEST` орындап, қайта іске қосыңыз.

### Кіру терезесіндегі қимыл демосы

Бұл батырма Face Landmarker моделі қолжетімді болғанда ғана көрсетіледі. Жаңа көшірмеде бұрынғы OpenCV тәуелділіктеріне қоса мына пакетті және модельді жүктеңіз.

```powershell
python -m pip install --target .face-landmarks mediapipe==1.3.0
curl.exe -fL https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task -o .face-models/face_landmarker.task
```

Серверді бұрынғы `CAMPUS_FACE_KEY` мәнімен қайта іске қосыңыз. Жеке кабинетте бет үлгісі тіркелген аккаунттан шығып, кіру терезесіне сол email мен құпиясөзді жазыңыз. **Камералық Face ID демосы → Растау** батырмаларын басып, камерадағы нұсқауларды орындаңыз. Демо камерасына рұқсат берілсе, тапсырманы 40 секунд ішінде орындаңыз. Демо нәтижесін көрген соң кәдімгі **Кіру** батырмасымен кіре аласыз.

Сервер жыпылықтау мен басты бұру реті мен бағытын таңдайды. Әр қабылданған қадамда SFace үлгіні салыстырады. Бірдей JPEG кадры бір тапсырманы қайта ілгерілетпейді. Бір аккаунт үшін минутына бес, бүкіл localhost процесі үшін минутына жиырма демо бастауға болады. Әр бастау осы шекке есептеледі.

Қимыл тексеруі тәжірибелік. Браузер кадрының физикалық камерадан келгенін сервер растай алмайды. Нұсқауға сай жазылған видео, виртуалды камера немесе генерацияланған бейне әлі де өтуі мүмкін. Телефон экранына бейімделген камера терезесін браузердің мобильді көрінісінде тексеруге болады. Компьютердегі localhost сервері телефонның желілік мекенжайына ашылмайды.

Windows жүйесінде ZIP файлын толық шығарып, VS Code арқылы digital-campus қалтасын ашыңыз. Терминалда жоғарыдағы іске қосу пәрмендерін орындап, Chrome браузерінде `http://localhost:8000` мекенжайын ашыңыз.

Жергілікті нұсқада SQLite аккаунттары, құпиясөз хэші, сессиялар, таңдаулылар, іс-шараға тіркелу, өтініштер мен мәртебелер, әкімші жауаптары, картадағы алты түпнұсқа фото, тіл ауыстыру және қолжетімділік баптаулары бар. Карта қабатын Leaflet MapTiler-ден жүктейді. Бағыт Google Maps арқылы ашылады.

Әкімші жасау (PowerShell, серверді іске қоспай тұрып):
`$env:ADMIN_EMAIL = 'your-email@example.com'`
`$env:ADMIN_PASSWORD = 'your-own-strong-password'`
`python server.py`
Сол аккаунтпен кіріп, Profile → Admin. Құпиясөзді өзіңіз таңдаңыз. Деректер campus.sqlite3 файлында сақталады.

Жергілікті аккаунттың email мекенжайын растау және құпиясөзді қалпына келтіру, push, AI API, ресми университет базасы және толық әкімшілік CRUD кейінге қалдырылған. Іс-шара тіркелуі осы жобаға ғана сақталады.
