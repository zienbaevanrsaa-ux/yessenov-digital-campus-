"""Optional transactional campus emails over SMTP with STARTTLS."""

import logging
import os
import smtplib
import ssl
from email.message import EmailMessage

TEMPLATES = {
    'KAZ': (
        'Іс-шараға тіркелу расталды', 'Сіз іс-шараға тіркелдіңіз: {}',
        'Өтініш жаңартылды', 'Өтініш №{}: {}',
        {'received': 'Қабылданды', 'review': 'Қаралуда', 'resolved': 'Шешілді'},
    ),
    'RUS': (
        'Регистрация на мероприятие подтверждена', 'Вы записались на мероприятие: {}',
        'Обращение обновлено', 'Обращение №{}: {}',
        {'received': 'Принято', 'review': 'На рассмотрении', 'resolved': 'Решено'},
    ),
    'ENG': (
        'Event registration confirmed', 'You registered for: {}',
        'Feedback request updated', 'Request #{}: {}',
        {'received': 'Received', 'review': 'In review', 'resolved': 'Resolved'},
    ),
    'DEU': (
        'Anmeldung zur Veranstaltung bestätigt', 'Sie haben sich für folgende Veranstaltung angemeldet: {}',
        'Ihre Anfrage wurde aktualisiert', 'Anfrage Nr. {}: {}',
        {'received': 'Eingegangen', 'review': 'In Bearbeitung', 'resolved': 'Erledigt'},
    ),
}


def notify(recipient, language, kind, *details):
    host = os.getenv('CAMPUS_SMTP_HOST')
    sender = os.getenv('CAMPUS_SMTP_FROM')
    if not host or not sender:
        return

    event_subject, event_body, feedback_subject, feedback_body, statuses = TEMPLATES[language]
    if kind == 'event':
        title, date, time, place = details
        year, month, day = date.split('-')
        subject = event_subject
        body = f'{event_body.format(title)}\n{day}.{month}.{year} · {time} (Aktau) · {place}'
    else:
        request_id, status, reply = details
        subject = feedback_subject
        body = f'{feedback_body.format(request_id, statuses[status])}\n\n{reply}'.rstrip()

    try:
        message = EmailMessage()
        message['Subject'] = subject
        message['From'] = sender
        message['To'] = recipient
        message.set_content(f'{body}\n\nYessenov University · Digital Campus')
        port = int(os.getenv('CAMPUS_SMTP_PORT', '587'))
        with smtplib.SMTP(host, port, timeout=5) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            username = os.getenv('CAMPUS_SMTP_USER')
            if username:
                smtp.login(username, os.getenv('CAMPUS_SMTP_PASSWORD', ''))
            smtp.send_message(message)
    except (OSError, ValueError):
        logging.warning('Campus email delivery failed for notification type %s', kind)
