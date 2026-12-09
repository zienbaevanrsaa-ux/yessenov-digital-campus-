'use strict';

function createCampusAssistant({dialog, launcher, places, names, getEvents, news, newsTitle, getLanguage, openMap, openEvent, directionsUrl}) {
    const labels = {
        campus: ['Кампус ғимараттары', 'Здания кампуса', 'Campus buildings', 'Campusgebäude'],
        events: ['Іс-шаралар', 'Мероприятия', 'Events', 'Veranstaltungen'],
        news: ['Жаңалықтар', 'Новости', 'News', 'Aktuelles'],
        gpa: ['GPA есептеу', 'Рассчитать GPA', 'Calculate GPA', 'GPA berechnen'],
        grants: ['Гранттар', 'Гранты', 'Grants', 'Stipendien'],
        documents: ['Оқуға түсу құжаттары', 'Документы для поступления', 'Admission documents', 'Bewerbungsunterlagen'],
        study: ['Оқу бағдарламалары', 'Программы обучения', 'Study programs', 'Studiengänge'],
        map: ['Картадан көрсету', 'Показать на карте', 'Show on map', 'Auf der Karte anzeigen'],
        route: ['Маршрут құру', 'Построить маршрут', 'Get directions', 'Route anzeigen'],
        signup: ['Тіркелу бетіне өту', 'Перейти к регистрации', 'Go to registration', 'Zur Anmeldung'],
        source: ['Ресми дереккөз', 'Официальный источник', 'Official source', 'Offizielle Quelle'],
        welcome: ['Кампус, іс-шаралар, жаңалықтар және оқу туралы сұраңыз.', 'Спросите о кампусе, мероприятиях, новостях или учёбе.', 'Ask about campus, events, news, or studying.', 'Stellen Sie Fragen zum Campus, zu Veranstaltungen, Neuigkeiten oder zum Studium.'],
        local: ['Жергілікті анықтамалық', 'Локальный справочник', 'Local campus guide', 'Campus-Auskunft'],
        clear: ['Тазалау', 'Очистить', 'Clear chat', 'Chat leeren'],
        close: ['Жабу', 'Закрыть', 'Close', 'Schließen'],
        send: ['Жіберу', 'Отправить', 'Send', 'Senden'],
        prompt: ['Сұрағыңызды жазыңыз', 'Напишите вопрос', 'Type your question', 'Geben Sie Ihre Frage ein'],
        unknown: ['Бұл сұраққа расталған жауап табылмады. Сұрақты нақтылап көріңіз.', 'Подтверждённого ответа на этот вопрос нет. Попробуйте уточнить запрос.', 'I could not find a verified answer. Try being more specific.', 'Ich konnte keine bestätigte Antwort finden. Bitte formulieren Sie Ihre Frage genauer.'],
        noEvents: ['Іс-шара деректері қолжетімсіз.', 'Данные о мероприятиях недоступны.', 'Event data is unavailable.', 'Veranstaltungsdaten sind derzeit nicht verfügbar.'],
        coordinates: ['Координаттар', 'Координаты', 'Coordinates', 'Koordinaten'],
        city: ['Ақтау', 'Актау', 'Aktau', 'Aktau'],
        campusTime: ['Ақтау уақыты', 'время Актау', 'Aktau time', 'Ortszeit Aktau'],
        formula: [
            'GPA = Σ(пәннің балдық бағасы × кредит саны) / Σ(кредит саны).',
            'GPA = Σ(числовая оценка × кредиты) / Σ(кредиты).',
            'GPA = Σ(grade points × credits) / Σ(credits).', 'GPA = Σ(Notenpunkte × Leistungspunkte) / Σ(Leistungspunkte).'
        ],
        gpaInput: ['0–4 шкаласындағы балдық баға мен кредитті «баға:кредит» түрінде енгізіңіз. Мысалы: GPA 4:3 3,5:2.', 'Введите числовую оценку от 0 до 4 и кредиты в формате «оценка:кредиты». Например: GPA 4:3 3,5:2.', 'Enter grade points from 0 to 4 and credits as “grade:credits”. For example: GPA 4:3 3.5:2.', 'Geben Sie Notenpunkte von 0 bis 4 und Leistungspunkte als „Note:Leistungspunkte“ ein. Beispiel: GPA 4:3 3,5:2.'],
        gpaInvalid: ['Енгізілген жұптарды тексеріңіз. Кредит саны нөлден үлкен болуы керек.', 'Проверьте введённые пары. Число кредитов должно быть больше нуля.', 'Check the grade and credit pairs. Credits must be greater than zero.', 'Prüfen Sie die eingegebenen Paare. Die Leistungspunkte müssen größer als null sein.'],
        gpaResult: ['Есептелген GPA', 'Расчётный GPA', 'Calculated GPA', 'Berechneter GPA']
    };
    const topics = {
        documents: {
            text: [
                'Бакалавриаттың ресми бетінде білім туралы құжаттың түпнұсқасы, 3×4 см екі фотосурет, жеке куәлік көшірмесі және ҰБТ сертификаты көрсетілген. Толық тізім мен бағдарламаға қатысты шарттарды ресми беттен тексеріңіз.',
                'На странице бакалавриата указаны оригинал документа об образовании, две фотографии 3×4 см, копия удостоверения личности и сертификат ЕНТ. Сверьте полный перечень и условия вашей программы по официальной ссылке.',
                'The undergraduate page lists the original education credential, two 3×4 cm photos, a copy of your ID and a UNT certificate. Check the official page for the full list and program-specific requirements.', 'Die Bachelor-Seite nennt das Original des Abschlusszeugnisses, zwei Fotos im Format 3 × 4 cm, eine Ausweiskopie und das UNT-Zertifikat. Die vollständige Liste und die Voraussetzungen Ihres Studiengangs finden Sie auf der offiziellen Seite.'
            ],
            url: 'https://yu.edu.kz/bakalavriat-oqu/'
        },
        grants: {
            text: [
                'Университет мемлекеттік білім беру гранттарын, университет стипендияларын және әлеуметтік қолдау гранттарын көрсетеді. Нақты талаптар мен мерзімдер үшін ресми беттерге жүгініңіз.',
                'Университет указывает государственные образовательные гранты, университетские стипендии и гранты социальной поддержки. Условия и сроки уточняйте на официальных страницах.',
                'The university lists state education grants, university scholarships, and social support grants. Check the official pages for eligibility and dates.', 'Die Universität nennt staatliche Bildungsstipendien, Universitätsstipendien und Sozialförderung. Voraussetzungen und Fristen finden Sie auf den offiziellen Seiten.'
            ],
            urls: ['https://yu.edu.kz/oqu-aqysyn-toeleu-2-2/', 'https://yu.edu.kz/ru/o%D2%9Bu-a%D2%9Bysyn-t%D3%A9leu/', 'https://yu.edu.kz/en/student-account-billing-payment/', 'https://yu.edu.kz/en/student-account-billing-payment/']
        },
        study: {
            text: [
                'Бакалавриат бағыттарына педагогика, инженерия, IT, құқық, бизнес, филология, спорт және теңіз ісі кіреді. Бағдарламалар мен оқу жоспарларын ресми беттегі факультет сілтемелерінен табасыз.',
                'В бакалавриате представлены педагогика, инженерия, ИТ, право, бизнес, филология, спорт и морское дело. В каталоге приёмной комиссии можно выбрать факультет или найти программу по названию.',
                'Undergraduate fields include education, engineering, IT, law, business, philology, sports, and maritime studies. Follow the faculty links for programs and curricula.', 'Zu den Bachelor-Fachrichtungen zählen Pädagogik, Ingenieurwesen, Informatik, Recht, Wirtschaft, Philologie, Sport und maritime Studien. Die Studiengänge und Studienpläne finden Sie über die Links zu den Fakultäten.'
            ],
            urls: ['https://yu.edu.kz/bakalavriat-oqu/', 'https://admission.yu.edu.kz/ru/bakalavriat-2/', 'https://yu.edu.kz/en/undergraduates/', 'https://yu.edu.kz/en/undergraduates/']
        }
    };
    const placeAliases = [
        [['бас ғимарат', 'басты корпус', 'бас корпусы', 'бк'], ['главное здание', 'главного корпуса', 'главному корпусу', 'главкорпус', 'гк'], ['main hall', 'main campus', 'main campus building', 'main bldg'], ['Hauptgebäude', 'Hauptcampus']],
        ...[4, 3].map(number => [
            [`${number} жатақхана`, `${number} ші жатақхана`, `${number} ші жатақханаға`, `${number} жатақханаға`, `жатақхана ${number}`, `${number} жатақханасы`, `жат ${number}`],
            [`${number} общежитие`, `общежитие ${number}`, `общежития ${number}`, `общежитию ${number}`, `общага ${number}`, `общаге ${number}`, `общ ${number}`],
            [`dorm ${number}`, `residence ${number}`, `residence hall ${number}`, `student residence ${number}`, `dormitory no ${number}`],
            [`Wohnheim ${number}`, `Wohnheim Nr. ${number}`, `Studentenwohnheim ${number}`]
        ]),
        [['спорт кешені', 'спорт кешеніне', 'спорт кешенін', 'спортзал', 'спорт зал', 'сск'], ['спорткомплекс', 'спорткомплекса', 'спорткомплексу', 'спортивный комплекс', 'спортивного комплекса', 'спортзал', 'сск'], ['sports complex', 'sport complex', 'student sport complex', 'gym', 'sports center', 'sports centre', 'yessenov sport', 'yessenov sports', 'ssc'], ['Sportzentrum', 'Sporthalle', 'Sportkomplex']],
        [['технопарк', 'технопаркі', 'технопаркке', 'технопаркті', 'тп'], ['технопарк', 'технопарка', 'технопарку', 'техно парк', 'тп'], ['tech park', 'technopark', 'technology park', 'yu technopark', 'yu tech park'], ['Technologiepark']],
        [['қызмет орталығы', 'қызмет көрсету', 'қызмет көрсету орталығына', 'қко', 'сқко'], ['сервисный центр', 'центр обслуживания', 'центра обслуживания', 'центру обслуживания', 'цос', 'цон'], ['service centre', 'student services', 'student service center', 'student service centre', 'service ctr'], ['Servicezentrum', 'Studierendenservice']]
    ];
    const keywords = {
        campus: [['кампус', 'ғимарат', 'карта', 'жатақхана', 'бағыт', 'маршрут'], ['кампус', 'здание', 'корпус', 'карта', 'общежитие', 'маршрут'], ['campus', 'building', 'map', 'dormitory', 'directions', 'route'], ['Campus', 'Gebäude', 'Karte', 'Wohnheim', 'Weg', 'Route']],
        events: [['іс шара', 'іс шаралар', 'тіркелу', 'шаралар'], ['мероприятие', 'мероприятия', 'события', 'записаться'], ['event', 'events', 'register', 'registration', 'sign up'], ['Veranstaltung', 'Veranstaltungen', 'Termine', 'Anmeldung', 'anmelden']],
        news: [['жаңалық', 'жаңалықтар'], ['новости', 'новость'], ['news', 'headlines'], ['Aktuelles', 'Nachrichten', 'Neuigkeiten']],
        gpa: [['орташа балл'], ['средний балл'], ['grade point average', 'grade points'], ['Notendurchschnitt', 'Notenpunkte']],
        documents: [['құжат', 'құжаттар', 'құжаттар тізімі'], ['документы', 'список документов'], ['documents', 'paperwork', 'required documents'], ['Unterlagen', 'Dokumente', 'Bewerbungsunterlagen']],
        grants: [['грант', 'гранттар', 'шәкіртақы', 'стипендия'], ['грант', 'гранты', 'стипендия'], ['grant', 'grants', 'scholarship', 'funding'], ['Stipendium', 'Stipendien', 'Förderung']],
        study: [['оқу', 'оқуға түсу', 'мамандық', 'оқу бағдарламалары', 'бағдарламалар'], ['обучение', 'программы обучения', 'поступление', 'бакалавриат', 'специальности'], ['study', 'admission', 'undergraduate', 'degree', 'programs', 'programmes'], ['Studium', 'Studiengänge', 'Studiengang', 'Studienprogramme', 'Bachelor', 'Zulassung']]
    };
    const languageCues = [
        ['қайда', 'қай жерде', 'қалай', 'қандай', 'қашан', 'керек', 'көрсет', 'көрсетші', 'туралы', 'бар', 'тұр', 'орналасқан', 'барам', 'жетемін', 'есепте'],
        ['где', 'как', 'когда', 'какие', 'нужны', 'покажи', 'найти', 'вход', 'куда', 'находится', 'подскажите', 'пройти', 'добраться', 'рассчитай'],
        ['where', 'how', 'when', 'which', 'what', 'show', 'find', 'need', 'the', 'to', 'located', 'please', 'calculate'],
        ['wo', 'wie', 'wann', 'welche', 'welcher', 'zeige', 'finde', 'brauche', 'erreichen', 'berechne']
    ];
    const locales = ['kk', 'ru', 'en', 'de'];
    const history = [];
    let log;
    let input;

    function words(text) {
        return text.replaceAll('№', ' ').normalize('NFKC').toLowerCase().replaceAll('ё', 'е').match(/[\p{L}]+|[\p{N}]+/gu) || [];
    }

    function tokenScore(actual, expected) {
        if (actual === expected) return 2;
        const difference = actual.length - expected.length;
        if (Math.abs(difference) > 1 || expected.length < 4 || /\d/.test(actual + expected)) return 0;
        if (difference !== 0) {
            const [longer, shorter] = difference > 0 ? [actual, expected] : [expected, actual];
            const index = [...shorter].findIndex((letter, i) => letter !== longer[i]);
            return index < 0 || longer.slice(index + 1) === shorter.slice(index) ? 1 : 0;
        }
        const mismatches = [...actual].map((letter, i) => letter === expected[i] ? -1 : i).filter(i => i >= 0);
        const [first, second] = mismatches;
        return mismatches.length === 1 || (
            mismatches.length === 2 && second === first + 1 &&
            actual[first] === expected[second] && actual[second] === expected[first]
        ) ? 1 : 0;
    }

    function score(query, phrases, fuzzy = true) {
        return Math.max(0, ...phrases.map(phrase => {
            const expected = words(phrase);
            return query.reduce((best, _, start) => {
                if (start + expected.length > query.length) return best;
                const scores = expected.map((token, i) =>
                    fuzzy ? tokenScore(query[start + i], token) : 2 * Number(query[start + i] === token));
                return scores.every(Boolean) ? Math.max(best, scores.reduce((sum, value) => sum + value, 0)) : best;
            }, 0);
        }));
    }

    function answerLanguage(question, query, fallback) {
        const scores = languageCues.map((cues, i) => score(query, cues, false) * 10 +
            Object.values(keywords).reduce((sum, group) => sum + score(query, group[i], false), 0) +
            names.reduce((sum, name, index) => sum + score(query, [
                ...placeAliases[index][i], ...(index === 4 ? [] : [name[i]])
            ], false), 0) +
            Number(i === fallback));
        if (/[әғқңөұүһі]/i.test(question)) scores[0] += 8;
        return scores.indexOf(Math.max(...scores));
    }

    function external(label, href) {
        return {label, href, external: true};
    }

    function placeCards(indices, locale) {
        return indices.map(index => {
            const {lat, lon, photo} = places[index];
            return {
                title: names[index][locale],
                text: `${labels.city[locale]} · ${labels.coordinates[locale]} ${lat}, ${lon}`,
                photo,
                actions: [
                    {label: labels.map[locale], href: '#map', navigate: () => openMap(index)},
                    external(labels.route[locale], directionsUrl(places[index]))
                ]
            };
        });
    }

    function gpa(question, locale) {
        const numericPair = /(?:^|[\s;])([+-]?\d+(?:[.,]\d+)?)\s*:\s*([+-]?\d+(?:[.,]\d+)?)(?=$|\s|;)/g;
        const pairs = [...question.matchAll(numericPair)].map(match =>
            match.slice(1).map(value => Number(value.replace(',', '.')))
        );
        const remaining = question.replace(numericPair, '');
        const credits = pairs.reduce((total, pair) => total + pair[1], 0);
        const attempted = /\d|:/.test(question);
        const valid = pairs.length && !/\d|:/.test(remaining) && Number.isFinite(credits) &&
            pairs.every(([grade, credit]) => grade >= 0 && grade <= 4 && Number.isFinite(credit) && credit > 0);
        const numberLocale = locale >= 2 ? locales[locale] : 'ru';
        const number = new Intl.NumberFormat(numberLocale, {useGrouping:false, maximumSignificantDigits:17});
        const result = new Intl.NumberFormat(numberLocale, {minimumFractionDigits:2, maximumFractionDigits:2});
        let calculation = '';
        if (valid) {
            const products = pairs.map(([grade, credit]) => `${number.format(grade)} × ${number.format(credit)}`);
            const weights = pairs.map(([, credit]) => number.format(credit));
            const average = pairs.reduce((sum, [grade, credit]) => sum + grade * (credit / credits), 0);
            calculation = `${labels.gpaResult[locale]}: ${result.format(average)}\nGPA = (${products.join(' + ')}) / (${weights.join(' + ')}) = ${result.format(average)}`;
        }
        return {
            text: [
                calculation,
                attempted && !valid ? labels.gpaInvalid[locale] : '',
                valid ? '' : labels.formula[locale],
                valid ? '' : labels.gpaInput[locale]
            ].filter(Boolean).join('\n'),
            actions: [external(labels.source[locale], ['https://yu.edu.kz/akademiyalyq-qyzmet/', 'https://yu.edu.kz/ru/akademicheskaya-deyatelnost/', 'https://yu.edu.kz/en/academics/', 'https://yu.edu.kz/en/academics/'][locale])]
        };
    }

    function answer(question, forcedTopic) {
        const query = words(question);
        const uiLocale = getLanguage();
        const locale = forcedTopic || uiLocale === 3 ? uiLocale : answerLanguage(question, query, uiLocale);
        const topicScores = Object.entries(keywords).map(([key, variants]) => [key, score(query, variants.flat())]);
        const topic = forcedTopic || (query.includes('gpa') ? 'gpa' :
            topicScores.sort((a, b) => b[1] - a[1] || Number(Boolean(topics[b[0]])) - Number(Boolean(topics[a[0]])))
                .find(entry => entry[1])?.[0]);
        const allEvents = getEvents();
        const eventMatches = forcedTopic ? [] : allEvents.filter(event =>
            score(query, event.n) >= 2 ||
            (event.n.some(title => /hackathon|хакатон/i.test(title)) && score(query, ['hackathon', 'хакатон'])) ||
            (event.n.some(title => /masquerade/i.test(title)) && score(query, ['masquerade', 'маскарад', 'maskenball'])));
        const matchedNews = forcedTopic ? [] : news.filter(item => score(query, locale === 3 ? [item.title, newsTitle(item, locale)] : [item.title]) > 0);
        const placeScores = forcedTopic ? [] : names.map((name, i) => {
            const phrases = [...name, ...placeAliases[i].flat()];
            const exact = score(query, phrases, false);
            return exact ? 100 + exact : score(query, phrases);
        });
        const placeScore = Math.max(0, ...placeScores);
        let reply = {text: labels.unknown[locale]};
        if (topic === 'gpa') {
            reply = gpa(question, locale);
        } else if (eventMatches.length || topic === 'events') {
            const list = eventMatches.length ? eventMatches : allEvents;
            reply = list.length ? {cards: list.map(event => ({
                title: event.n[locale],
                text: `${event.starts.slice(0, 10).split('-').reverse().join('.')} · ${event.time} (${labels.campusTime[locale]}) · ${event.p}`,
                actions: [{label: labels.signup[locale], href: '#events', navigate: () => openEvent(event)}]
            }))} : {text: labels.noEvents[locale]};
        } else if (placeScore) {
            reply = {cards: placeCards(placeScores.flatMap((value, i) => value === placeScore ? [i] : []), locale)};
        } else if (matchedNews.length || topic === 'news') {
            reply = {
                cards: (matchedNews.length ? matchedNews : news).map(item => ({
                    title: newsTitle(item, locale), text: item.date, actions: [external(labels.source[locale], item.url)]
                })),
                actions: [{label: labels.news[locale], href: '#news', navigate: () => { location.hash = 'news'; }}]
            };
        } else if (topics[topic]) {
            const source = topics[topic];
            reply = {text: source.text[locale], actions: [external(labels.source[locale], source.urls?.[locale] ?? source.url)]};
        } else if (topic === 'campus') {
            const requestedNumber = query.some(token => /^\d+$/.test(token));
            if (!requestedNumber) reply = {cards: placeCards(places.map((_, i) => i), locale)};
        }
        return {...reply, locale};
    }

    function element(tag, className, value) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (value) node.textContent = value;
        return node;
    }

    function addActions(parent, actions = []) {
        if (!actions.length) return;
        const row = element('div', 'assistant-actions');
        for (const action of actions) {
            const link = element('a', '', action.label);
            link.href = action.href;
            if (action.external) {
                link.target = '_blank';
                link.rel = 'noopener';
            } else {
                link.addEventListener('click', event => {
                    event.preventDefault();
                    dialog.close();
                    action.navigate();
                });
            }
            row.append(link);
        }
        parent.append(row);
    }

    function appendMessage(message) {
        const bubble = element('div', message.user ? 'assistant-message assistant-user' : 'assistant-message');
        bubble.lang = locales[message.locale];
        if (message.text) bubble.append(element('p', '', message.text));
        for (const card of message.cards || []) {
            const item = element('article', 'assistant-card');
            if (card.photo) {
                const image = element('img');
                image.src = card.photo;
                image.alt = '';
                image.loading = 'lazy';
                item.append(image);
            }
            item.append(element('h3', '', card.title), element('p', '', card.text));
            addActions(item, card.actions);
            bubble.append(item);
        }
        addActions(bubble, message.actions);
        log.append(bubble);
    }

    function resetLog() {
        log.replaceChildren();
        const locale = getLanguage();
        appendMessage({text: labels.welcome[locale], locale});
        history.forEach(appendMessage);
        log.scrollTop = log.scrollHeight;
    }

    function submit(question, topic) {
        if (!question.trim()) return;
        const reply = answer(question.trim(), topic);
        const message = {user: true, text: question.trim(), locale: reply.locale};
        history.push(message, reply);
        appendMessage(message);
        appendMessage(reply);
        log.scrollTop = log.scrollHeight;
    }

    function open() {
        const locale = getLanguage();
        const panel = element('section', 'assistant-panel');
        const bar = element('div', 'assistant-header');
        const heading = element('div');
        const title = element('h2', '', 'Yessenov AI');
        title.id = 'assistant-title';
        heading.append(title, element('p', '', labels.local[locale]));
        const clear = element('button', 'outline', labels.clear[locale]);
        clear.onclick = () => { history.length = 0; input.value = ''; resetLog(); input.focus(); };
        const close = element('button', 'outline assistant-close', '×');
        close.setAttribute('aria-label', labels.close[locale]);
        close.onclick = () => dialog.close();
        bar.append(heading, clear, close);
        log = element('div', 'assistant-log');
        log.setAttribute('role', 'log');
        log.setAttribute('aria-live', 'polite');
        log.tabIndex = 0;
        const shortcuts = element('div', 'assistant-shortcuts');
        for (const topic of ['campus', 'events', 'news', 'gpa', 'grants', 'documents', 'study']) {
            const button = element('button', 'outline', labels[topic][locale]);
            button.onclick = () => submit(button.textContent, topic);
            shortcuts.append(button);
        }
        const form = element('form', 'assistant-compose');
        input = element('input');
        input.required = true;
        input.maxLength = 500;
        input.placeholder = labels.prompt[locale];
        input.setAttribute('aria-label', labels.prompt[locale]);
        input.autocomplete = 'off';
        form.append(input, element('button', '', labels.send[locale]));
        form.onsubmit = event => {
            event.preventDefault();
            submit(input.value);
            input.value = '';
        };
        panel.append(bar, log, shortcuts, form);
        dialog.replaceChildren(panel);
        resetLog();
        dialog.showModal();
        input.focus({preventScroll: true});
    }

    launcher.onclick = open;
    return {answer};
}
