'use strict';

const googleMessages = {
    unavailable: ['Google арқылы кіру бапталмаған.', 'Вход через Google не настроен.', 'Google sign-in is not configured.'],
    state: ['Google арқылы кіру сұрауы жарамсыз немесе мерзімі аяқталған. Қайта бастаңыз.', 'Запрос на вход через Google недействителен или истёк. Начните заново.', 'The Google sign-in request is invalid or expired. Start again.'],
    network: ['Google қызметіне қосылу мүмкін болмады. Кейінірек қайталаңыз.', 'Не удалось подключиться к Google. Повторите попытку позже.', 'Could not reach Google. Try again later.'],
    failed: ['Google растауы аяқталмады. Қайта көріңіз.', 'Не удалось завершить проверку Google. Попробуйте снова.', 'Google verification could not be completed. Try again.'],
    email: ['Расталған email бар Google аккаунтын таңдаңыз.', 'Выберите аккаунт Google с подтверждённым email.', 'Choose a Google account with a verified email.'],
    existing: ['Бұл email кампус аккаунтында тіркелген. Құпиясөзбен кіріп, жеке кабинетте Google аккаунтын байланыстырыңыз.', 'Этот email уже используется в кампусе. Войдите с паролем и привяжите Google в личном кабинете.', 'This email already has a campus account. Sign in with your password and link Google in your profile.'],
    session: ['Кампус аккаунтына қайта кіріңіз.', 'Войдите в аккаунт кампуса снова.', 'Sign in to your campus account again.'],
    password: ['Құпиясөз дұрыс емес.', 'Неверный пароль.', 'The password is incorrect.'],
    differentEmail: ['Кампус аккаунтындағы email-ге сәйкес Google аккаунтын таңдаңыз.', 'Выберите аккаунт Google с тем же email, что и в кампусе.', 'Choose the Google account with the same email as your campus account.'],
    linkedElsewhere: ['Бұл Google аккаунтын байланыстыру мүмкін емес. Аккаунттардың бірі бұрын байланыстырылған.', 'Не удалось привязать Google. Один из аккаунтов уже привязан.', 'Google could not be linked because one of the accounts is already linked.'],
    cancelled: ['Google арқылы растау тоқтатылды.', 'Подтверждение через Google отменено.', 'Google sign-in was cancelled.'],
    linked: ['Google аккаунты байланыстырылды.', 'Аккаунт Google привязан.', 'Google account linked.']
};

const googleResult = new URLSearchParams(location.search).get('google');
if (googleResult !== null) {
    const url = new URL(location.href);
    url.searchParams.delete('google');
    history.replaceState(null, '', url);
}

function googleMessage(code) {
    return googleMessages[Object.hasOwn(googleMessages, code) ? code : 'failed'][ix()];
}

async function startGoogle(button, notice, mode, password) {
    button.disabled = true;
    notice.textContent = '';
    try {
        const result = await api('auth/google/start', {mode, language:localStorage.lang, password});
        location.assign(result.authorizationUrl);
    } catch (error) {
        notice.textContent = googleMessage(error.message);
        button.disabled = false;
    }
}

function renderGoogleProfile(container) {
    if (googleResult && googleResult !== 'signedIn') {
        const notice = document.createElement('p');
        notice.setAttribute('role', 'status');
        notice.textContent = googleMessage(googleResult);
        container.append(notice);
    }
    if (!user || user.google_linked) return;
    const details = document.createElement('details');
    const label = tr('Google аккаунтын байланыстыру', 'Привязать аккаунт Google', 'Link Google account');
    details.innerHTML = `<summary>${label}</summary><form>
        <label for="google-link-password">${t('password')}</label>
        <input id="google-link-password" type="password" autocomplete="current-password" required>
        <button class="outline">${label}</button><p role="status"></p></form>`;
    const form = details.querySelector('form');
    form.onsubmit = event => {
        event.preventDefault();
        startGoogle(form.querySelector('button'), form.querySelector('[role=status]'), 'link', form.querySelector('input').value);
    };
    container.append(details);
}
