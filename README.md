## v9.47 - Uitnodigingen rechtstreeks gemaild
Versie 9.47: de knop 📧 Verstuur uitnodiging in Beheer verstuurt de uitnodiging nu rechtstreeks vanuit zandtkasteel@gmail.com, ook vanaf een telefoon. De mail vertrekt binnen ongeveer 5 minuten en bij Uitnodigingen staat of hij is verstuurd of mislukt.
Technisch: app.js zet mailStatus 'queued' met onderwerp en tekst op invites/{e-mail}; apps-script/Code.gs (zelf plakken in Apps Script) verstuurt de mail en schrijft 'sent' of 'failed' terug. Het script meldt zich in settings/mailer; is dat ouder dan een uur, dan valt de knop terug op Gmail of de mail-app. Oude uitnodigingen hebben geen mailStatus en worden nooit gemaild. firestore.rules niet gewijzigd (blijft v9.36).

## v9.45 - Uitnodiging direct via Gmail van de beheerder
Versie 9.45: op de computer opent de knop 📧 Verstuur uitnodiging in Beheer nu direct Gmail van zandtkasteel@gmail.com, met ontvanger, onderwerp en tekst ingevuld. De beheerder klikt zelf op Verzenden. Op een telefoon of tablet opent de mail-app.
Technisch: #mailInvite in app.js opent op de computer een Gmail-opstellink via accounts.google.com/AccountChooser (gmailComposeUrl); op touch-apparaten blijft het mailto, omdat Gmail-opstellinks daar niet werken. firestore.rules niet gewijzigd (blijft v9.36).

## v9.44 - Uitnodiging: inloggen met of zonder Google
Versie 9.44: de uitnodiging van de beheerder legt nu uit dat een Google-account niet verplicht is, met aparte stappen voor inloggen met en zonder Google.
Technisch: alleen de teksten van spaansInvitation in pwa-actions.js. firestore.rules niet gewijzigd (blijft v9.36).

## v9.43 - Installeren op iPhone en duidelijke uitnodiging
Versie 9.43: app installeren toont op een iPhone of iPad nu de juiste stappen, met de deelknop erbij. De uitleg is er ook in het Engels en Spaans. De uitnodiging van de beheerder legt nu uit hoe je de app installeert op iPhone, iPad en Android, en gebruikt het juiste adres van de app.
Technisch: install-tip.js vult #installHelpBody per taal en apparaat (iPhone/iPad: alleen de iOS-stappen; iOS kent geen beforeinstallprompt). De teksten van de uitnodiging (Beheer) en Deel de app staan in pwa-actions.js (spaansInvitation, shareText) en volgen de taal van de app. De uitnodiging verwees nog naar fvdzandt.github.io; nu volgt het adres uit de app zelf. apps-script/Code.gs: goedkeuringsmail met dezelfde iPhone-stappen (zelf plakken in Apps Script). firestore.rules niet gewijzigd (blijft v9.36).

## v9.42 - Winnaar in de samenvatting en punten in de ranglijst van uitdagingen
Versie 9.42: speel je een uitdaging als laatste, dan laat het resultaatvenster behalve goed en fout ook zien wie er heeft gewonnen, met de score van jullie allebei. De ranglijst van de uitdagingen toont nu gespeeld, gewonnen, gelijk, verloren en punten: 2 voor winst, 1 voor gelijkspel en 0 voor verlies.
Technisch: competition.js haalt na het opslaan de resultaten op (loadOutcome) en geeft de uitslag als outcome door aan showSessionResult in session-result.js. De ranglijst (loadLeaderboard) sorteert op punten, dan gewonnen, dan minst gespeeld. De winnaarregel blijft compareResults(). Lukt het ophalen niet, dan verschijnt het venster zonder uitslag. firestore.rules niet gewijzigd (blijft v9.36).

## v9.41 - Uitdrukking van de dag
Versie 9.41: op het hoofdscherm staat elke dag een andere Spaanse uitdrukking met de vertaling eronder. Met 🔊 beluister je hem.
Technisch: nieuw bestand daily-expression.js met 179 uitdrukkingen [es, nl, en], zonder Firebase. De keuze volgt uit de lokale datum (dagnummer modulo aantal), dus iedereen ziet dezelfde. #dailyExpression heeft class session-setting en is daardoor verborgen tijdens een oefening; bij Zinnen bouwen via CSS. Bij Spaanse menutaal wordt de Nederlandse vertaling getoond. Bestand staat in CORE van sw.js. firestore.rules niet gewijzigd.

## v9.40 - Uitspraak bij uitdagingen en niveautoetsen
Versie 9.40: in een uitdaging hoor je na elk antwoord het juiste Spaanse woord, behalve bij een uitdaging op tijd. In de niveautoetsen A1 en A2 hoor je het antwoord dat je kiest; of het goed is, zie je pas aan het eind. Met 🔊 Herhaal uitspraak luister je nog een keer. Staat Automatische Spaanse uitspraak in Instellingen uit, dan hoor je het woord alleen via die knop.
Technisch: speak() staat nu in het nieuwe speech.js en wordt gebruikt door app.js en competition.js (ongewijzigd gedrag in app.js). competition.js leest localStorage spaans-auto-speak bij elk antwoord. tests.js haalt de antwoordteksten uit de vraagtekst (optionTexts). competition.js: geen geluid en geen knop als timed=true. tests-data.json: bij A2 vraag 24 ontbrak antwoord c (Cuál), toegevoegd. speech.js staat in CORE van sw.js. firestore.rules niet gewijzigd.

## v9.39 - Knop Doorgaan naar de eigen pagina
Versie 9.39: na het klikken op de link in de bevestigingsmail klik je op Doorgaan. Je komt dan op de eigen pagina van de app, die laat zien dat je aanvraag naar de beheerder is verstuurd.
Technisch: Firebase weigert het wijzigen van de actie-URL ("An error occurred when updating action URL"). Daarom krijgt sendEmailVerification als continue-URL account.html?mode=confirmed (met taal en uid, geen e-mailadres). Die pagina controleert de bevestiging bij Firebase en verstuurt of toont de aanvraag; niet ingelogd in deze browser = één keer inloggen. Wachtwoord vergeten blijft via de standaardpagina van Firebase lopen. firestore.rules en Code.gs niet gewijzigd.

## v9.38 - Eigen pagina na de bevestigingsmail
Versie 9.38: na het klikken op de link in de bevestigingsmail zie je nu een eigen pagina van de app. Die laat zien dat je aanvraag naar de beheerder is verstuurd en dat je een mail krijgt zodra je aanmelding is goedgekeurd. Open je de link op een ander apparaat, dan log je op die pagina één keer in.
Technisch: nieuw account.html + account-action.js, bedoeld als actie-URL in Firebase Authentication > Templates (geldt voor alle mails). verifyEmail bevestigt het adres en maakt accessRequests/{e-mail} aan als de aanvrager in deze browser is ingelogd, anders na één keer inloggen; resetPassword stelt een nieuw wachtwoord in; andere acties gaan door naar de standaardpagina van Firebase. sw.js bewaart de adressen met eenmalige code niet. app.js: een open app merkt nu ook dat de bevestigingspagina in een ander tabblad het account al heeft bijgewerkt. In Beheer opent de melding 🙋 in de kop nu direct de groep Gebruikers (bleef dichtgeklapt) en noemen de bevestigingsvraag en melding bij Goedkeuren nu de automatische mail (Apps Script). firestore.rules en Code.gs niet gewijzigd.

## v9.37 - Naam bij een nieuw account
Versie 9.37: bij een nieuw account met e-mail en wachtwoord vul je nu ook je naam in. De bevestigingsmail begint dan met je naam, en de beheerder ziet je naam bij je aanvraag.
Technisch: veld #loginName (alleen bij Nieuw account) in #loginDialog; app.js zet de naam met updateProfile als weergavenaam voordat sendEmailVerification wordt aangeroepen, zodat Firebase %DISPLAY_NAME% kan invullen. Mislukt het opslaan van de naam, dan gaat de mail toch weg, zonder naam. access-requests.js en het Apps Script gebruikten de weergavenaam al. firestore.rules niet gewijzigd.

## v9.36 - Gebruiker verwijderen in Beheer
Versie 9.36: de beheerder kan een gebruiker, of iemand die alleen toegang heeft aangevraagd, in één keer uit de app verwijderen.
Technisch: nieuw admin-delete-user.js (geïmporteerd door app.js en access-requests.js). Wist users/{uid} met scores, activity, levelTests, usage en prefs, plus usernames, weeklyRankings, adminMessages, invites en accessRequests van die gebruiker. Eerst gaat status op 'removed' (geen schrijfacties meer mogelijk), het profiel zelf gaat als laatste weg, zodat een onderbroken poging herhaald kan worden. Uitdagingen (competitions) blijven staan, omdat ze ook bij de tegenstander horen. Het inlogaccount in Firebase Authentication moet in de console worden verwijderd (Spark). firestore.rules v9.36: alleen de beheerder mag dit, nooit bij het eigen account.

## v9.35 - Deel de app alleen voor de beheerder
Versie 9.35: deel de app in Instellingen is nu alleen zichtbaar voor de beheerder.
Technisch: #settingsShareBtn staat standaard op hidden in index.html; updateAdmin in settings-menu-layout.js toont de knop tegelijk met Beheer (volgt #adminBtn uit app.js). firestore.rules niet gewijzigd.

## v9.34 - Woordenimport via het project van de app
Versie 9.34: woorden importeren uit Google Sheets loopt nu via het Google-project van de app zelf. Alleen de beheerder merkt dit: Google vraagt bij de eerste import één keer opnieuw om toestemming.
Technisch: GOOGLE_CLIENT in app.js verwijst naar de OAuth-client "Woordenimport" in Google Cloud-project spanish-vocabulary-trainer (was: privéproject HAgoogle). Scope blijft spreadsheets.readonly. De Firebase-client voor het inloggen met Google is niet gewijzigd. Teksten op de Testpagina beheer verwijzen naar het nieuwe project. firestore.rules niet gewijzigd (blijft v9.33).

## v9.33 - Veel minder leesacties in Firestore
Versie 9.33: de app gebruikt veel minder van de gratis database: de woordenlijst wordt in één keer geladen in plaats van woord voor woord. Daardoor wordt de daglimiet niet meer zo snel bereikt en start de app sneller op een nieuw apparaat. Is de database toch even niet bereikbaar, dan krijg je een duidelijke melding.
Technisch: oorzaak van "Quota exceeded" (429): elk woord is een document in vocabulary (bijna 4.000), dus elke volledige laadbeurt en elke nieuwe uitdaging kostte bijna 4.000 van de 50.000 gratis leesacties per dag. Nieuw vocabulary-pack.js: dezelfde woorden in 8 documenten vocabularyPacks/1..8 (één per categorie, JSON-tekst). app.js volgt de pakketten; ontbreken ze, dan leest de app vocabulary zoals voorheen en maakt de app van de beheerder de pakketten één keer aan. De import schrijft alleen nog nieuwe, gewijzigde en verwijderde woorden en daarna de geraakte pakketten; vocabulary blijft de volledige reserve (terugdraaien naar v9.32 kan zonder gegevensverlies). Handmatig in de console woorden wijzigen werkt niet meer direct door: daarna importeren. challenge-notifications.js onthoudt gespeelde en beantwoorde uitdagingen en vraagt per minuut alleen nog de reactie op verstuurde uitdagingen op. De toegangscontrole per minuut slaat over als de app op de achtergrond staat en een onbereikbare database logt niemand meer uit. Testpagina beheer controleert de pakketten. apps-script/Code.gs: minder leesacties en geen foutmail bij een bereikte daglimiet. firestore.rules v9.33: vocabularyPacks (lezen: actieve gebruikers, schrijven: beheerder).

## v9.32 - Welkomstscherm blijft staan bij accountwissel
Versie 9.32: na het inloggen of wisselen van account blijft het welkomstscherm staan tot je op Doorgaan klikt. Eerder kon het na ongeveer een seconde verdwijnen, omdat de app de instellingen van het andere account laadde.
Technisch: loadUserPrefs (app.js, v8.97) herlaadt de pagina één keer als taal, thema, aantal vragen e.d. van het account afwijken van dit apparaat. Het welkomstscherm verschijnt maar één keer per sessie en kwam daarna niet terug. app.js roept nu vlak voor de herlaadactie window.keepWelcomeSplashAfterReload(loginBusy) aan; welcome-splash.js zet sessionStorage spaans-welcome-resume en toont het scherm na het herladen opnieuw, zonder openingsanimatie (klasse ws-resume). Al op Doorgaan geklikt: dan komt het niet terug. firestore.rules ongewijzigd (v9.29).

## v9.31 - Vaste keuzes bij oefeninstellingen
Versie 9.31: bij Aantal vragen kies je nu uit 5, 10, 20, 30 of 50; zelf een getal typen kan niet meer. Bij Automatisch doorgaan kies je Nooit, 1, 3, 5, 10 of 20 seconden. Had je een andere waarde, dan geldt de dichtstbijzijnde keuze.
Technisch: #limit is nu een verborgen veld en wordt alleen door de keuzeknoppen gezet. app.js snapInput zet een eerder bewaarde waarde (localStorage of users/{uid}/prefs/app) om naar de dichtstbijzijnde keuze, bij gelijke afstand de hoogste (2 s wordt 3 s); de bewaarde waarde zelf wijzigt pas als de gebruiker opnieuw kiest. Maximale wachttijd van 10 naar 20 seconden. Standaard zonder eigen keuze: 3 s (was 2 s). Ook hersteld: 'Geteld sinds versie 9.29' bij Gebruik per gebruiker (stond per ongeluk op 9.30 en was daardoor niet vertaald). firestore.rules ongewijzigd (v9.29).

## v9.30 - Uitdaging alleen voor deelnemers
Versie 9.30: uitdagingen alleen voor de deelnemers: wisselt er tijdens een uitdaging iemand van account of logt iemand uit, dan sluit de uitdaging meteen. Een ander account, ook de beheerder, kan hem niet verder spelen.
Technisch: competition.js sluit bij elke accountwissel of uitlog de geopende uitdaging (closeGame) en controleert bij openen, starten en opslaan of de ingelogde gebruiker deelnemer is (isParticipant). firestore.rules ongewijzigd (v9.29): die weigerden een resultaat van een niet-deelnemer al.

## v9.29 - Gebruik per gebruiker (beheer)
Versie 9.29: gebruik per gebruiker (beheer). De app houdt per dag bij hoe lang iemand online is en hoeveel oefeningen en vragen zijn gedaan. De beheerder ziet bij Beheer → 👥 Gebruikers → 📊 Gebruik per gebruiker de totalen van vandaag, deze week, deze maand en dit jaar. Alleen de beheerder kan deze gegevens lezen. De telling begint bij versie 9.29.
Technisch: usage-tracker.js (index, competition en tests) telt seconden zolang de pagina zichtbaar is en de laatste 5 minuten gebruikt is, plus event spaans-usage {exercises, questions} uit app.js, conversations.js, competition.js en tests.js. Tussenstand in localStorage spaans-usage-pending-{uid}; versturen elke 2 minuten, bij verbergen en na elke afgeronde oefening naar users/{uid}/usage/{jaar} {day, updatedAt, days:{datum:{s,e,q}}}. admin-usage.js toont de totalen (kalenderdag, week vanaf maandag, maand, jaar) in #adminUsage. Zinnen bouwen telt als vragen, niet als oefening. firestore.rules v9.29: alleen eigen gebruik ophogen, alleen beheerder leest. Er wordt in de browser geteld (Spark, geen Functions): niet fraudebestendig.

## v9.28 - Uitdagingen op tijd
Versie 9.28: uitdagingen op tijd. Bij het maken van een uitdaging kun je ⏱️ Op tijd spelen aanvinken (de uitleg verschijnt alleen als het vinkje aan staat). Tijdens het spelen loopt de klok zichtbaar mee boven de vraag, van de eerste vraag tot het laatste antwoord. Wie de meeste vragen goed heeft, wint; bij een gelijke score wint wie minstens 10 seconden sneller is, anders is het gelijkspel. De tijd staat bij de ranglijst van de uitdaging en in het resultaatvenster.
Technisch: competition.html vinkje #timed + uitleg #timedHelp (alleen zichtbaar als aangevinkt) en klok #challengeTimer in #quiz; competition.js slaat timed:true op in competitions/{id} (alleen indien gekozen), startTimer/finishTimer (starttijd in localStorage spaans-challenge-start-{id}-{uid}, overleeft herladen), results/{uid}.durationMs; compareResults(): score eerst, bij gelijke score wint wie ≥10 s sneller is, anders gelijk (ranglijst uitdaging, Gewonnen/Gelijk/Verloren, admin-overzicht). session-result.js optionele regel extra. i18n.js vertalingen. firestore.rules v9.28: competitions.timed (bool, optioneel), results.durationMs (int, alleen bij timed, ≥0,5 s per vraag, ≤ tijd sinds aanmaken). Tijd wordt in de browser gemeten (Spark, geen Functions): niet fraudebestendig.

## v9.27 - Leerniveaus elk op eigen regel
Versie 9.27: in Mijn statistieken staat elk leerniveau (Nieuw, Beginner, Op weg, Gevorderd, Bijna beheerst, Beheerst) op een eigen regel, met gekleurde stip en het aantal goede antwoorden op rij. De uitleg is nu ook vertaald in het Engels en Spaans.
Technisch: index.html #learningDashboard .progress-level-explanation is nu een div met <ol class="level-steps"> (stijl <style id="level-steps-v927">); vertalingen toegevoegd in i18n.js (ook de niveaunamen en omschrijvingen uit LEVELS in app.js). firestore.rules ongewijzigd.

## v9.26 - Na goedkeuring de app installeren
Versie 9.26: na goedkeuring ziet een nieuwe gebruiker op een telefoon of tablet bij de eerste keer openen (in de browser) de kaart "🎉 Welkom! Je hebt nu toegang" met de knop App installeren; niet op een computer en niet als de app al geïnstalleerd is. De goedkeuringsmail van het Apps Script legt uit hoe je de app installeert op Android en iPhone/iPad.
Technisch: app.js zet bij registratie (niet-beheerder) localStorage spaans-install-after-approval=1; access-requests.js toont bij spaans-access 'ok' kaart #installAfterApproval (alleen touch-apparaat via userAgent/iPadOS, niet standalone); knop klikt #settingsInstallBtn (bestaande installatiehulp), Niet nu/installeren/appinstalled wist de vlag. apps-script/Code.gs: installatie-uitleg in goedkeuringsmail. firestore.rules ongewijzigd (v9.22).

## v9.25 - Aanmelding direct na bevestigingslink
Versie 9.25: na het klikken op de bevestigingslink gaat de aanmelding meteen naar de beheerder, zonder opnieuw inloggen. De app controleert elke 5 seconden en bij terugkeer naar de app of het e-mailadres bevestigd is (30 minuten lang), en ook direct bij het openen via de link. Wordt de link op een ander apparaat of in een andere browser geopend, dan is daar één keer inloggen nodig.
Technisch: app.js handleAuthState (was anonieme onAuthStateChanged-callback); bij onbevestigd e-mailadres startVerifyPoll: user.reload() direct, elke 5 s en bij focus/visibilitychange, max. 30 min; bij bevestiging getIdToken(true) (claim email_verified voor de regels) en handleAuthState opnieuw. app.js zet window.spaansAccessState; access-requests.js leest die bij laden (gemist event). Melding na registratie + i18n-patroon + handleiding hoofdstuk 1 aangepast. firestore.rules ongewijzigd (v9.22).

## v9.24 - Spam-melding bij nieuw account en vriendelijkere mails
Versie 9.24: na het aanmaken van een account meldt de app dat de bevestigingsmail in de map Spam of Ongewenst kan staan, en dat je de app kunt gebruiken zodra de beheerder je toegang heeft gegeven. De mails van het Apps Script (ontvangstbevestiging en goedkeuring) zijn vriendelijker en worden verstuurd namens de makers van de Spaanse Woordentrainer (© 2026 Zandtkasteel).
Technisch: app.js melding na registratie, i18n.js patroon EN/ES, handleiding hoofdstuk 1. apps-script/Code.gs: SENDER_NAME/SIGNATURE/COPYRIGHT en nieuwe teksten. De Firebase-verificatiemail zelf: tekst is niet aanpasbaar (Firebase, tegen spam); afzendernaam, onderwerp en antwoordadres wel via de console, zie INSTALLATIE_v9.24.txt. firestore.rules ongewijzigd (v9.22).

## Dagrapport per mail (Google Apps Script, los van de app, 23-12-2026)
Elke dag rond 09:45 krijgt de beheerder één mail met de uitkomst van een zelftest en het gebruik per gebruiker (gisteren, week, maand en jaar). De app blijft v9.40 en firestore.rules is niet gewijzigd.
Technisch: apps-script/Dagrapport.gs naast Code.gs in hetzelfde Apps Script-project (gebruikt CONFIG); instellen volgens apps-script/INSTALLATIE_DAGRAPPORT.txt. appsscript.json heeft extra scope firebase.readonly om de live regels via de Firebase Rules API met firestore.rules te vergelijken. Schrijft alleen diagnostics/selftest-mail en verwijdert dat meteen. Nieuwe woordcategorie: ook REPORT.CATS aanvullen. Browsertests (inloggen, schermen, geluid, Sheets-import) blijven op de Testpagina beheer.

## Mail bij toegangsaanvragen (Google Apps Script, los van de app)
Map apps-script/: Code.gs + appsscript.json + INSTALLATIE_MAIL.txt. Draait in Google Apps Script onder het eigenaar-account van het Firebase-project, leest elke 5 minuten accessRequests via de Firestore REST API en mailt de beheerder bij een nieuwe aanvraag en de aanvrager bij ontvangst en goedkeuring. Gratis (MailApp, max. 100/dag), Spark blijft, geen sleutels in de app. Wordt niet door de app geladen.

## v9.23 - Toegangsaanvraag automatisch bij nieuw account
Versie 9.23: wie een nieuw account maakt (of voor het eerst inlogt zonder uitnodiging), stuurt bij de eerste login automatisch een toegangsaanvraag naar de beheerder; een knop indrukken is niet meer nodig. De melding na het aanmaken van een account zegt dit ook. Lukt automatisch versturen niet, dan blijft de knop Toegang aanvragen beschikbaar.
Technisch: access-requests.js verstuurt bij state 'not-invited' zonder bestaand accessRequests-document automatisch de aanvraag (naam = displayName, 1x per sessie); afgewezen aanvragen worden niet automatisch opnieuw verstuurd. app.js: melding na registratie aangepast, i18n.js: EN/ES-patroon voor die melding. firestore.rules niet gewijzigd (blijft v9.22).

## v9.22 - Toegang aanvragen en goedkeuren door beheerder
Versie 9.22: toegang aanvragen. Wie inlogt zonder uitnodiging, ziet de kaart 🙋 Toegang aanvragen en kan met naam en optioneel bericht toegang vragen. De beheerder ziet openstaande aanvragen als melding bovenaan, als tegel 🙋 Aanvragen en in Beheer > Gebruikers en kan goedkeuren (maakt meteen de uitnodiging aan) of afwijzen. Na goedkeuring start de app voor de gebruiker vanzelf; na afwijzing kan na één dag opnieuw worden aangevraagd.
Technisch: nieuw access-requests.js (module, in sw CORE): kaart #accessRequestBox na #accountInfo, melding #accessRequestHeaderNotice in #headerBadges, tegel #adminTileRequests, lijst #accessRequestAdmin in #adminGroupUsers. app.js stuurt event spaans-access {state:'not-invited'|'blocked'|'ok'|'reset'} vanuit verifyAccess/resetUI; settings-menu-layout.js toont via event spaans-access-requests een 🙋-badge op Beheer. Firestore: accessRequests/{e-mail} {email,uid,name,note,status,requestedAt,decidedAt}. Goedkeuren = batch invites/{e-mail} status 'invited' + aanvraag 'approved'; de bestaande registratie via de uitnodiging blijft ongewijzigd. firestore.rules v9.22: alleen eigen aanvraag (bevestigd e-mailadres, geen profiel), beheerder leest/keurt; goedkeuren alleen samen met uitnodiging (emulator: 24/24 tests geslaagd). Geen Cloud Functions (Spark).

## v9.21 - Beheerscherm vernieuwd
Versie 9.21: het beheerscherm is vernieuwd. Bovenaan staan tegels met nieuwe berichten, nu online, aantal gebruikers en de datum van de laatste woordenimport; tik op een tegel om dat onderdeel te openen. Daaronder vijf groepen: Gebruikers, Berichten, Inhoud, Uitdagingen en competitie, en Systeem. "Installeer app" staat niet meer in Beheer (staat op het hoofdscherm), delen kan via Instellingen > Deel de app.
Technisch: #adminDialog herschikt binnen section#adminSection.admin-v921 (tegels .admin-tile, groepen #adminGroupUsers/Messages/Content/Challenges/System); nieuw admin-menu-layout.js koppelt tegels; opmaak <style id="admin-menu-v921">. admin-presence.js stuurt event spaans-presence {online,total} en zet window.spaansPresenceRefresh. app.js schrijft na import settings/import {at,total,removed} en stuurt event spaans-last-import. firestore.rules v9.21: settings/import alleen door beheerder (emulator: 13/13 tests geslaagd). Alle bestaande id's behouden; #pwaActions verborgen maar aanwezig (pwa-actions.js).

## v9.20 - Instellingenmenu voor gebruikers vernieuwd
Versie 9.20: Instellingen is overzichtelijker. Alles staat op één pagina in vijf groepen: Mijn account, Oefenen, Weergave, Hulp en contact en Overig, met daaronder Uitloggen en (alleen beheerder) Beheer. Aantal vragen, automatisch doorgaan en kleurthema kies je met één tik; wijzigingen worden direct opgeslagen zonder Bevestigen-knop. Nieuw: Deel de app. Wie met e-mail inlogt, ziet nu ook de knop Uitloggen.
Technisch: nieuwe HTML-structuur in index.html (#settingsDialog .settings-v920, groepen .settings-card), opmaak in <style id="settings-user-v920">, gedrag in settings-menu-layout.js (keuzeknoppen sturen de bestaande velden #limit, #disableAutoAdvance/#enableTimedAdvance/#autoAdvanceSeconds en leerniveau-radio's aan met het bestaande event confirmed-setting). Alle bestaande id's behouden; opslag (localStorage + Firestore users/{uid}/prefs/app) ongewijzigd. pwa-actions.js: window.spaansShareApp. admin-messages.js: Contact-knop in #settingsCardHelp. Herstel: Uitloggen ook zichtbaar bij e-maillogin (account-label "E-mail:"). Herstel: samenvatting Leerniveau bleef op de oude waarde staan door het vertaalscript. firestore.rules niet gewijzigd.

## v9.19 - Gebruikershandleiding bijgewerkt
Versie 9.19: de gebruikershandleiding in de app is helemaal bijgewerkt in het Nederlands, Engels en Spaans. Nieuw beschreven: inloggen met e-mail en wachtwoord, welkomstscherm, hoofdscherm, Zinnen bouwen, leerniveaus en statistieken, weekcompetitie, berichten met de beheerder, instellingen die in je account bewaard blijven, installeren en bijwerken. De verouderde hoofdstukken over versie 8.29 en 8.78 zijn verwijderd. De kop van de handleiding is uitgelijnd zoals Over de app (ook op de telefoon).
Technisch: index.html #helpDialog .user-guide (nl/es/en) herschreven, 12 hoofdstukken; geen versiehoofdstukken meer in de handleiding (versiegeschiedenis staat in Over de app en HELP_*.md). Nieuw <style id="help-header-v919"> onderaan index.html: kop 96px hoog, logo 64px (54/42px op smal scherm), sluitknop verticaal gecentreerd. firestore.rules niet gewijzigd.

## v9.18 - Consistentiecontrole
Versie 9.18: versienummers, vertalingen en offline-cache gelijkgetrokken na een consistentiecontrole.
Technisch: Over de app EN/ES stond nog op 9.15 (script about-version-single-source-v754 verving alleen 7.x; nu elke versie, alleen in de voettekst-<p>, niet in de versiegeschiedenis). Kop "A1 • acht categorieën • versie" vertaald via patroon in i18n.js. Niveautoetsen: app.js-link en tests.html laadden tests.js?v=8.56 terwijl sw.js ?v=9.17 precachete; nu overal ?v=9.18. sw.js: dubbele help.html weg, de acht help-*.js-bestanden toegevoegd (help per categorie offline). Statische tekst Over de app-knop v9.09 bijgewerkt. Opgeruimd: help.html (v8.78, nergens gelinkt) en admin.html/admin.js/functions/ (oude beheerpagina met Cloud Functions, niet bruikbaar op Spark) verwijderd; help.html uit sw.js. README.txt vervangen door korte actuele verwijzing. Naam A1 -> A1/A2: kopteksten "Spaans A1/A2 · versie", hero, Over de app NL/EN/ES, logo-alt, manifest (name "Spaans oefenen A1/A2 - Frank", short_name "Spaans A1-A2"), apple-mobile-web-app-title, deeltitel pwa-actions.js, uitnodigingstekst app.js; i18n-patronen accepteren A1 en A1/A2. tests.html-title v8.04 -> v9.18. A1-examen, Zinnen bouwen (A1) en Spaanse gesprekjes (A1) bewust ongewijzigd (inhoud is A1). firestore.rules niet gewijzigd.

## v9.17 - Maximum open uitdagingen opslaan hersteld
Versie 9.17: beheer slaat het maximum aantal openstaande uitdagingen weer goed op.
Technisch: app.js schreef settings/challenges met updatedAt, maar firestore.rules staat alleen maxChallenges toe. updatedAt weggelaten; firestore.rules niet gewijzigd.

## v9.16 - Beheerder niet in lijst van uitdagers
Versie 9.16: de beheerder staat niet meer in de lijst van gebruikers die je kunt uitdagen.
Technisch: als de beheerder inlogt, schrijft app.js zijn uid naar settings/admin; competition.js laat die uid weg uit de tegenstanderlijst. firestore.rules v9.16: owner mag settings/admin {uid} schrijven (alleen eigen uid).

## v9.15 - Welkomstscherm ook na inloggen
Versie 9.15: het welkomstscherm (logo, begroeting met je naam, datum en tijd, seizoen en weer, knop Doorgaan) verschijnt nu ook direct na het inloggen, zowel met Google als met e-mail en wachtwoord.
Technisch: welcome-splash.js exporteert window.showWelcomeSplash(); app.js roept die aan na geslaagde Google-login en na e-maillogin met bevestigd adres. firestore.rules niet gewijzigd.

## v9.14 - Inlogvenster duidelijker
Versie 9.14: het inlogvenster heeft bovenaan twee tabs, Bestaand account en Nieuw account. Bij Bestaand account vul je alleen e-mailadres en wachtwoord in; Herhaal wachtwoord staat alleen nog bij Nieuw account.
Technisch: index.html #loginDialog tabs #loginTabLogin/#loginTabRegister + #loginHint; CSS #loginForm [hidden]{display:none!important} (label display:flex overschreef hidden). firestore.rules niet gewijzigd.

## v9.13 - Installatietip voor nieuwe bezoekers
Versie 9.13: open je de app in de browser en ben je nog niet ingelogd, dan zie je bovenaan een tip dat je de Spaanse woordentrainer als app kunt installeren, met direct een knop 📲 App installeren. Met Niet nu verberg je de tip. In de geïnstalleerde app en voor wie op dit apparaat al eens heeft ingelogd verschijnt de tip niet. Na het inloggen staat de knop App installeren bovenaan het hoofdscherm.
Technisch: install-tip.js + #installTip in de header van index.html. app.js zet window.spaansAuthState (out/pending/in) en stuurt event spaans-auth; na geslaagde login localStorage spaans-has-account=1. Niet nu = sessionStorage spaans-install-tip-dismissed. Knop roept #settingsInstallBtn aan (installatieprompt of uitlegvenster). Geen wijziging in firestore.rules.

## v9.12 - Inloggen met e-mail en wachtwoord, wachtwoord vergeten
Versie 9.12: je kunt nu ook inloggen met e-mail en wachtwoord. Google-inloggen blijft gewoon werken. Klik op 🔑 Inloggen en kies Inloggen met Google, of vul je e-mailadres en wachtwoord in. Nieuw? Kies Account aanmaken en klik op de link in de bevestigingsmail; je kunt oefenen zodra de beheerder je heeft uitgenodigd. Wachtwoord vergeten? Vul je e-mailadres in en klik op Wachtwoord vergeten?, dan krijg je een mail om een nieuw wachtwoord in te stellen. De beheerder ziet bij Gebruikers per account de gebruikersnaam, de inlogmethode (Google of e-mail + wachtwoord), wanneer iemand voor het laatst inlogde en sinds wanneer het account bestaat. Wachtwoorden zelf kan niemand zien, ook de beheerder niet.
Technisch: app.js login-dialoog #loginDialog (signInWithEmailAndPassword, createUserWithEmailAndPassword + sendEmailVerification, sendPasswordResetEmail; e-mail moet bevestigd zijn, uitnodiging blijft nodig). Na inloggen schrijft recordLogin() users/{uid} {loginMethod, providers, lastLoginAt}; beheerlijst Gebruikers toont dit (adminUserInfo). firestore.rules v9.12: eigen update van alleen die drie velden, loginMethod moet gelijk zijn aan token sign_in_provider, max 1x per minuut. In Firebase-console moet Authentication > Sign-in method > E-mail/wachtwoord aan staan.

## v9.11 - Gebruikers reageren, archiveren en verwijderen berichten
Versie 9.11: in Mijn berichten kun je nu reageren op het antwoord van de beheerder (het hele gesprek staat onder elkaar), en een bericht archiveren of uit je lijst verwijderen. Gearchiveerde berichten zie je terug met het vinkje Gearchiveerde berichten tonen, en met Terugzetten haal je ze terug. Reageer je, dan krijgt de beheerder het bericht weer als nieuw (rood) te zien.
Technisch: admin-messages.js (renderMine, conversation(); velden thread [{by,text,at}] en userState ''/archived/deleted). Na het eerste antwoord voegt Beantwoord+Opslaan van de admin een reactie toe aan thread. firestore.rules v9.11: gebruiker mag eigen bericht bijwerken (precies één eigen reactie erbij, status new) of userState wijzigen.

## v9.10 - Adminvragen en Gebruikers online alleen op hoofdscherm
Versie 9.10: de knoppen Adminvragen en Gebruikers online staan alleen nog op het hoofdscherm. In de kop van oefeningen zijn ze weg.
Technisch: index.html <style id="header-badges-home-only-v910"> verbergt #headerBadges (Adminvragen #messageHeaderNotice, Gebruikers online #adminPresenceButton) bij header.daily-header-active en zolang #activeExercise of #sentenceBuilder zichtbaar is. "Over de app" bijgewerkt. firestore.rules niet gewijzigd.

## v9.09 - Welkomstscherm met knop Doorgaan
Versie 9.09: het welkomstscherm sluit niet meer vanzelf. Onderaan staat nu een knop Doorgaan waarmee je naar het hoofdscherm gaat (in het Engels Continue, in het Spaans Continuar).
Technisch: welcome-splash.js zonder timer/voortgangsbalk; knop #welcomeContinue (ook Escape sluit), vallende emoji in .ws-fxlayer, scherm scrollt op kleine schermen. firestore.rules niet gewijzigd.

## v9.08 - Tandwiel in kop van oefeningen
Versie 9.08: in de kop van elke oefening (bijv. Meerkeuze) staat nu rechtsboven een tandwiel ⚙️, waarmee je direct naar Instellingen gaat.
Technisch: index.html knop #exerciseSettingsBtn (alleen zichtbaar bij header.daily-header-active, <style id="exercise-header-gear-v908">), klik opent #settingsOpen. "Over de app" bijgewerkt. firestore.rules niet gewijzigd.

## v9.07 - Welkomstscherm 10 seconden en seizoensgebonden
Versie 9.07: het welkomstscherm blijft nu 10 seconden staan (tik om eerder door te gaan) en past zich aan de tijd van het jaar aan: vallende sneeuwvlokjes, bloesem, zon of herfstblaadjes, het seizoen met het Spaanse woord erbij (bijv. el invierno) en een wens bij feestdagen zoals Kerst (¡Feliz Navidad!), Oud en Nieuw, Driekoningen, Valentijn en Koningsdag.
Technisch: welcome-splash.js DURATION=10000, functie season() (seizoen + feestdagen, vallende emoji .ws-fx). firestore.rules niet gewijzigd.

## v9.06 - Over de app bijgewerkt
Versie 9.06: Over de app toont weer de nieuwste wijzigingen (9.06 t/m 8.94) en de juiste datum, in het Nederlands, Engels en Spaans.
Technisch: index.html (section.about-latest NL/EN/ES vervangen, datum 20 december 2026). firestore.rules niet gewijzigd.

## v9.05 - Welkomstscherm met logo-animatie en weer
Versie 9.05: nieuw welkomstscherm bij het openen van de app. Het logo verschijnt met een animatie, je wordt met je naam begroet, de datum en tijd lopen live mee en (als je toestemming geeft voor je locatie) zie je het lokale weer. Na 3 seconden ga je automatisch naar het hoofdscherm; tik om direct door te gaan. Het scherm verschijnt één keer per keer dat je de app opent.
Technisch: nieuw bestand welcome-splash.js (vervangt #logoStartup), naam via localStorage spaans-welcome-name (gezet in app.js showWelcome), weer via Open-Meteo + plaatsnaam via BigDataCloud (beide zonder sleutel, toegevoegd aan CSP connect-src), cache 30 min, één keer per sessie (sessionStorage). firestore.rules niet gewijzigd.

## v9.04 - Uitloggen onderaan Instellingen
Versie 9.04: Uitloggen staat nu los, helemaal onderaan het Instellingen-menu (niet meer in Onderhoud en informatie).
Technisch: settings-menu-layout.js verplaatst #logout naar het einde van .modern-settings en houdt hem daar (MutationObserver). firestore.rules niet gewijzigd.

## v9.03 - Geen woordsplitsing in berichtknoppen
Versie 9.03: knopteksten bij berichten worden niet meer midden in een woord afgebroken; Beantwoord+Opslaan breekt alleen na de +.
Technisch: admin-messages.js (CSS word-break/overflow-wrap normal op .message-actions button; zero-width space na + in answerUser-label). firestore.rules niet gewijzigd.

## v9.02 - Berichtenoverzicht voor gebruikers
Versie 9.02: gewone gebruikers zien hun berichten nu net als de beheerder. Bovenaan staat een melding Mijn berichten met het aantal nieuwe antwoorden, beantwoorde en open berichten. Klik erop voor een gekleurde lijst (rood: nieuw antwoord, groen: beantwoord, blauw: verzonden of in behandeling). Klik op een bericht om je vraag en het antwoord van de beheerder te zien; met Terug ga je naar de lijst. Ook bij Contact met beheerder staat deze lijst onder het formulier.
Technisch: admin-messages.js (renderMine, view 'mybox', gelezen antwoorden lokaal in localStorage messages-seen-replies-<uid>). firestore.rules niet gewijzigd.

## v9.01 - Knop Archiveren terug
Versie 9.01: de knop Archiveren is terug naast Beantwoord+Opslaan (archiveren zonder antwoord).
Technisch: admin-messages.js (archive-knop zet status 'closed' en gaat terug naar de lijst). firestore.rules niet gewijzigd.

## v9.00 - Beantwoord+Opslaan in adminberichten
Versie 9.00: in Berichten van gebruikers zijn de knoppen Beantwoord gebruiker, Antwoord opslaan en Archiveren vervangen door één knop Beantwoord+Opslaan. Die slaat het antwoord op (zichtbaar voor de gebruiker) en archiveert het bericht. De status kies je nu direct in de keuzelijst.
Technisch: admin-messages.js — knoppen save/archive verwijderd; answerUser heet nu Beantwoord+Opslaan / Reply+Save / Responder+Guardar en zet reply + status 'closed', daarna terug naar de lijst. Statuskeuzelijst slaat direct op bij wijzigen. Gearchiveerd met antwoord toont groen 'Beantwoord' in de lijst. firestore.rules niet gewijzigd.

## v8.99 - Kop Weekcompetitie: (Deelname: Aan/Uit)
Versie 8.99: achter Weekcompetitie staat nu (Deelname: Aan) of (Deelname: Uit) in plaats van (aan)/(uit).
Technisch: index.html (weekly-settings-placement-v870), app.js updateWeeklyState(), i18n.js (EN Participation: On/Off, ES Participación: Activada/Desactivada). firestore.rules niet gewijzigd.

## v8.98 - App installeren bovenaan hoofdscherm
Versie 8.98: de knop App installeren staat nu bovenaan het hoofdscherm, groen zoals de knop Oefenen. Je ziet hem alleen in de webversie (browser); in de geïnstalleerde app is hij verborgen. In Instellingen > Onderhoud en informatie staat hij niet meer.
Technisch: knop #settingsInstallBtn verplaatst naar begin van #specialPracticeActions (index.html), stijl <style id="home-install-v898"> gelijk aan #start; inline script verbergt de knop bij display-mode standalone/fullscreen/minimal-ui of navigator.standalone en na appinstalled. firestore.rules en functions/index.js niet gewijzigd.

## v8.97 - Instellingen per gebruiker bewaren
Versie 8.97: je instellingen blijven bewaard. Je laatste keuzes (taal, thema, oefenmodus, leerniveau, hoofdgroepen, aantal vragen, automatisch doorgaan, uitspraak en weekranglijst) worden per gebruiker in je account opgeslagen. Na een update, herinstallatie of op een ander apparaat komen ze na inloggen vanzelf terug. Hoofdgroepen worden nu ook onthouden.
Technisch: app.js bewaart de instellingen (localStorage-sleutels in PREF_KEYS) ook in Firestore users/{uid}/prefs/app {s:{lang,theme,speak,count,delay,never,mode,level,weekly,groups}, updatedAt}. Bij inloggen worden ze teruggezet (eenmalig herladen als taal/thema/aantal e.d. verschillen); elke wijziging wordt na 1,5 s opgeslagen. Hoofdgroepen per gebruiker in localStorage spaans-groups-v897:{uid}. firestore.rules v8.97: match /users/{uid}/prefs/{prefId} met prefsShape(). functions/index.js niet gewijzigd.

## v8.96 - Deelnamestatus in kop Weekcompetitie
Versie 8.96: in Instellingen staat achter Weekcompetitie nu of je meedoet: (aan) of (uit), in plaats van (vrijwillig). De status wisselt direct mee als je het vinkje aan- of uitzet. Het hele blok Weekcompetitie is nu ook in het Engels en Spaans vertaald.
Technisch: index.html (weekly-settings-placement-v870) maakt <span id="weeklyCompetitionState">; app.js updateWeeklyState() zet (aan)/(uit) bij init en bij wijzigen vinkje; i18n.js vertaalt (aan)/(uit) en alle teksten van het blok. firestore.rules en functions/index.js niet gewijzigd.

## v8.95 - Max 1 kloktijd, jaardag en getal per 10 vragen
Versie 8.95: minder kloktijden, jaardagen en getallen. Bij Meerkeuze (beide richtingen), de Dagelijkse uitdaging, Luisteren, Uitspraak en Zelf typen gaat per 10 vragen maximaal 1 vraag over kloktijden, maximaal 1 over jaardagen en maximaal 1 over getallen. Zijn er alleen zulke vragen beschikbaar (bijvoorbeeld via een filter), dan krijg je ze toch. Oefen mijn fouten, het A1-examen en de niveautoetsen zijn niet gewijzigd.
Technisch: app.js takeCappedQuestion() kiest uit session.questionQueue de eerste vraag die past; per blok van 10 (session.done/10) mag elk van Kloktijden, Jaardagen en Getallen 1 keer. Niet bij variant 'mistakes' en examen. Zinnen bouwen gebruikt vaste zinnen zonder kloktijden/getallen. firestore.rules en functions/index.js niet gewijzigd.

## v8.94 - Wisselen van Google-account
Versie 8.94: van Google-account wisselen. Bij inloggen vraagt Google nu altijd welk account je wilt gebruiken, ook na uitloggen. Zo kun je op Android en in de browser makkelijk overstappen naar een ander Google-account.
Technisch: GoogleAuthProvider met setCustomParameters({prompt:'select_account'}) in app.js, competition.js en admin.js. Uitloggen deed al signOut(auth). firestore.rules en functions/index.js niet gewijzigd.

## v8.93 - Firestore-regels automatisch publiceren
Versie 8.93: firestore.rules gaat nu automatisch live. Een GitHub-actie (Firestore-regels publiceren) publiceert de regels naar Firebase bij elke push naar main waarin firestore.rules wijzigt, en kan ook met de hand gestart worden. Eenmalig nodig: een serviceaccount-sleutel als secret FIREBASE_SERVICE_ACCOUNT in de repo. Zolang dat secret ontbreekt, moeten de regels nog met de hand in de Firebase-console geplakt worden.
Technisch: nieuw .github/workflows/deploy-firestore-rules.yml (firebase-tools@13, deploy --only firestore:rules, project spanish-vocabulary-trainer; trigger push naar main op firestore.rules/firebase.json en workflow_dispatch). firebase.json wees al naar firestore.rules. firestore.rules zelf niet gewijzigd. Sleutel staat alleen als GitHub-secret, nooit in de repo.

## v8.92 - Testpagina voor beheer
Versie 8.92: nieuwe Testpagina beheer (Instellingen > Admin > 🩺 Testpagina beheer). Eén knop controleert inloggen en beheerdersrechten, appversie en cache, lezen en schrijven in Firestore, of de live Firestore-regels gelijk zijn aan de repo, en of de Google Sheets-import klaarstaat. Een tweede knop test de echte Google Sheets-toegang en vergelijkt het aantal woorden per tabblad met de app. Alleen zichtbaar voor de beheerder.
Technisch: nieuw admin-diagnostics.js; app.js zet window.SVT_SHEET_CONFIG; sw.js laat ?nocache-verzoeken door. firestore.rules gewijzigd (v8.92): versieregel bovenaan, rulesVersion() en collectie diagnostics (alleen beheerder; versieprobe en testdocument selftest). Regels moeten in de Firebase-console geplakt worden.

## v8.91 - Voortgang over tijd in de statistieken
Versie 8.91: in Mijn statistieken staat een nieuwe grafiek Voortgang over tijd. Per week zie je hoe vaak een woord een leerniveau omhoog ging (lichtgroen) en hoeveel woorden die week Beheerst werden (donkergroen). De laatste 8 weken worden getoond; de telling begint vanaf deze versie.
Technisch: app.js (recordLevelProgress telt bij elk goed antwoord dat een niveau omhoog gaat; opslag users/{uid}/activity/progress met weeks per maandag-datum, max. 52 weken), index.html (<style id="progress-weeks-v891">). firestore.rules GEWIJZIGD: activity/progress toegestaan (progressShape).

## v8.90 - Kloktijden met cuarto, media en menos; import ruimt oude woorden op
Versie 8.90: de kloktijden gebruiken nu y cuarto, y media en menos (vanaf :35), bijvoorbeeld 'Son las tres menos cuarto'. Bij Importeren uit Google Sheets worden woorden die niet meer in het Google-bestand staan voortaan uit de app verwijderd, zodat er geen dubbele oude versies achterblijven.
Technisch: app.js (import verwijdert per categorie vocabulary-documenten die niet meer in het tabblad staan, alleen als het tabblad niet leeg is). Geen wijziging in firestore.rules of functions.

## v8.89 - Kopbalkknoppen even groot, statistieken en help naast de vlag
Versie 8.89: statistieken en help staan nu rechtsboven naast de taalvlag, en alle knoppen in de kopbalk (vlag, statistieken, help, instellingen, sluiten) zijn even groot als het kruisje. Op de telefoon worden logo, titel en knoppen iets kleiner zodat alles op één regel past.
Technisch: index.html (knoppen #homeStatsBtn en #homeHelpBtn verplaatst naar .home-top-actions; nieuw blok <style id="header-buttons-v889">). Geen wijziging in firestore.rules of functions.

## v8.88 - Kleuren in berichtenlijst en verwijderde verbergen
Versie 8.88: in Berichten van gebruikers hebben de berichten een kleur: nieuw rood, gelezen (1x geopend) blauw, beantwoord groen, verwijderd/gearchiveerd grijs. Verwijderen zet een bericht eerst op grijs (terugzetten kan); vanuit een grijs bericht kun je het definitief verwijderen. Met het vinkje 'Verwijderde berichten verbergen' zie je de grijze berichten niet meer. Let op: firestore.rules gewijzigd (status 'deleted').

## v8.87 - Resultaatoverzicht na de laatste vraag
Versie 8.87: na de laatste vraag van een oefensessie, het A1-examen, de dagelijkse uitdaging of een uitdaging tegen een andere speler verschijnt een resultaatoverzicht met het aantal goed, fout, je score in procenten en de woorden die je fout had. Bij een foutloze sessie blijft het felicitatievenster verschijnen. De niveautoetsen hadden al een eigen resultaatscherm.

## v8.86 - Knoppen in de kopbalk uitgelijnd
Versie 8.86: de knoppen rechtsboven (taalvlag, instellingen, sluiten) staan nu op één lijn met de titel Spaanse woordentrainer, en de knoppen rechtsonder (statistieken, help) op één lijn met de begroeting. Meldingen zoals Adminvragen en Gebruikers online staan op een eigen regel onder de titel. Werkt op pc, tablet en telefoon.
Technisch: index.html (nieuw blok <style id="header-align-v886"> en container #headerBadges), admin-messages.js en admin-presence.js plaatsen hun melding in #headerBadges. Geen wijziging in firestore.rules of functions.

## v8.85 - Leerniveaus van Beginner tot Beheerst
Versie 8.85: zes leerniveaus op basis van opeenvolgende goede antwoorden: Nieuw (nog niet geoefend), Oefenen (laatste antwoord fout), Beginner (1 goed op rij), Op weg (2), Gevorderd (3), Bijna beheerst (4) en Beheerst (5 of meer). Je kunt op elk niveau oefenen via Leerniveau, en Mijn statistieken toont alle niveaus, een tegel Onderweg en per hoofdgroep een gekleurde verdeling. Bestaande scores worden automatisch ingedeeld.
Technisch: alleen app.js (level(), LEVELS, dashboard), index.html (filteropties en uitleg) en i18n.js. Geen wijziging in firestore.rules of functions; de bestaande streak in users/{uid}/scores wordt gebruikt.

## v8.84 - Veiligheidsverbeteringen
Versie 8.84: veiligheidsverbeteringen. De weekranglijst en uitdagingen tonen alleen nog echte gebruikersnamen, XP kan niet meer met scripts worden opgeblazen (max. +10 per 2 seconden), je kunt maximaal één uitdaging per 30 seconden versturen, gebruikersnamen kunnen niet meer worden gekaapt, je e-mailadres wordt niet meer bij uitdagingsresultaten opgeslagen en de app heeft een Content-Security-Policy. Niveautoetsen worden nu ook in Firestore bewaard.
Technisch: firestore.rules aangescherpt (weekranglijst: naam = gebruikersnaam, updatedAt + 2 s cooldown, weekformaat; uitdagingen: alleen schema 2, namen gecontroleerd tegen users/usernames, lastChallengeAt-limiet 30 s; usernames: get alleen voor actieve gebruikers, actieve naam niet verwijderbaar, oude naam moet worden vrijgegeven; invites: uitgenodigde zet eigen uitnodiging op accepted bij registratie; nieuwe regels voor settings/challenges en users/{uid}/levelTests/progress; resultaten zonder e-mail). Oude regelfragmenten verwijderd; alleen firestore.rules is leidend.

## v8.83 - Teller adminvragen klopt
Versie 8.83: de knop Adminvragen op het hoofdscherm telt nieuw, beantwoord en onbeantwoord apart. Een nieuw bericht telde ook als onbeantwoord; nu staat er bv. "1 nieuw · 1 beantwoord". Onbeantwoord verschijnt alleen voor berichten die al geopend/in behandeling zijn maar nog geen antwoord hebben.

## v8.81 - Responsieve schermindeling en Zandtkasteel
Versie 8.81: de app past zich aan het scherm aan (telefoon staand en liggend, tablet en pc), met veilige randen op telefoons met notch en geen inzoomen bij invoervelden. Copyright gewijzigd naar Zandtkasteel.

## v8.80 - Versienummer, cache en nieuwe app-URL
Versie 8.80: versienummer in de app klopt weer (stond nog op 8.78), cache vernieuwd en de uitnodigingslink wijst naar zandtkasteel.github.io. Beheerder is zandtkasteel@gmail.com.

## v8.78 - Weekranglijst afgeschermd
Alleen actieve, uitgenodigde gebruikers kunnen de weekranglijst lezen en er punten in zetten. Voorheen kon iedereen met een Google-account die inlogde de namen in de ranglijst zien. Beheerder kan ranglijstregels verwijderen.

## v8.78 - Uitdagingsquiz leesbaar in donkere modus
De vraag en voortgang in een uitdaging hadden witte tekst op een lichte achtergrond als het toestel in donkere modus stond. De quizkaart heeft nu vaste, goed leesbare kleuren (licht en donker).

## v8.78 - Aanwezigheid hersteld op Firebase Spark
De app gebruikt geen Cloud Functions voor aanwezigheid. Elke ingelogde actieve gebruiker schrijft uitsluitend eigen `users/{uid}.lastSeen` via serverTimestamp; alleen Admin kan alle gebruikers opvragen en het online/offline-overzicht bekijken. Een gebruiker kan zijn eigen gebruikersprofiel inclusief lastSeen lezen, wat op Spark niet te voorkomen is bij dit schema. Online betekent activiteit in de laatste 150 seconden. Publiceer de meegeleverde volledige Firestore-regels afzonderlijk.

## v8.78 - Handmatig doorgaan heeft voorrang
Wanneer Nooit automatisch doorgaan is aangevinkt, wordt het wachttijdveld uitgeschakeld en visueel gedimd. De opgeslagen wachttijd blijft behouden maar wordt niet toegepast. Na uitvinken is de wachttijd weer instelbaar. De status toont Nooit automatisch doorgaan zolang het vinkje actief is.

## v8.78 - Compacte grafiekknop en hulp in hoofdscherm
De grafiekknop rechts onder in de hoofdbalk is verkleind naar 34 × 34 pixels. Daarnaast staat een even grote vraagtekenknop die rechtstreeks de bestaande meertalige gebruikershandleiding opent. Beide knoppen hebben hover-, focus- en toegankelijke labels.

## v8.78 - Ingesprongen oefenopties
De twee lichtgroene keuzebalken Woorden Selectie en Oefenmodus staan 22 px ingesprongen (14 px op mobiel), blijven 52 px hoog en zijn iets smaller dan de twee hoofdknoppen.

## v8.78 - Berichten van gebruikers als Admin-menuknop
De knop Berichten van gebruikers heeft dezelfde breedte, hoogte, lichtblauwe achtergrond, linkse uitlijning en pijlaanduiding als Adminhandleiding. De teller met onbeantwoorde berichten blijft in de knop zichtbaar. Klikken opent rechtstreeks het berichtenoverzicht.

## v8.78 - Gelijke instellingenknoppen
De vijf hoofdknoppen in Instellingen (Oefenen, Weergave en geluid, Onderhoud en informatie, Contact met beheerder en Admin) hebben dezelfde breedte, hoogte (52 px) en afgeronde hoeken. Inhoud van uitgeklapte onderdelen blijft onaangetast.

## v8.78 - Alle vier oefenknoppen gelijk
De knoppen Uitdaging met medegebruikers, Start Oefenen, Woorden Selectie en Oefenmodus hebben nu dezelfde breedte (100% van dezelfde container) en hoogte (52 px). De eerdere inspringing van de lichtgroene knoppen is opgeheven. De instructie op Start Oefenen staat op een eigen tweede regel.

## v8.78 - Aanwezigheid uitsluitend voor admin
Presence is verplaatst naar de afgeschermde Firestore-collectie `presence/{uid}`. Normale gebruikers kunnen die gegevens niet rechtstreeks lezen of wijzigen. Een geauthenticeerde, actieve gebruiker kan via de beveiligde Cloud Function `recordPresence` activiteit laten registreren; alleen de server schrijft. Admin ziet het overzicht. Voer na deployment eenmaal `migrateLegacyPresence` uit om bestaande lastSeen-velden uit gebruikersprofielen te verwijderen.

## v8.78 - Veilig aanwezigheidsfilter
Alleen de beheerder kan alle gebruikers en hun lastSeen zien. Gebruikers kunnen uitsluitend hun eigen lastSeen via een server-timestamp bijwerken. In het beheervenster kan worden gefilterd op Alle gebruikers, Alleen online en Alleen offline. Online is een indicatie van activiteit binnen 2,5 minuut, geen gegarandeerde loginstatus. Publiceer firestore.rules apart in Firebase Console.

## v8.78 - Gebruikersactiviteit voor Admin
Alleen de beheerder ziet bovenaan Gebruikers online. Een venster toont alle accounts met online-indicatie (laatste activiteit maximaal 2,5 minuut geleden) en datum/tijd van de laatste geregistreerde activiteit. De app schrijft elke minuut een heartbeat naar users/{uid}. Deze indicatie is een benadering, geen gegarandeerde Firebase Authentication-sessie. De bestaande Firestore-regels laten alleen de beheerder alle gebruikers lezen.

## v8.78 - Admin-knop zonder extra kader
Het afzonderlijke witte kader om de Admin-knop in Instellingen is verwijderd. De knop heeft nu dezelfde uitlijning, breedte en vormgeving als Contact met beheerder en de andere instellingenopties. De directe Admin-actie en toegangscontrole blijven behouden.

## v8.78 - Gelijke oefenknoppen
Start Oefenen is weer even hoog als Uitdaging met medegebruikers (52 px). Eerste regel bevat modus en vlaggen naast elkaar; tweede regel bevat de kleinere instructie. De twee lichtgroene keuzebalken zijn eveneens minimaal 52 px hoog. De bestaande vertaling van de instructie blijft beschikbaar.

## v8.78 - Berichtenoverzicht met doorklikken
Admin ziet eerst een lijst met afzender, datum, tijd, onderwerp en status, gesorteerd op nieuwste bericht. Klik op een bericht voor inhoud, antwoord en beheeracties. Via Terug naar alle berichten verschijnt de lijst opnieuw. De lijst en navigatie zijn vertaald in Nederlands, Engels en Spaans.

## v8.78 - Openstaande gebruikersberichten
De Admin-knop Berichten van gebruikers heeft dezelfde breedte en lichtblauwe vormgeving als de overige Admin-knoppen. De knop toont het aantal openstaande, onbeantwoorde berichten; dezelfde actuele teller staat bovenaan het hoofdscherm. De telling gebruikt de admin-Firestore-snapshot en wordt bijgewerkt bij wijzigingen.

## v8.78 - Oefenknoppen
De uitleg Kies hieronder je woorden en oefenmodus staat nu gecentreerd op een aparte regel onder de starttekst. De twee lichtgroene keuzebalken zijn compacter (minimaal 44 px) dan de donkergroene startknop (minimaal 64 px).

## v8.78 - Instellingenopmaak
Mijn statistieken resetten is links uitgelijnd en lichtblauw ingesprongen onder Mijn statistieken. Over de app is een zelfstandige knop na Uitloggen.

## v8.78 - Berichtenmeldingen en privacy
Admin ziet bovenaan het scherm het aantal nieuwe en onbeantwoorde berichten; gebruikers zien of er antwoorden van beheerder zijn. Beide meldingen openen de relevante inbox. Verzenden en antwoorden geven een duidelijke bevestiging. De bestaande Firestore-regels beperken lezen tot de bericht-eigenaar of admin en wijzigen tot admin. Zie BEVEILIGING_BERICHTEN_v8.78.md.

## v8.78 - Gebruiker beantwoorden
In Admin > Berichten van gebruikers staat bij elk bericht de knop Beantwoord+Opslaan (sinds v9.00: antwoord opslaan en archiveren). De beheerder schrijft een antwoord en verstuurt dit via Firestore; de gebruiker ziet het in Mijn berichten. De knop en bevestiging zijn vertaald naar Nederlands, Engels en Spaans.

## v8.78 - Oefenkeuzes verduidelijkt
De twee lichtgroene keuzebalken zijn minimaal even hoog als de startknop. De startknop legt in kleine letters uit dat woorden en oefenmodus hieronder worden gekozen. De toelichting is beschikbaar in Nederlands, Engels en Spaans.

## v8.78 - Admin direct openen
In Instellingen opent de knop Admin nu direct het beheerscherm. De tweede Admin-knop is niet meer zichtbaar. Alleen beheerders zien de optie.

## v8.78 - Logo zonder achtergrondtegel
De transparante logoafbeelding wordt in alle appschermen zonder witte achtergrond, padding of omlijsting getoond.

## v8.78 - Oefeninstellingen visueel gegroepeerd
Woorden Selectie en Oefenmodus staan iets ingesprongen onder Start Oefenen en krijgen een lichter groene achtergrond met voldoende contrast. De functionaliteit blijft ongewijzigd.

## v8.78 - Nieuw transparant logo
Het nieuwe Spaanse zandkasteel-logo is gebruikt als app-logo, PWA-pictogram en favicon. Bij het openen van het hoofdscherm verschijnt een rustige opbouwanimatie van circa 2,4 seconden. Animatie is uitgeschakeld bij verminderde beweging.

## v8.78 - Gelijkmatige vraagverdeling
Vragen worden zonder herhaling uit de gekozen woordselectie genomen totdat alle geselecteerde woorden aan bod zijn geweest. Daarna begint een nieuw, willekeurig gemengd rondje. Examen blijft 50 unieke woorden gebruiken.

## v8.78 - Focusmodus tijdens een uitdaging
Bij Start uitdaging verschijnt uitsluitend de actieve test. Andere secties en opties zijn tijdelijk verborgen. Na succesvol afronden en opslaan van de score verschijnen ze automatisch opnieuw.

## v8.78 - Uitdagingen en statuskleuren

- Alleen de kleine uitdagingenteller krijgt een statuskleur: rood bij een te beantwoorden uitnodiging, oranje bij wachten op acceptatie en groen bij geaccepteerde open uitdagingen. De grote navigatieknop behoudt zijn standaardkleur.
- In Mijn uitdagingen start Start uitdaging direct de test; de aparte Start mijn test-knop is verwijderd.
- Al gespeelde uitdagingen blijven zichtbaar zolang de tegenstander nog niet heeft gespeeld. De samenvatting onderscheidt geaccepteerde, nog niet gespeelde uitdagingen.

## Nieuw in versie 8.78: technische stabilisatie
- Berichtenmodule expliciet geladen in index.html.
- Serviceworker-cache en scriptverwijzingen naar 8.78 bijgewerkt.
- Wedstrijd- en testpagina's op versie 8.78 gezet.
- Nederlandse aftelmelding dagelijkse uitdaging gecorrigeerd naar 1 seconde.
- Firestore-regels uitgebreid met adminMessages: gebruikers lezen eigen berichten, alleen beheerder beheert antwoorden. Publicatie pas na testen.
- Geen wijzigingen aan oefen- of wedstrijdlogica buiten de genoemde correctie.
- Niet live getest in browser, PWA of Firebase. Publiceer regels alleen na controle in Firebase Rules Playground.

## Correctie v8.29: Dagelijkse uitdaging aftelling
- Nederlandse melding gecorrigeerd van 3 seconden naar 1 seconde, gelijk aan de daadwerkelijke timer van 1000 ms.
- De aftelmelding wordt verwijderd bij het starten of annuleren van de dagelijkse uitdaging.
- Geen wijzigingen aan Firebase, wedstrijd-uitdagingen of overige oefenmodi.
- JavaScript-syntaxis gecontroleerd; browser- en PWA-test nog niet uitgevoerd.

#### Versie 7.90
- Het uitdagingenoverzicht is verplaatst van de blauwe startpaginaheader naar het witte welkomstvak op de pagina Spaanse uitdagingen. De rode teller op de startknop blijft behouden.

#### Versie 7.90
- Het welkomstscherm toont het aantal actieve, niet-verlopen uitdagingen.
- De knop Uitdaging met medegebruikers toont een opvallende rode teller bij nieuwe of nog niet geaccepteerde uitnodigingen.
- PWA-cacheversie bijgewerkt zodat nieuwe scripts niet door de oude cache worden vervangen.

#### Versie 7.90
- Onder de welkomsttekst verschijnt een overzicht van ontvangen nieuwe en verzonden nog niet geaccepteerde uitdagingen, inclusief namen. De rode teller op de knop blijft bestaan.

#### Versie 7.90
- Rode teller op de knop Uitdaging met medegebruikers toont het totaal van nieuwe ontvangen en nog niet geaccepteerde verstuurde uitdagingen.
- Ontbrekende HTML-koppeling en module-inclusie op de startpagina hersteld.

#### Versie 7.90
- Na het afronden van een oefensessie wordt het oefenpaneel verborgen. Na het sluiten van het felicitatievenster blijft het hoofdmenu zichtbaar zonder oude sessiekaart.

#### Versie 7.90
- Bij Geselecteerde uitdaging wordt alleen Start mijn test getoond. Oude deelknoppen, informatie en de aparte ranglijstknop zijn verborgen.

#### Versie 7.90
- Uitdagingen worden bij openen eenmalig direct vanaf Firestore-server geladen. Geen tussentijdse lijst uit de lokale cache.
- De lijst wordt pas getoond als alle statuscontroles klaar zijn; oude resultaten kunnen niet over de nieuwe lijst heen schrijven.
- Handmatig vernieuwen blijft beschikbaar.

#### Versie 7.90
- Vernieuwen bij openen: wacht op aanmelding en herhaalt een gemiste verversing zodra de huidige ophaalactie klaar is.
- Een ontoegankelijke oude uitdaging blokkeert nieuwe uitdagingen niet.

#### Versie 7.90
- Instelling Nooit automatisch doorgaan onder Automatisch doorgaan; bewaart keuze lokaal en voorkomt automatische overgang na antwoorden.

#### Versie 7.90
- Geselecteerde uitdaging blijft verborgen tot een uitdaging daadwerkelijk wordt geopend.

#### Versie 7.90
- Vernieuwen wordt bij openen, terugkeren en focus van de uitdagingenpagina automatisch geactiveerd. Cacheversie en scriptverwijzingen zijn bijgewerkt.

### Nieuw in versie 7.90
- Wedstrijdcode-invoer verwijderd; uitdagingen openen vanuit Mijn uitdagingen.
- Ranglijst zichtbaar onder Mijn uitdagingen, met uitslagen van volledig gespeelde duels.
- Gespeelde uitdagingen verborgen zonder scores te verwijderen.

# Spaanse A1-woordentrainer

**Huidige versie:** 8.19  
**Bijgewerkt:** 15 december 2026  
**Type:** mobielvriendelijke webapp (PWA) voor Spaanse woordenschat op A1-niveau.

## Nieuw in versie 8.04

- **Fout hersteld:** de kleur van de knop *Uitdaging met medegebruikers* (rood/oranje/groen) werd overschreven door de regel `#practice #specialPracticeActions > .competition-link { background:#1c68b5!important }`. De kleurregels in index.html hebben nu een hogere specificiteit (`#practice #specialPracticeActions > #homeCompetitionLink[data-challenge-state=...]`).
- Rood = jij moet nog een uitnodiging accepteren; oranje = een door jou uitgedaagde speler heeft nog niet geaccepteerd; groen = alles geaccepteerd en niets open; blauw = geen actieve uitdagingen.
- Gecontroleerd in Chromium met de echte index.html en challenge-notifications.js (gesimuleerde Firebase-gegevens) voor alle vier de situaties.
- Versienummers bijgewerkt naar 8.04; FIRESTORE_INSTALLATIE_v8.04.md (regels ongewijzigd t.o.v. 8.03: Fire5.txt).

## Nieuw in versie 8.03

- **Maximaal aantal openstaande uitdagingen per gebruiker**, instelbaar door de beheerder (0 t/m 100) onder Beheer > Uitdagingen (app.js, index.html). Opslag in Firestore: `settings/challenges` met `maxChallenges` en `updatedAt`. Zonder instelling geldt de standaardwaarde 10.
- Afgesloten uitdagingen tellen niet mee: verlopen, geweigerd of door beide spelers gespeeld. Alleen door de gebruiker zelf gemaakte uitdagingen tellen mee.
- Bij het maximum verschijnt een melding onder de knop **Verstuur uitdaging** en is de knop uitgegrijsd (competition.js, competition.html). Bij 0 is versturen uitgeschakeld. De telling wordt ook vlak voor het versturen opnieuw gecontroleerd.
- Let op: de controle gebeurt in de app (client-side). Firestore-regels kunnen het aantal niet tellen.
- **Firestore:** nieuwe regels nodig voor `settings/{settingId}` (zie Fire5.txt en FIRESTORE_INSTALLATIE_v8.04.md).
- i18n.js: vertalingen voor de melding en het beheerscherm; versienummers bijgewerkt naar 8.03.

## Nieuw in versie 8.02

- De knop **Uitdaging met medegebruikers** toont het aantal actieve uitdagingen (badge) en kleurt: **rood** = je hebt een uitnodiging die je nog moet beantwoorden, **oranje** = door jou verstuurd en nog niet geaccepteerd, **groen** = alles geaccepteerd en niets open. Prioriteit: rood, dan oranje, dan groen; zonder actieve uitdagingen blijft de knop blauw (challenge-notifications.js, index.html).
- i18n.js: vertalingen voor de badge en het aria-label.
- Versienummers bijgewerkt naar 8.02; FIRESTORE_INSTALLATIE_v8.04.md (regels ongewijzigd).

## Nieuw in versie 8.01

- Statusoverzicht (competition.js): regels met aantal 0 of "geen" worden niet getoond en de totaalregel is verwijderd; zonder uitdagingen staat er "Geen openstaande uitdagingen."
- Uitdaging maken (competition.html): breder naamveld met uitleg over de standaardnaam (Uitdaging_DDMMYYYY_HHMMSS), tegenstander en aantal vragen naast elkaar, de knoppen Gebruikers vernieuwen en Verstuur uitdaging eronder.
- i18n.js: uitleg en labels vertaald naar EN/ES.
- Versienummers bijgewerkt naar 8.01; FIRESTORE_INSTALLATIE_v8.04.md (regels ongewijzigd).

## Nieuw in versie 8.00

- Groene startknop toont **Start Oefenen: <gekozen oefenmodus>** (met vlaggen), bijgewerkt bij elke keuze in Oefenmodus (app.js, index.html, i18n.js: Start Practice: / Iniciar práctica:).
- Handleiding aangepast; versienummers bijgewerkt naar 8.00; FIRESTORE_INSTALLATIE_v8.04.md (regels ongewijzigd).

## Nieuw in versie 7.99

- i18n.js: Engelse en Spaanse vertalingen toegevoegd voor Niveautoetsen A1 · A2, Verstuur uitdaging, het statusoverzicht (aantallen en namen, enkelvoud/meervoud), de exacte uitdagingstatussen, Accepteren/Weigeren en overige knoppen en teksten op de pagina Spaanse uitdagingen.
- Gebruikershandleiding in NL, EN en ES bijgewerkt (Niveautoetsen, Status van uitdagingen, starten via Oefenen).
- Versienummers bijgewerkt naar 7.99; FIRESTORE_INSTALLATIE_v8.04.md (regels ongewijzigd).

## Nieuw in versie 7.98

- challenge-notifications.js: de rode teller en het aantal actieve uitdagingen gebruiken dezelfde indeling als Mijn uitdagingen. Door jou gespeelde, geweigerde en verlopen uitdagingen tellen niet meer mee; geaccepteerde nog niet gespeelde uitdagingen tellen wel als actief.
- Teller wordt ververst bij terugkeren naar de pagina (ook via Terug), bij focus en elke 60 seconden, zodat een acceptatie door de tegenstander doorkomt.
- Versienummers bijgewerkt naar 7.98; FIRESTORE_INSTALLATIE_v8.04.md (regels ongewijzigd).

## Nieuw in versie 7.97

- Niveautoetsen A1 · A2, Dagelijkse uitdaging en Oefen mijn fouten zijn verplaatst naar de keuzelijst **Oefenmodus**. Kies de modus en druk op **Oefenen** (index.html, app.js).
- De losse knop Niveautoetsen is verwijderd; de knoppen Dagelijkse uitdaging en Oefen mijn fouten zijn verborgen maar blijven in de code bestaan, zodat de bestaande logica ongewijzigd werkt.
- Oefen mijn fouten gebruikt de laatst gekozen gewone oefenmodus (meerkeuze, typen, luisteren of uitspraak), anders meerkeuze.
- Versienummers bijgewerkt naar 7.97; FIRESTORE_INSTALLATIE_v8.04.md (regels ongewijzigd).

## Nieuw in versie 7.96

- Statusoverzicht op de pagina Spaanse uitdagingen (competition.js, competition.html): aantallen en namen voor nieuw, verstuurd (nog niet geaccepteerd), geaccepteerd, geweigerd en gesloten, met een totaal dat overeenkomt met de lijst Mijn uitdagingen.
- Elke uitdaging toont de exacte status, inclusief of de tegenstander al heeft geaccepteerd (gelezen uit responses).
- Standaardnaam van een uitdaging: Uitdaging_DDMMYYYY_HHMMSS.
- Het oude overzichtsblok uit challenge-notifications.js is verborgen; de rode teller op de hoofdpagina is ongewijzigd.
- Versienummers bijgewerkt naar 7.96; bestand FIRESTORE_INSTALLATIE_v8.04.md (regels ongewijzigd).

## Nieuw in versie 7.95

- Niveautoetsen A1 en A2 (tests.html, tests.js, tests-data.json): 60 meerkeuzevragen per niveau met scorepercentage, uitslag (geslaagd vanaf 60%) en Fouten oefenen.
- Knop **Niveautoetsen A1 · A2** op de hoofdpagina; bestanden toegevoegd aan de PWA-cache.
- Voortgang per gebruiker in Firestore: users/{uid}/levelTests/progress (zie FIRESTORE_INSTALLATIE_v8.04.md; regels in firestore_level_tests.rules.txt).

## Nieuw in versie 7.71

- Tegenstander kiezen uit gebruikersnamen; uitnodiging ontvangen in de app.
- Accepteren of weigeren; eenvoudige ranglijst voor afgeronde duels.
- Nieuwe Firestore-regels nodig.

## Nieuw in versie 7.70

- Het testscherm verschijnt direct onder **Uitdaging openen**, niet langer onderaan de pagina.
- Bij **Start mijn test** wordt automatisch naar vraag 1 gescrold.
- De wedstrijdlogica, resultaten en overige functies blijven behouden.

## Nieuw in versie 7.69

- Statistiekenscherm ververst automatisch bij wijzigingen in persoonlijke scores en woordenschat.
- Na het opslaan van een antwoord wordt een geopend dashboard direct bijgewerkt.
- Uitleg toegevoegd: een woord wordt Beheerst na vijf opeenvolgende goede antwoorden.
- De bestaande leerresultaten en niveaudrempels blijven behouden.

## Nieuw in versie 7.68

- Een **paarse knop ‘📊 Mijn statistieken’** staat op de startpagina direct onder de groene knop **Oefenen**.
- De knop heeft dezelfde breedte en hoogte-indeling als de overige startknoppen.
- De knop opent het bestaande statistiekenscherm. Ook onder **Instellingen → Onderhoud en informatie** blijft **Mijn statistieken** beschikbaar.
- Er zijn voor deze versie geen nieuwe Firebase-regels nodig.

## De app gebruiken

1. Meld je aan met je toegestane Google-account.
2. Kies desgewenst via **Instellingen → Weergave en geluid** de interfacetaal: **Nederlands, English of Español**. De gekozen vlag verschijnt in de header.
3. Gebruik op het hoofdscherm de knoppen **Uitdaging met medegebruikers**, **Dagelijkse uitdaging**, **Oefen mijn fouten**, **Oefenen** of **Mijn statistieken**.
4. Voor gewone oefeningen kies je onder de knoppen de **Woorden Selectie** en **Oefenmodus**. Je laatste oefenmodus wordt per account op dit apparaat onthouden.
5. Tijdens oefenen kun je luisteren, antwoorden, doorgaan en teruggaan. Een volledig foutloze oefensessie kan een persoonlijke felicitatie met een beker tonen.

## Belangrijkste functies

- **Oefenen:** meerkeuze, typen, luisteren, uitspraak, A1-examen en Spaanse gesprekjes.
- **Leerniveau:** alle niveaus, nieuw, oefenen, beginner, op weg, gevorderd, bijna beheerst, beheerst en vandaag herhalen.
- **Dagelijkse uitdaging:** tien vragen, met een korte startvertraging.
- **Oefen mijn fouten:** herhaal eerder fout beantwoorde woorden.
- **Uitdagingen met anderen:** kies een tegenstander uit de gebruikerslijst, verstuur een uitdaging, ontvang een bevestiging en bekijk uitnodigingen en de ranglijst in de app.
- **Mijn statistieken:** bekijk voortgang en persoonlijke leerresultaten vanuit de startpagina of Instellingen.
- **Instellingen:** oefenopties, gebruikersnaam, thema, taal, uitspraak en onderhoud.
- **Meertaligheid:** Nederlandse, Engelse en Spaanse interface, handleiding en informatie over de app. De Spaanse leerinhoud blijft ongewijzigd.
- **Snelle vertaling:** gebruik de koppeling met Google Translate buiten een oefensessie.

## Installatie en bijwerken via GitHub Pages

1. Download het volledige ZIP-pakket van de gewenste versie en pak het uit.
2. Upload de bestanden naar dezelfde locatie in je GitHub Pages-repository; vervang gelijknamige bestanden en laat overige benodigde bestanden staan.
3. Controleer dat nieuwe JavaScript-bestanden, afbeeldingen en vlagbestanden ook zijn geüpload.
4. Open de app opnieuw en ververs de browser zo nodig met **Ctrl + Shift + R**. Bij een geïnstalleerde PWA kan de cache een nieuwe versie vertraagd tonen.
5. Controleer na het bijwerken de versie in **Over de app**, de oefenknoppen en het statistiekenscherm.

## Beheer en gegevens

- Firebase wordt gebruikt voor aanmelding, gedeelde inhoud en gescheiden gebruikersresultaten.
- **Wijzig Firestore-regels alleen wanneer een nieuwe functie dat expliciet vereist.** Voor versie 7.68 is geen wijziging nodig.
- Verwijder bestaande gebruikers-, leer- of wedstrijdgegevens niet bij een normale app-update.
- De beheerder heeft afzonderlijke functies voor gebruikers, uitnodigingen en wedstrijdresultaten.

## Controle bij elke volgende versie

- Werk het versienummer in de app, **Over de app** en dit README-bestand bij.
- Beschrijf bovenaan uitsluitend de **nieuwe wijzigingen** van die versie.
- Werk deze gebruiksinstructies bij wanneer knoppen, schermen of werkwijzen veranderen.
- Voeg een nieuwe versie bovenaan de geschiedenis toe en behoud de oudere vermeldingen.
- Controleer het ZIP-bestand, de JavaScript-syntaxis en waar mogelijk de werking in een browser. Maak geen aanspraak op een live Firebase-test als die niet is uitgevoerd.

## Versiegeschiedenis (nieuwste eerst)

### Versie 7.70
- Test direct onder Uitdaging openen geplaatst en automatisch naar vraag 1 scrollen.


### Versie 7.69
- Live bijwerken van het statistiekendashboard en toelichting op de vijf opeenvolgende goede antwoorden.


### Versie 7.68
- Paarse knop Mijn statistieken direct onder Oefenen op de startpagina, met dezelfde breedte als de andere oefenknoppen.
- De knop opent het bestaande statistiekenscherm; de knop in Instellingen blijft bestaan.

### Versie 7.67
- Mijn statistieken terug in Instellingen > Onderhoud en informatie. Bestaand statistiekdashboard wordt geopend.
- Sluitknop op statistiekvenster zichtbaar.

### Versie 7.66
- Contrast in Mijn gebruikersnaam hersteld voor donkere modus: leesbare labels, statusmeldingen en invoerveld.

### Versie 7.65
- Na succesvol opslaan van een gebruikersnaam wordt de begroeting onmiddellijk vernieuwd, zonder pagina te herladen.

### Versie 7.64
- Oefenmodusstatus wordt rechtstreeks bijgewerkt vanuit de aangeklikte radioknop.

### Versie 7.63
- Over de app hersteld met leesbare afzonderlijke header en inhoud, en een zichtbare sluitknop rechtsboven.
- De drie taalversies en de bestaande appfuncties blijven behouden.

### Versie 7.62
- Gebruikersnaam opslaan heeft een afzonderlijke Firebase-module, onafhankelijk van oefeninitialisatie.
- Expliciete succes- en foutmelding na bevestiging vanuit Firestore.

### Versie 7.61
- Conflicterende onchange-handler verwijderd: oefenmodusstatus wordt niet meer overschreven door de beschrijving van de vorige modus.
- Selectie, vlaggen en status gebruiken dezelfde bron.

### Versie 7.60
- Oefenmodus-status synchroniseert direct met de geselecteerde radioknop, inclusief vlagafbeeldingen.
- Vertaalmodule overschrijft deze dynamische status niet meer.

### Versie 7.59
- Gebruikersnaam opslaan toont voortgang en concrete Firebase-foutcodes.
- Na de transactie wordt de opgeslagen naam opnieuw uit Firestore gelezen ter bevestiging.
- De statusmelding wordt niet meer overschreven door de vertaalmodule.

### Versie 7.58
- displayUsername wordt vóór de Firebase-aanmeldcallback geïnitialiseerd, zodat de gebruikersnaam kan worden opgehaald zonder ReferenceError.

### Versie 7.57
- Logo, titel en versieregel linksboven uitgelijnd met taalvlag, Instellingen en Afsluiten rechtsboven.

### Versie 7.56
- Wedstrijdresultaten resetten (admin) verplaatst van Account en beheer naar Onderhoud en informatie. Beheerderbeperking en bestaande resetfunctie blijven behouden.

### Versie 7.55
- Kleurthema en de drie radiokeuzes staan op een enkele horizontale regel, ook op smalle schermen.

### Versie 7.54
- Over de app-knop gebruikt automatisch de actuele versie in Nederlands, Engels en Spaans.
- Versienummer centraal opgeslagen in meta[name=app-version], inclusief synchronisatie van de informatiepagina.

### Versie 7.53
- Leerniveau gebruikt dezelfde compacte uitklapkaart als Aantal vragen en Automatisch doorgaan, inclusief één pijltje links en goed leesbare tekst.

### Versie 7.52
- Persoonlijke felicitatiepopup met beker na een volledig foutloze oefensessie (alle vragen correct).
- Ondersteuning voor Nederlands, Engels en Spaans; geen popup na voortijdig stoppen of fouten.

### Versie 7.51
- Startvertraging Dagelijkse uitdaging verkort van 3 naar 1 seconde.
- Contrast Aantal vragen en Automatisch doorgaan verbeterd met donkere tekst op lichte achtergrond.

### Versie 7.50
- Dagelijkse uitdaging: 3 seconden wachttijd na openen, voordat vraag 1 wordt getoond.
- Tijdens de wachttijd kan de gebruiker terug; de geplande start wordt dan geannuleerd.

### Versie 7.49
- Terug naar vorig scherm verwijderd uit Instellingen. Het kruis rechtsboven sluit het instellingenvenster.
- Headerafstand aangepast zodat titel en logo niet overlappen.

### Versie 7.48
- Initialisatie van oefenmodus- en leerniveauradioknoppen vóór de Firebase-aanmeldcallback geplaatst om de modeChoices ReferenceError te voorkomen.

### Versie 7.47
- Vraagnummers tijdens oefenen worden in de gekozen taal getoond: Vraag, Question of Pregunta.

### Versie 7.46
- Over de app: knop en volledige inhoud in Nederlands, Engels en Spaans volgens de taalkeuze.
- Actuele versie 7.46 en laatste wijzigingen bijgewerkt.

### Versie 7.45
- Volledige gebruikershandleiding beschikbaar in Nederlands, Engels en Spaans, automatisch volgens de gekozen taal.
- Handleidingtekst bijgewerkt naar Oefenen en terugnavigatie.

### Versie 7.44
- Instellingen gegroepeerd in vier inklapbare hoofdmenu’s: Oefenen, Account en beheer, Weergave en geluid, Onderhoud en informatie.
- Bestaande submenus en alle instellingen blijven behouden.

### Versie 7.43
- Titel van de oefenmodus gebruikt Nederlandse en Spaanse vlagafbeeldingen in plaats van NL en ES.
- De gekozen oefenmodus en de bestaande navigatie blijven behouden.

### Versie 7.42
- Groene startknop heet Oefenen.
- Bij starten verschijnt de gekozen oefenmodus als paginatitel; Settings en Afsluiten verdwijnen en Vorig scherm verschijnt.
- Teruggaan herstelt de hoofdheader zonder de oefeninstellingen te veranderen.

### Versie 7.41
- Oefen mijn fouten gebruikt dezelfde subpagina-header als Dagelijkse uitdagingen: eigen titel, Vorig scherm, geen Settings of App sluiten.
- Terugkeer herstelt de hoofdheader; oefeningen en leerdata ongewijzigd.

### Versie 7.40
- Tijdens de dagelijkse uitdaging toont de hoofdheader de titel Dagelijkse uitdagingen, een terugknop en geen Instellingen of App sluiten. Na terugkeer wordt de hoofdheader hersteld.

### Versie 7.39
- Header van de Spaanse woordentrainer afgestemd op Spaanse uitdagingen: eerst compacte bediening, daaronder logo, titel en versie.
- Taalvlag, Instellingen en App sluiten blijven op het hoofdscherm; geen terugknop op het hoofdscherm.

### Versie 7.38
- Leerniveau: de conflicterende witte tekst op blauwe achtergrond definitief vervangen door donkerblauwe tekst op lichtblauw.
- Een uitklappijltje links, geen tweede pijl rechts.

### Versie 7.37
- Instellingen: nog maar één uitklappijltje links van elke regel, geen tweede pijltje rechts.

### Versie 7.36
- Vertaling van dynamische instellingskoppen, vraagenaantal, seconden en leerniveau in Engels en Spaans; leesbaar contrast hersteld.

### Versie 7.35
- Taalkeuze in Instellingen via drie klikbare vlagafbeeldingen, zonder zichtbare taallijst. Geselecteerde vlag heeft blauwe rand.

### Versie 7.34
- Ontbrekende Engelse en Spaanse vertalingen in Instellingen aangevuld, inclusief koppen, knoppen, taalinstelling en informatie.
- Pictogrammen en versieknoppen worden nu ook vertaald.

### Versie 7.33
- Alle uitklapmenu’s in Instellingen hebben contrastrijke donkere tekst en duidelijke pijlen rechts.
- Leerniveau, Aantal vragen en Automatisch doorgaan zijn weer leesbaar.

### Versie 7.32
- Subschermheaders afgestemd op Spaanse uitdagingen: terugknop bovenaan, daaronder logo en paginatitel.
- Sluitknoppen blijven verborgen, taalkeuze behouden.

### Versie 7.31
- Taalkeuze in Instellingen: Nederlands, Engels of Spaans.
- Taalvlag in de header van het hoofdscherm; keuze wordt lokaal opgeslagen.
- Vertalingen van hoofdmenu, instellingen, oefenknoppen, uitdagingen, handleiding en veel statusmeldingen.
- Leerwoorden, antwoorden en Firebase-gegevens blijven ongewijzigd.

### Versie 7.30
- Het toelichtingsblok over Woorden Selectie, Oefenmodus, dagelijkse uitdagingen en wedstrijden is verwijderd van de oefenpagina.

### Versie 7.29
- Sluitknoppen verborgen op alle subschermen; navigatie via Vorig scherm.
- Hoofdscherm toont geen terugknop of leerreeks-knop meer. Instellingen en App sluiten blijven op het hoofdscherm.
- Leerreeksgegevens blijven behouden.

### Versie 7.28
- Sluitknop van Instellingen rechts in de blauwe titelbalk geplaatst. De bestaande sluitfunctie is behouden.

### Versie 7.27
- Leesbaarheid van Kleurthema (Systeem, Licht, Donker) en Automatische Spaanse uitspraak hersteld.

### Versie 7.26
- Contrast in Settings hersteld: donkere leesbare tekst op lichte panelen, ook bij Aantal vragen.

### Versie 7.25
- Alle subschermen: uniforme blauw-turquoise header met logo, paginatitel en actuele versie.
- Alleen Terug naar vorig scherm als navigatie; sluitkruis verborgen in dialoogschermen en verwijderd bij Spaanse uitdagingen.
- Hoofdscherm behoudt de bestaande instellingen- en afsluitknoppen.

### Versie 7.24
- Instellingen- en sluitknop rechtsboven uitgelijnd op de hoogte van het zandkasteellogo, ook op mobiele schermen.

### Versie 7.23
- Haakjes verwijderd rond de vlaggen en taalrichting in de oefenmodus en de statusregel.

### Versie 7.22
- In Oefenmodus echte afbeeldingen van Nederlandse en Spaanse vlaggen, ook in de dynamische statusregel.

### Versie 7.21
- Professioneler instellingenmenu met groepen Oefenen, Account en beheer, Weergave en geluid, Onderhoud en informatie.
- Versieknop Over de app en subpagina-versies worden vanuit een centraal versienummer gesynchroniseerd.
- Bestaande functies en instellingen behouden.

### Versie 7.20
- Header Spaanse uitdagingen opnieuw vastgelegd met zandkasteellogo, titel en versienummer.
- Nieuwe versieparameter en cache voor de uitdagingenpagina om verouderde HTML te vermijden.

### Versie 7.19
- Compacte knoppen rechtsboven in het hoofdscherm: tandwiel voor Instellingen en kruis om de app af te sluiten.
- Bestaande klikfuncties behouden; geen Firebase- of oefenlogica aangepast.

### Versie 7.18
- Geen terugknop op hoofdscherm.
- Dezelfde blauw-turquoise header met zandkasteellogo op uitdagingen en alle dialoogschermen, met eigen paginatitel.
- Settings en leerreeks blijven uitsluitend in de hoofdheader.

### Versie 7.17
- Statusregel van Oefenmodus toont vlaggen voor beide talen, ook na herstel van een opgeslagen keuze.

### Versie 7.16
- Woorden Selectie en Oefenmodus staan nu onder de vier startknoppen, met dezelfde werking en keuzebewaring.

### Versie 7.15
- Oefenmodus toont de Nederlandse en Spaanse vlag in plaats van de taalnamen. De oefenlogica blijft ongewijzigd.

### Versie 7.14
- Uitklapmenu’s zijn exclusief: maximaal een geopend.
- Keuzemenu’s sluiten bij start van een van de vier oefenacties en bij Settings.
- Terug naar vorig scherm toegevoegd aan hoofdscherm, dialoogschermen en uitdagingenpagina.

### Versie 7.13
- Over de app toont de actuele versie 7.13, met alleen de laatste wijzigingen.
- Versiedatum bijgewerkt naar 13 december 2026.

### Versie 7.12
- Professionele visuele vormgeving: rustige blauw-turquoise kop, kaartindeling, consistente knoppen, typografie en witruimte.
- Vier bestaande startknoppen blijven verticaal; groene oefenknop benadrukt.
- Responsive styling en verbeterde focusweergave; geen Firebase- of oefenlogica aangepast.

### Versie 7.11
- Vier startknoppen staan verticaal en hebben dezelfde breedte; Start oefensessie blijft groen.
- Korte toelichting op de invloed van Woorden Selectie en Oefenmodus, met uitzondering voor wedstrijden en de dagelijkse uitdaging.
- Bestaande knoppen, handlers, Firebase-gegevens en leerinstellingen zijn ongewijzigd.

### Versie 7.10
Nieuw zandkasteellogo op het startscherm en bovenaan de app, voorlopig met witte achtergrond zoals aangeleverd.

### Versie 7.09
Gebruikersnamen bewaren de exact gekozen hoofdletters en kleine letters; unieke reservering blijft hoofdletterongevoelig. Nieuwe Firestore-regels vereist.

### Versie 7.08
Gebruikersnamen worden met een hoofdletter getoond in instellingen, begroeting en ranglijsten. De unieke Firebase-gebruikersnaam blijft in kleine letters opgeslagen.

### Versie 7.07
Mijn uitdagingen: overzicht van aangemaakte en ontvangen uitdagingen, status en openen zonder code. Vereist aangepaste Firestore-listregel.

### Versie 7.06
Mijn gebruikersnaam staat nu als blauw inklapmenu in Settings van de hoofdapp; verwijderd van de uitdagingenpagina.

### Versie 7.05
Admin-overzicht van alle uitdagingen en resultaten zonder wedstrijdcode. Vereist Firestore-list voor eigenaar.

### Versie 7.04
Ranglijstknop verschijnt pas nadat een uitdaging is geopend; bij geen scores verschijnt een duidelijke melding.

### Versie 7.03
Admin-optie Wedstrijdresultaten resetten staat standaard ingeklapt in Settings.

### Versie 7.02
De onderste account-/woordenlijstregel is verwijderd. Het aantal woorden staat bij het versienummer in de titelbalk. Foutmeldingen blijven zichtbaar wanneer nodig.

### Versie 7.01
Admin: wedstrijdresultaten van een specifieke wedstrijdcode verwijderen via Settings, met dubbele bevestiging. Vereist aanvullende Firestore-regels.

### Versie 7.00
- Sluit de Spaanse uitdaging via het kruis rechtsboven.
- Na aanmelden verschijnt bovenaan de app Goedemorgen, Goedemiddag of Goedenavond met de ingestelde gebruikersnaam.
- Gebruikersnaam is verplicht; zonder naam verschijnt het keuzevenster.
- De bestaande uitdaging-, WhatsApp- en ranglijstfuncties blijven behouden.

### Versie 6.94
- Uitspraak oefenen is hernoemd naar Uitspraak bij beide uitspraakmodi. Geen wijziging in de werking.

### Versie 6.93
- De naam Omgekeerd (Spaans → Nederlands) is gewijzigd in Meerkeuze (Spaans → Nederlands); de werking blijft gelijk.

### Versie 6.92
- Nieuwe uitspraakmodus Spaans → Spaans: alleen een Spaans woord zichtbaar, te herkennen via de microfoon. De bestaande uitspraakmodus Nederlands → Spaans blijft behouden.

### Versie 6.91
- De drie knoppen voor medegebruikers, dagelijkse uitdaging en fouten oefenen staan even groot op één regel, ook op mobiel.
- De gebruikershandleiding en Over de app zijn bijgewerkt met de actuele functies.

### Versie 6.90
- Wedstrijd op eigen tijd: uitgenodigde gebruikers maken dezelfde 10, 20 of 50 vragen binnen 48 uur; resultaten verschijnen in een ranglijst.

### Versie 6.73
- Witruimte boven en onder de oefenvraag verkleind, zonder de antwoordknoppen of functionaliteit te veranderen.

### Versie 6.72
- Vier oefenknoppen op één regel, Stop erbij. Snel vertalen verdwijnt tijdens oefenen. Pauze stopt alleen automatisch doorgaan: antwoorden en handmatig Volgende blijven werken.

### Versie 6.71
- Bij meerkeuze, omgekeerd oefenen en luisteren komen de afleidende antwoorden uitsluitend uit dezelfde hoofdgroep/tab als de vraag. Als een groep minder dan vier unieke antwoorden bevat, worden minder antwoordknoppen getoond.

### Versie 6.69
- Kleurthema is compact op één regel gezet, in dezelfde stijl als Automatische Spaanse uitspraak.

### Versie 6.68
- Aantal vragen en Automatisch doorgaan zijn compacter gemaakt in Settings.

### Versie 6.67
- Herhaal uitspraak, Pauze, Stop en Volgende staan uitgelijnd op één regel. Automatische uitspraak is compacter.

### Versie 6.66
- Help opent als pop-up in dezelfde layout als Settings.

### Versie 6.65
- Helppagina aangepast aan de app-layout en donkere modus.

### Versie 6.64
- Instellingen compacter gemaakt; Leerniveau in blauw.

### Versie 6.63
- Uitloggen onderaan en groen; numerieke velden voor 1–100 vragen en 0–10 seconden.

### Versie 6.62
- Aantal vragen en de wachttijd voor automatisch doorgaan verplaatst naar Settings; timer begint na het antwoord.

### Versie 6.61
- Contrast van de oefenvraag in donkere modus verbeterd.

### Versie 6.60
- Google Translate opent in een apart tabblad vanuit de vertaalbalk.

### Versie 6.59
- Help hersteld; pauze, volgende vraag en automatisch doorgaan toegevoegd.

### Versie 6.58
- Microsoft Translator-koppeling voorbereid, later vervangen door Google Translate.

### Versie 6.57
- Helpknop en afsluitknop aangepast.

### Versie 6.56
- Leerniveau staat nu onder Settings, met dezelfde bestaande keuzes en bewaarde gebruikersvoorkeur.
- Aantal vragen staat bovenaan in de blauwe header, opgemaakt als de Settings-knop.
- Het bestaande select-element en de oefenlogica blijven ongewijzigd.
- Upload index.html en sw.js.

### Versie 6.55 : installatie en delen alleen onder Admin
- Installeer app en Deel via WhatsApp zijn van de hoofdpagina naar het bestaande afgeschermde Admin-gedeelte verplaatst.
- De knoppen zijn zichtbaar wanneer het bestaande Admin-gedeelte door de app voor de beheerder wordt vrijgegeven.
- De browser zelf kan nog steeds App installeren aanbieden aan andere gebruikers; dit verbergen is niet mogelijk met alleen de app-interface.
- Upload index.html en sw.js.

### Versie 6.54 : Android-installatie en WhatsApp delen
1. Upload alle bestanden uit deze ZIP naar dezelfde GitHub Pages map (inclusief manifest.webmanifest, icon-192.png, icon-512.png, pwa-actions.js, help.html).
2. Open de gepubliceerde HTTPS-URL op een Android-telefoon/tablet in Chrome. Kies **App installeren** (of via Chrome-menu > App installeren / Toevoegen aan startscherm).
3. Gebruik **Deel via WhatsApp** om de HTTPS-URL te versturen. Ontvangers openen de link en installeren op hun eigen apparaat.
4. De app is een PWA, geen APK. Niet te installeren via WhatsApp-bijlage: verstuur de website-link.
5. De app-shell kan worden gecachet; Firebase aanmelden, oefenen met online gegevens, synchronisatie en MyMemory vertaling vereisen internet.
6. Gebruikers moeten nog steeds door de bestaande toegang-/inlogcontrole worden toegelaten. Deellink alleen geeft geen toegang.
7. Na publicatie controleren op een echte Android-browser. Er is nog geen live HTTPS-URL bekend.

### Versie 6.53 : statistiekkaarten passend
- De kaarten krijgen meer breedte en verdelen zich automatisch over meerdere rijen.
- Lange teksten, zoals Nog geen antwoorden, blijven binnen hun kaart.
- Op smalle telefoons worden twee kaarten per rij getoond.
- Upload index.html en sw.js.

### Versie 6.52 : statistieken zonder woordcategorieën
- Het onderdeel Voortgang per woordcategorie is verwijderd uit Mijn statistieken.
- De algemene statistieken en Voortgang per hoofdgroep blijven bestaan.
- Persoonlijke resultaten blijven opgeslagen; er wordt geen data verwijderd.
- Upload index.html, app.js en sw.js.

### Versie 6.51 : meerdere zinnen vertalen
- Meerdere zinnen of langere tekst in hetzelfde invoerveld; de online vertaler splitst deze in API-veilige delen van maximaal 450 bytes.
- Maximaal 3000 bytes invoer, maximaal 15 verzoeken per vertaling; limieten van MyMemory blijven gelden.
- De balk blijft op een regel. Voor langere resultaten kan horizontaal worden gescrold in het resultaatveld.
- Upload index.html, translator.js en sw.js.

### Versie 6.50 : Woorden als gewone keuze
- Woorden staat nu op dezelfde regel als de overige groepen (afhankelijk van schermbreedte).
- De extra omlijnde kaart rondom Woorden is verwijderd.
- De online vertaler van v6.49 en alle leerfuncties blijven behouden.
- Upload index.html, app.js en sw.js.

### Versie 6.49 : online vertalen
- Eerst wordt een exact woord of zin in de bestaande woordenlijst gezocht.
- Als niets wordt gevonden, wordt de ingevoerde tekst via HTTPS naar de MyMemory API verzonden.
- Werkt Nederlands ↔ Spaans; uitspraakknop en richtingwissel blijven.
- Online vertalen vereist internet en is afhankelijk van MyMemory, de daglimiet en de kwaliteit van de dienst.
- Privacy: ingevoerde tekst die niet in de woordenlijst voorkomt, wordt naar een externe dienst verzonden. Gebruik geen vertrouwelijke teksten.
- Publicatie: vervang index.html, translator.js en sw.js op GitHub. app.js hoeft niet opnieuw te worden gewijzigd.

### Versie 6.48 : geen categoriefilter meer
- De keuze Categorie is verwijderd uit de hoofdpagina.
- Als de hoofdgroep Woorden is aangevinkt, worden automatisch alle woorden gebruikt, ongeacht de categorie in Google Sheets of Firestore.
- De zes hoofdgroepen onder Woorden Selectie blijven selecteerbaar.
- Upload index.html, app.js en sw.js; behoud translator.js uit v6.47 en alle overige bestanden.

### Versie 6.47 : vertaalbalk op de hoofdpagina
- Een compacte rij met invoerveld, omkeerknop, vertaalresultaat en uitspraakknop.
- Zoekt in de ingeladen Firestore-woordenlijst, in beide richtingen. Ook volledige zinnen die als item in de woordenlijst staan werken.
- Geen externe vertaaldienst, API-sleutel of nieuwe Firestore-regels nodig. Willekeurige zinnen die niet in de woordenlijst staan worden niet automatisch vertaald.
- Upload index.html, app.js, sw.js en het nieuwe translator.js. Bestaande overige bestanden blijven behouden.

### Versie 6.46 - mobiele app met updates
- PWA voor telefoon/tablet, inclusief manifest en iconen.
- Nieuw update.js detecteert gepubliceerde updates en biedt Nu bijwerken of Later.
- Nieuwe serviceworker houdt oude caches niet vast na activering; appgegevens en scores blijven in Firebase.
- Updates onderbreken geen actieve oefensessie zonder toestemming.
- Upload ook update.js; publicatie op GitHub Pages blijft vereist.

### Versie 6.45
Categorie is nu echt binnen het vakje Woorden geplaatst, met de Woorden-checkbox erboven. Bij uitschakelen verdwijnt alleen de categorie-inhoud. Alles kiezen/wissen wijzigt uitsluitend de zes hoofdgroepen, niet de categorieën. PWA-installatie blijft behouden.

### Versie 6.43
- Oefenen heet nu Woorden Selectie.
- Onderwerpen bij Woorden heet Categorie.
- Categorie is verplaatst binnen Woorden Selectie, direct onder het vinkje Woorden en boven de andere hoofdgroepen.
- Categorie wordt alleen getoond als Woorden is aangevinkt; de eerdere categoriekeuzes blijven behouden.
- Geen wijzigingen aan Google Sheets of Firebase.

### Versie 6.42
Onderwerpen bij Woorden is alleen zichtbaar als de hoofdgroep Woorden is geselecteerd. Bij uitschakelen verdwijnt het gehele menu; bij opnieuw inschakelen komt het terug met behoud van de geselecteerde onderwerpen.

### Versie 6.41
- Spaanse gesprekjes is nu de zevende, enkelvoudig selecteerbare oefenmodus.
- De losse knop Spaanse gesprekjes is verwijderd. Start oefensessie opent het bestaande gespreksvenster wanneer deze modus gekozen is.
- De knop Start oefensessie is gecentreerd en groen; Stop blijft voor normale oefensessies.
- De laatstgekozen oefenmodus blijft per gebruiker op hetzelfde apparaat bewaard.
- Geen wijzigingen aan Google Sheets of Firestore-regels.

### Versie 6.40 : Spaanse gesprekjes
- Nieuwe knop Spaanse gesprekjes op het oefenscherm.
- Zes A1-situaties met elk vier interactieve dialoogvragen: Kennismaken, Restaurant, Hotel, Supermarkt, De weg vragen, Op het vliegveld.
- Spaanse spraaksynthese, optionele Nederlandse vertalingen, feedback per vraag en eindscore.
- Gesprekken werken onafhankelijk van de bestaande oefensessie en schrijven geen scores naar Firebase. Er zijn geen nieuwe Firestore-regels nodig.
- Nieuw bestand conversations.js moet samen met index.html, sw.js en help.html worden geupload.

### Versie 6.39
De leerreeks is nu een blauwe knop met dezelfde vormgeving en hoogte als Settings. Klik erop om Mijn statistieken te openen. De aparte knop Mijn statistieken is uit Settings verwijderd. De resetfunctie blijft in Settings.

### Versie 6.38
- De lege balk onder Oefenmodus is verwijderd. De verborgen technische select blijft behouden in Oefenmodus zodat de oefenlogica blijft werken.
- Bij een actieve oefensessie worden Oefenen, Onderwerpen bij Woorden, Leerniveau, Aantal vragen en Oefenmodus verborgen.
- Na Stop of afronding komen de instellingen terug. De huidige keuzes worden niet gewijzigd.
- Herhaal uitspraak blijft alleen tijdens de sessie zichtbaar.

### Versie 6.37
De knop Herhaal uitspraak is uitsluitend zichtbaar tijdens een actieve oefensessie. Voor het eerste antwoord is de knop uitgeschakeld. Na Stop of het afronden verdwijnt de knop.

### Versie 6.36
Leerreeks en record staan bovenaan naast Settings. Het help-vraagteken staat opnieuw rechtsboven in de blauwe kop. De bestaande Firestore-gegevens en leerreeksberekening blijven intact.

### Versie 6.35
Leerniveau is in- en uitklapbaar met vijf radiokeuzes. Slechts één niveau kan tegelijk worden gekozen. De laatste keuze wordt per Firebase-gebruiker lokaal onthouden. Aantal vragen blijft apart zichtbaar. De bestaande filter en scorelogica zijn behouden.

### Versie 6.34
Oefenmodus is nu in- en uitklapbaar, zoals Onderwerpen bij Woorden. Kies precies een van zes radioknoppen. De laatstgekozen oefenmodus wordt per ingelogd Firebase UID in de lokale browseropslag bewaard en bij opnieuw inloggen hersteld. De keuze synchroniseert niet automatisch tussen apparaten. De bestaande oefenlogica blijft via het originele (verborgen) select-element werken.

### Versie 6.33
Het ronde help-vraagteken staat nu direct naast de Settings-knop in de blauwe kop. De link opent nog steeds help.html.

### Versie 6.32
Bij Oefenen staan nu de knoppen Alles kiezen en Alles wissen, net als bij Onderwerpen bij Woorden. De teller en de selectie van de zes hoofdgroepen worden direct bijgewerkt.

### Versie 6.31
De zes hoofdgroepen zijn nu in- en uitklapbaar onder Oefenen, gelijk aan Onderwerpen bij Woorden. De samenvatting toont hoeveel van de zes hoofdgroepen geselecteerd zijn. De selecties en oefenlogica blijven behouden.

### Versie 6.30
- Mijn statistieken en Mijn statistieken resetten staan onder Settings, niet meer bij de oefenknoppen.
- A1-examen (50 vragen) is een keuze onder Oefenmodus; Start oefensessie start in die modus het examen. De aparte examenknop is verwijderd.
- Help is bijgewerkt. Geen Google Sheets of Firebase-wijzigingen.

### Versie 6.29 : Help
Een vraagteken rechtsboven in de blauwe kop opent help.html in een nieuw tabblad. De handleiding behandelt starten, alle oefenmodi, onderwerpkeuze, leerniveaus, leerreeks, statistieken, instellingen, beheer en veelgestelde vragen. help.html wordt ook door de serviceworker gecachet. Upload help.html naast index.html en de bijgewerkte sw.js.

### Versie 6.28
De startfout is opgelost: exampleFor en showSentence waren per ongeluk verwijderd bij de aanpassing van de uitspraakfunctie. Beide functies zijn hersteld.

### Versie 6.27
Het oefenvak verschijnt nu direct boven de actieknoppen en de app scrolt er automatisch naartoe. Hierdoor is de eerste vraag direct zichtbaar, ook op mobiele schermen. De foutafhandeling van v6.26 blijft behouden.

### Versie 6.26
Een startfout laat niet langer alleen Stop zien met een leeg scherm. De app herstelt de Start-knop en toont de concrete fout. Meerkeuze-antwoorden komen alleen uit geselecteerde groepen en onvolledige items worden overgeslagen.

### Versie 6.25
Leerniveau/Aantal vragen staat boven Oefenmodus. Start A1-examen staat naast Start oefensessie, Mijn statistieken en Mijn statistieken resetten. Op smalle schermen lopen knoppen automatisch door naar volgende regel.

### Versie 6.24 : uitspraak als oefenmodus
- Uitspraak oefenen staat in het keuzemenu Oefenmodus. Het oude vak onder de vraag is verwijderd.
- Vraag: Nederlands woord; druk op Start microfoon en spreek de Spaanse vertaling uit.
- Correct herkende woorden tellen als goed, niet-herkende/foute antwoorden als fout. 'Toon antwoord' registreert een fout.
- Browserondersteuning en microfoontoestemming zijn noodzakelijk; gebruik bij voorkeur Chrome op Android/desktop. Safari/iOS en Firefox kunnen beperkingen hebben.
- De herkenning beoordeelt niet de daadwerkelijke uitspraak of het accent.

### Versie 6.23 : voorbeeldzinnen bij alle woorden
Elk geldig woord uit de online woordenlijst krijgt na beantwoording een Spaanse zin, Nederlandse vertaling en afspeelknop. De 30 bestaande specifieke A1-zinnen blijven behouden. Voor de overige items worden grammaticaal veilige voorbeeldzinnen gemaakt zoals '¿Qué significa «palabra»?' en voor getallen 'El número es «cien».'; dit zijn dus niet allemaal contextzinnen die het woord in een alledaagse situatie toepassen. Geen Google Sheets of Firebase wijzigingen vereist.

### Versie 6.22
- Uitgebreid persoonlijk dashboard onder Mijn statistieken, met voortgang per hoofdgroep en woordcategorie.
- Uitspraak oefenen na een antwoord via browser-spraakherkenning (microfoontoestemming vereist; niet alle browsers ondersteunen dit). De herkenning beoordeelt woorden, niet uitspraakkwaliteit.
- Voorbeeldzinnen voor 30 geselecteerde A1-woorden met vertaling en afspeelknop. Geen zin bij andere woorden, zodat geen onjuiste automatisch gegenereerde voorbeelden worden getoond.
- Geen wijzigingen aan Firestore-regels of Google Sheets vereist boven op versie 6.21.

### Versie 7.90
- Verstuurknop hernoemd en bevestigingsvenster na succesvolle verzending.

## Versie 8.78
Tijdens een actieve oefening zijn Woorden Selectie en Oefenmodus verborgen. Na stoppen of afronden verschijnen ze weer.


Versie 8.78: Gebruikershandleiding heeft een opvallende sluitknop rechtsboven. De knop Vorig scherm is verwijderd.


Versie 8.78: Bij Spaanse meerkeuzevragen met Nederlandse antwoorden kunnen kloktijden als analoge klokken en datums als maandkalenders met gemarkeerde dag verschijnen. Onbekende notaties blijven tekst.


Versie 8.78: de kop van de gebruikershandleiding is uitgelijnd naar de kop van de Spaanse woordentrainer. De sluitknop rechtsboven heeft dezelfde blauwe, subtiele stijl en afmetingen als de sluitknop van de app.


Versie 8.78: Bij Kloktijden staat bovenaan een digitale 24-uursklok en daaronder vier Spaanse tekstantwoorden. Bij onbekende tijdnotatie blijft de gewone oefening behouden.


Versie 8.78: Bij Jaardagen verschijnt bovenaan één maandkalender met gemarkeerde datum. Daaronder staan vier Spaanse tekstkeuzes. De kloktijden blijven een digitale 24-uursklok met Spaanse keuzes.


Versie 8.78: de tekst van Woorden Selectie en Oefenmodus is verticaal gecentreerd in de groene knoppen.


## Versie 8.78 - Updatemelding hersteld
De serviceworker-cache gebruikt weer een unieke versie-ID. De app controleert bij openen, terugkeren en periodiek op updates; een wachtende nieuwe versie wordt met Nu bijwerken / Later gemeld.


Versie 8.78: dagdoel van 20 beantwoorde vragen, optionele wekelijkse XP-ranglijst (10 XP per goed antwoord) en oefening Zinnen bouwen. Luisteren en spreken blijven beschikbaar via de bestaande oefenmodi. Voor gedeelde ranglijst zijn aanvullende Firestore-regels vereist.

Versie 8.78: uitvinken van Nooit automatisch doorgaan heractiveert de ingestelde timer; de samenvatting wordt direct bijgewerkt.


Versie 8.78: Zinnen bouwen staat bij de andere oefenmodi en start via Start Oefenen. Het dagdoel staat in de instellingen van Oefenmodus; de vrijwillige weekranglijst blijft apart.

Versie 8.78: weekcompetitie onder Instellingen > Oefenen; automatisch doorgaan wordt direct opgeslagen en de afteltimer start meteen na het antwoord, zonder te wachten op Firestore.

Versie 8.78: pijltjes op Woorden Selectie en Oefenmodus tonen of het submenu gesloten of geopend is.

Versie 8.78: Weekcompetitie heeft dezelfde lichtblauwe submenu-kleur als Leerniveau.

Versie 8.78: zichtbare pijltjes in beide groene uitklapmenu’s, gesloten rechtswijzend en geopend omlaag.

Versie 8.78: Automatisch doorgaan heeft twee exclusieve keuzes: Nooit of wachttijd 0-10 seconden. Het kiezen of wijzigen van de tijd schakelt Nooit uit en slaat direct op.

Versie 8.78: Bevestigen bij automatisch doorgaan; de samenvatting toont uitsluitend de bevestigde keuze.

Versie 8.78: blauwe buitenste omlijsting bij Weekcompetitie verwijderd; één lichtblauwe uitklapknop zoals Leerniveau.
