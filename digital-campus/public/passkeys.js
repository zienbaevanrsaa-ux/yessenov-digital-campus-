'use strict';

const passkeyText = {
    title: ['Кіру кілттері', 'Ключи доступа', 'Passkeys', 'Passkeys'],
    add: ['Кіру кілтін қосу', 'Добавить ключ доступа', 'Add a passkey', 'Passkey hinzufügen'],
    signIn: ['Кіру кілтімен кіру', 'Войти с ключом доступа', 'Sign in with a passkey', 'Mit einem Passkey anmelden'],
    method: [
        'Құрылғыңыз баптауларына қарай бет, саусақ ізі немесе экран құлпының PIN-коды арқылы растайды.',
        'В зависимости от настроек устройство предложит распознавание лица, отпечаток пальца или PIN-код экрана блокировки.',
        'Your device may ask for face recognition, a fingerprint, or your screen-lock PIN, depending on its settings.', 'Je nach Einstellungen fordert Ihr Gerät Gesichtserkennung, einen Fingerabdruck oder die PIN der Displaysperre an.'
    ],
    label: ['Кілт атауы (міндетті емес)', 'Имя ключа (необязательно)', 'Passkey name (optional)', 'Name des Passkeys (optional)'],
    remove: ['Жою', 'Удалить', 'Remove', 'Entfernen'],
    confirm: ['Бұл кіру кілтін аккаунттан жоясыз ба?', 'Удалить этот ключ доступа из аккаунта?', 'Remove this passkey from your account?', 'Diesen Passkey aus Ihrem Konto entfernen?'],
    empty: ['Тіркелген кілт жоқ.', 'Зарегистрированных ключей нет.', 'No passkeys registered.', 'Keine Passkeys registriert.'],
    added: ['Кіру кілті тіркелді.', 'Ключ доступа зарегистрирован.', 'Passkey registered.', 'Passkey registriert.'],
    removed: ['Кіру кілті аккаунттан жойылды.', 'Ключ доступа удалён из аккаунта.', 'Passkey removed from your account.', 'Der Passkey wurde aus Ihrem Konto entfernt.'],
    passkeyUnavailable: ['Кіру кілті қолжетімсіз. Email мен құпиясөзді пайдаланыңыз.', 'Вход с ключом недоступен. Воспользуйтесь email и паролем.', 'Passkeys are unavailable. Use your email and password.', 'Passkeys sind nicht verfügbar. Verwenden Sie Ihre E-Mail-Adresse und Ihr Passwort.'],
    passkeyOrigin: ['Кіру кілттері сайттың ресми HTTPS мекенжайында немесе localhost-та қолжетімді.', 'Ключи доступа доступны по официальному HTTPS-адресу сайта или на localhost.', 'Use the site’s configured HTTPS address or localhost for passkeys.', 'Verwenden Sie für Passkeys die konfigurierte HTTPS-Adresse oder localhost.'],
    passkeyExpired: ['Растау уақыты аяқталды. Қайта бастаңыз.', 'Время подтверждения истекло. Начните заново.', 'The verification request expired. Start again.', 'Die Bestätigungsanfrage ist abgelaufen. Beginnen Sie erneut.'],
    passkeySession: ['Аккаунтқа қайта кіріңіз.', 'Войдите в аккаунт снова.', 'Sign in to your account again.', 'Melden Sie sich erneut bei Ihrem Konto an.'],
    passkeyRejected: ['Кілт расталмады. Қайталап көріңіз немесе құпиясөзбен кіріңіз.', 'Ключ не подтверждён. Повторите попытку или войдите с паролем.', 'The passkey could not be verified. Try again or use your password.', 'Der Passkey konnte nicht bestätigt werden. Versuchen Sie es erneut oder verwenden Sie Ihr Passwort.'],
    cancelled: ['Құрылғы растауды аяқтамады.', 'Устройство не завершило подтверждение.', 'Device verification did not complete.', 'Die Gerätebestätigung wurde nicht abgeschlossen.']
};

const passkeyLabel = key => passkeyText[key][ix()];
const supportsPasskeys = () => window.isSecureContext && Boolean(window.PublicKeyCredential && navigator.credentials);

function passkeyError(error) {
    if (error.name === 'NotAllowedError' || error.name === 'AbortError') return passkeyLabel('cancelled');
    return passkeyLabel(Object.hasOwn(passkeyText, error.message) ? error.message : 'passkeyRejected');
}

function decodePasskeyValue(value) {
    return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));
}

function encodePasskeyValue(value) {
    if (value == null) return null;
    const binary = Array.from(new Uint8Array(value), byte => String.fromCharCode(byte)).join('');
    return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function passkeyOptions(options) {
    const decoded = {...options, challenge: decodePasskeyValue(options.challenge)};
    if (options.user) decoded.user = {...options.user, id: decodePasskeyValue(options.user.id)};
    for (const prop of ['excludeCredentials', 'allowCredentials']) {
        if (options[prop]) decoded[prop] = options[prop].map(key => ({...key, id: decodePasskeyValue(key.id)}));
    }
    return decoded;
}

function passkeyCredential(credential, registering) {
    const response = {clientDataJSON: encodePasskeyValue(credential.response.clientDataJSON)};
    const fields = registering ? ['attestationObject'] : ['authenticatorData', 'signature', 'userHandle'];
    for (const field of fields) response[field] = encodePasskeyValue(credential.response[field]);
    return {id: credential.id, type: credential.type, rawId: encodePasskeyValue(credential.rawId), response};
}

function mountPasskeyLogin(form) {
    if (!supportsPasskeys()) return;
    const dialog = form.closest('dialog');
    const area = document.createElement('div');
    area.innerHTML = `<button type="button" class="outline" data-passkey-login>${passkeyLabel('signIn')}</button>
        <p class="muted">${passkeyLabel('method')}</p><p role="status"></p>`;
    form.after(area);
    const button = area.querySelector('button');
    const notice = area.querySelector('[role="status"]');
    button.onclick = async () => {
        button.disabled = true;
        notice.textContent = '';
        const controller = new AbortController();
        const cancel = () => controller.abort();
        dialog.addEventListener('close', cancel, {once:true});
        try {
            const {requestId, publicKey} = await api('passkeys/login/options', {});
            if (!area.isConnected || !dialog.open) return;
            const key = await navigator.credentials.get({publicKey:passkeyOptions(publicKey), signal:controller.signal});
            if (!key || !area.isConnected || !dialog.open) return;
            await api('passkeys/login/verify', {requestId, credential:passkeyCredential(key, false), language:localStorage.lang});
            await refresh();
            if (area.isConnected) dialog.close();
            render();
        } catch (error) {
            notice.textContent = passkeyError(error);
        } finally {
            dialog.removeEventListener('close', cancel);
            button.disabled = false;
        }
    };
}

async function renderPasskeys(panel, message) {
    panel.innerHTML = `<h2>${passkeyLabel('title')}</h2><p>${passkeyLabel('method')}</p><p role="status">${message || ''}</p>`;
    const notice = panel.querySelector('[role="status"]');
    try {
        const {keys} = await api('passkeys/list', {});
        if (!panel.isConnected) return;
        const list = document.createElement('ul');
        const formatter = new Intl.DateTimeFormat(locales[ix()]);
        for (const key of keys) {
            const item = document.createElement('li');
            const row = document.createElement('div');
            row.className = 'row';
            const text = document.createElement('span');
            text.textContent = (key.label || passkeyLabel('title')) + ' · ' + formatter.format(new Date(key.created * 1000));
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'outline';
            remove.textContent = passkeyLabel('remove');
            remove.setAttribute('aria-label', `${passkeyLabel('remove')} ${text.textContent}`);
            remove.onclick = async () => {
                if (!window.confirm(passkeyLabel('confirm'))) return;
                remove.disabled = true;
                try {
                    await api('passkeys/delete', {id:key.id});
                    if (panel.isConnected) await renderPasskeys(panel, passkeyLabel('removed'));
                } catch (error) {
                    notice.textContent = passkeyError(error);
                    remove.disabled = false;
                }
            };
            row.append(text, remove);
            item.append(row);
            list.append(item);
        }
        const empty = document.createElement('p');
        empty.textContent = passkeyLabel('empty');
        notice.before(keys.length ? list : empty);
        if (!supportsPasskeys() || !(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())) {
            notice.textContent = message || passkeyLabel('passkeyUnavailable');
            return;
        }
        if (!panel.isConnected) return;
        const form = document.createElement('form');
        form.innerHTML = `<label for="passkey-label">${passkeyLabel('label')}</label>
            <input id="passkey-label" maxlength="60"><button>${passkeyLabel('add')}</button>`;
        notice.before(form);
        const button = form.querySelector('button');
        form.onsubmit = async event => {
            event.preventDefault();
            button.disabled = true;
            notice.textContent = '';
            const label = form.querySelector('input').value;
            try {
                const {requestId, publicKey} = await api('passkeys/register/options', {});
                if (!panel.isConnected) return;
                const key = await navigator.credentials.create({publicKey:passkeyOptions(publicKey)});
                if (!key || !panel.isConnected) return;
                await api('passkeys/register/verify', {requestId, credential:passkeyCredential(key, true), label});
                if (panel.isConnected) await renderPasskeys(panel, passkeyLabel('added'));
            } catch (error) {
                notice.textContent = passkeyError(error);
            } finally {
                button.disabled = false;
            }
        };
    } catch (error) {
        notice.textContent = passkeyError(error);
    }
}
