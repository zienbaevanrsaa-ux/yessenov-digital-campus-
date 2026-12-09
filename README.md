# Yessenov Digital Campus

Кампус картасы, оқу іс-шаралары, жаңалықтар және жеке кабинет. Жергілікті іске қосу нұсқаулығы [digital-campus/README.md](digital-campus/README.md) файлында.

## Render-ге жариялау

1. GitHub-та жеке репозиторий ашып, тек таза жариялау ZIP архивінің ішіндегі файлдар мен қалталарды жүктеңіз. Репозиторий түбінде `render.yaml`, `README.md`, `.gitignore` және `digital-campus/` орналасуы керек.
2. Render-де **New → Blueprint** таңдаңыз. GitHub репозиторийіне рұқсат беріп, дайын Blueprint-ті қолданыңыз. Ол Франкфурттағы бір **Starter** инстансын және 1 ГБ тұрақты диск жасайды. Қызмет пен диск ақылы. [Render Blueprint](https://render.com/docs/blueprint-spec) · [Тарифтер](https://render.com/pricing)
3. Render сұраған `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` және `MAPTILER_API_KEY` мәндерін Render Dashboard ішінде енгізіңіз. `MAPTILER_API_KEY` үшін браузерге арналған, домен бойынша шектелген кілт қолданыңыз. [Render орта айнымалылары](https://render.com/docs/configure-environment-variables)
4. Render көрсеткен нақты HTTPS URL-ді Google Cloud-та **Authorized JavaScript origins** өрісіне енгізіңіз. **Authorized redirect URIs** өрісіне сол URL-ге `/api/auth/google/callback` жалғанған толық мекенжайды енгізіңіз. MapTiler кілтінің **Allowed HTTP origins** тізіміне домен атауын хаттамасыз, портсыз енгізіңіз. [Google OAuth](https://developers.google.com/identity/protocols/oauth2/web-server) · [MapTiler браузер кілті](https://docs.maptiler.com/guides/developer/credentials/api-key/)

Render мекенжайы әдепкіде `RENDER_EXTERNAL_URL` арқылы анықталады. Жеке домен қоссаңыз, Render **Environment** бөлімінде `CAMPUS_ORIGIN` мәнін оның HTTPS origin-іне қойып, Google Cloud және MapTiler баптауларын сол доменге жаңартыңыз. Render-де `GOOGLE_REDIRECT_URI` берілмегенде callback осы origin-нен автоматты құралады. WebAuthn RP ID сол origin-нің домен атауын пайдаланады. Localhost үшін тіркелген кіру кілтін жария доменде қайта тіркеу керек.

Алғашқы іске қосуда таза SQLite дерекқоры `/var/data/campus.sqlite3` жолында құрылады. Қайта іске қосу және қайта жариялау кезінде осы диск сақталады. Жергілікті дерекқор, сессиялар мен камералық биометриялық үлгілер жариялау пакетіне кірмейді. Камералық демо localhost үшін сақталған. Жария сайттағы құрылғы растауы WebAuthn арқылы орындалады. [Render тұрақты дискілері](https://render.com/docs/disks)

Әкімші кабинеті қажет болса, Render **Environment** бөлімінде алғашқы іске қосуға `ADMIN_EMAIL` және `ADMIN_PASSWORD` мәндерін енгізіңіз. Әкімші аккаунты құрылған соң осы екі айнымалыны алып тастауға болады. Аккаунт тұрақты дискіде сақталады.

`/health` дерекқордың оқылуын тексереді. Blueprint тәуелділіктерді орнатып, серверлік тесттерді орындайды. Қызмет ашылған соң Google арқылы кіруді, WebAuthn тіркеуін және MapTiler карта қабатын Render көрсеткен HTTPS мекенжайында тексеріңіз.
