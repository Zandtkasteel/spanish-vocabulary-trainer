/**
 * Spaanse woordentrainer A1/A2 – dagelijkse zelftest en gebruikersrapport (23-12-2026, getest met app v9.40)
 *
 * Extra bestand in hetzelfde Apps Script-project als Code.gs; gebruikt CONFIG uit Code.gs en verandert daar niets aan.
 * Stuurt één keer per dag (tussen ±09:30 en 10:00, na de reset van de gratis Firestore-daglimiet) één mail
 * naar CONFIG.ADMIN_EMAIL met:
 *  1. de zelftest: website, bestanden, versienummers, toetsvragen, Firestore, beveiligingsregels, woordenlijst, mailscript;
 *  2. het gebruik per gebruiker: gisteren, en week, maand en jaar tot en met gisteren.
 * Leest per dag ongeveer 20 documenten plus 3 per gebruiker. Schrijft alleen het testdocument diagnostics/selftest-mail.
 *
 * Instellen: zie apps-script/INSTALLATIE_DAGRAPPORT.txt. Kort: plak dit bestand en appsscript.json en voer
 * setupDailyReport uit. Los versturen: sendDailyReport. Uitzetten: stopDailyReport.
 */

const REPORT = {
  HOUR: 9,
  MINUTE: 45,                         // Google kiest zelf een moment binnen 15 minuten hiervan
  TIMEZONE: 'Europe/Amsterdam',
  CATS: ['Woorden', 'Werkwoorden', 'Onregelmatige werkwoorden', 'Vervoegingen regelmatig',
    'Vervoegingen onregelmatig', 'Getallen', 'Kloktijden', 'Jaardagen'],   // zelfde volgorde als PACK_CATS in vocabulary-pack.js
  PRIVATE_COLLECTIONS: ['users', 'accessRequests', 'adminMessages'],       // mogen zonder inloggen nooit leesbaar zijn
  ICON: { ok: '✅', warn: '⚠️', fail: '❌' },
  COLOR: { ok: '#e3f6ea', warn: '#fff3d6', fail: '#ffe1e1' }
};

/** Eenmalig uitvoeren: maakt de dagelijkse trigger en stuurt meteen het eerste rapport. */
function setupDailyReport() {
  stopDailyReport();
  ScriptApp.newTrigger('sendDailyReport').timeBased().everyDays(1)
    .atHour(REPORT.HOUR).nearMinute(REPORT.MINUTE).inTimezone(REPORT.TIMEZONE).create();
  sendDailyReport();
  Logger.log('Klaar: elke dag rond ' + REPORT.HOUR + ':' + REPORT.MINUTE + ' een rapport naar ' + CONFIG.ADMIN_EMAIL + '.');
}

/** Stopt alleen het dagrapport; de mails bij toegangsaanvragen blijven werken. */
function stopDailyReport() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'sendDailyReport')
    .forEach(t => ScriptApp.deleteTrigger(t));
}

/** Wordt door de trigger aangeroepen; kan ook met de hand worden uitgevoerd. */
function sendDailyReport() {
  const now = new Date();
  const checks = runSelfTest_(now);
  let usage = null, usageError = '';
  try { usage = loadUsage_(now); } catch (e) { usageError = e.message; }
  const mail = buildReportMail_(now, checks, usage, usageError);
  MailApp.sendEmail({ to: CONFIG.ADMIN_EMAIL, subject: mail.subject, body: mail.text, htmlBody: mail.html, name: CONFIG.SENDER_NAME });
  Logger.log(mail.subject);
}

/* ---------------- Zelftest ---------------- */

function runSelfTest_(now) {
  const results = [];
  const check = (name, fn) => {
    let r;
    try { r = fn(); } catch (e) { r = { state: 'fail', detail: e.message, fix: e.fix || '' }; }
    r.name = name;
    results.push(r);
  };
  const ok = detail => ({ state: 'ok', detail: detail });
  const problem = (state, detail, fix) => ({ state: state, detail: detail, fix: fix });
  const site = {};
  const need = name => { if (site[name] === undefined) throw new Error('Niet te controleren: ' + (name === 'version' ? 'het versienummer' : name === 'files' ? 'de bestandenlijst' : name) + ' ontbreekt.'); return site[name]; };

  check('Website bereikbaar', () => {
    const basic = ['index.html', 'sw.js', 'tests-data.json', 'firestore.rules'], got = fetchSiteAll_(basic);
    basic.forEach(f => { if (got[f].code === 200) site[f] = got[f].text; });
    const missing = basic.filter(f => got[f].code !== 200);
    if (missing.length) return problem('fail', 'Niet te laden: ' + missing.map(f => f + ' (HTTP ' + got[f].code + ')').join(', ') + '.', 'Open de app zelf en controleer op GitHub of Pages klaar is met publiceren.');
    const m = site['index.html'].match(/<meta content="([^"]+)" name="app-version"|<meta name="app-version" content="([^"]+)"/);
    if (!m) return problem('fail', 'Geen versienummer gevonden in index.html.', 'Controleer de laatste publicatie op GitHub.');
    site.version = m[1] || m[2];
    return ok('Online staat v' + site.version + '.');
  });

  check('Alle appbestanden aanwezig', () => {
    const core = need('sw.js').match(/const CORE\s*=\s*\[([\s\S]*?)\];/);
    if (!core) return problem('fail', 'Bestandslijst CORE niet gevonden in sw.js.', 'Controleer sw.js.');
    const files = (core[1].match(/'[^']+'/g) || []).map(s => s.slice(1, -1).replace(/^\.\//, '').replace(/\?.*$/, '')).filter(Boolean);
    const found = fetchSiteAll_(files);
    const missing = files.filter(f => found[f].code !== 200);
    site.files = found;
    return missing.length
      ? problem('fail', 'Niet te laden: ' + missing.map(f => f + ' (HTTP ' + found[f].code + ')').join(', ') + '.', 'Controleer of deze bestanden in GitHub staan en of GitHub Pages klaar is met publiceren.')
      : ok(files.length + ' bestanden gecontroleerd.');
  });

  check('Versienummers gelijk', () => {
    const v = need('version'), odd = [];
    const cache = (need('sw.js').match(/const CACHE\s*=\s*'([^']+)'/) || [])[1];
    if (cache !== 'spaans-v' + v.replace('.', '-')) odd.push('sw.js: cache ' + cache);
    const texts = { 'index.html': need('index.html'), 'sw.js': need('sw.js') };
    const files = need('files');
    Object.keys(files).forEach(f => { if (/\.(js|html)$/.test(f)) texts[f] = files[f].text; });
    Object.keys(texts).forEach(f => {
      // Alleen echte verwijzingen: src="…", import … from '…' en de lijst in sw.js.
      const re = f === 'sw.js' ? /'\.\/[^']*\?v=([\d.]+)'/g : /(?:src="|from\s*')[^"']*\?v=([\d.]+)["']/g;
      const wrong = {};
      let m;
      while ((m = re.exec(texts[f]))) if (m[1] !== v) wrong[m[1]] = true;
      if (Object.keys(wrong).length) odd.push(f + ': ' + Object.keys(wrong).join(', '));
    });
    return odd.length
      ? problem('warn', 'Afwijkend van v' + v + ': ' + odd.join(' · ') + '.', 'Trek de versienummers gelijk; anders kan een oud bestand uit de cache blijven komen.')
      : ok('Pagina’s, scripts en cache staan allemaal op v' + v + '.');
  });

  check('Toetsvragen A1 en A2', () => {
    const bank = JSON.parse(need('tests-data.json')), bad = [];
    ['A1', 'A2'].forEach(level => {
      const list = bank[level] || [];
      if (list.length !== 60) bad.push(level + ' heeft ' + list.length + ' vragen in plaats van 60');
      list.forEach(q => {
        // Per onderdeel moeten a), b) en c) in de vraagtekst staan.
        const options = l => (q.text.match(new RegExp('(?:^|\\s)' + l + '\\)', 'g')) || []).length;
        const good = q.answers && q.answers.length && q.answers.every(a => /^[abc]$/.test(a)) &&
          ['a', 'b', 'c'].every(l => options(l) >= q.answers.length);
        if (!good) bad.push(level + ' vraag ' + q.id);
      });
    });
    return bad.length
      ? problem('fail', 'Niet in orde: ' + bad.join(', ') + '.', 'Controleer tests-data.json: elke vraag heeft per onderdeel antwoord a, b en c nodig.')
      : ok('2 × 60 vragen, elk met alle antwoorden.');
  });

  check('Firestore schrijven, lezen en verwijderen', () => {
    const path = 'documents/diagnostics/selftest-mail', stamp = now.toISOString();
    firestore_('patch', path, { fields: { at: { timestampValue: stamp } } });
    let back;
    try { back = firestore_('get', path); } finally { firestore_('delete', path); }
    if (!back.fields || !back.fields.at || Date.parse(back.fields.at.timestampValue) !== now.getTime()) throw new Error('Teruglezen gaf een ander resultaat.');
    return ok('Testdocument geschreven, teruggelezen en verwijderd.');
  });

  check('Privégegevens afgeschermd', () => {
    // Bewust zonder inloggegevens, zoals een willekeurige bezoeker van internet.
    const codes = REPORT.PRIVATE_COLLECTIONS.map(c => [c, UrlFetchApp.fetch(firestoreUrl_('documents/' + c + '?pageSize=1'), { muteHttpExceptions: true }).getResponseCode()]);
    const open = codes.filter(x => x[1] === 200).map(x => x[0]);
    if (open.length) return problem('fail', 'Zonder inloggen leesbaar: ' + open.join(', ') + '!', 'Publiceer firestore.rules opnieuw (GitHub > Actions > Firestore-regels publiceren) en controleer daarna opnieuw.');
    const other = codes.filter(x => x[1] !== 403);
    return other.length
      ? problem('warn', 'Onverwacht antwoord: ' + other.map(x => x[0] + ' HTTP ' + x[1]).join(', ') + '.', 'Meestal tijdelijk; kijk of het morgen weg is.')
      : ok('Zonder inloggen geweigerd: ' + REPORT.PRIVATE_COLLECTIONS.join(', ') + '.');
  });

  check('Beveiligingsregels gelijk aan GitHub', () => {
    const repo = need('firestore.rules'), clean = s => s.replace(/\r\n/g, '\n').trim();
    const version = (repo.match(/\/\/\s*Versie\s+(v\d+\.\d+)/i) || [])[1] || '?';
    let live;
    try {
      const base = 'https://firebaserules.googleapis.com/v1/';
      const release = google_('get', base + 'projects/' + CONFIG.PROJECT_ID + '/releases/cloud.firestore');
      live = google_('get', base + release.rulesetName).source.files.map(f => f.content).join('\n');
    } catch (e) {
      return problem('warn', 'Live regels niet op te halen: ' + e.message, 'Plak ook de nieuwe appsscript.json en voer setupDailyReport opnieuw uit (extra toestemming: Firebase bekijken).');
    }
    return clean(live) === clean(repo)
      ? ok('Live regels zijn versie ' + version + ', gelijk aan GitHub.')
      : problem('fail', 'De live regels zijn anders dan firestore.rules ' + version + ' op GitHub.', 'GitHub > Actions > Firestore-regels publiceren > Run workflow.');
  });

  check('Woordenlijst', () => {
    const packs = {}, bad = [], parts = [];
    let total = 0;
    query_('documents', { from: [{ collectionId: 'vocabularyPacks' }], limit: 20 }).forEach(d => { packs[d.id] = d.data; });
    REPORT.CATS.forEach((cat, i) => {
      const p = packs[String(i + 1)];
      if (!p || p.cat !== cat) { bad.push(cat + ': woordpakket ontbreekt'); return; }
      const words = JSON.parse(p.words), seen = {};
      const single = count_({ from: [{ collectionId: 'vocabulary' }], where: equal_('cat', cat) });
      let empty = 0, twice = 0;
      words.forEach(w => {
        const nl = String(w[0] || '').trim(), es = String(w[1] || '').trim(), k = (nl + '|' + es).toLowerCase();
        if (!nl || !es) empty++;
        if (seen[k]) twice++;
        seen[k] = true;
      });
      total += words.length;
      parts.push(cat + ' ' + words.length);
      if (!words.length) bad.push(cat + ': leeg');
      if (words.length !== single) bad.push(cat + ': pakket ' + words.length + ', losse woorden ' + single);
      if (empty) bad.push(cat + ': ' + empty + ' zonder Nederlands of Spaans');
      if (twice) bad.push(cat + ': ' + twice + ' dubbel');
    });
    return bad.length
      ? problem('warn', bad.join(' · ') + '.', 'Verbeter het zo nodig in de Google Sheet en importeer de woorden opnieuw.')
      : ok(total + ' woorden: ' + parts.join(', ') + '.');
  });

  check('Mails bij toegangsaanvragen', () => {
    const active = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'checkAccessRequests');
    if (!active) return problem('fail', 'De controle op nieuwe aanvragen staat niet aan.', 'Voer in Apps Script de functie setup uit.');
    const last = Number(PropertiesService.getScriptProperties().getProperty('lastCheck'));
    if (!last) return problem('warn', 'De controle staat aan, maar Code.gs is nog een versie van vóór v9.33.', 'Plak de nieuwste Code.gs uit GitHub; die leest veel minder.');
    const minutes = Math.round((now.getTime() - last) / 60000);
    return minutes > 60
      ? problem('fail', 'Laatste geslaagde controle was ' + stamp_(new Date(last)) + '.', 'Kijk in Apps Script bij Uitvoeringen naar de foutmelding.')
      : ok('Laatste geslaagde controle: ' + stamp_(new Date(last)) + '.');
  });

  return results;
}

/** Haalt bestanden op en probeert mislukte bestanden één keer opnieuw. Geeft {bestand: {code, text}}. */
function fetchSiteAll_(files) {
  const out = {};
  const load = list => {
    if (!list.length) return;
    UrlFetchApp.fetchAll(list.map(f => ({ url: CONFIG.APP_URL + f + '?nocache=' + Date.now(), muteHttpExceptions: true })))
      .forEach((res, i) => { out[list[i]] = { code: res.getResponseCode(), text: /\.(js|html|json|rules)$/.test(list[i]) ? res.getContentText('UTF-8') : '' }; });
  };
  load(files);
  const failed = files.filter(f => out[f].code !== 200);
  if (failed.length) { Utilities.sleep(5000); load(failed); }
  return out;
}

/* ---------------- Gebruik per gebruiker ---------------- */

/** Zelfde telling als Beheer > Gebruikers > Gebruik per gebruiker, maar tot en met gisteren. */
function loadUsage_(now) {
  const p = periods_(dayKey_(now));
  const users = query_('documents', { from: [{ collectionId: 'users' }] });
  const active = users.filter(u => u.data.status === 'active');
  const years = [p.year.from.slice(0, 4), p.week.from.slice(0, 4)].filter((y, i, a) => a.indexOf(y) === i);
  const days = {};
  const names = [];
  active.forEach(u => years.forEach(y => names.push('projects/' + CONFIG.PROJECT_ID + '/databases/(default)/documents/users/' + u.id + '/usage/' + y)));
  for (let i = 0; i < names.length; i += 100) {
    firestore_('post', 'documents:batchGet', { documents: names.slice(i, i + 100) }).filter(x => x.found).forEach(x => {
      const uid = x.found.name.split('/').slice(-3)[0];
      days[uid] = Object.assign(days[uid] || {}, fields_(x.found.fields).days);
    });
  }
  const rows = active.map(u => {
    const row = { name: u.data.username || u.data.email || 'Onbekende gebruiker', email: u.data.email || '', lastSeen: u.data.lastSeen || '' };
    Object.keys(p).forEach(k => { row[k] = sum_(days[u.id] || {}, p[k]); });
    return row;
  });
  rows.sort((a, b) => b.day.s - a.day.s || b.week.s - a.week.s || b.month.s - a.month.s || b.year.s - a.year.s || a.name.localeCompare(b.name));
  const createdOn = u => u.data.createdAt ? dayKey_(new Date(u.data.createdAt)) : '';
  return {
    periods: p,
    rows: rows,
    blocked: users.length - active.length,
    fresh: users.filter(u => createdOn(u) === p.day.to).map(u => u.data.username || u.data.email),
    requests: count_({ from: [{ collectionId: 'accessRequests' }], where: equal_('status', 'pending') }),
    messages: count_({ from: [{ collectionId: 'adminMessages' }], where: equal_('status', 'new') })
  };
}

/** Kalenderperiodes tot en met gisteren; de week begint op maandag. today = 'jjjj-mm-dd'. */
function periods_(today) {
  const day = 24 * 3600 * 1000, iso = d => d.toISOString().slice(0, 10);
  const y = new Date(Date.parse(today + 'T12:00:00Z') - day), to = iso(y);
  return {
    day: { from: to, to: to },
    week: { from: iso(new Date(y.getTime() - (y.getUTCDay() + 6) % 7 * day)), to: to },
    month: { from: to.slice(0, 8) + '01', to: to },
    year: { from: to.slice(0, 5) + '01-01', to: to }
  };
}

function sum_(days, range) {
  const r = { s: 0, e: 0, q: 0 };
  Object.keys(days).forEach(k => {
    if (k >= range.from && k <= range.to) ['s', 'e', 'q'].forEach(f => { r[f] += Number(days[k][f]) || 0; });
  });
  return r;
}

/* ---------------- Mail ---------------- */

function buildReportMail_(now, checks, usage, usageError) {
  const n = s => checks.filter(c => c.state === s).length;
  const fails = n('fail') + (usage ? 0 : 1), warns = n('warn');
  const plural = (x, one, more) => x + ' ' + (x === 1 ? one : more);
  const verdict = [fails ? plural(fails, 'fout', 'fouten') : 'geen fouten'].concat(warns ? [plural(warns, 'waarschuwing', 'waarschuwingen')] : []).join(', ');
  const icon = REPORT.ICON[fails ? 'fail' : warns ? 'warn' : 'ok'];
  const activeCount = usage ? usage.rows.filter(r => r.day.s || r.day.e || r.day.q).length : 0;
  const subject = icon + ' Dagrapport Spaanse woordentrainer: ' + verdict + (usage ? ', ' + activeCount + ' van ' + usage.rows.length + ' gebruikers actief gisteren' : '');
  // Problemen bovenaan.
  const order = { fail: 0, warn: 1, ok: 2 };
  const sorted = checks.map((c, i) => [c, i]).sort((a, b) => order[a[0].state] - order[b[0].state] || a[1] - b[1]).map(x => x[0]);

  const text = ['Dagrapport van ' + stamp_(now), '', 'ZELFTEST: ' + verdict];
  sorted.forEach(c => text.push(REPORT.ICON[c.state] + ' ' + c.name + ': ' + c.detail + (c.state !== 'ok' && c.fix ? ' Wat te doen: ' + c.fix : '')));
  const cell = 'padding:6px 5px;border-bottom:1px solid #d5dee8;vertical-align:top;';
  const html = ['<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.4;color:#17304c;max-width:720px">',
    '<p>Dagrapport van ' + stamp_(now) + '</p><h2 style="font-size:18px">Zelftest: ' + esc_(verdict) + '</h2>'];
  sorted.forEach(c => html.push('<div style="margin:6px 0;padding:8px 10px;border-radius:9px;background:' + REPORT.COLOR[c.state] + '"><strong>' +
    REPORT.ICON[c.state] + ' ' + esc_(c.name) + '</strong><br>' + esc_(c.detail) + (c.state !== 'ok' && c.fix ? '<br><b>Wat te doen:</b> ' + esc_(c.fix) : '') + '</div>'));
  const testNote = 'Niet getest, want dat kan alleen in een browser: inloggen, knoppen en schermen, geluid en de import uit Google Sheets. Gebruik daarvoor de Testpagina beheer in de app.';
  text.push('', testNote);
  html.push('<p style="color:#5a6b7d;font-size:12px">' + testNote + '</p>', '<h2 style="font-size:18px">Gebruik per gebruiker</h2>');
  text.push('', 'GEBRUIK PER GEBRUIKER');

  if (!usage) {
    text.push('❌ Ophalen mislukt: ' + usageError);
    html.push('<p>❌ Ophalen mislukt: ' + esc_(usageError) + '</p>');
  } else {
    const p = usage.periods;
    const cols = [['day', 'Gisteren', dateLabel_(p.day.to)], ['week', 'Week', 'v.a. ' + dateLabel_(p.week.from)],
      ['month', 'Maand', 'v.a. ' + dateLabel_(p.month.from)], ['year', 'Jaar', p.year.to.slice(0, 4)]];
    const facts = [
      'Actieve accounts: ' + usage.rows.length + (usage.blocked ? ' (en ' + usage.blocked + ' geblokkeerd)' : ''),
      'Nieuw gisteren: ' + (usage.fresh.length ? usage.fresh.join(', ') : 'niemand'),
      'Openstaande toegangsaanvragen: ' + usage.requests,
      'Nieuwe berichten: ' + usage.messages
    ];
    const total = { name: 'Totaal', email: '', lastSeen: '' };
    cols.forEach(c => { total[c[0]] = usage.rows.reduce((a, r) => ({ s: a.s + r[c[0]].s, e: a.e + r[c[0]].e, q: a.q + r[c[0]].q }), { s: 0, e: 0, q: 0 }); });
    const parts = v => v.s || v.e || v.q ? [duration_(v.s), v.e + ' oef.', v.q + ' vr.'] : ['–'];
    text.push(facts.join('\n'), '');
    html.push('<p>' + facts.map(esc_).join('<br>') + '</p>',
      '<table style="border-collapse:collapse;width:100%;font-size:13px"><tr style="background:#e7f0fa"><th align="left" style="' + cell + '">Gebruiker</th>' +
      cols.map(c => '<th align="right" style="' + cell + 'white-space:nowrap">' + c[1] + '<br><span style="font-weight:normal;font-size:11px">' + c[2] + '</span></th>').join('') + '</tr>');
    usage.rows.concat([total]).forEach(r => {
      const isTotal = r === total;
      const sub = [r.email && r.email !== r.name ? r.email : '', isTotal ? '' : 'laatst gezien: ' + (r.lastSeen ? stamp_(new Date(r.lastSeen)) : 'onbekend')].filter(Boolean);
      text.push(r.name + (sub.length ? ' (' + sub.join(', ') + ')' : ''));
      cols.forEach(c => text.push('  ' + c[1] + ' ' + c[2] + ': ' + parts(r[c[0]]).join(', ')));
      html.push('<tr' + (isTotal ? ' style="background:#f2f6fa;font-weight:bold"' : '') + '><td style="' + cell + 'word-break:break-word">' + esc_(r.name) +
        sub.map(s => '<br><span style="color:#5a6b7d;font-size:11px">' + esc_(s) + '</span>').join('') + '</td>' +
        cols.map(c => '<td align="right" style="' + cell + 'white-space:nowrap">' + parts(r[c[0]]).map(esc_).join('<br>') + '</td>').join('') + '</tr>');
    });
    html.push('</table>');
    const usageNote = 'Week, maand en jaar lopen tot en met gisteren. Oef. = afgeronde oefeningen, vr. = beantwoorde vragen; 1 u 15 = 1 uur en 15 minuten online.';
    text.push('', usageNote);
    html.push('<p style="color:#5a6b7d;font-size:12px">' + usageNote + '</p>');
  }
  text.push('', CONFIG.APP_URL);
  html.push('<p><a href="' + CONFIG.APP_URL + '">Open de app</a></p></div>');
  return { subject: subject, text: text.join('\n'), html: html.join('\n') };
}

function esc_(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function dayKey_(d) { return Utilities.formatDate(d, REPORT.TIMEZONE, 'yyyy-MM-dd'); }
function stamp_(d) { return Utilities.formatDate(d, REPORT.TIMEZONE, 'd-M-yyyy HH:mm'); }
function dateLabel_(key) { return Number(key.slice(8)) + '-' + Number(key.slice(5, 7)); }
function duration_(s) {
  if (s > 0 && s < 60) return '< 1 min';
  const m = Math.floor(s / 60), h = Math.floor(m / 60);
  return h ? h + ' u ' + ('0' + m % 60).slice(-2) : m + ' min';
}

/* ---------------- Firestore en Google (REST, met de rechten van dit Google-account) ---------------- */

function firestoreUrl_(path) {
  return 'https://firestore.googleapis.com/v1/projects/' + CONFIG.PROJECT_ID + '/databases/(default)/' + path;
}

function firestore_(method, path, body) { return google_(method, firestoreUrl_(path), body); }

function google_(method, url, body) {
  const options = {
    method: method,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': CONFIG.PROJECT_ID },
    muteHttpExceptions: true
  };
  if (body) { options.contentType = 'application/json'; options.payload = JSON.stringify(body); }
  const res = UrlFetchApp.fetch(url, options), code = res.getResponseCode();
  if (code !== 200) {
    let message = res.getContentText().slice(0, 300);
    try { const j = JSON.parse(res.getContentText()); message = (Array.isArray(j) ? j[0] : j).error.message; } catch (e) { /* geen JSON: ruwe tekst tonen */ }
    const err = new Error('Google gaf HTTP ' + code + ': ' + message);
    if (code === 429) err.fix = 'De gratis daglimiet van Firestore is bereikt; die begint elke dag rond 09:00 opnieuw.';
    throw err;
  }
  return JSON.parse(res.getContentText() || '{}');
}

/** Documenten als [{id, data}]. */
function query_(parent, structuredQuery) {
  return firestore_('post', parent + ':runQuery', { structuredQuery: structuredQuery })
    .filter(x => x.document)
    .map(x => ({ id: x.document.name.split('/').pop(), data: fields_(x.document.fields) }));
}

/** Aantal documenten; kost één leesactie per 1000. */
function count_(structuredQuery) {
  const res = firestore_('post', 'documents:runAggregationQuery', { structuredAggregationQuery: { structuredQuery: structuredQuery, aggregations: [{ alias: 'n', count: {} }] } });
  return Number(res[0].result.aggregateFields.n.integerValue);
}

function equal_(field, value) { return { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } }; }

/** Firestore-velden naar gewone waarden (tijdstippen blijven ISO-tekst). */
function fields_(fields) {
  const out = {};
  Object.keys(fields || {}).forEach(k => { out[k] = value_(fields[k]); });
  return out;
}

function value_(v) {
  if ('integerValue' in v) return Number(v.integerValue);
  if ('mapValue' in v) return fields_(v.mapValue.fields);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(value_);
  if ('nullValue' in v) return null;
  return v[Object.keys(v)[0]];
}
