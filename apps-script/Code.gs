/**
 * Spaanse woordentrainer A1/A2 – mail bij toegangsaanvragen en uitnodigingen (v9.47: verstuurt uitnodigingen uit Beheer)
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
 *  4. Uitnodiging uit Beheer (invites, mailStatus 'queued')  -> mail aan de genodigde; status terug naar de app.
 * Elke mail wordt maar één keer verstuurd (bijgehouden in Script-eigenschappen).
 *
 * Eenmalig instellen: zie apps-script/INSTALLATIE_MAIL.txt. Kort: plak dit bestand en appsscript.json,
 * kies functie setup en klik Uitvoeren, geef toestemming. Daarna gaat alles vanzelf.
 */

const CONFIG = {
  PROJECT_ID: 'spanish-vocabulary-trainer',
  ADMIN_EMAIL: 'zandtkasteel@gmail.com',
  APP_URL: 'https://zandtkasteel.github.io/spanish-vocabulary-trainer/',
  SENDER_NAME: 'Spaanse Woordentrainer – Zandtkasteel',
  SIGNATURE: {
    nl: 'Met vriendelijke groet,\nDe makers van de Spaanse Woordentrainer',
    en: 'Kind regards,\nThe makers of the Spanish Vocabulary Trainer',
    es: 'Un cordial saludo,\nLos creadores del Entrenador de vocabulario español'
  },
  COPYRIGHT: '© 2026 Zandtkasteel · zandtkasteel@gmail.com',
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
    // Een fout bij de uitnodigingen mag de toegangsaanvragen niet tegenhouden (en andersom).
    try { sendInvites_(); } catch (e) { Logger.log('Uitnodigingen: ' + e.message); }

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

    // v9.33: alleen beslissingen sinds de vorige geslaagde controle (met een uur overlap) in plaats van
    // elke keer alle oude goedkeuringen. Dubbele mails worden voorkomen door de Script-eigenschappen.
    const started = Date.now();
    const last = Number(props.getProperty('lastCheck')) || started - 30 * 24 * 3600 * 1000;
    queryDecidedSince_(new Date(last - 3600 * 1000)).forEach(r => {
      if (r.status === 'approved' ? !CONFIG.MAIL_ON_APPROVE : !(r.status === 'rejected' && CONFIG.MAIL_ON_REJECT)) return;
      const k = key_(r.status, r);
      if (props.getProperty(k)) return;
      mailRequester_(r, r.status);
      props.setProperty(k, new Date().toISOString());
      sent.push((r.status === 'approved' ? 'goedgekeurd: ' : 'afgewezen: ') + r.email);
    });
    props.setProperty('lastCheck', String(started));

    if (sent.length) Logger.log(sent.join('\n'));
  } catch (e) {
    // Daglimiet van Firestore bereikt: geen foutmelding, de volgende controle haalt alles in.
    if (e.quota) Logger.log('Daglimiet van Firestore bereikt; er gaat niets verloren, later opnieuw.');
    else throw e;
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- Uitnodigingen uit Beheer (v9.47) ---------------- */

/**
 * De app zet mailStatus 'queued' met onderwerp en tekst op invites/{e-mail}; alleen de beheerder mag dat.
 * Eerst 'sending' vastleggen en dan pas mailen: liever één keer 'onbekend' dan twee keer dezelfde mail.
 * Uitnodigingen zonder mailStatus (alles van voor v9.47) worden nooit gemaild.
 */
function sendInvites_() {
  inviteHeartbeat_();
  const docs = runQueryRaw_('invites', { fieldFilter: { field: { fieldPath: 'mailStatus' }, op: 'EQUAL', value: { stringValue: 'queued' } } });
  docs.forEach(doc => {
    const s = name => (doc.fields[name] && doc.fields[name].stringValue) || '';
    const email = doc.name.split('/').pop();
    if (MailApp.getRemainingDailyQuota() < 1) { Logger.log('Maillimiet van vandaag bereikt; ' + email + ' blijft klaarstaan.'); return; }
    // Gewijzigd of verwijderd sinds het opvragen: overslaan, de volgende controle kijkt opnieuw.
    if (!patchDoc_(doc.name, { mailStatus: { stringValue: 'sending' } }, { updateTime: doc.updateTime })) return;
    let error = '';
    if (s('status') !== 'invited') error = 'uitnodiging is niet meer open (' + s('status') + ')';
    else if (!s('mailSubject') || !s('mailText')) error = 'onderwerp of tekst ontbreekt';
    else {
      try {
        MailApp.sendEmail({ to: email, subject: s('mailSubject'), body: s('mailText'), name: CONFIG.SENDER_NAME, replyTo: CONFIG.ADMIN_EMAIL });
      } catch (e) { error = String(e.message || e).slice(0, 200); }
    }
    patchDoc_(doc.name, {
      mailStatus: { stringValue: error ? 'failed' : 'sent' },
      mailError: { stringValue: error },
      mailSentAt: { timestampValue: new Date().toISOString() }
    }, { exists: true });
    Logger.log((error ? 'uitnodiging mislukt (' + error + '): ' : 'uitnodiging verstuurd: ') + email);
  });
}

/** Laat de app weten dat dit script uitnodigingen verstuurt (settings/mailer, hooguit elke 20 minuten). */
function inviteHeartbeat_() {
  const props = PropertiesService.getScriptProperties();
  if (Date.now() - (Number(props.getProperty('inviteHeartbeat')) || 0) < 20 * 60 * 1000) return;
  patchDoc_('projects/' + CONFIG.PROJECT_ID + '/databases/(default)/documents/settings/mailer', { invitesAt: { timestampValue: new Date().toISOString() } });
  props.setProperty('inviteHeartbeat', String(Date.now()));
}

/** Wijzigt alleen de genoemde velden. Geeft false als niet aan de voorwaarde (precondition) is voldaan. */
function patchDoc_(name, fields, precondition) {
  const write = { update: { name: name, fields: fields }, updateMask: { fieldPaths: Object.keys(fields) } };
  if (precondition) write.currentDocument = precondition;
  const url = 'https://firestore.googleapis.com/v1/projects/' + CONFIG.PROJECT_ID + '/databases/(default)/documents:commit';
  const res = fetchFirestore_('post', url, { writes: [write] }, [400, 404, 409]);
  if (res.getResponseCode() !== 200) Logger.log('Niet gewijzigd (' + res.getResponseCode() + '): ' + res.getContentText().slice(0, 200));
  return res.getResponseCode() === 200;
}

/* ---------------- Firestore (REST, met de rechten van dit Google-account) ---------------- */

function queryRequests_(status) {
  return runQuery_({ fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: status } } });
}

/** Aanvragen waarover sinds dit moment is beslist (goedgekeurd of afgewezen), oudste eerst. */
function queryDecidedSince_(date) {
  return runQuery_({ fieldFilter: { field: { fieldPath: 'decidedAt' }, op: 'GREATER_THAN_OR_EQUAL', value: { timestampValue: date.toISOString() } } });
}

function runQuery_(where) {
  return runQueryRaw_('accessRequests', where).map(parseRequest_);
}

function runQueryRaw_(collectionId, where) {
  const url = 'https://firestore.googleapis.com/v1/projects/' + CONFIG.PROJECT_ID +
    '/databases/(default)/documents:runQuery';
  const res = fetchFirestore_('post', url, { structuredQuery: { from: [{ collectionId: collectionId }], where: where, limit: 50 } });
  return JSON.parse(res.getContentText()).filter(x => x.document).map(x => x.document);
}

/** Verzoek aan Firestore; codes in allowed zijn geen fout (voor voorwaarden bij het schrijven). */
function fetchFirestore_(method, url, body, allowed) {
  const res = UrlFetchApp.fetch(url, {
    method: method,
    contentType: 'application/json',
    payload: JSON.stringify(body),
    headers: {
      Authorization: 'Bearer ' + ScriptApp.getOAuthToken(),
      'x-goog-user-project': CONFIG.PROJECT_ID
    },
    muteHttpExceptions: true
  });
  const code = res.getResponseCode();
  if (code !== 200 && (allowed || []).indexOf(code) < 0) {
    const err = new Error('Firestore gaf ' + code + ': ' + res.getContentText().slice(0, 500));
    err.quota = code === 429;
    throw err;
  }
  return res;
}

function parseRequest_(doc) {
  const f = doc.fields || {};
  const s = name => (f[name] && f[name].stringValue) || '';
  const t = name => (f[name] && f[name].timestampValue) || '';
  return {
    id: doc.name.split('/').pop(),
    status: s('status'),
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
    subject: 'Je aanmelding voor de Spaanse Woordentrainer is ontvangen / Registration received / Registro recibido',
    nl: 'Leuk dat je Spaans wilt leren met de Spaanse Woordentrainer! We hebben je aanmelding voor het gebruik van de app goed ontvangen.\n\nDe beheerder bekijkt je aanmelding en geeft je zo snel mogelijk toegang. Je krijgt een mail zodra dat is gebeurd. Daarna kun je inloggen met hetzelfde account en meteen beginnen.\n\nTip: staat deze mail in je map Spam of Ongewenst? Markeer hem dan als "Geen spam", zodat ook onze volgende mail goed aankomt.',
    en: 'Great to hear you want to learn Spanish with the Spanish Vocabulary Trainer! We have received your registration to use the app.\n\nThe administrator will review your registration and give you access as soon as possible. You will get an email once that is done. You can then sign in with the same account and start right away.\n\nTip: did this email end up in your Spam or Junk folder? Mark it as "Not spam" so our next email arrives properly too.',
    es: '¡Qué bien que quieras aprender español con el Entrenador de vocabulario español! Hemos recibido tu registro para usar la app.\n\nEl administrador revisará tu registro y te dará acceso lo antes posible. Recibirás un correo cuando esté hecho. Después podrás iniciar sesión con la misma cuenta y empezar enseguida.\n\nConsejo: ¿este correo ha llegado a tu carpeta de spam o correo no deseado? Márcalo como "No es spam" para que nuestro próximo correo también llegue bien.'
  },
  approved: {
    subject: '✅ Welkom! Je hebt toegang tot de Spaanse Woordentrainer / You have access / Ya tienes acceso',
    nl: '¡Bienvenido! De beheerder heeft je toegang gegeven tot de Spaanse Woordentrainer.\n\nOpen de app en log in met hetzelfde account waarmee je je hebt aangemeld.\n\n📲 Gebruik je een telefoon of tablet? Installeer de app dan op je beginscherm, dan open je hem voortaan met één tik:\n\n=== IPHONE / IPAD ===\n1. Open de app in Safari.\n2. Tik op de deelknop (vierkant met pijl). Niet te zien? Tik op de knop naast het adres en kies "Deel".\n3. Tik op "Zet op beginscherm".\n4. Tik op "Voeg toe".\n\n=== ANDROID ===\n1. Open de app in Chrome.\n2. Tik op het menu (⋮).\n3. Tik op "App installeren".\n\nVeel plezier en succes met Spaans leren!',
    en: '¡Bienvenido! The administrator has given you access to the Spanish Vocabulary Trainer.\n\nOpen the app and sign in with the same account you registered with.\n\n📲 Using a phone or tablet? Install the app on your home screen so you can open it with one tap:\n\n=== IPHONE / IPAD ===\n1. Open the app in Safari.\n2. Tap the Share button (square with arrow). Can\'t see it? Tap the button next to the address and choose "Share".\n3. Tap "Add to Home Screen".\n4. Tap "Add".\n\n=== ANDROID ===\n1. Open the app in Chrome.\n2. Tap the menu (⋮).\n3. Tap "Install app".\n\nHave fun learning Spanish!',
    es: '¡Bienvenido! El administrador te ha dado acceso al Entrenador de vocabulario español.\n\nAbre la app e inicia sesión con la misma cuenta con la que te registraste.\n\n📲 ¿Usas un móvil o una tableta? Instala la app en tu pantalla de inicio para abrirla con un solo toque:\n\n=== IPHONE / IPAD ===\n1. Abre la app en Safari.\n2. Toca el botón Compartir (cuadrado con flecha). ¿No lo ves? Toca el botón junto a la dirección y elige "Compartir".\n3. Toca "Añadir a pantalla de inicio".\n4. Toca "Añadir".\n\n=== ANDROID ===\n1. Abre la app en Chrome.\n2. Toca el menú (⋮).\n3. Toca "Instalar app".\n\n¡Que disfrutes aprendiendo español!'
  },
  rejected: {
    subject: 'Je aanmelding voor de Spaanse Woordentrainer / Your registration / Tu registro',
    nl: 'Bedankt voor je aanmelding voor de Spaanse Woordentrainer. Helaas kan de beheerder je op dit moment geen toegang geven. Heb je vragen? Stuur dan gerust een mail.',
    en: 'Thank you for registering for the Spanish Vocabulary Trainer. Unfortunately the administrator cannot give you access at this time. If you have questions, feel free to send an email.',
    es: 'Gracias por registrarte en el Entrenador de vocabulario español. Lamentablemente, el administrador no puede darte acceso en este momento. Si tienes preguntas, no dudes en escribirnos.'
  }
};

function mailRequester_(r, kind) {
  const t = REQUESTER_TEXT[kind];
  const hi = r.name ? ' ' + r.name : '';
  const line = '\n— — —\n';
  const body = [
    'Hallo' + hi + ',\n\n' + t.nl + '\n\n' + CONFIG.APP_URL + '\n\n' + CONFIG.SIGNATURE.nl,
    'Hi' + hi + ',\n\n' + t.en + '\n\n' + CONFIG.APP_URL + '\n\n' + CONFIG.SIGNATURE.en,
    'Hola' + hi + ',\n\n' + t.es + '\n\n' + CONFIG.APP_URL + '\n\n' + CONFIG.SIGNATURE.es
  ].join('\n' + line + '\n') + '\n\n' + CONFIG.COPYRIGHT;
  MailApp.sendEmail({ to: r.email, subject: t.subject, body: body, name: CONFIG.SENDER_NAME, replyTo: CONFIG.ADMIN_EMAIL });
}
