const faceText = {
  title: ['Face ID сынағы', 'Тест Face ID', 'Face ID test', 'Face-ID-Test'],
  warning: ['Ерікті localhost сынағы. Liveness/PAD толық тексерілмеген. Нәтиже кіруге әсер етпейді.', 'Добровольный тест на localhost. Liveness/PAD не прошла полную проверку. Результат не влияет на вход.', 'Optional localhost test. Liveness/PAD has not been fully validated. Results do not affect sign-in.', 'Optionaler Test auf localhost. Die Lebenderkennung (PAD) wurde noch nicht vollständig validiert. Die Ergebnisse wirken sich nicht auf die Anmeldung aus.'],
  enroll: ['Face ID қосу', 'Добавить Face ID', 'Set up Face ID', 'Face ID einrichten'],
  compare: ['Бетпен растаңыз', 'Подтвердите по лицу', 'Verify your face', 'Gesicht überprüfen'],
  remove: ['Биометриялық үлгіні өшіру', 'Удалить биометрический шаблон', 'Delete biometric template', 'Biometrische Vorlage löschen'],
  removePrompt: ['Сақталған биометриялық үлгіні өшіресіз бе?', 'Удалить сохранённый биометрический шаблон?', 'Delete the saved biometric template?', 'Gespeicherte biometrische Vorlage löschen?'],
  consent: ['Камера кадрын жергілікті өңдеуге және шифрланған бет үлгісін сақтауға келісемін. Кадр сақталмайды.', 'Я согласен на локальную обработку кадра и хранение зашифрованного шаблона лица. Кадр не сохраняется.', 'I consent to local processing of a camera frame and storage of my encrypted face template. The frame is discarded.', 'Ich stimme der lokalen Verarbeitung eines Kamerabildes und der Speicherung meiner verschlüsselten Gesichtsvorlage zu. Das Bild wird anschließend verworfen.'],
  open: ['Камераны ашу', 'Открыть камеру', 'Open camera', 'Kamera öffnen'],
  confirm: ['Растау', 'Подтвердить', 'Confirm', 'Bestätigen'],
  exit: ['Шығу', 'Закрыть', 'Close', 'Schließen'],
  position: ['Жарық жерде бетіңізді терезенің ортасына туралаңыз.', 'Расположите лицо по центру кадра при хорошем освещении.', 'Center your face in the preview in good lighting.', 'Richten Sie Ihr Gesicht bei guter Beleuchtung mittig in der Vorschau aus.'],
  cameraError: ['Камераны ашу мүмкін болмады. Браузер рұқсаттарын тексеріңіз.', 'Не удалось открыть камеру. Проверьте разрешения браузера.', 'Could not open the camera. Check browser permissions.', 'Die Kamera konnte nicht geöffnet werden. Prüfen Sie die Browserberechtigungen.'],
  oneFace: ['Кадрда бір бет анық көрінуі керек. Камераға жақындаңыз.', 'В кадре должно быть видно одно лицо. Подойдите ближе.', 'One face must be clearly visible. Move closer to the camera.', 'Ein Gesicht muss deutlich sichtbar sein. Gehen Sie näher an die Kamera.'],
  invalidFrame: ['Кадрды өңдеу мүмкін болмады. Қайталап көріңіз.', 'Не удалось обработать кадр. Попробуйте ещё раз.', 'Could not process the frame. Try again.', 'Das Bild konnte nicht verarbeitet werden. Versuchen Sie es erneut.'],
  consentRequired: ['Алдымен келісім беріңіз.', 'Сначала дайте согласие.', 'Provide consent first.', 'Bitte erteilen Sie zuerst Ihre Einwilligung.'],
  enrolled: ['Шифрланған үлгі сақталды.', 'Зашифрованный шаблон сохранён.', 'Encrypted template saved.', 'Die verschlüsselte Vorlage wurde gespeichert.'],
  removed: ['Биометриялық үлгі өшірілді.', 'Биометрический шаблон удалён.', 'Biometric template deleted.', 'Die biometrische Vorlage wurde gelöscht.'],
  matched: ['Бет үлгісі сәйкес келді.', 'Лицо совпало с шаблоном.', 'Face matched the template.', 'Das Gesicht stimmt mit der Vorlage überein.'],
  mismatch: ['Бет үлгісі сәйкес келмеді.', 'Лицо не совпало с шаблоном.', 'Face did not match the template.', 'Das Gesicht stimmt nicht mit der Vorlage überein.'],
  limited: ['Әрекет шегіне жеттіңіз. Бір минуттан кейін қайталаңыз.', 'Достигнут лимит попыток. Повторите через минуту.', 'Attempt limit reached. Try again in one minute.', 'Die maximale Anzahl an Versuchen wurde erreicht. Versuchen Sie es in einer Minute erneut.'],
  busy: ['Өңдеу жүріп жатыр. Сәлден кейін қайталаңыз.', 'Идёт обработка. Повторите чуть позже.', 'Processing is busy. Try again shortly.', 'Die Verarbeitung ist ausgelastet. Versuchen Sie es gleich erneut.'],
  alreadyEnrolled: ['Үлгі сақталып қойған. Жаңасын қосу үшін оны өшіріңіз.', 'Шаблон уже сохранён. Удалите его перед повторной записью.', 'A template already exists. Delete it before enrolling again.', 'Es gibt bereits eine Vorlage. Löschen Sie sie vor einer erneuten Einrichtung.'],
  notEnrolled: ['Алдымен бет үлгісін тіркеңіз.', 'Сначала зарегистрируйте лицо.', 'Enroll a face template first.', 'Richten Sie zuerst eine Gesichtsvorlage ein.'],
  templateError: ['Үлгіні оқу мүмкін болмады. Оны өшіріп, қайта тіркеңіз.', 'Не удалось прочитать шаблон. Удалите его и зарегистрируйтесь снова.', 'Could not read the template. Delete it and enroll again.', 'Die Vorlage konnte nicht gelesen werden. Löschen Sie sie und richten Sie Face ID erneut ein.'],
  unavailable: ['Сынақ қолжетімсіз.', 'Тест недоступен.', 'Test unavailable.', 'Test nicht verfügbar.'],
  loading: ['Сынақ күйі тексеріліп жатыр…', 'Проверяется состояние теста…', 'Checking Face ID test status…', 'Status des Face-ID-Tests wird geprüft …'],
  disabled: ['Сынақ серверде қосылмаған. CAMPUS_FACE_TEST мәнін тексеріп, серверді қайта іске қосыңыз.', 'Тест на сервере выключен. Проверьте CAMPUS_FACE_TEST и перезапустите сервер.', 'The server test is disabled. Check CAMPUS_FACE_TEST and restart the server.', 'Der Test ist auf dem Server deaktiviert. Prüfen Sie CAMPUS_FACE_TEST und starten Sie den Server neu.'],
  session: ['Сессия аяқталды. Аккаунтқа қайта кіріңіз.', 'Сессия завершена. Войдите снова.', 'Your session expired. Sign in again.', 'Ihre Sitzung ist abgelaufen. Melden Sie sich erneut an.'],
  statusError: ['Сынақ күйі алынбады. Қайталап көріңіз.', 'Не удалось получить состояние теста. Повторите попытку.', 'Could not load the test status. Try again.', 'Der Teststatus konnte nicht geladen werden. Versuchen Sie es erneut.'],
  retry: ['Қайта тексеру', 'Проверить снова', 'Check again', 'Erneut prüfen'],
  demoLogin: ['Камералық Face ID демосы', 'Камерное демо Face ID', 'Face ID camera demo', 'Face-ID-Kamerademo'],
  demoNote: ['Localhost демосы. Email мен құпиясөз үлгіні таңдауға қажет. Сынақ кіру сессиясын ашпайды.', 'Демо на localhost. Email и пароль нужны для выбора шаблона. Тест не открывает сеанс входа.', 'Localhost demo. Email and password select the enrolled template. The demo creates no sign-in session.', 'Demo auf localhost. E-Mail-Adresse und Passwort dienen zur Auswahl der gespeicherten Vorlage. Die Demo meldet Sie nicht an.'],
  demoCredentials: ['Email немесе құпиясөз дұрыс емес.', 'Неверный email или пароль.', 'Email or password is incorrect.', 'E-Mail-Adresse oder Passwort ist falsch.'],
  challengeExpired: ['Сынақ уақыты аяқталды. Терезені жауып, жаңадан бастаңыз.', 'Время теста истекло. Закройте окно и начните снова.', 'The test timed out. Close this window and start again.', 'Die Zeit für den Test ist abgelaufen. Schließen Sie dieses Fenster und beginnen Sie erneut.'],
  center: ['Камераға тура қарап, көзіңізді ашық ұстаңыз.', 'Смотрите прямо в камеру и держите глаза открытыми.', 'Look straight at the camera with your eyes open.', 'Schauen Sie mit offenen Augen direkt in die Kamera.'],
  closeEyes: ['Екі көзіңізді қысқа уақытқа жұмыңыз.', 'Ненадолго закройте оба глаза.', 'Briefly close both eyes.', 'Schließen Sie kurz beide Augen.'],
  openEyes: ['Көзіңізді қайта ашыңыз.', 'Снова откройте глаза.', 'Open your eyes again.', 'Öffnen Sie die Augen wieder.'],
  turnLeft: ['Басыңызды камера көрінісінің сол жағына қарай бұрыңыз.', 'Поверните голову влево на изображении камеры.', 'Turn your head toward the left of the preview.', 'Drehen Sie den Kopf zur linken Seite der Vorschau.'],
  turnRight: ['Басыңызды камера көрінісінің оң жағына қарай бұрыңыз.', 'Поверните голову вправо на изображении камеры.', 'Turn your head toward the right of the preview.', 'Drehen Sie den Kopf zur rechten Seite der Vorschau.'],
  demoPassed: ['Қимыл тапсырмасы орындалды, бет үлгісі сәйкес келді. Кіру сессиясы ашылған жоқ.', 'Задание выполнено, лицо совпало с шаблоном. Сеанс входа не открыт.', 'The motion challenge and face comparison passed. No sign-in session was created.', 'Die Bewegungsprüfung und der Gesichtsvergleich waren erfolgreich. Es wurde keine Anmeldesitzung erstellt.'],
};
const faceLabel = key => (faceText[key] || faceText.unavailable)[ix()] || faceText.unavailable[0];

async function faceRequest(action, options) {
  const response = await fetch('/api/face-test/' + action, {...options, cache: 'no-store'});
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(result.error || 'unavailable'), {status: response.status});
  return result;
}

async function mountFaceLogin(form) {
  if (!form || !['localhost', '127.0.0.1'].includes(location.hostname.toLowerCase())) return;
  try {
    if (!(await faceRequest('demo/status')).available || !form.isConnected) return;
  } catch {
    return;
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'outline face-test-login';
  button.textContent = faceLabel('demoLogin');
  const note = document.createElement('p');
  note.className = 'muted';
  note.textContent = faceLabel('demoNote');
  form.append(button, note);
  button.onclick = async () => {
    if (!form.reportValidity()) return;
    const errorMessage = form.parentElement.querySelector('#autherror');
    const credentials = new FormData(form);
    errorMessage.textContent = '';
    button.disabled = true;
    try {
      const demo = await faceRequest('demo/start', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email: credentials.get('email'), password: credentials.get('password')}),
      });
      if (form.isConnected && form.closest('dialog')?.open) openFaceTest(null, false, demo);
    } catch (error) {
      errorMessage.textContent = faceLabel(error.message);
    } finally {
      button.disabled = false;
    }
  };
}

async function renderFaceTest(panel, notice) {
  if (!panel || !['localhost', '127.0.0.1'].includes(location.hostname.toLowerCase())) return;
  panel.hidden = false;
  const heading = `<h2><span aria-hidden="true" class="face-test-icon">☻</span> ${faceLabel('title')}</h2>`;
  panel.innerHTML = `${heading}<p role="status">${faceLabel('loading')}</p>`;
  let status;
  try {
    status = await faceRequest('status');
    if (typeof status.enrolled !== 'boolean') throw new Error('statusError');
  } catch (error) {
    if (!panel.isConnected) return;
    const message = error.status === 401 ? 'session' : error.status === 404 ? 'disabled' : 'statusError';
    panel.innerHTML = `${heading}<p role="status">${faceLabel(message)}</p>
      <button type="button" class="outline" data-face-retry>${faceLabel('retry')}</button>`;
    panel.querySelector('[data-face-retry]').onclick = () => renderFaceTest(panel);
    return;
  }
  if (!panel.isConnected) return;
  panel.innerHTML = `${heading}
    <p>${faceLabel('warning')}</p>
    <div class="row"><button type="button" data-face-open>${faceLabel(status.enrolled ? 'compare' : 'enroll')}</button>
    ${status.enrolled ? `<button type="button" class="outline" data-face-delete>${faceLabel('remove')}</button>` : ''}</div>
    <p data-face-message role="status"></p>`;
  const message = panel.querySelector('[data-face-message]');
  if (notice) message.textContent = faceLabel(notice);
  panel.querySelector('[data-face-open]').onclick = () => openFaceTest(panel, !status.enrolled);
  const remove = panel.querySelector('[data-face-delete]');
  if (remove) remove.onclick = async () => {
    if (!window.confirm(faceLabel('removePrompt'))) return;
    remove.disabled = true;
    try {
      await faceRequest('delete', {method: 'POST'});
      await renderFaceTest(panel, 'removed');
    } catch (error) {
      message.textContent = faceLabel(error.message);
      remove.disabled = false;
    }
  };
}

function openFaceTest(panel, enrolling, demo) {
  const dialog = document.createElement('dialog');
  dialog.className = 'face-test-dialog';
  dialog.setAttribute('aria-labelledby', 'face-test-title');
  dialog.innerHTML = `<h2 id="face-test-title">${faceLabel(demo ? 'demoLogin' : enrolling ? 'enroll' : 'compare')}</h2>
    <p>${faceLabel('warning')}</p>
    ${demo ? `<p>${faceLabel('demoNote')}</p>` : ''}
    ${enrolling ? `<label class="face-test-consent"><input type="checkbox"> ${faceLabel('consent')}</label>` : ''}
    <video autoplay muted playsinline hidden></video>
    <p data-status role="status"></p>
    <div class="row"><button type="button" data-start>${faceLabel('open')}</button>
    <button type="button" data-capture hidden>${faceLabel('confirm')}</button>
    <button type="button" class="outline" data-exit>${faceLabel('exit')}</button></div>`;
  document.body.append(dialog);
  const video = dialog.querySelector('video');
  const consent = dialog.querySelector('input');
  const start = dialog.querySelector('[data-start]');
  const capture = dialog.querySelector('[data-capture]');
  const notice = dialog.querySelector('[data-status]');
  let stream;
  const request = new AbortController();
  const closeOnNavigation = () => dialog.close();
  const stopCamera = () => {
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    video.srcObject = null;
  };
  start.disabled = enrolling;
  if (consent) consent.onchange = () => { start.disabled = !consent.checked; };
  dialog.querySelector('[data-exit]').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    request.abort();
    stopCamera();
    window.removeEventListener('hashchange', closeOnNavigation);
    window.removeEventListener('pagehide', closeOnNavigation);
    dialog.remove();
  }, {once: true});
  window.addEventListener('hashchange', closeOnNavigation);
  window.addEventListener('pagehide', closeOnNavigation);
  start.onclick = async () => {
    start.disabled = true;
    if (consent) consent.disabled = true;
    try {
      const camera = await navigator.mediaDevices.getUserMedia({
        audio: false, video: {facingMode: 'user', width: {ideal: 640}, height: {ideal: 480}},
      });
      if (!dialog.open) {
        camera.getTracks().forEach(track => track.stop());
        return;
      }
      stream = camera;
      video.srcObject = stream;
      video.hidden = false;
      await video.play();
      start.hidden = true;
      capture.hidden = false;
      notice.textContent = faceLabel('position');
    } catch {
      stopCamera();
      video.hidden = true;
      notice.textContent = faceLabel('cameraError');
      start.disabled = false;
      if (consent) consent.disabled = false;
    }
  };
  const cameraCanvas = document.createElement('canvas');
  async function captureFrame() {
    if (!video.videoWidth || !video.videoHeight) throw new Error('invalidFrame');
    const scale = Math.min(1, (demo ? 640 : 800) / Math.max(video.videoWidth, video.videoHeight));
    cameraCanvas.width = Math.round(video.videoWidth * scale);
    cameraCanvas.height = Math.round(video.videoHeight * scale);
    cameraCanvas.getContext('2d').drawImage(video, 0, 0, cameraCanvas.width, cameraCanvas.height);
    const frame = await new Promise(resolve => cameraCanvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!frame) throw new Error('invalidFrame');
    return frame;
  }
  async function runMotion() {
    notice.textContent = faceLabel(demo.prompt);
    while (!request.signal.aborted) {
      const frame = await captureFrame();
      const result = await faceRequest('demo/frame', {
        method: 'POST', body: frame, signal: request.signal,
        headers: {'X-Face-Challenge': demo.challenge},
      });
      if (typeof result.matched === 'boolean') {
        notice.textContent = faceLabel(result.matched ? 'demoPassed' : 'mismatch');
        return;
      }
      const prompt = faceLabel(result.prompt);
      if (notice.textContent !== prompt) notice.textContent = prompt;
      await new Promise(resolve => setTimeout(resolve, 145));
    }
  }
  capture.onclick = async () => {
    capture.disabled = true;
    try {
      if (demo) return await runMotion();
      const frame = await captureFrame();
      const result = await faceRequest(enrolling ? 'enroll' : 'compare', {
        method: 'POST', body: frame, signal: request.signal,
        headers: enrolling ? {'X-Face-Consent': 'yes'} : {},
      });
      if (enrolling) {
        dialog.close();
        await renderFaceTest(panel, 'enrolled');
      } else {
        notice.textContent = faceLabel(result.matched ? 'matched' : 'mismatch');
      }
    } catch (error) {
      if (dialog.open) notice.textContent = faceLabel(error.message);
    } finally {
      if (demo) {
        stopCamera();
        video.hidden = true;
        capture.hidden = true;
      } else {
        capture.disabled = false;
      }
    }
  };
  dialog.showModal();
  if (!enrolling) start.click();
}
