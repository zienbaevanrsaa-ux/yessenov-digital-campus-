const words={brand:['Кампус бағдары','Навигатор кампуса','Campus guide'],home:['Басты бет','Главная','Home'],map:['Кампус картасы','Карта кампуса','Campus map'],events:['Іс-шаралар','Мероприятия','Events'],news:['Жаңалықтар','Новости','News'],favorites:['Таңдаулылар','Избранное','Favorites'],feedback:['Кері байланыс','Обратная связь','Feedback'],profile:['Жеке кабинет','Личный кабинет','Profile'],login:['Кіру','Войти','Sign in'],register:['Тіркелу','Регистрация','Sign up'],hero:['Университет өмірі — бір кеңістікте.','Университетская жизнь — в едином пространстве.','University life — all in one place.'],intro:['Кампус кеңістігінде еркін бағдарланыңыз, маңызды іс-шараларға қатысыңыз және университеттің соңғы жаңалықтарынан хабардар болыңыз.','Свободно ориентируйтесь в кампусе, участвуйте в важных мероприятиях и будьте в курсе последних новостей университета.','Navigate the campus with ease, take part in important events, and stay up to date with the latest university news.'],openmap:['Кампус картасын ашу','Открыть карту кампуса','Open campus map'],all:['Барлық 6 локация','Все 6 локаций','All 6 locations'],direction:['Бағыт алу','Маршрут','Directions'],search:['Ғимаратты іздеу','Поиск здания','Search buildings'],join:['Іс-шараға тіркелу','Записаться','Register for event'],cancel:['Тіркелуден бас тарту','Отменить запись','Cancel registration'],empty:['Ақпарат жоқ','Нет данных','No entries'],send:['Жіберу','Отправить','Send'],logout:['Шығу','Выйти','Sign out'],name:['Аты-жөні','Имя','Name'],password:['Құпиясөз','Пароль','Password'],welcome:['Қош келдіңіз!','Добро пожаловать!','Welcome!'],disclaimer:['Студенттік жоба · Ресми университет жүйесі емес','Студенческий проект · Не официальная система','Student project · Not an official university system'],received:['Қабылданды','Принято','Received'],review:['Қаралуда','На рассмотрении','In review'],resolved:['Шешілді','Решено','Resolved'],tracking:['Менің өтініштерім','Мои обращения','My requests'],myevents:['Менің іс-шараларым','Мои мероприятия','My events'],unavailable:['Сервис әлі бапталмаған','Сервис пока не настроен','Service not configured'],access:['Қолжетімділік','Доступность','Accessibility']};
Object.assign(words, {
    feedbackFailed: ['Өтінішті жіберу мүмкін болмады. Қайталап көріңіз.', 'Не удалось отправить обращение. Попробуйте снова.', 'Could not submit your request. Try again.']
});
let languageSave=Promise.resolve();
let lang=(['KAZ','RUS','ENG'].includes(localStorage.lang)?localStorage.lang:'KAZ'),user=null,state={items:[],feedback:[]},map,selected=0,day=10,month=11,year=2026,mode='month';const ix=()=>['KAZ','RUS','ENG'].indexOf(lang);const t=k=>words[k]?.[ix()]||k;const tr=(a,b,c)=>[a,b,c][ix()];const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const $=s=>document.querySelector(s);const main=$('#main');const names=[['Бас корпус','Главный корпус','Main building'],['№4 жатақхана','Общежитие №4','Dormitory 4'],['№3 жатақхана','Общежитие №3','Dormitory 3'],['Студенттік спорт кешені','Студенческий спорткомплекс','Student sports complex'],['Yessenov Technopark','Yessenov Technopark','Yessenov Technopark'],['Қызмет көрсету орталығы','Центр обслуживания','Service center']];const pn=i=>names[i][ix()];let events=[],maptilerKey='';
async function api(path,data){let r=await fetch('/api/'+path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});let j=await r.json();if(!r.ok)throw Error(j.error);return j}async function refresh(){user=(await api('me')).user;
if(user){
    state=await api('state');
    if(!['KAZ','RUS','ENG'].includes(localStorage.lang))lang=state.language;
}
else{state={items:[],feedback:[]}}}const has=(k,v)=>state.items.some(x=>x.kind===k&&x.val===String(v));async function toggle(k,v){if(!user)return auth();await api('item',{kind:k,val:String(v),on:!has(k,v)});await refresh();if(k==='favorite'&&location.hash==='#map'){selectPlace(selected,false);return}render()}
function nav(){document.documentElement.lang=['kk','ru','en'][ix()];document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));$('#nav').innerHTML=['home','map','events','news','feedback'].map(k=>`<a href="#${k}">${t(k)}</a>`).join('');$('#account').textContent=user?t('profile'):t('login');$('#account').onclick=()=>user?location.hash='profile':auth();$('#lang').value=lang}$('#lang').onchange=e=>{lang=e.target.value;localStorage.lang=lang;render();
if(user){
    const language=lang;
    languageSave=languageSave.then(()=>api('language',{language})).catch(()=>{});
}};function cardPlace(i){return `<article class="card"><img src="${places[i].photo}" alt="${pn(i)}"><h3>${pn(i)}</h3><p>Yessenov University · Aktau</p><div class="row"><button onclick="selected=${i};location.hash='map'">${t('map')}</button><button class="outline" onclick="toggle('favorite',${i})">${has('favorite',i)?'♥':'♡'}</button></div></article>`}function render(){if(map){map.remove();map=null}nav();let page=location.hash.slice(1)||'home';if(page==='home')main.innerHTML=`<section class="hero"><div><div class="eyebrow">YESSENOV UNIVERSITY · DIGITAL CAMPUS</div><h1>${t('hero')}</h1><p>${t('intro')}</p><a class="btn" href="#map">▧ ${t('openmap')}</a></div><img src="${places[0].photo}" alt="${pn(0)}"></section><div class="grid">${['events','news','favorites','feedback'].map((k,i)=>`<a class="card quick" href="#${k}"><span>${['▦','▤','♡','◉'][i]}</span>${t(k)}</a>`).join('')}</div>`;else if(page==='map')renderMap();else if(page==='events')renderEvents();else if(page==='favorites')main.innerHTML=`<h1>${t('favorites')}</h1><div class="grid">${places.map((p,i)=>has('favorite',i)?cardPlace(i):'').join('')||t('empty')}</div>`;else if(page==='news')renderNews();else if(page==='feedback')renderFeedback();else if(page==='profile')renderProfile();else if(page==='admin')renderAdmin();else location.hash='home'}
function directionsUrl({lat,lon}){return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`}
function selectPlace(i,move=true){selected=i;let p=places[i];$('#mapcard').innerHTML=`<img src="${p.photo}" alt="${pn(i)}"><div><strong>${pn(i)}</strong><br><small>Yessenov University · Aktau</small></div><button class="outline" onclick="toggle('favorite',${i})">${has('favorite',i)?'♥':'♡'}</button><a class="btn" aria-label="${t('direction')}" target="_blank" rel="noopener" href="${directionsUrl(p)}">→</a>`;document.querySelectorAll('.choices button').forEach((b,j)=>b.classList.toggle('active',i===j));if(map&&move)map.panTo([p.lat,p.lon])}function renderMap(){main.innerHTML=`<h1>${t('map')}</h1><input id="search" placeholder="${t('search')}"><p id="mapstatus" class="muted"></p><div class="mapwrap"><div id="map"></div><div id="mapcard" class="mapcard"></div></div><div class="choices">${places.map((p,i)=>`<button onclick="selectPlace(${i})">${pn(i)}</button>`).join('')}</div><button id="all">${t('all')}</button><div class="grid" id="places" style="margin-top:20px">${places.map((p,i)=>cardPlace(i)).join('')}</div>`;selectPlace(selected,false);$('#search').oninput=e=>{$('#places').innerHTML=places.map((p,i)=>pn(i).toLowerCase().includes(e.target.value.toLowerCase())?cardPlace(i):'').join('')};if(!window.L){$('#mapstatus').textContent=t('unavailable');return}map=L.map('map');const tileUnavailable=()=>{$('#mapstatus').textContent=tr('????? ?????? ??????????. ????? ??? ????????? ??????????.','???? ????? ?? ??????????. ??????? ????????.','Map tiles unavailable. Directions remain available.')};if(maptilerKey){let tiles=L.tileLayer(`https://api.maptiler.com/maps/streets-v4/256/{z}/{x}/{y}.png?key=${encodeURIComponent(maptilerKey)}`,{attribution:'? OpenStreetMap contributors ? MapTiler',crossOrigin:true,maxZoom:20});tiles.on('tileerror',tileUnavailable);tiles.addTo(map)}else tileUnavailable();places.forEach((p,i)=>L.marker([p.lat,p.lon],{icon:L.divIcon({className:'pin',html:String(i+1),iconSize:[36,36]})}).addTo(map).bindTooltip(pn(i)).on('click',()=>selectPlace(i)));let fit=()=>map.fitBounds(places.map(p=>[p.lat,p.lon]),{paddingTopLeft:[35,35],paddingBottomRight:[35,145]});$('#all').onclick=fit;fit()}
const calendarMonths = [
    ['Қаңтар','Ақпан','Наурыз','Сәуір','Мамыр','Маусым','Шілде','Тамыз','Қыркүйек','Қазан','Қараша','Желтоқсан'],
    ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'],
    ['January','February','March','April','May','June','July','August','September','October','November','December']
];
let focusedEventId = null;

function calendarDateKey(date) {
    return [date.getFullYear(), date.getMonth()+1, date.getDate()]
        .map((value, index) => String(value).padStart(index === 0 ? 4 : 2, '0')).join('-');
}
function displayEventDate(key) {
    return key.split('-').reverse().join('.');
}
function eventsOn(key) {
    return events.filter(event => event.starts.slice(0, 10) === key);
}
function eventCard(event, current = false) {
    return `<article class="card" data-event-id="${event.id}"${current ? ' aria-current="true"' : ''}>
        <div class="eyebrow">${displayEventDate(event.starts.slice(0, 10))} · ${esc(event.time)}</div>
        <h3>${esc(event.n[ix()])}</h3><p>⌖ ${esc(event.p)}</p>
        <button onclick="toggle('event',${event.id})">${has('event',event.id)?t('cancel'):t('join')}</button>
    </article>`;
}
function renderEvents() {
    const selectedDate = new Date(year, month, day);
    const selectedKey = calendarDateKey(selectedDate);
    const offset = (new Date(year, month, 1).getDay()+6)%7;
    const monday = day - (selectedDate.getDay()+6)%7;
    const dates = mode === 'day' ? [selectedDate] : mode === 'week'
        ? Array.from({length:7}, (_, i) => new Date(year, month, monday+i))
        : Array.from({length:new Date(year, month+1, 0).getDate()}, (_, i) => new Date(year, month, i+1));
    const modeLabels = [tr('Ай','Месяц','Month'), tr('Апта','Неделя','Week'), tr('Күн','День','Day')];
    main.innerHTML = `<h1>${t('events')}</h1><div class="card"><div class="row">
        <button onclick="shift(-1)">‹</button><h3>${calendarMonths[ix()][month]} ${year}</h3><button onclick="shift(1)">›</button>
        ${['month','week','day'].map((value, i) => `<button class="${mode===value?'active':'outline'}" onclick="mode='${value}';renderEvents()">${modeLabels[i]}</button>`).join('')}
        </div><div class="calendar">${mode==='month'?'<span></span>'.repeat(offset):''}
        ${dates.map(date => {
            const key = calendarDateKey(date);
            return `<button class="${key===selectedKey?'active':''} ${eventsOn(key).length?'eventday':''}" aria-label="${displayEventDate(key)}" onclick="pickCalendarDate(${date.getFullYear()},${date.getMonth()},${date.getDate()})">${date.getDate()}</button>`;
        }).join('')}</div></div>
        <h2>${displayEventDate(selectedKey)}</h2><div class="grid">${eventsOn(selectedKey).map(event => eventCard(event, event.id === focusedEventId)).join('')||t('empty')}</div>`;
}
function pickCalendarDate(nextYear, nextMonth, nextDay) {
    if (year !== nextYear || month !== nextMonth || day !== nextDay) focusedEventId = null;
    year = nextYear;
    month = nextMonth;
    day = nextDay;
    renderEvents();
}
function shift(n) {
    const nextDate = mode === 'month' ? new Date(year, month+n, 1)
        : new Date(year, month, day+n*(mode==='week'?7:1));
    pickCalendarDate(nextDate.getFullYear(), nextDate.getMonth(), nextDate.getDate());
}
const campusNews=[
    {date:'02.12.2026',title:'«Заң және тәртіп – жастар жауапкершілігінің негізі»',url:'https://tolqyn.yu.edu.kz/2026/12/02/zan-zhane-tartip-sheteldik-studenttermen-kezdesu/'},
    {date:'30.11.2026',title:'Qazpatent Navigator',url:'https://tolqyn.yu.edu.kz/2026/11/30/yessenov-university-de-qazpatent-navigator-ghylymi-seminary-otti/'},
    {date:'27.11.2026',title:'«Өнермен өрілген өмір»',url:'https://tolqyn.yu.edu.kz/2026/11/27/yessenov-university-de-mangghystau-oblystyq-muzykalyq-drama/'}
];
function renderNews(){main.innerHTML=`<h1>${t('news')}</h1><div class="grid">${campusNews.map(n=>`<article class="card"><div class="eyebrow">${esc(n.date)}</div><h3>${esc(n.title)}</h3><a href="${esc(n.url)}" target="_blank" rel="noopener">Tolqyn ↗</a></article>`).join('')}</div>`}
function tracking(){return state.feedback.map(f=>`<article class="card"><b>#${f.id} · ${esc(f.kind)}</b><p>${esc(f.message)}</p><strong>${t(f.status)}</strong><p>${esc(f.reply)}</p><small>${esc(f.created)}</small></article>`).join('')||t('empty')}function renderFeedback(){main.innerHTML=`<h1>${t('feedback')}</h1><form class="card" id="feedbackform"><label>${tr('Түрі','Тип','Type')}</label><select name="kind">${[tr('Ұсыныс','Предложение','Suggestion'),tr('Шағым','Жалоба','Complaint'),tr('Сұрақ','Вопрос','Question'),tr('Пікір','Отзыв','Comment')].map(x=>`<option>${x}</option>`)}</select><label>${tr('Хабарлама','Сообщение','Message')}</label><textarea name="message" required maxlength="4000" rows="5"></textarea><button>${t('send')}</button><p id="feedbackstatus"></p></form><h2>${t('tracking')}</h2><div class="grid">${tracking()}</div>`;const form=$('#feedbackform');
let pendingRequest;
form.onsubmit=async e=>{
    e.preventDefault();
    if(!user)return auth();
    const button=form.querySelector('button');
    if(button.disabled)return;
    const fields=Object.fromEntries(new FormData(form));
    const signature=JSON.stringify([user.id,fields.kind,fields.message]);
    if(pendingRequest?.signature!==signature){
        const requestKey=Array.from(crypto.getRandomValues(new Uint8Array(16)), byte=>byte.toString(16).padStart(2,'0')).join('');
        pendingRequest={signature,requestKey};
    }
    const request={...fields,requestKey:pendingRequest.requestKey};
    const status=form.querySelector('#feedbackstatus');
    button.disabled=true;
    try{
        await api('feedback',request);
        await refresh();
        if(form.isConnected){
            renderFeedback();
            $('#feedbackstatus').textContent=t('received');
        }
    }catch{
        status.textContent=t('feedbackFailed');
    }finally{
        button.disabled=false;
    }
};
}
function renderProfile(){if(!user){main.innerHTML=`<div id="google-profile"></div><button onclick="auth()">${t('login')}</button>`;renderGoogleProfile($('#google-profile'));return}main.innerHTML=`<h1>${t('profile')}</h1><div class="card"><h2>${esc(user.name)}</h2><p>${esc(user.email)}</p><button onclick="logout()">${t('logout')}</button> ${user.role==='admin'?'<a class="btn" href="#admin">Admin</a>':''}<div id="google-profile"></div></div><section id="passkey-panel" class="card"></section><section id="face-test-panel" class="card face-test-panel" hidden></section><h2>${t('myevents')}</h2><div class="grid">${events.filter(e=>has('event',e.id)).map(e=>eventCard(e)).join('')||t('empty')}</div><h2>${t('favorites')}</h2><div class="grid">${places.map((p,i)=>has('favorite',i)?cardPlace(i):'').join('')||t('empty')}</div><h2>${t('tracking')}</h2>${tracking()}<h2>${t('access')}</h2><div class="card"><button onclick="contrast()">◐ Contrast</button> <button onclick="fontSize()">A+</button></div>`;renderGoogleProfile($('#google-profile'));renderPasskeys($('#passkey-panel'));mountProfileFaceTest()}
function mountProfileFaceTest(){
  const panel = $('#face-test-panel');
  if (!['localhost', '127.0.0.1'].includes(location.hostname.toLowerCase())) return;
  if (typeof renderFaceTest === 'function') {
    renderFaceTest(panel);
    return;
  }
  panel.hidden = false;
  panel.setAttribute('role', 'status');
  panel.textContent = tr(
    'Face ID файлы жүктелмеді. Бетті қайта жүктеңіз.',
    'Face ID: модуль не загрузился. Обновите страницу.',
    'The Face ID module did not load. Reload this page.'
  );
}
async function logout(){await api('logout',{});await refresh();location.hash='home';render()}function contrast(){document.body.classList.toggle('contrast');localStorage.contrast=document.body.classList.contains('contrast')?'1':'0'}function fontSize(){let n=document.body.style.fontSize==='20px'?'16px':'20px';document.body.style.fontSize=n;localStorage.font=n}
const google='<svg width="24" height="24" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9L31 34c-1.8 1.2-4.2 2-7 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8z"/><path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3l5.8-5.8A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12z"/></svg>';function modal(html){let d=$('#modal');d.innerHTML='<button class="outline close" onclick="document.querySelector(\'#modal\').close()">×</button>'+html;if(!d.open)d.showModal()}function auth(reg=false){modal(`<h2>${t('welcome')}</h2><p>YESSENOV UNIVERSITY · DIGITAL CAMPUS</p><form id="authform">${reg?`<label>${t('name')}</label><input name="name" required>`:''}<label>Email</label><input name="email" type="email" required><label>${t('password')}</label><input name="password" id="pw" type="password" minlength="8" required><label><input type="checkbox" style="width:auto" onchange="document.querySelector('#pw').type=this.checked?'text':'password'"> ${tr('Құпиясөзді көрсету','Показать пароль','Show password')}</label><button style="width:100%">${t(reg?'register':'login')}</button></form><p id="autherror" class="error"></p><button class="outline" style="width:100%;display:flex;justify-content:center;align-items:center;gap:12px;background:white;color:#333" onclick="startGoogle(this, document.querySelector('#autherror'), 'login')">${google} ${tr('Google арқылы кіру','Войти через Google','Sign in with Google')}</button><p><button class="outline" onclick="auth(${!reg})">${t(reg?'login':'register')}</button></p>`);if(!reg){mountPasskeyLogin($('#authform'));if(typeof mountFaceLogin==='function')mountFaceLogin($('#authform'))}$('#authform').onsubmit=async e=>{e.preventDefault();try{await api(reg?'register':'login',{...Object.fromEntries(new FormData(e.target)),language:reg||localStorage.lang?lang:undefined});await refresh();$('#modal').close();render()}catch(e){$('#autherror').textContent=e.message}}}async function renderAdmin(){if(user?.role!=='admin'){main.textContent=t('unavailable');return}let a=await api('admin');main.innerHTML=`<h1>Admin Dashboard</h1><h2>${t('tracking')}</h2>${a.feedback.map(f=>`<form class="card" onsubmit="adminSave(event,${f.id})"><b>#${f.id} · ${esc(f.email)}</b><p>${esc(f.message)}</p><select name="status">${['received','review','resolved'].map(s=>`<option value="${s}" ${f.status===s?'selected':''}>${t(s)}</option>`).join('')}</select><textarea name="reply">${esc(f.reply)}</textarea><button>${t('send')}</button></form>`).join('')||t('empty')}<h2>${t('myevents')}</h2>${a.registrations.map(r=>`<p>${esc(r.email)} · ${esc(events.find(e=>e.id===Number(r.val))?.n[ix()]||r.val)}</p>`).join('')}`}async function adminSave(e,id){e.preventDefault();await api('admin',{id,...Object.fromEntries(new FormData(e.target))});renderAdmin()}
function openCampusPage(page, focus) {
    if (location.hash === '#'+page) {
        render();
        focus();
        return;
    }
    window.addEventListener('hashchange', focus, {once:true});
    location.hash=page;
}
createCampusAssistant({
    dialog:$('#campus-assistant'), launcher:$('#bot'), places, names, getEvents:()=>events,
    news:campusNews, getLanguage:ix, directionsUrl,
    openMap(index) {
        selected=index;
        openCampusPage('map',()=>selectPlace(index));
    },
    openEvent(event) {
        const [eventYear,eventMonth,eventDay]=event.starts.slice(0,10).split('-').map(Number);
        year=eventYear;
        month=eventMonth-1;
        day=eventDay;
        mode='day';
        focusedEventId=event.id;
        openCampusPage('events',()=>document.querySelector(`[data-event-id="${event.id}"] button`)?.focus());
    }
});
window.addEventListener('hashchange',render);if(localStorage.contrast==='1')document.body.classList.add('contrast');document.body.style.fontSize=localStorage.font||'';Promise.allSettled([refresh(),api('events').then(data=>{events=data.events}),api('public-config').then(data=>{maptilerKey=data.maptilerKey||''})]).then(render);if('serviceWorker'in navigator)navigator.serviceWorker.register('/service-worker.js').catch(()=>{});
