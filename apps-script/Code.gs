/**
 * Spaanse woordentrainer A1/A2 – mail bij toegangsaanvragen (v9.23)
 *
 * Draait in Google Apps Script onder het Google-account dat eigenaar is van het
 * Firebase-project "spanish-vocabulary-trainer". Gratis (Spark blijft), geen Cloud Functions,
 * geen sleutels in de app.
 *
 * Elke 5 minuten:
 *  1. Nieuwe aanvraag (accessRequests, status 'pending')  -> mail aan de beheerder
 *                                                          + ontvangstbevestiging aan de aanvrager.
 *  2. Goedgekeurde aanvraag (status 'approved')            -> mail aan de aanvrager.
 *  3. Afgewezen aanvraag: standaard GEEN mail (zie MAIL_ON_REJECT).
 * Elke mail wordt maar één keer verstuurd (bijgehouden in Script-eigenschappen).
 *
 * Eenmalig instellen: zie apps-script/INSTALLATIE_MAIL.txt. Kort: plak dit bestand en appsscript.json,
 * kies functie setup en klik Uitvoeren, geef toestemming. Daarna gaat alles vanzelf.
 */

const CONFIG = {
  PROJECT_ID: 'spanish-vocabulary-trainer',
  ADMIN_EMAIL: 'zandtkasteel@gmail.com',
  APP_URL: 'https://zandtkasteel.github.io/spanish-vocabulary-trainer/',
  SENDER_NAME: 'Spaanse woordentrainer',
  MAIL_REQUESTER_ON_REQUEST: true,   // ontvangstbevestiging aan de aanvrager
  MAIL_ON_APPROVE: true,             // "je hebt toegang" aan de aanvrager
  MAIL_ON_REJECT: false,             // afwijzing mailen (standaard uit)
  INTERVAL_MINUTES: 5                // 1, 5, 10, 15 of 30
};

/** Eenmalig uitvoeren: maakt de 5-minutentrigger en zet bestaande aanvragen op 'al gemeld'. */
function setup() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'checkAccessRequests')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('checkAccessRequests').timeBased().everyMinutes(CONFIG.INTERVAL_MINUTES).create();
  // Oude goedkeuringen/afwijzingen niet alsnog mailen; openstaande aanvragen wel (handig om te testen).
  const props = PropertiesService.getScriptProperties();
  ['approved', 'rejected'].forEach(status => {
    queryRequests_(status).forEach(r => props.setProperty(key_(status, r), new Date().toISOString()));
  });
  checkAccessRequests();
  Logger.log('Klaar: trigger elke ' + CONFIG.INTERVAL_MINUTES + ' minuten actief.');
}

/** Stopt de automatische controle. */
function stop() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'checkAccessRequests')
    .forEach(t => ScriptApp.deleteTrigger(t));
  Logger.log('Trigger verwijderd.');
}

/** Stuurt een testmail naar de beheerder, zonder Firestore. */
function testMail() {
  MailApp.sendEmail({
    to: CONFIG.ADMIN_EMAIL,
    subject: '✅ Test: mail van de Spaanse woordentrainer werkt',
    body: 'Deze testmail komt van het Apps Script voor toegangsaanvragen.\n\n' + CONFIG.APP_URL,
    name: CONFIG.SENDER_NAME
  });
  Logger.log('Testmail verstuurd naar ' + CONFIG.ADMIN_EMAIL + '. Resterende mailquota vandaag: ' + MailApp.getRemainingDailyQuota());
}

/** Wordt door de trigger aangeroepen. */
function checkAccessRequests() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const sent = [];

    queryRequests_('pending').forEach(r => {
      const k = key_('pending', r);
      if (props.getProperty(k)) return;
      mailAdmin_(r);
      if (CONFIG.MAIL_REQUESTER_ON_REQUEST) mailRequester_(r, 'received');
      props.setProperty(k, new Date().toISOString());
      sent.push('nieuw: ' + r.email);
    });

    if (CONFIG.MAIL_ON_APPROVE) queryRequests_('approved').forEach(r => {
      const k = key_('approved', r);
      if (props.getProperty(k)) return;
      mailRequester_(r, 'approved');
      props.setProperty(k, new Date().toISOString());
      sent.push('goedgekeurd: ' + r.email);
    });

    if (CONFIG.MAIL_ON_REJECT) queryRequests_('rejected').forEach(r => {
      const k = key_('rejected', r);
      if (props.getProperty(k)) return;
      mailRequester_(r, 'rejected');
      props.setProperty(k, new Date().toISOString());
      sent.push('afgewezen: ' + r.email);
    });

    if (sent.length) Logger.log(sent.join('\n'));
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- Firestore (REST, met de rechten van dit Google-account) ---------------- */

function queryRequests_(status) {
  const url = 'https://firestore.googleapis.com/v1/projects/' + CONFIG.PROJECT_ID +
    '/databases/(default)/documents:runQuery';
  const body = {
    structuredQuery: {
      from: [{ collectionId: 'accessRequests' }],
      where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: status } } },
      limit: 50
    }
  };
  const res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(body),
    headers: {
      Authorization: 'Bearer ' + ScriptApp.getOAuthToken(),
      'x-goog-user-project': CONFIG.PROJECT_ID
    },
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) {
    throw new Error('Firestore gaf ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 500));
  }
  return JSON.parse(res.getContentText())
    .filter(x => x.document)
    .map(x => parseRequest_(x.document));
}

function parseRequest_(doc) {
  const f = doc.fields || {};
  const s = name => (f[name] && f[name].stringValue) || '';
  const t = name => (f[name] && f[name].timestampValue) || '';
  return {
    id: doc.name.split('/').pop(),
    email: s('email') || doc.name.split('/').pop(),
    name: s('name'),
    note: s('note'),
    requestedAt: t('requestedAt'),
    decidedAt: t('decidedAt')
  };
}

/** Sleutel per status + tijdstip, zodat een nieuwe aanvraag na afwijzing opnieuw gemeld wordt. */
function key_(status, r) {
  return status + '|' + r.email + '|' + (status === 'pending' ? r.requestedAt : r.decidedAt);
}

/* ---------------- Mails ---------------- */

function fmtDate_(iso) {
  if (!iso) return '';
  return Utilities.formatDate(new Date(iso), 'Europe/Amsterdam', 'd-M-yyyy HH:mm');
}

function mailAdmin_(r) {
  const lines = [
    'Er is een nieuwe toegangsaanvraag voor de Spaanse woordentrainer.',
    '',
    'E-mail: ' + r.email,
    'Naam: ' + (r.name || '(niet ingevuld)'),
    'Bericht: ' + (r.note || '(geen)'),
    'Aangevraagd: ' + fmtDate_(r.requestedAt),
    '',
    'Goedkeuren of afwijzen: open de app > Instellingen > 🔐 Beheer > 👥 Gebruikers (of tik op de melding 🙋 bovenaan).',
    CONFIG.APP_URL
  ];
  MailApp.sendEmail({
    to: CONFIG.ADMIN_EMAIL,
    subject: '🙋 Nieuwe toegangsaanvraag: ' + (r.name ? r.name + ' <' + r.email + '>' : r.email),
    body: lines.join('\n'),
    name: CONFIG.SENDER_NAME,
    replyTo: r.email
  });
}

const REQUESTER_TEXT = {
  received: {
    subject: 'Je aanvraag is ontvangen / Request received / Solicitud recibida',
    nl: 'Je aanvraag voor toegang tot de Spaanse woordentrainer is ontvangen. Je krijgt een mail zodra de beheerder je aanvraag heeft goedgekeurd.',
    en: 'Your request for access to the Spanish vocabulary trainer has been received. You will get an email as soon as the administrator has approved it.',
    es: 'Hemos recibido tu solicitud de acceso al entrenador de vocabulario español. Recibirás un correo en cuanto el administrador la apruebe.'
  },
  approved: {
    subject: '✅ Je hebt toegang / You have access / Ya tienes acceso',
    nl: 'Goed nieuws: de beheerder heeft je aanvraag goedgekeurd. Open de app en log in met hetzelfde account.',
    en: 'Good news: the administrator has approved your request. Open the app and sign in with the same account.',
    es: 'Buenas noticias: el administrador ha aprobado tu solicitud. Abre la app e inicia sesión con la misma cuenta.'
  },
  rejected: {
    subject: 'Je aanvraag / Your request / Tu solicitud',
    nl: 'Je aanvraag voor toegang is helaas niet goedgekeurd. Neem bij vragen contact op met de beheerder.',
    en: 'Unfortunately your request for access was not approved. Please contact the administrator if you have questions.',
    es: 'Lamentablemente tu solicitud de acceso no ha sido aprobada. Si tienes preguntas, contacta con el administrador.'
  }
};

function mailRequester_(r, kind) {
  const t = REQUESTER_TEXT[kind];
  const hi = r.name ? r.name : '';
  const body = [
    (hi ? 'Hallo ' + hi + ',' : 'Hallo,'), t.nl, '',
    (hi ? 'Hi ' + hi + ',' : 'Hi,'), t.en, '',
    (hi ? 'Hola ' + hi + ',' : 'Hola,'), t.es, '',
    CONFIG.APP_URL, '',
    '¡Mucho éxito! – ' + CONFIG.SENDER_NAME
  ].join('\n');
  MailApp.sendEmail({ to: r.email, subject: t.subject, body: body, name: CONFIG.SENDER_NAME, replyTo: CONFIG.ADMIN_EMAIL });
}
