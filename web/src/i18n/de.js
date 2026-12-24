// Słownik niemiecki.
//
// Zestaw i kolejność kluczy jak w pl.js - to tamten plik jest źródłem prawdy,
// a test porównuje zestawy. Liczba mnoga po niemiecku ma dwie formy:
// one / other.

const de = {
  // --- Nagłówek i nawigacja ------------------------------------------------
  "layout.logo": "PickEmBot",
  "layout.nav.home": "Start",
  "layout.nav.events": "Events",
  "layout.nav.teams": "Teams",
  "layout.nav.scoring": "Punkte",
  "layout.nav.stats": "Statistik",
  "layout.nav.admin": "Verwaltung",
  "layout.user.loading": "Wird geladen...",
  "layout.user.logout": "Abmelden",
  "layout.user.login": "Anmelden",

  // --- Przełącznik motywu --------------------------------------------------
  "theme.toggle.light": "Zum hellen Design wechseln",
  "theme.toggle.dark": "Zum dunklen Design wechseln",

  // --- Przełącznik języka --------------------------------------------------
  "language.label": "Sprache",
  "language.change": "Sprache der Seite ändern",

  // --- Napisy wspolne ------------------------------------------------------
  "common.loading": "Wird geladen...",
  "common.cancel": "Abbrechen",
  "common.backToEvent": "Zurück zum Event",
  "common.selected": "Ausgewählt",
  // Skrot jednostki, nie cale zdanie. Po polsku "pkt" nie
  // odmienia sie wcale, wiec nie ma tu form liczby mnogiej -
  // ale po niemiecku kropka na koncu jest czescia skrotu.
  "common.points": "{count} Pkt.",
  "common.hits": "{hits}/{total} richtig",
  "common.playersCount": {
    one: "{count} Spieler",
    other: "{count} Spieler",
  },
  "common.matchesCount": {
    one: "{count} Spiel",
    other: "{count} Spiele",
  },
  "common.eventsCount": {
    one: "{count} Turnier",
    other: "{count} Turniere",
  },
  "common.loadingEvents": "Turniere werden geladen",
  "common.eventsError": "Die Turniere konnten nicht geladen werden.",
  "common.loadingMatches": "Spiele werden geladen",
  "common.all": "Alle",
  "common.save": "Speichern",
  "common.searchPlayer": "Spieler nach Nick suchen...",
  "common.searchPlayerLabel": "Spieler suchen",
  "common.picksPercent": "{percent}% der Tipps",
  "common.pointsValue": "{value} Pkt.",
  "common.mapPick": "Tipp {a}:{b}",
  "common.mapResult": "Ergebnis {a}:{b}",
  "common.mapNo": "Map {no}",

  // --- Ekran za logowaniem -------------------------------------------------
  "login.title": "Melde dich an, um das zu sehen",
  "login.discord": "Mit Discord anmelden",

  // --- Strona 404 ----------------------------------------------------------
  "notFound.kicker": "Fehler 404",
  "notFound.title": "Diese Seite gibt es nicht",
  // Adres jest wstawiany jako <code>, wiec to zdanie renderuje
  // komponent T - patrz i18n/T.jsx.
  "notFound.text": "Die Adresse {path} gibt es nicht. Sie ist womöglich veraltet oder enthält einen Tippfehler.",
  "notFound.events": "Turniere ansehen",
  "notFound.home": "Startseite",

  // --- Starty w innych turniejach ------------------------------------------
  "history.kicker": "Außerhalb dieses Turniers",
  "history.title": "Spielte außerdem bei",
  "history.count": {
    one: "{count} weiteres Turnier",
    other: "{count} weitere Turniere",
  },
  "history.hint": " — zum Anzeigen des Profils klicken.",
  "history.unranked": "nicht gewertet",
  "history.place": "Platz {rank} von {total}",
  "history.top": "TOP {percent}%",

  // --- Odznaki -------------------------------------------------------------
  "badges.kicker": "Abzeichen",
  "badges.title": "Erfolge in diesem Turnier",
  "badges.earned": {
    one: "{count} Abzeichen erhalten",
    other: "{count} Abzeichen erhalten",
  },
  "badges.emptyTitle": "Noch keine Abzeichen",
  "badges.emptyText": "Sie erscheinen nach den ersten abgerechneten Spielen — unten siehst du, was am nächsten ist.",
  // „Pojawia sie po pierwszych rozliczonych meczach" przeczylo temu,
  // co stalo linijke nizej: liscie odznak w zasiegu, zlozonej z takich,
  // ktore z meczami nie maja nic wspolnego.
  "badges.emptyTextNoMatches": "In diesem Turnier gibt es keine Spiele, Spiel-Abzeichen sind also ausgeschlossen — unten steht, was am nächsten liegt.",
  "badges.near": "In Reichweite",

  // --- Wybor gracza do porownania ------------------------------------------
  "picker.title": "Mit wem vergleichen?",
  "picker.search": "Spieler nach Nick suchen...",
  "picker.searchLabel": "Spieler suchen",
  "picker.loading": "Suche nach Spielern...",
  "picker.loadError": "Die Spielerliste konnte nicht geladen werden.",
  "picker.noMatch": "Niemand passt zu \"{query}\".",
  "picker.empty": "In diesem Turnier gibt es noch keine gewerteten Spieler.",

  // --- Typy druzyn na profilu ----------------------------------------------
  "teamPicks.kicker": "Team-Tipps",
  "teamPicks.title": "Wen er aufs Weiterkommen getippt hat",
  "teamPicks.unpublished": "Ergebnis nicht bekannt gegeben",

  // --- Fazy turnieju -------------------------------------------------------
  "phase.notStarted": "Nicht begonnen",
  "phase.finished": "Beendet",
  // Nazwy etapow zostaja po angielsku we WSZYSTKICH jezykach.
  // Tak nazywaja je organizatorzy turniejow i tak sa wypisane na
  // drabince, ktora gracz ma przed oczami - "System szwajcarski"
  // bylby tlumaczeniem, ktorego nie ma gdzie porownac.
  // Test zna te klucze z listy TAKIE_SAME_NAPRAWDE.
  "phase.swiss": "Swiss",
  "phase.swissStage1": "Swiss Stage 1",
  "phase.swissStage2": "Swiss Stage 2",
  "phase.swissStage3": "Swiss Stage 3",
  "phase.playoffs": "Playoffs",
  "phase.playin": "Play-In",
  "phase.doubleElim": "Double Elimination",

  // --- Stan turnieju -------------------------------------------------------
  "eventState.live": "Läuft",
  "eventState.upcoming": "Demnächst",
  "eventState.finished": "Beendet",

  // --- Strona glowna -------------------------------------------------------
  "home.hero.predict": "Tippe.",
  "home.hero.compete": "Tritt an.",
  "home.hero.win": "Gewinne.",
  "home.hero.text": "Tippe CS2-Spiele, sage Map-Ergebnisse voraus und sammle Punkte gemeinsam mit der PickEmBot-Community.",
  "home.hero.events": "Turniere ansehen",
  "home.hero.rankings": "Ranglisten durchsehen",
  "home.stats.players": "Tippende",
  "home.stats.playersHint": "Anmeldungen über alle Turniere",
  "home.stats.events": "Turniere",
  "home.stats.eventsHint": "gespielt und laufend",
  "home.stats.matches": "Spiele",
  "home.stats.matchesHint": "zum Tippen",
  "home.stats.visits": "Besuche",
  "home.stats.visitsToday": "{count} heute",
  "home.empty.title": "Das erste Turnier steht bevor",
  "home.empty.text": "Sobald das Tippen startet, erscheinen die Turniere hier.",
  "home.events.kicker": "Turniere",
  "home.heading.live": "Wo gerade getippt wird",
  "home.heading.upcoming": "Die nächsten Turniere",
  "home.heading.recent": "Letzte Turniere",
  "home.allEvents": "Alle Turniere →",
  "home.servers.kicker": "Wo der Bot läuft",
  "home.servers.title": "Server",
  "home.servers.open": "{count} laufend",
  "home.servers.join": "Auf Discord beitreten",
  "home.servers.error": "Die Server konnten nicht geladen werden.",

  // --- Lista turniejow -----------------------------------------------------
  "events.kicker": "Turniere",
  "events.title": "Events",
  "events.intro": "Wähle ein Turnier, um zu den Spieltipps, den Turnierphasen und der Rangliste zu gelangen. Beendete Pick'Ems bleiben zum Durchsehen verfügbar.",
  "events.error": "Die Turniere konnten nicht geladen werden",
  "events.empty.title": "Noch keine Turniere",
  "events.empty.text": "Sobald das erste Pick'Em startet, erscheint es in dieser Liste.",
  "events.live.kicker": "Jetzt",
  "events.live.title": "Laufende",
  "events.upcoming.kicker": "Angekündigt",
  "events.upcoming.title": "Demnächst",
  "events.upcoming.text": "Das Turnier ist bereits angelegt, das Tippen hat aber noch nicht begonnen - es startet, sobald das Phasen-Panel auf Discord erscheint.",
  "events.finished.kicker": "Archiv",
  "events.finished.title": "Beendet",
  "events.finished.text": "Derzeit läuft kein Pick'Em. Unten stehen die Turniere, die du durchsehen kannst.",

  // --- Stan meczu ----------------------------------------------------------
  "matchState.open": "Tippen offen",
  "matchState.locked": "Tippen geschlossen",
  "matchState.finished": "Beendet",

  // --- Lista meczow --------------------------------------------------------
  "matches.title": "Spiele",
  "matches.titlePhase": "Spiele — {phase}",
  "matches.countFiltered": {
    one: "{shown} von {count} Spiel",
    other: "{shown} von {count} Spielen",
  },
  "matches.filter.phase": "Phase",
  "matches.filter.team": "Team",
  "matches.filter.state": "Status",
  "matches.filter.clear": "Filter zurücksetzen",
  "matches.progress": "Tipp-Fortschritt",
  "matches.partial": "Unvollständige Tipps:",
  "matches.error": "Die Spiele konnten nicht geladen werden",
  "matches.empty.title": "Keine Spiele",
  "matches.empty.filtered": "Kein Spiel passt zu den gewählten Filtern.",
  "matches.empty.none": "In diesem Turnier sind noch keine Spiele angesetzt.",
  "matches.status.complete": "Getippt",
  "matches.status.partial": "Tipp unvollständig",
  "matches.status.missed": "Kein Tipp",
  "matches.status.empty": "Zu tippen",
  "matches.no": "Spiel #{no}",
  "matches.foot.final": "Spiel beendet",
  "matches.foot.locked": "Tippen gesperrt",
  "matches.foot.saved": "Tipp gespeichert — du kannst ihn noch ändern",
  "matches.foot.finish": "Vervollständige deinen Tipp",
  "matches.foot.open": "Tippen offen",
  "matches.cta.result": "Ergebnis ansehen",
  "matches.cta.match": "Spiel ansehen",
  "matches.cta.edit": "Tipp bearbeiten",
  "matches.cta.finish": "Tipp abschließen",
  "matches.cta.predict": "Tippen",

  // --- Ranking -------------------------------------------------------------
  "leaderboard.kicker": "Rangliste",
  "leaderboard.title": "Spieler-Rangliste",
  "leaderboard.loading": "Rangliste wird geladen",
  "leaderboard.error": "Die Rangliste konnte nicht geladen werden",
  "leaderboard.ranked": {
    one: "{count} gewerteter Spieler",
    other: "{count} gewertete Spieler",
  },
  "leaderboard.findMe": "Mich finden",
  "leaderboard.foundOf": {
    one: "{found} von {count} Spieler gefunden",
    other: "{found} von {count} Spielern gefunden",
  },
  "leaderboard.noMatch": "Niemand passt zu {query}",
  "leaderboard.notStarted.title": "Die Rangliste hat noch nicht begonnen",
  "leaderboard.notStarted.text": {
    one: "Dieses Event hat bereits {count} Spieler mit abgegebenen Tipps, aber noch niemand hat Punkte — sie erscheinen nach den ersten abgerechneten Spielen und Phasen.",
    other: "Dieses Event hat bereits {count} Spieler mit abgegebenen Tipps, aber noch niemand hat Punkte — sie erscheinen nach den ersten abgerechneten Spielen und Phasen.",
  },
  "leaderboard.nobody.title": "Noch hat niemand getippt",
  "leaderboard.nobody.text": "Die Rangliste erscheint, sobald die ersten Spieler Tipps abgeben.",
  "leaderboard.head.player": "Spieler",
  "leaderboard.head.breakdown": "Aufteilung",
  "leaderboard.head.points": "Punkte",
  "leaderboard.noPoints": "keine Punkte",

  // --- Remis na podium -----------------------------------------------------
  // Przy rownych punktach tabela i tak pokazywala miejsce 1 i 2 tak samo, jak
  // gdyby dzielilo je dwadziescia punktow - a w IEM Krakow 2026 czolowka
  // skonczyla turniej z PO 156 PUNKTOW. Zdanie mowi, ktory szczebel to
  // rozstrzygnal. Sama drabina stoi w server/lib/tieBreak.js.
  // Krotka forma: kolumna nicku ma na telefonie 163 px - patrz pl.js.
  "leaderboard.tie.earnedHits":
    "Punktgleich — verdiente Treffer entschieden: {value} zu {rival}.",
  "leaderboard.tie.exactMaps":
    "Punktgleich — exakte Map-Ergebnisse entschieden: {value} zu {rival}.",
  "leaderboard.tie.accuracy":
    "Punktgleich — die Trefferquote entschied: {value} zu {rival}.",
  "leaderboard.tie.exAequo": "Punktgleich und nicht zu trennen — ex aequo.",
  // Rozbicie punktow na fazy: nazwy etapow ida z tego samego
  // zrodla co wszedzie (Swiss, Playoffs), a tlumaczenia wymagaja
  // tylko "Mecze" i "MVP" - to drugie jest skrotem i zostaje.
  "leaderboard.split.matches": "Spiele",
  "leaderboard.pages": "Seiten der Rangliste",
  "leaderboard.prev": "← Zurück",
  "leaderboard.next": "Weiter →",
  "leaderboard.pageOf": "Seite {page} von {total}",

  // --- Tabelle früherer Tage -----------------------------------------------
  "leaderboard.days.label": "Stand nach",
  "leaderboard.days.now": "Jetzt",
  "leaderboard.days.option": "Tag {n} — {date}",
  "leaderboard.days.prev": "Vorheriger Tag",
  "leaderboard.days.next": "Nächster Tag",
  "leaderboard.days.loading": "Lade Tag...",
  "leaderboard.days.intro": "Die Tabelle nach Tag {day} von {total}.",
  "leaderboard.days.stats": "Gespielte Spiele: {matches} · Verteilte Punkte: {points}",
  "leaderboard.days.phases": "Phasen an diesem Tag: {phases}",
  "leaderboard.days.caveat": "Das ist der Stand nach den bis zu diesem Tag gespielten Spielen, nicht das, was die Tabelle an jenem Abend zeigte: ein spät eingetragenes Ergebnis zählt am Tag des SPIELS. Punkte für Phasen-Tipps fallen auf den Tag, an dem die Phase endete.",
  "leaderboard.days.hits": {
    one: "{count} richtiger Sieger",
    other: "{count} richtige Sieger",
  },
  "leaderboard.days.moveTitle": "Bewegung zum Vortag",
  "leaderboard.days.moveNone": "unverändert",
  "leaderboard.days.moveNew": "neu in der Tabelle",

  // --- Lista druzyn --------------------------------------------------------
  "teams.kicker": "Teams",
  "teams.title": "Wer in diesen Turnieren gespielt hat",
  "teams.intro": {
    one: "{count} Team aus allen Turnieren — mit Bilanz und damit, wie gern die Community darauf getippt hat.",
    other: "{count} Teams aus allen Turnieren — mit Bilanz und damit, wie gern die Community darauf getippt hat.",
  },
  "teams.loading": "Teams werden geladen...",
  "teams.error": "Die Teams konnten nicht geladen werden",
  "teams.errorText": "Die Teams konnten nicht geladen werden.",
  "teams.search": "Team suchen...",
  "teams.searchLabel": "Team suchen",
  "teams.empty.title": "Nichts passt",
  "teams.empty.text": "Kein Team passt zu {query}.",
  "teams.record": {
    one: "{wins}–{losses} in {count} Spiel",
    other: "{wins}–{losses} in {count} Spielen",
  },
  "teams.noResult": {
    one: "{count} Spiel ohne Ergebnis",
    other: "{count} Spiele ohne Ergebnis",
  },

  // --- Strona druzyny ------------------------------------------------------
  "team.backToTeams": "Zurück zu den Teams",
  "team.loading": "Team wird geladen...",
  "team.error": "Das Team konnte nicht geladen werden",
  "team.errorText": "Das Team konnte nicht geladen werden.",
  "team.kicker": "Team",
  "team.played": {
    one: "{count} Spiel in {events}",
    other: "{count} Spiele in {events}",
  },
  "team.inEvents": {
    one: "{count} Turnier",
    other: "{count} Turnieren",
  },
  "team.record": "Bilanz",
  "team.noPlayed": "keine gespielten Spiele",
  "team.winRate": "{percent}% Siege",
  "team.trust": "Vertrauen",
  "team.trustHint": "der Tipps setzten auf sie",
  "team.trustHit": "Vertrauen bestätigt",
  "team.trustHitHint": "dieser Tipps gingen auf",
  "team.picksTotal": "Tipps insgesamt",
  "team.picksOf": "von {total} in ihren Spielen",
  "team.matches": "Spiele",
  "team.history": "Verlauf",
  "team.historyHint": "Der Prozentsatz neben einem Spiel ist der Anteil der Tipps auf dieses Team.",
  "team.noMatches": "Für dieses Team sind noch keine Spiele angesetzt.",
  "team.noScore": "Kein Ergebnis",

  // --- Punktacja -----------------------------------------------------------
  "scoring.page.kicker": "Regelwerk",
  "scoring.page.title": "Punktevergabe",
  "scoring.page.intro": "Alle Werte stammen direkt aus den Regeln, nach denen die Rangliste berechnet wird — das ist keine separat verfasste Beschreibung.",
  "scoring.page.loading": "Punktevergabe wird geladen...",
  "scoring.page.error": "Die Punktevergabe konnte nicht geladen werden",
  "scoring.page.errorText": "Die Punktevergabe konnte nicht geladen werden.",
  "scoring.page.noRates": "Der Server hat keine Punktwerte geliefert. Versuche die Seite neu zu laden.",
  "scoring.fromNextEvent": "Neu ab 7. Dezember 2026. Turniere, die an diesem Tag schon liefen oder beendet waren, werden ohne diese Position gewertet - ihre Punkte haben sich nicht geändert.",
  "scoring.match.title": "Spiele",
  "scoring.match.lead": "Jedes Spiel im Turnier. Serien- und Map-Punkte addieren sich - das sind zwei getrennte Dinge, kein Entweder-oder.",
  "scoring.matchWinner.label": "Richtiger Serien-Sieger",
  "scoring.matchWinner.hint": "Nur der Serien-Sieger, unabhängig vom Ergebnis. Für das exakte Ergebnis gibt es einen eigenen Eintrag weiter unten.",
  "scoring.matchExactSeries.label": "Exaktes Serienergebnis",
  "scoring.matchExactSeries.hint": "Nur BO3 und BO5, zusätzlich zum Sieger. In einem BO1 ergibt sich das Ergebnis schon aus dem Sieger, es gibt also nichts separat zu belohnen.",
  "scoring.mapWinner.label": "Richtiger Map-Sieger",
  "scoring.mapWinner.hint": "Unabhängig vom Rundenergebnis. Kommt zu den Sätzen unten hinzu, eine auf die Runde genaue Map bringt also beides.",
  "scoring.mapOrder.label": "Die gesamte Map-Reihenfolge",
  "scoring.mapOrder.hint": "Einmal pro Match, wenn jeder Map-Sieger stimmt - zum Beispiel Navi, Furia, Navi. Nur BO3 und BO5.",
  "scoring.maps.title": "Maps",
  "scoring.maps.lead": "Wird für JEDE Map der Serie einzeln gezählt. Voraussetzung: Du musst den Map-Sieger treffen - ohne das bringt ein knappes Ergebnis nichts. Danach zählt die gesamte Abweichung vom Ergebnis, also die Rundendifferenz auf der einen plus die auf der anderen Seite.",
  "scoring.mapExact.label": "Exaktes Map-Ergebnis",
  "scoring.mapExact.hint": "Abweichung von 0 Runden.",
  "scoring.mapDiff1.label": "Abweichung um 1 Runde",
  "scoring.mapDiff1.hint": "Zum Beispiel ein 13:10-Tipp bei einem Ergebnis von 13:11.",
  "scoring.mapDiff2.label": "Abweichung um 2 Runden",
  "scoring.mapMiss.label": "Falscher Map-Sieger",
  "scoring.perTeam.lead": "Punkte gibt es für jedes richtig getippte Team einzeln.",
  "scoring.swiss30.label": "Team mit 3-0-Bilanz",
  "scoring.swiss03.label": "Team mit 0-3-Bilanz",
  "scoring.advancing.label": "Team, das weiterkommt",
  "scoring.semifinalist.label": "Halbfinalist",
  "scoring.finalist.label": "Finalist",
  "scoring.winner.label": "Turniersieger",
  "scoring.thirdPlace.label": "Sieger des Spiels um Platz 3",
  "scoring.thirdPlace.hint": "Nur in einem Turnier, in dem der Veranstalter ein offizielles Ergebnis für dieses Spiel eingetragen hat.",
  "scoring.doubleElim.lead": "Vier Tipps pro Phase: Upper Final A, Lower Final A, Upper Final B und Lower Final B.",
  "scoring.doubleElimUpper.label": "Richtiger Finalist der oberen Runde",
  "scoring.doubleElimLower.label": "Richtiger Finalist der unteren Runde",
  "scoring.doubleElimLower.hint": "Mehr wert, weil es ein zusammengesetzter Tipp ist: Das Team muss zuerst verlieren und dann in der unteren Runde gewinnen. Bei der IEM Kraków 2026 wurden Finalisten der oberen Runde in 29–45% der Tipps richtig genannt, die der unteren Runde nur in 6%.",
  "scoring.doubleElimLower.note": "Neu ab dem 15. Dezember 2026. Turniere, die an diesem Tag bereits liefen oder beendet waren, werteten beide Finals gleich - ihre Punkte haben sich nicht geändert.",
  "scoring.mvp.title": "MVP",
  "scoring.mvp.lead": "Ein Tipp für das gesamte Turnier.",
  "scoring.mvpCorrect.label": "Richtiger Turnier-MVP",
  "scoring.booster.title": "Pick'Em Booster",
  "scoring.booster.lead":
    "Ein Booster pro Tag, der vor Spielbeginn einem einzelnen Match zugewiesen wird. Nach der Aktivierung lässt er sich nicht mehr auf ein anderes Match verschieben, und ein ungenutzter Booster verfällt am Ende des Tages.",
  "scoring.boosterMultiplier.label":
    "Multiplikator für ein richtig getipptes Match mit Booster",
  "scoring.boosterMultiplier.hint":
    "Ausgelöst durch den richtigen Seriensieger. Dann verdoppeln sich ALLE Punkte für dieses Match - die für die Serie und die für die Maps. Bei einem Fehltipp werden die Punkte normal vergeben: der Booster nimmt nie etwas weg.",
  "scoring.boosterMultiplier.note":
    "Neu ab 19. Dezember 2026. Turniere, die an diesem Tag bereits liefen oder beendet waren, wurden ohne Booster abgerechnet.",

  // --- Pick'Em Booster: karta na stronie meczu i odmowy serwera ---------
  "booster.lead":
    "Triffst du den Sieger dieses Matches, zählen die dafür erzielten Punkte doppelt. Triffst du nicht, werden sie normal vergeben.",
  "booster.activate": "Booster auf dieses Match setzen",
  "booster.activated": "Booster auf dieses Match gesetzt.",
  "booster.confirm":
    "Wirklich dieses Match? Der heutige Booster lässt sich später weder verschieben noch zurücknehmen.",
  "booster.confirmYes": "Ja, hier setzen",
  "booster.onThisMatch":
    "Dein Booster steht auf diesem Match — seine Punkte zählen doppelt.",
  "booster.onOtherMatch":
    "Der heutige Booster steht bereits auf einem anderen Match. Den nächsten gibt es morgen.",
  "server.boosterMatchStarted":
    "Das Match hat bereits begonnen — ein Booster muss früher gesetzt werden.",
  "server.boosterNoStartTime":
    "Für dieses Match ist keine Startzeit gesetzt, daher lässt sich kein Booster darauf setzen.",
  "server.boosterOtherDay":
    "Ein Booster lässt sich nur auf ein Match von heute setzen.",
  "server.boosterAlreadyOnMatch":
    "Auf diesem Match steht bereits dein Booster.",
  "server.boosterAlreadyUsedToday":
    "Der heutige Booster ist bereits verbraucht — er lässt sich nicht verschieben.",

  // --- Format fazy ---------------------------------------------------------
  "phaseFormat.title": "Format dieser Phase",
  "phaseFormat.record30": {
    one: "{count} Team mit 3-0-Bilanz",
    other: "{count} Teams mit 3-0-Bilanz",
  },
  "phaseFormat.record03": {
    one: "{count} Team mit 0-3-Bilanz",
    other: "{count} Teams mit 0-3-Bilanz",
  },
  "phaseFormat.advancing": {
    one: "{count} Team kommt weiter",
    other: "{count} Teams kommen weiter",
  },
  "phaseFormat.teams": {
    one: "{count} weiterkommendes Team",
    other: "{count} weiterkommende Teams",
  },
  "phaseFormat.semifinalists": {
    one: "{count} Halbfinalist",
    other: "{count} Halbfinalisten",
  },
  "phaseFormat.finalists": {
    one: "{count} Finalist",
    other: "{count} Finalisten",
  },
  "phaseFormat.winner": {
    one: "{count} Sieger",
    other: "{count} Sieger",
  },
  "phaseFormat.third": "{count} auf Platz 3",

  // --- Moje typy -----------------------------------------------------------
  "myPicks.kicker": "Deine Daten",
  "myPicks.title": "Meine Tipps",
  "myPicks.titleEvent": "Meine Tipps — {event}",
  "myPicks.intro": "Sieh dir deine gespeicherten Spieltipps, exakten Map-Ergebnisse und erzielten Punkte an.",
  "myPicks.loading": "Tipps werden geladen",
  "myPicks.loginText": "Das sind deine gespeicherten Tipps, also müssen wir erst wissen, wer fragt.",
  "myPicks.error": "Die Tipps konnten nicht geladen werden",
  "myPicks.errorText": "Die Tipps konnten nicht geladen werden.",
  "myPicks.empty.title": "Keine Spiele in dieser Phase",
  "myPicks.empty.text": "Für die gewählte Phase gibt es noch keine Begegnungen. Schau in eine andere Phase oder komm wieder, wenn der Spielplan gefüllt ist.",
  "myPicks.finished": "Beendet",
  "myPicks.pending": "Ausstehend",
  "myPicks.noPick": "Kein Tipp gespeichert.",
  "myPicks.yourPick": "Dein Tipp",
  "myPicks.exactScore": "Exaktes Ergebnis",
  "myPicks.noMapPicks": "Keine Map-Tipps gespeichert.",
  "myPicks.mapPick": "Tipp {a}:{b}",
  "myPicks.mapResult": "Ergebnis {a}:{b}",
  "myPicks.mapNoResult": "Ergebnis: —",
  "myPicks.total": "Insgesamt",
  "myPicks.totalHint": "Punkte für das Spiel",
  "myPicks.series": "Serie",
  "myPicks.maps": "Maps",
  "myPicks.later": "Punkte werden nach Spielende gutgeschrieben.",
  "myPicks.cta.predict": "Spiel tippen",
  "myPicks.pageOf": "Seite {page}/{total}",

  // --- Nazwy odznak --------------------------------------------------------
  "badge.unitPoints": " Pkt.",
  "badge.accuracy1": "Treffsicher",
  "badge.accuracy2": "Sehr treffsicher",
  "badge.accuracy3": "Scharfschütze",
  "badge.accuracy.desc": "{count}% richtige Sieger",
  "badge.streak1": "Aufgewärmt",
  "badge.streak2": "Heiße Hand",
  "badge.streak3": "Nicht zu stoppen",
  "badge.streak.desc": {
    one: "{count} Treffer in Folge",
    other: "{count} Treffer in Folge",
  },
  "badge.exactSeries1": "Genau",
  "badge.exactSeries2": "Präzise",
  "badge.exactSeries3": "Uhrmacher",
  "badge.exactSeries.desc": {
    one: "{count} exaktes Serienergebnis",
    other: "{count} exakte Serienergebnisse",
  },
  "badge.exactMaps1": "Map-Kenner",
  "badge.exactMaps2": "Kartograf",
  "badge.exactMaps3": "Hellseher",
  "badge.exactMaps.desc": {
    one: "{count} exaktes Map-Ergebnis",
    other: "{count} exakte Map-Ergebnisse",
  },
  "badge.points1": "Die Fünfzig",
  "badge.points2": "Die Hundert",
  "badge.points3": "Hundertfünfzig",
  "badge.points.desc": {
    one: "{count} Punkt im Turnier",
    other: "{count} Punkte im Turnier",
  },
  "badge.perfect": "Volltreffer",
  "badge.perfect.desc": "Ein Spiel bis auf die Maps genau getippt",
  "badge.bigMatch": "Großes Spiel",
  "badge.bigMatch.desc": {
    one: "{count} Punkt aus einem einzigen Spiel",
    other: "{count} Punkte aus einem einzigen Spiel",
  },
  // Nazwy odznak sa TLUMACZONE, bo to nie sa terminy esportowe,
  // tylko zarty jezykowe: "Zegarmistrz" o kims, kto trafia
  // dokladne wyniki. Doslowne tlumaczenie takiego zartu nie zawsze
  // dziala, wiec niektore brzmia inaczej niz polski oryginal - i tak
  // ma byc.
  "badge.podium": "Podium",
  "badge.podium.desc": "Ein Platz unter den ersten drei",
  "badge.regular": "Stammgast",
  "badge.regular.desc": {
    one: "{count} abgerechneter Tipp",
    other: "{count} abgerechnete Tipps",
  },

  // --- Okna i powiadomienia ------------------------------------------------
  "dialog.sure": "Bist du sicher?",
  "dialog.confirm": "Bestätigen",
  "toast.close": "Benachrichtigung schließen",

  // --- Wykres punktow ------------------------------------------------------
  // Opis wykresu dla czytnika ekranu - to jedyna droga do tych
  // liczb dla kogos, kto nie widzi rysunku.
  "chart.title": "Kumulierte Punkte. {series}.",
  "chart.series": {
    one: "{name}: {points} Punkte nach {count} Spiel",
    other: "{name}: {points} Punkte nach {count} Spielen",
  },
  "chart.empty": "Das Diagramm erscheint nach dem ersten abgerechneten Spiel.",

  // --- Wyniki fazy ---------------------------------------------------------
  "bracket.entersInto": "Geht in: {round}",
  "bracket.noRound": "Phasen-Slots",

  "phaseResults.kicker": "Entscheidung",
  "phaseResults.title": "Ergebnisse der Phase",
  "phaseResults.noPick": "Du hast für diese Phase keinen Tipp gespeichert — unten steht nur das offizielle Ergebnis.",
  "phaseResults.official": "Offiziell",
  "phaseResults.hitsWithPoints": "{hits}/{total} richtig · {points} Pkt.",
  "phaseResults.teams30": "3-0-Teams",
  "phaseResults.teams03": "0-3-Teams",
  "phaseResults.advancing": "Weiterkommende",
  "phaseResults.semifinalists": "Halbfinalisten",
  "phaseResults.finalists": "Finalisten",
  "phaseResults.winner": "Sieger",
  "phaseResults.thirdPlace": "Platz 3",
  "phaseResults.mvpCandidate": "MVP-Kandidat",
  "phaseResults.advancingTeams": "Weiterkommende Teams",

  // --- Profil gracza -------------------------------------------------------
  "profile.loading": "Profil wird geladen",
  "profile.backToLeaderboard": "Zurück zur Rangliste",
  "profile.error": "Das Profil konnte nicht geladen werden",
  "profile.errorText": "Das Spielerprofil konnte nicht geladen werden.",
  "profile.missing.title": "Diesen Spieler gibt es nicht",
  "profile.missing.text": "Niemand mit dieser Kennung hat in diesem Event getippt.",
  "profile.compare": "Mit einem Spieler vergleichen",
  "profile.kicker": "Spielerprofil",
  "profile.career": "Bilanz über alle Turniere",
  "profile.points": "Punkte",
  "profile.pointsPerMatch": "{value} Pkt. / Spiel",
  "profile.rank": "Rangliste",
  "profile.accuracy": "Trefferquote",
  "profile.accuracyHint": {
    one: "{correct} / {count} Spiel",
    other: "{correct} / {count} Spiele",
  },
  "profile.exactMaps": "Exakte Maps",
  "profile.exactMapsHint": "{percent}% der getippten Maps",
  "profile.correctMaps": "Richtige Maps",
  "profile.correctMapsHint": "{percent}% Trefferquote",
  "profile.bestMatch": "Bestes Spiel",
  "profile.bestMatchHint": "Punkte aus einem Spiel",
  "profile.seriesPoints": "Serien-Punkte",
  "profile.mapPoints": "Map-Punkte",
  "profile.progress.kicker": "Verlauf",
  "profile.progress.title": "Punkte im Zeitverlauf",
  "profile.progress.caption": "Zeige auf einen Punkt, um Spiel und Ausbeute zu sehen.",
  "profile.form.kicker": "Serien",
  "profile.form.title": "Form des Spielers",
  "profile.bestStreak": "Beste Trefferserie",
  "profile.currentStreak": "Aktuelle Trefferserie",
  "profile.streakHint": "Spiele in Folge",
  "profile.perfect": "Perfekte Spiele",
  "profile.perfectHint": "genau getippt",
  "profile.records.kicker": "Rekorde",
  "profile.records.title": "Rekorde des Spielers",
  "profile.bestMapScore": "Beste Map-Ausbeute",
  "profile.bestMapScoreHint": "Die meisten Map-Punkte aus einem einzigen Spiel",
  "profile.avgCorrect": "Schnitt pro richtigem Spiel",
  "profile.avgCorrectHint": "Durchschnittliche Punkte in Spielen mit richtig getipptem Sieger",
  "profile.comparison.kicker": "Vergleich",
  "profile.comparison.title": "Im Vergleich zum Event",
  "profile.comparison.hint": "von {total} · TOP {percent}%",
  "profile.history.kicker": "Verlauf",
  "profile.history.title": "Letzte Tipps",
  "profile.pick": "Tipp: {a}:{b}",
  "profile.result": " · Ergebnis: {a}:{b}",
  "profile.split": "Serie +{series} · Maps +{maps}",
  "profile.map.exact": "Exakt",
  "profile.map.winner": "Sieger",
  "profile.map.miss": "Daneben",
  "profile.empty.title": "Keine Tipps",
  "profile.empty.text": "Dieser Spieler hat in diesem Event noch keinen Tipp gespeichert.",

  // --- Moje statystyki -----------------------------------------------------
  "myStats.tab.general": "Allgemein",
  "myStats.tab.accuracy": "Trefferquote",
  "myStats.tab.form": "Form",
  "myStats.tab.comparison": "Vergleich",
  "myStats.tab.analysis": "Analyse",
  "myStats.tab.style": "Stil",
  "myStats.tab.trends": "Trends",
  "myStats.loading": "Statistiken werden geladen",
  "myStats.loginText": "Die Statistiken werden aus deinen Tipps berechnet, also müssen wir wissen, wer fragt.",
  "myStats.error": "Die Statistiken konnten nicht geladen werden",
  "myStats.errorText": "Die Statistiken konnten nicht geladen werden.",
  "myStats.kicker": "Deine Daten",
  "myStats.title": "Meine Statistiken",
  "myStats.titleEvent": "Meine Statistiken — {event}",
  "myStats.intro": "Eine detaillierte Übersicht deiner Tipps in diesem Event.",
  "myStats.empty.title": "Nichts anzuzeigen",
  "myStats.empty.text": "Du hast in diesem Event noch keine Spieltipps. Die Statistiken erscheinen nach deinem ersten gespeicherten Tipp.",
  "myStats.rank": "Rangliste",
  "myStats.noPointsYet": "noch keine abgerechneten Punkte",
  "myStats.points": "Punkte",
  "myStats.pointsPerMatch": "Punkte / Spiel",
  "myStats.profile": "Profil",
  "myStats.steadyForm": "Stabile Form",
  "myStats.picks": "Tipps",
  "myStats.settled": "Abgerechnet: {count}",
  "myStats.winners": "Sieger",
  "myStats.seriesExact": "Serien-Exakt",
  "myStats.maps": "Maps",
  "myStats.mapWinner": "Sieger: {hits}/{total}",
  "myStats.mapExact": "Exakt: {hits}/{total}",
  "myStats.pointsSplit": "Serien: {value} Pkt.",
  "myStats.pointsSplitMaps": "Maps: {value} Pkt.",
  "myStats.matchWinner": "Spielsieger",
  "myStats.mapWinnerLabel": "Map-Sieger",
  "myStats.mapExactLabel": "Map exakt",
  "myStats.recent": "Letzte Spiele",
  "myStats.noData": "Keine Daten",
  "myStats.last5": "Letzte 5",
  "myStats.last10": "Letzte 10",
  "myStats.currentStreak": "Aktuelle Serie",
  "myStats.bestStreak": "Rekordserie",
  "myStats.bestMatch": "Bestes Spiel",
  "myStats.average": "Schnitt: {value}",
  "myStats.eventAverage": "Event: {value}%",
  "myStats.bestTeam": "Am besten getippt",
  "myStats.nemesis": "Angstgegner",
  "myStats.mostPicked": "Am häufigsten getippt",
  "myStats.mostOneSided": "Am einseitigsten",
  "myStats.mostDivided": "Am umstrittensten",
  "myStats.popularScore": "Beliebtes Ergebnis",
  "myStats.mapAccuracy": "Map-Genauigkeit",
  "myStats.averageError": "Durchschnittlicher Fehler: {value}",
  "myStats.yourProfile": "Dein Profil",
  "myStats.contrarian": "Gegen die Mehrheit",
  "myStats.withMajority": "Mit der Mehrheit",
  "myStats.hits": "Richtig: {count}",
  "myStats.rarestHit": "Seltenster richtiger Tipp",
  "myStats.trends": "Trends",
  "myStats.notEnough": "Zu wenig Daten",
  "myStats.settledOf": "Abgerechnete Spiele: {count} / 4",
  "myStats.direction": "Richtung",

  // --- Pojedynek dwoch graczy ----------------------------------------------
  "h2h.loading": "Duell wird berechnet...",
  "h2h.error": "Der Vergleich konnte nicht geladen werden",
  "h2h.errorText": "Der Vergleich konnte nicht geladen werden.",
  "h2h.kicker": "Duell",
  "h2h.title": "{a} gegen {b}",
  "h2h.common": {
    one: "{count} gemeinsames Spiel in diesem Turnier",
    other: "{count} gemeinsame Spiele in diesem Turnier",
  },
  "h2h.backToProfile": "Zurück zum Profil",
  "h2h.nothingSettled": "Noch wurde kein gemeinsames Spiel abgerechnet.",
  "h2h.lead": {
    one: "{name} führt mit {count} Spiel bei {ties} von {settled}.",
    other: "{name} führt mit {count} Spielen bei {ties} von {settled}.",
  },
  "h2h.ties": {
    one: "{count} Unentschieden",
    other: "{count} Unentschieden",
  },
  "h2h.settled": {
    one: "{count} gemeinsamen Spiel",
    other: "{count} gemeinsamen Spielen",
  },
  "h2h.draw": {
    one: "Unentschieden nach {count} gemeinsamen Spiel.",
    other: "Unentschieden nach {count} gemeinsamen Spielen.",
  },
  "h2h.sharedPoints": "Punkte aus gemeinsamen Spielen",
  "h2h.sharedPointsHint": "nur aus abgerechneten Spielen",
  "h2h.tiesLabel": "Unentschieden",
  "h2h.tiesHint": "gleich viele Punkte für ein Spiel",
  "h2h.samePick": "Gleicher Serien-Tipp",
  "h2h.samePickHint": "die Punkte können trotzdem abweichen — die Maps entscheiden",
  "h2h.pending": "Noch nicht gespielt",
  "h2h.pendingHint": "von beiden getippt",
  "h2h.progress.kicker": "Verlauf",
  "h2h.progress.title": "Wer wann davongezogen ist",
  "h2h.progress.text": "Kumulierte Punkte, nur aus gemeinsamen Spielen — vom ersten bis zum letzten.",
  "h2h.stats.kicker": "Statistiken",
  "h2h.stats.title": "Das ganze Turnier",
  "h2h.stats.text": "Hier zählt alles, was jeder von beiden getippt hat — auch Spiele, die der andere nicht getippt hat.",
  "h2h.row.points": "Punkte in der Rangliste",
  "h2h.row.rank": "Platz in der Rangliste",
  "h2h.row.accuracy": "Trefferquote",
  "h2h.row.winners": "Richtige Sieger",
  "h2h.row.exactSeries": "Exakte Serienergebnisse",
  "h2h.row.exactMaps": "Exakte Maps",
  "h2h.row.correctMaps": "Richtige Maps",
  "h2h.row.streak": "Längste Serie",
  "h2h.row.perfect": "Volltreffer",
  "h2h.row.bestMatch": "Bestes Spiel",
  "h2h.empty.title": "Keine gemeinsamen Spiele",
  "h2h.empty.text": "Diese beiden Spieler haben in diesem Turnier kein einziges gleiches Spiel getippt, es gibt also nichts zu vergleichen.",
  "h2h.matches.kicker": "Spiel für Spiel",
  "h2h.matches.title": "Gemeinsame Tipps",
  "h2h.samePickShort": "gleicher Serien-Tipp",

  // --- Strony typowania faz ------------------------------------------------
  "pickem.loading": "Phase wird geladen",
  "pickem.saved": "Tipps gespeichert ✅",
  "pickem.derivedSlots": "Diese Slots werden nicht separat getippt – sie ergeben sich aus deinen Tipps in den Quell-Slots: {slots}.",
  "pickem.saveError": "Die Tipps konnten nicht gespeichert werden.",
  "pickem.saving": "Wird gespeichert...",
  "pickem.save": "Tipps speichern",
  "pickem.loginRequired": "Anmeldung nötig",
  "pickem.loginCta": "Melde dich mit Discord an, um zu tippen",
  "pickem.loadError": "Die Phase konnte nicht geladen werden",
  "pickem.lockedNow": "Das Tippen ist derzeit gesperrt.",
  "pickem.swiss.kicker": "Swiss-Phase · {stage}",
  "pickem.swiss.stages": "Etappen der Swiss-Phase",
  "pickem.swiss.loadError": "Das Swiss Pick'Em konnte nicht geladen werden.",
  "pickem.swiss.group30": "3-0-Bilanz",
  "pickem.swiss.group03": "0-3-Bilanz",
  "pickem.swiss.groupAdvancing": "Weiterkommen",
  "pickem.slotsWithoutStorage": "⚠️ Diese Phase deklariert Slots, die das Formular noch nicht unterstützt: {slots}. Sie können hier nicht getippt werden — alles andere wird normal gespeichert.",
  "pickem.slotPick": {
    one: "Wähle genau {count} Team.",
    other: "Wähle genau {count} Teams.",
  },
  "pickem.swiss.desc30": {
    one: "Wähle genau {count} Team mit 3-0-Bilanz.",
    other: "Wähle genau {count} Teams mit 3-0-Bilanz.",
  },
  "pickem.swiss.desc03": {
    one: "Wähle genau {count} Team mit 0-3-Bilanz.",
    other: "Wähle genau {count} Teams mit 0-3-Bilanz.",
  },
  "pickem.swiss.descAdvancing": {
    one: "Wähle genau {count} Team, das weiterkommt.",
    other: "Wähle genau {count} Teams, die weiterkommen.",
  },
  "pickem.teamsCount": {
    one: "{count} Team",
    other: "{count} Teams",
  },
  "pickem.playin.kicker": "Turnierphase",
  "pickem.playin.loadError": "Das Play-In Pick'Em konnte nicht geladen werden.",
  "pickem.playin.pick": {
    one: "Wähle {count} Team, das aus dieser Phase weiterkommt",
    other: "Wähle {count} Teams, die aus dieser Phase weiterkommen",
  },
  "pickem.playoffs.kicker": "K.-o.-Phase",
  "pickem.playoffs.loadError": "Das Playoffs Pick'Em konnte nicht geladen werden.",
  "pickem.step": "Schritt {no}",
  "pickem.playoffs.needSemis": "Wähle zuerst die Halbfinalisten.",
  "pickem.playoffs.needFinalists": "Wähle zuerst die Finalisten.",
  "pickem.playoffs.intro": "Tippe das Bracket der Reihe nach: Halbfinalisten, Finalisten, Meister und Platz drei. Jeder Schritt schränkt die Auswahl im nächsten ein.",
  "pickem.doubleElim.kicker": "Double-Elimination-Bracket",
  "pickem.doubleElim.intro": "Nenne die Teilnehmer der vier Finals. Ein bereits verwendetes Team taucht in den späteren Gruppen nicht wieder auf.",
  "pickem.doubleElim.loadError": "Das Double Elimination Pick'Em konnte nicht geladen werden.",

  // --- Strona turnieju -----------------------------------------------------
  "event.backToList": "Zurück zur Turnierliste",
  "event.kicker": "Event",
  "event.error": "Fehler",
  "event.statsError": "Die Event-Statistiken konnten nicht geladen werden.",
  "event.statsLoading": "Event-Statistiken werden geladen...",
  "event.phaseLabel": "Phase:",
  "event.statusLabel": "Status:",
  "event.participantsLabel": "Teilnehmer:",
  "event.none": "keine",
  "event.status.open": "Offen",
  "event.status.closed": "Geschlossen",
  "event.status.finished": "Beendet",
  "event.intro": "Die Event-Zentrale — Spiele, Tipps, Rangliste und der aktuelle Turnierfortschritt.",
  "event.archive": "Archiv herunterladen (.xlsx)",
  "event.matchesCount": {
    one: "{count} Spiel",
    other: "{count} Spiele",
  },
  "event.finishedCount": {
    one: "{count} beendet",
    other: "{count} beendet",
  },
  "event.scheduledCount": {
    one: "{count} angesetzt",
    other: "{count} angesetzt",
  },
  "event.picksCount": {
    one: "{count} Tipp",
    other: "{count} Tipps",
  },
  "event.stat.matches": "Spiele",
  "event.stat.matchParticipants": "Match-Tipper",
  "event.stat.ofAllParticipants": {
    one: "von {count} Teilnehmer",
    other: "von {count} Teilnehmern",
  },
  "event.stat.predictions": "Abgegebene Tipps",
  "event.stat.mapPredictions": "Map-Tipps",
  "event.stat.averagePoints": "Durchschnittspunkte",
  "event.stat.exactMaps": "Exakte Maps",
  "event.stat.bestScore": "Bestes Ergebnis",
  "event.stat.mostExacts": "Meiste Exakte",
  "event.stat.bestAccuracy": "Beste Trefferquote",
  "event.stat.correctOf": "{correct}/{total} richtig",
  "event.stat.favoriteTeam": "Liebling der Spieler",
  "event.summary.kicker": "Dein Ergebnis",
  "event.summary.title": "Deine Event-Zusammenfassung",
  "event.summary.place": "Platz",
  "event.summary.split": "Serie {series} · Maps {maps}",
  "event.summary.splitPhases": "· Phasen {phases}",
  "event.summary.correctMatches": "Richtige Spiele",
  "event.summary.fullProfile": "Vollständiges Profil ansehen →",
  "event.top.title": "Führende des Events",
  "event.top.place": "Platz {no}",
  "event.close.kicker": "Am knappsten",
  "event.close.title": "Das Spiel, bei dem die Community am uneinigsten war",
  "event.upset.kicker": "Größte Überraschung",
  "event.upset.title": "Die Community hat sich verrechnet",
  "event.upset.winner": "SIEGER",
  "event.upset.won": "gewann {score}",
  "event.upset.nobody": "Niemand hat den Sieger getippt",
  "event.upset.only": "Nur {percent} haben den Sieger getippt",
  "event.tile.matches": "Spiele",
  "event.tile.matchesHint": "Tippe BO1 / BO3 / BO5 · {matches} · {finished}",
  "event.tile.teamPicks": "Team-Tipps",
  "event.tile.myPicks": "Meine Tipps",
  "event.tile.myPicksHint": "Sieh deine gespeicherten Tipps · {picks}",
  "event.tile.myStats": "Meine Statistiken",
  "event.tile.myStatsHint": "Trefferquote · Form · Analyse · Stil · Trends",
  "event.tile.leaderboard": "Rangliste",
  "event.tile.leaderboardHint": "Sieh dir die Spielertabelle an · {players}",
  "event.phaseLink.settled": "Phase abgerechnet",
  "event.phaseLink.closed": "Phase geschlossen",
  "event.teamPick.saved": "Tipp gespeichert, änderbar",
  "event.teamPick.open": "offen — gib deinen Tipp ab",
  "event.teamPick.settled": "abgerechnet",
  "event.teamPick.closed": "geschlossen",
  "event.nextMatch": "Nächstes Spiel",
  "event.noNextMatch": "Kein Spiel angesetzt",
  "event.goToMatch": "Zum Spiel",
  "event.phases.kicker": "Turnier",
  "event.phases.title": "Phasen des Events",
  "event.phases.current": "Aktuelle Phase",
  "event.phases.none": "Keine aktive Phase",

  // --- Strona meczu --------------------------------------------------------
  "match.backToList": "Zurück zur Spielliste",
  "match.loading": "Spiel wird geladen",
  "match.error": "Das Spiel konnte nicht geladen werden",
  "match.notFound": "Spiel nicht gefunden.",
  "match.mapsSource.cito": "Kartendaten: CitoAPI",
  "match.picksCount": {
    one: "{count} Tipp",
    other: "{count} Tipps",
  },
  "match.yourPick": "Dein Tipp",
  "match.seriesTitle": "BO{bo}-Serienergebnis",
  "match.seriesHint": "Wähle zuerst das Serienergebnis, danach trage die Ergebnisse der einzelnen Maps ein.",
  "match.locked": "Tipps für dieses Spiel sind gesperrt.",
  "match.loginToSave": "Melde dich mit Discord an, um deinen Tipp zu speichern.",
  "match.savePick": "Tipp speichern",
  "match.checkingLogin": "Anmeldung wird geprüft...",
  "match.saved": "Tipp gespeichert.",
  "match.bo1Title": "Wer gewinnt?",
  "match.bo1Hint": "Nenne den Sieger und gib das Rundenergebnis an.",
  "match.needLogin": "Melde dich zuerst mit Discord an.",
  "match.needWinner": "Wähle den Sieger des Spiels.",
  "match.badScore": "Gib ein gültiges CS2-Ergebnis an.",
  "match.winnerMismatch": "Der gewählte Sieger passt nicht zum Ergebnis.",
  "match.needSeries": "Wähle das Serienergebnis.",
  "match.badMapScore": "Gib für jede Map ein gültiges CS2-Ergebnis an.",
  "match.seriesTooEarly": "Die Serie endet früher, als die eingetragenen Maps ergeben.",
  "match.seriesMismatch": "Die Map-Ergebnisse passen nicht zum gewählten Serienergebnis.",
  "match.finished": "Spiel beendet",
  "match.result.kicker": "Resultat",
  "match.result.title": "Spielergebnis",
  "match.howYouDid": "Sieh, wie du abgeschnitten hast",
  "match.loginToSee": "Melde dich mit Discord an, um deinen gespeicherten Tipp zu sehen.",
  "match.yourScore": "Dein Ergebnis",
  "match.pointsEarned": "Erzielte Punkte",
  "match.totalHint": "Punkte für dieses Spiel",
  "match.seriesHintPoints": "für das Spielergebnis",
  "match.mapsHintPoints": "für die Map-Ergebnisse",
  "match.community.kicker": "Community",
  "match.community.title": "Wie hat die Community getippt?",
  "match.community.emptyTitle": "Niemand hat dieses Spiel getippt",
  "match.community.emptyText": "Das Tippen schloss ohne einen einzigen gespeicherten Tipp.",
  "match.community.total": "Tipps insgesamt:",
  "match.community.popular": "Beliebtestes Ergebnis:",
  "match.community.mapsTitle": "Wie wurden die Maps getippt?",
  "match.whatYouPicked": "Was du getippt hast",
  "match.noPick": "Du hast dieses Spiel nicht getippt.",

  // --- Komunikaty serwera --------------------------------------------------
  // Serwer odpowiada polskim zdaniem i dokladkiem `code`. Kod
  // prowadzi tutaj, polskie zdanie zostaje zapasem dla klienta,
  // ktory kodu nie zna - patrz lib/apiMessages.js.
  "api.httpError": "API-Fehler: {status}",
  "server.dbError": "Datenbankfehler.",
  "server.mustLogin": "Du musst angemeldet sein.",
  "server.notMember": "Du gehörst nicht zu diesem Server.",
  "server.teamNotFound": "Team nicht gefunden.",
  "server.eventNotFound": "Turnier nicht gefunden.",
  "server.leaderboardDaysFailed": "Die Turniertage konnten nicht geladen werden.",
  "server.leaderboardDayFormat": "Falsches Datumsformat — erwartet JJJJ-MM-TT.",
  "server.leaderboardDayNotFound": "Dieses Turnier hat keinen solchen Tag.",
  "server.leaderboardDayFailed": "Die Tabelle dieses Tages konnte nicht geladen werden.",
  "server.pickStatsFailed": "Tipp-Statistiken konnten nicht berechnet werden.",
  "server.activityFailed": "Letzte Aktivität konnte nicht geladen werden.",
  "server.teamIdsArray": "Die Teamliste muss ein Array von Kennungen sein.",
  "server.rosterInvalidIds":
    "Die Teamliste enthält Duplikate oder ungültige Kennungen.",
  "server.rosterTooBig":
    "Ein Turnier-Roster kann höchstens {limit} Teams enthalten.",
  "server.rosterForeignTeams":
    "Diese Teams gehören nicht zu diesem Server: {teams}.",
  "server.teamsNotInEvent":
    "Diese Teams gehören nicht zu diesem Turnier: {teams}.",
  "server.badBestOf": "Unbekanntes Serienformat.",
  "server.badMapList": "Die Kartenliste muss ein Array sein.",
  "server.tooManyMaps":
    "Eine BO{bestOf}-Serie hat höchstens {max} Karten, angegeben wurden {given}.",
  "server.badMapName":
    "Karte {no}: „{name}” sieht nicht wie ein Kartenname aus.",
  "server.duplicateMap": "Dieselbe Karte wurde zweimal angegeben: {maps}.",
  "server.badStartTime": "Ungültige Startzeit.",
  "server.startTimeNeedsZone":
    "Die Startzeit muss eine Zeitzone enthalten, z. B. " +
    "2026-10-05T14:00:00.000Z. Eine reine Uhrzeit sagt nicht, ob es " +
    "Ortszeit oder UTC ist.",
  "server.badMatchPhase":
    "Unbekannte Spielphase: {phase}. Ein Spiel in dieser Phase würde in " +
    "keinem Tipp-Panel erscheinen. Erlaubt: {allowedText}.",
  "server.nothingToChange":
    "Nichts zu ändern — alle Spiele dieser Phase haben bereits dieses Format.",
  "server.nothingToChangeOrSettled":
    "Nichts zu ändern — alle Spiele dieser Phase haben bereits dieses Format " +
    "oder sind schon abgerechnet.",
  "server.bestOfChangeFailed":
    "Das Spielformat konnte nicht geändert werden.",
  "server.mapsSaveFailed": "Die Karten konnten nicht gespeichert werden.",
  "server.outcomeFailed":
    "Das Turnierergebnis konnte nicht geladen werden.",
  "server.rivalsFailed": "Die Rivalen konnten nicht geladen werden.",
  "server.swissPicksFailed":
    "Die Phasen-Tipps konnten nicht geladen werden.",
  "server.eventTeamsTableMissing":
    "Die Tabelle event_teams existiert nicht — führe die Migration 0014_event_teams.sql aus.",
  "server.matchNotFound": "Spiel nicht gefunden.",
  "server.badUserId": "Ungültige Spieler-ID.",
  "server.unknownUser": "Unbekannter Spieler - keine Tipps und kein Profil auf der Seite.",
  "server.unknownPhase": "Unbekannte Tipp-Phase.",
  "server.badPhasePick": "Der Tipp entspricht nicht den Vorgaben dieser Phase.",
  "server.badMvpCandidate": "Ungültiger MVP-Kandidat.",
  "server.mvpCandidateNotFound": "Kein aktiver MVP-Kandidat gefunden.",
  "server.backupNotFound": "Sicherungsdatei nicht gefunden.",
  "server.badSwissStage": "Ungültige Swiss-Etappe.",
  "server.badStage": "Ungültige Etappe.",
  "server.badStatus": "Ungültiger Status.",
  "server.badLockMode": "Ungültiger Sperrmodus.",
  "server.badSeriesPick": "Ungültiger Serien-Tipp.",
  "server.badCs2Score": "Ungültiges CS2-Ergebnis.",
  "server.badWinner": "Ungültiger Sieger.",
  "server.badBo": "BO muss 1, 3 oder 5 sein.",
  "server.badDefaultBo": "Das Standard-BO muss 1, 3 oder 5 sein.",
  "server.bo1OneMap": "Ein BO1 muss genau eine Map enthalten.",
  "server.thirdFromSemis": "Platz 3 muss einer der Halbfinalisten sein.",
  "server.thirdNotFinalist": "Platz 3 darf weder Finalist noch Sieger sein.",
  "server.finalistsFromSemis": "Die Finalisten müssen aus den Halbfinalisten stammen.",
  "server.winnerIsFinalist": "Der Sieger muss ein Finalist sein.",
  "server.winnerFromFinalists": "Der Sieger muss einer der Finalisten sein.",
  "server.phaseDeadlinePassed": "Die Tipp-Deadline für diese Phase ist abgelaufen.",
  "server.matchDeadlinePassed": "Die Deadline für Spieltipps in dieser Phase ist abgelaufen.",
  "server.needTwoPlayers": "Ein Vergleich braucht zwei verschiedene Spieler.",
  "server.teamExists": "Ein Team mit diesem Namen gibt es auf diesem Server bereits.",
  "server.teamsMustDiffer": "Die Teams müssen verschieden sein.",
  "server.teamNameRequired": "Ein Teamname ist erforderlich.",
  "server.bothTeamsInEvent": "Beide Teams müssen zur Teamliste dieses Turniers gehören.",
  "server.matchAlreadyFinished": "Das Spiel ist bereits beendet.",
  "server.eventAlreadyFinished": "Dieses Turnier ist bereits beendet.",
  "server.matchPickingClosed": "Die Tipps für dieses Spiel sind bereits geschlossen.",
  "server.mapNumbersSequential": "Map-Nummern müssen fortlaufend sein: 1, 2, 3...",
  "server.mapNumbersUnique": "Map-Nummern dürfen sich nicht wiederholen.",
  "server.seriesEndsEarly": "Die Serie endet zu früh für die angegebenen Maps.",
  "server.winnerMismatch": "Der gewählte Sieger passt nicht zum Ergebnis.",
  "server.mapsMismatch": "Die Map-Ergebnisse passen nicht zum Serienergebnis.",
  "server.scoresNonNegative": "Ergebnisse müssen nicht-negative ganze Zahlen sein.",
  "server.eventChanged": "Der Turnierzustand hat sich zwischenzeitlich geändert. Lade neu und versuche es erneut.",
  "server.phaseAndMatchesRequired": "Erforderlich: eine Phase und eine Liste von Spielen.",
  "server.nothingToCreate": "Nichts anzulegen — keine Zeile hat die Prüfung bestanden.",
  "server.noValidIds": "Keine der angegebenen Kennungen ist gültig.",
  "server.idsArray": "ids muss ein nicht leeres Array von Kennungen sein.",
  "server.orderedIdsArray": "orderedIds muss ein nicht leeres Array sein.",
  "server.phasesArray": "fazy muss ein nicht leeres Array sein.",
  "server.entriesArray": "entries muss ein nicht leeres Array aus { nickname, teamName } sein.",
  "server.permissionCheckFailed": "Die Berechtigungen konnten nicht geprüft werden.",
  "server.visitsFailed": "Der Besucherzähler konnte nicht geladen werden.",
  "server.matchLoadFailed": "Das Spiel konnte nicht geladen werden.",
  "server.archiveFailed": "Das Archiv konnte nicht erstellt werden.",
  "server.archiveLoadFailed": "Das Archiv konnte nicht geladen werden.",
  "server.matchDeleteFailed": "Das Spiel konnte nicht gelöscht werden.",
  "server.matchesCreateFailed": "Die Spiele konnten nicht angelegt werden.",
  "server.matchSaveFailed": "Die Änderungen am Spiel konnten nicht gespeichert werden.",
  "server.myPicksFailed": "Deine Tipps konnten nicht geladen werden.",
  "server.teamsLoadFailed": "Die Teams konnten nicht geladen werden.",
  "server.teamLoadFailed": "Das Team konnte nicht geladen werden.",
  "server.h2hFailed": "Der Vergleich konnte nicht geladen werden.",
  "server.pointsLoadFailed": "Die Punkte konnten nicht geladen werden.",
  "server.swissStatsFailed": "Die Swiss-Statistiken konnten nicht geladen werden.",
  "server.pickLoadFailed": "Der Tipp konnte nicht geladen werden.",
  "server.pickSaveFailed": "Der Tipp konnte nicht gespeichert werden.",
  "server.swissPicksLoadFailed": "Die Swiss-Tipps konnten nicht geladen werden.",
  "server.swissPicksSaveFailed": "Die Swiss-Tipps konnten nicht gespeichert werden.",
  "server.playinPicksLoadFailed": "Die Play-In-Tipps konnten nicht geladen werden.",
  "server.playinPicksSaveFailed": "Die Play-In-Tipps konnten nicht gespeichert werden.",
  "server.playoffsPicksLoadFailed": "Die Playoffs-Tipps konnten nicht geladen werden.",
  "server.playoffsPicksSaveFailed": "Die Playoffs-Tipps konnten nicht gespeichert werden.",
  "server.dePicksLoadFailed": "Die Double-Elimination-Tipps konnten nicht geladen werden.",
  "server.dePicksSaveFailed": "Die Double-Elimination-Tipps konnten nicht gespeichert werden.",
  "server.allTimeFailed": "Die Ewige Tabelle konnte nicht geladen werden.",
  "server.upsetsFailed": "Die Überraschungen konnten nicht geladen werden.",
  "server.playerNotFound": "Spieler nicht gefunden.",
  "server.playerCareerFailed": "Das Spielerprofil konnte nicht geladen werden.",
  "server.mvpVoteFailed": "Die MVP-Abstimmung konnte nicht geladen werden.",
  "server.mapsFailed": "Die Map-Statistik konnte nicht geladen werden.",
  "server.matchMissing": "Das Spiel existiert nicht",
  "server.noSuchEvent": "Dieses Turnier gibt es nicht.",
  "server.notFound": "Nicht gefunden.",
  "server.proposalMissing": "Der Vorschlag existiert nicht",
  "server.needAdmin": "Administratorrechte auf diesem Server sind erforderlich.",
  "server.candidateIdRequired": "Eine Kandidaten-Kennung ist erforderlich.",
  "server.teamOneSlot": "Ein Team darf nur in einem Feld stehen",
  "server.backupFailed": "Sicherung fehlgeschlagen",
  "server.backupListFailed": "Sicherungen konnten nicht aufgelistet werden",
  "server.endTournamentFailed": "Das Beenden des Turniers ist fehlgeschlagen",
  "server.finalistsMustBeSemis": "Finalisten müssen Halbfinalisten sein",
  "server.badBackupName": "Ungültiger Name der Sicherungsdatei",
  "server.badThirdPlace": "Ungültiger dritter Platz",
  "server.noTeamsSelected": "Keine Teams ausgewählt",
  "server.noValidCandidates": "Keine gültigen Kandidaten übergeben",
  "server.restoreFailed": "Wiederherstellung fehlgeschlagen",

  // --- Komunikaty serwera - blokady i powody -------------------------------
  "server.lock.matchFinished": "Das Spiel ist beendet.",
  "server.lock.matchesClosed": "Spieltipps sind derzeit geschlossen.",
  "server.lock.matchLocked": "Das Spiel ist gesperrt.",
  "server.lock.phaseClosed": "Die Tipps für diese Phase sind geschlossen.",
  "server.lock.playinClosed": "Die Play-In-Tipps sind geschlossen.",
  "server.lock.playoffsClosed": "Die Playoffs-Tipps sind geschlossen.",
  "server.lock.deClosed": "Die Double-Elimination-Tipps sind geschlossen.",
  "server.stale.swiss": "Dieses Formular gehört zu einem früheren Event. Öffne das aktuelle Swiss.",
  "server.stale.playin": "Dieses Formular gehört zu einem früheren Event. Öffne das aktuelle Play-In.",
  "server.stale.playoffs": "Dieses Formular gehört zu einem früheren Event. Öffne die aktuellen Playoffs.",
  "server.stale.de": "Dieses Formular gehört zu einem früheren Event. Öffne das aktuelle Double-Elimination-Panel.",
  "server.frozen.eventOver": "das Turnier ist beendet",
  "server.frozen.hasPicks": "es gibt bereits Tipps oder ein Ergebnis",
  "server.archiveNotReady": "Das Archiv entsteht nach dem Turnierende. Dieses läuft noch.",
  "server.noProvider": "Der Ergebnisanbieter ist nicht konfiguriert (RESULT_PROVIDER in server/.env)",
  "server.phasesFrozen": "Diese Phasen lassen sich nicht ändern: {phases}",
  "server.noChannel": "Es ist unklar, in welchem Kanal das Panel veröffentlicht werden soll. {hint}",
  "server.archivedScoring": "Die Map-Punkteregeln haben sich nach dem Ende geändert - eine Neuberechnung würde eine abgeschlossene Rangliste überschreiben. Wenn du das wirklich willst, hebe zuerst die Archivierung auf.",

  // --- Klasyfikacja wszech czasow ------------------------------------------
  "allTime.nav": "Ewige Tabelle",
  "allTime.kicker": "Über alle Turniere",
  "allTime.title": "Ewige Tabelle",
  "allTime.intro": "Wer über die Zeit am besten tippt, nicht in einem einzelnen Turnier. Über die Platzierung entscheidet der durchschnittliche Platz im Feld, nicht die Punktsumme — die ist zwischen Turnieren mit unterschiedlich vielen Spielen nicht vergleichbar.",
  "allTime.loading": "Tabelle wird berechnet...",
  "allTime.error": "Die Tabelle konnte nicht geladen werden",
  "allTime.ranked": {
    one: "{count} Spieler mit vergleichbarer Bilanz",
    other: "{count} Spieler mit vergleichbarer Bilanz",
  },
  "allTime.head.player": "Spieler",
  "allTime.head.best": "Bester Start",
  "allTime.head.average": "Schnitt",
  "allTime.starts": {
    one: "{count} Start",
    other: "{count} Starts",
  },
  // Ta sama liczba, ktora profil gracza pokazuje przy kazdym
  // starcie jako "TOP x%" - i to nie jest przypadek, patrz
  // server/lib/allTime.js.
  "allTime.average": "TOP {percent}%",
  "allTime.bestPlace": "#{rank} / {total}",
  "allTime.empty.title": "Zu wenige Turniere",
  "allTime.empty.text": {
    one: "Die Tabelle umfasst Spieler mit mindestens {count} Start. Sie erscheint, sobald jemand zwei Turniere gespielt hat.",
    other: "Die Tabelle umfasst Spieler mit mindestens {count} Starts. Sie erscheint, sobald jemand zwei Turniere gespielt hat.",
  },
  "allTime.note": {
    one: "In der Tabelle stehen Spieler mit mindestens {count} Start. Ein Turnier reicht nicht, um Können von Glück zu trennen — dir fehlt ein Start.",
    other: "In der Tabelle stehen Spieler mit mindestens {count} Starts. Ein Turnier reicht nicht, um Können von Glück zu trennen — dir fehlt ein Start.",
  },

  // --- Niespodzianki -------------------------------------------------------
  "upsets.nav": "Überraschungen",
  "upsets.kicker": "Als sich fast alle irrten",
  "upsets.title": "Überraschungen",
  "upsets.intro": "Spiele, bei denen weniger als {percent}% der Tippenden den Sieger trafen. Der Rest der Seite zeigt, wer recht hatte — hier stehen die Momente, in denen es fast niemand hatte.",
  "upsets.loading": "Suche nach Überraschungen...",
  "upsets.error": "Die Überraschungen konnten nicht geladen werden",
  "upsets.counted": {
    one: "{count} Spiel ging gegen die Mehrheit aus",
    other: "{count} Spiele gingen gegen die Mehrheit aus",
  },
  "upsets.head.match": "Spiel",
  "upsets.head.where": "Wo",
  "upsets.head.share": "Richtig",
  "upsets.head.player": "Spieler",
  "upsets.head.hits": "Treffer",
  "upsets.head.rate": "Trefferquote",
  "upsets.head.team": "Team",
  "upsets.head.judgement": "Einschätzung",
  "upsets.head.gap": "Differenz",
  // Same liczby i ukosnik - czyta sie tak samo we wszystkich
  // pieciu jezykach. Ten sam zabieg, co przy allTime.bestPlace,
  // i z tego samego powodu: .ui-badge robi uppercase, wiec kazdy
  // przyimek w srodku zaczyna krzyczec.
  "upsets.hits": "{hits} / {total}",
  "upsets.share": "{percent}%",
  "upsets.note": {
    one: "Es zählen nur Spiele mit mindestens {count} Tipp — bei drei Leuten sagt „niemand lag richtig\" nichts aus. Die Grenze für eine Überraschung liegt bei {percent}% Treffern.",
    other: "Es zählen nur Spiele mit mindestens {count} Tipps — bei drei Leuten sagt „niemand lag richtig\" nichts aus. Die Grenze für eine Überraschung liegt bei {percent}% Treffern.",
  },
  "upsets.empty.title": "Die Favoriten haben geliefert",
  "upsets.empty.text": "Es gibt noch kein Spiel, bei dem weniger als {percent}% den Sieger getippt haben. Sobald es eines gibt, steht es hier.",
  "upsets.people.kicker": "Gegen den Strom",
  "upsets.people.title": "Wer sie trotzdem trifft",
  "upsets.people.intro": "In diesen Spielen lag der durchschnittliche Tipper zu {percent}% richtig. Unten stehen die, die öfter richtig lagen — und nicht wegen einer einzigen glücklichen Entscheidung.",
  // Zakres "od jednej do trzydziestu trzech" to liczba zmierzona
  // na produkcji, a nie figura retoryczna - patrz naglowek
  // server/lib/upsets.js.
  "upsets.people.note": {
    one: "In der Tabelle stehen Spieler mit mindestens {count} Gelegenheit, also so vielen Spielen aus dieser Liste, die sie getippt haben. Über die Platzierung entscheidet die Trefferquote, nicht die Zahl der Treffer: Gelegenheiten gibt es zwischen einer und dreiunddreißig, eine reine Zahl würde also häufiges Spielen belohnen.",
    other: "In der Tabelle stehen Spieler mit mindestens {count} Gelegenheiten, also so vielen Spielen aus dieser Liste, die sie getippt haben. Über die Platzierung entscheidet die Trefferquote, nicht die Zahl der Treffer: Gelegenheiten gibt es zwischen einer und dreiunddreißig, eine reine Zahl würde also häufiges Spielen belohnen.",
  },
  "upsets.teams.kicker": "Vertrauen und Ertrag",
  "upsets.teams.title": "Über- und unterschätzte Teams",
  "upsets.teams.intro": "Vertrauen ist der Anteil der Tipps auf ein Team, die Quote der Anteil der gewonnenen Spiele. Eine positive Differenz heißt: Dem Team wird mehr zugetraut, als es verdient.",
  "upsets.teams.trust": "Vertrauen {percent}%",
  "upsets.teams.wins": "Gewinnt {percent}%",
  "upsets.teams.note": {
    one: "In der Tabelle stehen Teams mit mindestens {count} entschiedenen Spiel. Bei einem einzigen Spiel sind Vertrauen und Quote null oder hundert Prozent, und die Differenz sagt nichts über das Team aus.",
    other: "In der Tabelle stehen Teams mit mindestens {count} entschiedenen Spielen. Bei einem einzigen Spiel sind Vertrauen und Quote null oder hundert Prozent, und die Differenz sagt nichts über das Team aus.",
  },

  // --- Profil gracza ponad turniejami --------------------------------------
  "career.kicker": "Über alle Turniere",
  "career.loading": "Bilanz wird geladen...",
  "career.error": "Das Profil konnte nicht geladen werden",
  "career.played": {
    one: "{count} Start seit Bestehen der Seite",
    other: "{count} Starts seit Bestehen der Seite",
  },
  "career.noStarts": "Noch in keiner Wertung platziert",
  "common.percentValue": "{percent}%",
  "career.stat.average": "Schnitt",
  "career.stat.averageHint": "Platz im Feld",
  "career.stat.best": "Bester Start",
  "career.stat.bestValue": "#{rank} / {total}",
  "career.stat.bestHint": "noch kein gewerteter Start",
  "career.stat.points": "Punkte",
  "career.stat.pointsHint": "aus allen Turnieren zusammen",
  "career.stat.contra": "Gegen den Strom",
  "career.stat.contraHint": "{hits} von {total} Überraschungen",
  "career.stat.contraNone": "kein Spiel hat alle überrascht",
  "career.contraShort": {
    one: "Bis zur Tabelle „wer sie trotzdem trifft“ fehlt noch {count} Gelegenheit - ein Spiel, bei dem die Mehrheit danebenlag.",
    other: "Bis zur Tabelle „wer sie trotzdem trifft“ fehlen noch {count} Gelegenheiten - Spiele, bei denen die Mehrheit danebenlag.",
  },
  "career.starts.kicker": "Turnier für Turnier",
  "career.starts.title": "Alle Starts",
  "career.starts.count": {
    one: "{count} Turnier",
    other: "{count} Turniere",
  },
  // Doklejane do "history.count", dlatego zaczyna sie od myslnika
  // ze spacjami - komponent sklada oba napisy bez separatora.
  "career.starts.hint": " — klicken, um das Profil aus jenem Turnier zu öffnen.",
  "career.teams.kicker": "Wem vertraut wird",
  "career.teams.title": "Auf wen getippt wird",
  "career.teams.intro": "Die am häufigsten getippten Teams, daneben wie oft sie gewonnen haben. Zuerst das meistgetippte — die Quote beantwortet erst, ob das Vertrauen verdient war.",
  "career.teams.head.team": "Team",
  "career.teams.head.record": "Bilanz",
  "career.teams.head.rate": "Gewonnen",
  // Same liczby i ukosnik - ten sam zabieg, co przy upsets.hits
  // i allTime.bestPlace, i z tego samego powodu: .ui-badge robi
  // uppercase, wiec kazdy przyimek w srodku zaczyna krzyczec.
  "career.teams.record": "{wins} / {picks}",
  "career.teams.empty": {
    one: "Noch kein Team kam bei diesem Spieler auf {count} Tipp — insgesamt {picks} Spieltipps.",
    other: "Noch kein Team kam bei diesem Spieler auf {count} Tipps — insgesamt {picks} Spieltipps.",
  },

  // --- Glosowanie na MVP ---------------------------------------------------
  "mvp.kicker": "Votum der Community",
  "mvp.title": "Wer als MVP getippt wurde",
  "mvp.resolved": "Gewonnen hat {nickname}, richtig lagen {percent}% der Abstimmenden.",
  "mvp.open": {
    one: "{count} Stimme abgegeben. Der Sieger steht noch nicht fest.",
    other: "{count} Stimmen abgegeben. Der Sieger steht noch nicht fest.",
  },
  "mvp.head.player": "Kandidat",
  "mvp.head.votes": "Stimmen",
  "mvp.head.share": "Anteil",
  "mvp.votes": {
    one: "{count} Stimme",
    other: "{count} Stimmen",
  },
  "mvp.note": {
    one: "Gerechnet aus {count} abgegebenen Stimme. In der Liste stehen Kandidaten mit mindestens einer Stimme sowie der Sieger — auch ohne jede.",
    other: "Gerechnet aus {count} abgegebenen Stimmen. In der Liste stehen Kandidaten mit mindestens einer Stimme sowie der Sieger — auch ohne jede.",
  },
  "upsets.mvp.kicker": "Nicht jeder Irrtum ist ein Spiel",
  "upsets.mvp.headline": "Bei der MVP-Abstimmung lagen {percent}% richtig — gewonnen hat {nickname}, getippt von {votes} von {total} Personen.",

  // --- Czytanie wynikow map ------------------------------------------------
  "maps.nav": "Maps",
  "maps.kicker": "Runden, nicht Maps",
  "maps.title": "Wie wir Map-Ergebnisse lesen",
  "maps.intro": "Wer eine Map tippt, tippt das Rundenergebnis. Diese Tipps neben das zu legen, was wirklich passiert ist, sagt eine ganz bestimmte Sache über diese Community — und zwar nicht die, die man erwarten würde.",
  "maps.loading": "Maps werden ausgewertet...",
  "maps.error": "Die Map-Statistik konnte nicht geladen werden",
  "maps.stat.predicted": "Getippter Abstand",
  "maps.stat.predictedHint": "Runden zwischen den Teams",
  "maps.stat.actual": "Tatsächlicher Abstand",
  "maps.stat.actualHint": "so fällt es wirklich aus",
  "maps.lead": {
    one: "Die Community tippt Maps ENGER, als sie ausgehen: im Schnitt {predicted} Runden Abstand gegenüber {actual} in Wirklichkeit. Gerechnet aus {count} abgerechneten Tipp.",
    other: "Die Community tippt Maps ENGER, als sie ausgehen: im Schnitt {predicted} Runden Abstand gegenüber {actual} in Wirklichkeit. Gerechnet aus {count} abgerechneten Tipps.",
  },
  "maps.dist.kicker": "Tipp neben der Realität",
  "maps.dist.title": "Die häufigsten Ergebnisse",
  "maps.dist.intro": "Was am häufigsten getippt wird, gegenübergestellt dem, was am häufigsten passiert. Die Balken sind auf das häufigste Ergebnis der jeweiligen Aufstellung skaliert, damit sich beide Formen vergleichen lassen.",
  "maps.dist.predicted": "Getippt",
  "maps.dist.actual": "Tatsächlich",
  "maps.readers.kicker": "Wer sie am besten liest",
  "maps.readers.title": "Map-Lesen",
  "maps.readers.intro": "Über die Platzierung entscheidet die Abweichung vom Ergebnis — genau das, worauf die Map-Wertung hier beruht. WENIGER ist besser.",
  "maps.readers.head.player": "Spieler",
  "maps.readers.head.record": "Bilanz",
  "maps.readers.head.deviation": "Abweichung",
  "maps.readers.picks": {
    one: "{count} abgerechneter Tipp",
    other: "{count} abgerechnete Tipps",
  },
  "maps.readers.winners": "Sieger {percent}%",
  "maps.readers.exact": {
    one: "{count} exakt",
    other: "{count} exakt",
  },
  "maps.readers.note": {
    one: "In der Tabelle stehen Spieler mit mindestens {count} abgerechneten Map-Tipp — etwa so viel, wie ein ganzes Turnier bringt.",
    other: "In der Tabelle stehen Spieler mit mindestens {count} abgerechneten Map-Tipps — etwa so viel, wie ein ganzes Turnier bringt.",
  },
  "maps.noNames": "Hier steht nichts über einzelne Maps, weil der Map-Name nicht in den Daten steht — Tipps und Ergebnisse halten nur die Nummer der Map in der Serie. Die Nummer sagt ebenfalls nichts: Die Trefferquote auf der ersten, zweiten und dritten liegt bei 54%, 56% und 55%, die Entscheidungs-Map ist also nicht schwerer als die erste.",
  "maps.empty.title": "Noch keine abgerechneten Maps",
  "maps.empty.text": "Diese Seite entsteht aus Map-Tipps, die ein Ergebnis haben. Sie erscheint, sobald die ersten Maps abgerechnet sind.",

  // --- Rywale gracza w turnieju --------------------------------------------
  // Rywale gracza w turnieju.
  //
  // Pojedynek dwoch graczy istnial od dawna, ale wchodzilo sie w niego
  // z JEDNEGO miejsca i trzeba bylo wiedziec, czyj profil otworzyc.
  // Ta sekcja odpowiada na pytanie, ktore pada wczesniej: z kim wlasciwie
  // ten gracz sie sciga.
  "rivals.kicker": "Wer dasselbe tippt",
  "rivals.title": "Rivalen",
  "rivals.intro": "Spieler, die dieselben Spiele getippt haben. Es zählt nur, was beide getippt haben und was entschieden ist — ein Spiel, das einer ausgelassen hat, sagt nichts über den Vorsprung.",
  "rivals.loading": "Rivalen werden berechnet...",
  "rivals.error": "Die Rivalen konnten nicht geladen werden.",
  "rivals.head.player": "Rivale",
  "rivals.head.record": "Bilanz",
  // Remisy maja wlasna liczbe, bo jest ich duzo: zmierzone na produkcji
  // to 48% wspolnych meczow. Za 60% typow nie ma zadnych punktow,
  // a dwa zera to remis - wiec bez tej liczby bilans 34-14 przy stu
  // wspolnych meczach wygladalby na blad.
  "rivals.ties": {
    one: "{count} Unentschieden",
    other: "{count} Unentschieden",
  },
  "rivals.sharedCount": {
    one: "{count} gemeinsames Spiel",
    other: "{count} gemeinsame Spiele",
  },
  // Odznaki, nie osobne kafelki: ten sam czlowiek bywa jednoczesnie
  // najczestszym i najrowniejszym rywalem.
  "rivals.badge.most": "am häufigsten",
  "rivals.badge.closest": "am ausgeglichensten",
  "rivals.badge.best": "größter Vorsprung",
  "rivals.badge.worst": "größter Rückstand",
  "rivals.duel": "Duell",
  "rivals.more": {
    one: "…und {count} weiterer Rivale",
    other: "…und {count} weitere Rivalen",
  },
  "rivals.empty.none": "Dieser Spieler hat in diesem Turnier noch keine abgerechneten Tipps, es gibt also nichts zu vergleichen.",
  "rivals.empty.tooFew": {
    one: "Niemand teilt auch nur {count} entschiedenes Spiel mit diesem Spieler — zu wenig, als dass eine Bilanz etwas bedeuten würde.",
    other: "Niemand teilt auch nur {count} entschiedene Spiele mit diesem Spieler — zu wenig, als dass eine Bilanz etwas bedeuten würde.",
  },
  "rivals.note": {
    one: "Die Bilanz zählt Spiele, die ZWISCHEN den beiden entschieden wurden. Unentschieden — gleich viele Punkte für ein Spiel — werden getrennt gezählt, denn sie machen fast die Hälfte aller gemeinsamen Spiele aus. Ein Rivale kommt ab {count} solchen Spiel in die Liste.",
    other: "Die Bilanz zählt Spiele, die ZWISCHEN den beiden entschieden wurden. Unentschieden — gleich viele Punkte für ein Spiel — werden getrennt gezählt, denn sie machen fast die Hälfte aller gemeinsamen Spiele aus. Ein Rivale kommt ab {count} solchen Spielen in die Liste.",
  },

  // --- Wynik turnieju ------------------------------------------------------
  // Wynik turnieju na stronie turnieju.
  //
  // Mistrz lezal w playoffs_results od poczatku, ale pokazywal go
  // wylacznie komponent PhaseResults na stronach TYPOWANIA fazy - mozna
  // bylo otworzyc strone IEM Cologne Major 2026 i nie dowiedziec sie,
  // ze wygraly Falcons.
  "outcome.kicker": "Wie es ausging",
  "outcome.title": "Turnierergebnis",
  "outcome.intro": "Wer gewonnen hat — und wie viele Spieler es vorhergesagt haben. Die Prozente stammen aus den Playoff-Tipps, nicht aus dem gesamten Teilnehmerfeld.",
  // Etykieta plus nazwa, nigdy zdanie z nazwa w srodku. Nazwy druzyn to
  // wolny tekst z bazy, wiec "Falcons pokonali FURIE" wymagaloby biernika,
  // ktorego nie da sie zbudowac ani po polsku, ani po rosyjsku.
  "outcome.champion": "Champion",
  "outcome.runnerUp": "Finalist",
  "outcome.semis": {
    one: "Halbfinalist",
    other: "Halbfinalisten",
  },
  "outcome.third": "Dritter Platz",
  "outcome.called.title": "Wer es vorhergesagt hat",
  "outcome.called.winner": "Champion getippt",
  "outcome.called.finalists": "Beide Finalisten",
  "outcome.called.semifinalists": "Alle vier Halbfinalisten",
  "outcome.favourite": "Favorit der Community",
  // Dopisek przy faworycie, nie osobne zdanie - doklejany po nazwie
  // i procencie, wiec dziala bez odmiany. Zmierzone: Krakow trafil
  // (Vitality 80%), Cologne i Budapeszt nie (Spirit 42%, Furia 57%).
  "outcome.favourite.hit": "und so kam es",
  "outcome.favourite.miss": "doch es gewann ein anderer",
  "outcome.note": {
    one: "Grundlage ist {count} Playoff-Tipp aus diesem Turnier. Wer die Playoffs nicht getippt hat, taucht in diesen Prozenten nicht auf — auch dann nicht, wenn er Spiele getippt hat.",
    other: "Grundlage sind {count} Playoff-Tipps aus diesem Turnier. Wer die Playoffs nicht getippt hat, taucht in diesen Prozenten nicht auf — auch dann nicht, wenn er Spiele getippt hat.",
  },

  // --- Typy na fazy Swiss --------------------------------------------------
  // Typy na fazy Swiss zestawione z tym, co sie stalo.
  //
  // teamStats.js mowi wprost, ze liczy WYLACZNIE mecze, bo typy na awans
  // leza w bazie jako listy tekstowe i sa "osobna robota". To jest ta
  // robota: 2 074 wiersze faz daja po rozbiciu 18 803 oceny druzyn,
  // wobec 10 328 typow meczowych.
  //
  // StarLadder Budapest 2025 nie ma ani jednego meczu, wiec bez tej
  // strony nie istnieje w zadnej statystyce druzyn - a ma 837 typow.
  "swissPicks.kicker": "Worauf die Community setzte",
  "swissPicks.title": "Phasen-Tipps",
  "swissPicks.intro": "Die Team-Statistiken auf dieser Seite zählen ausschließlich Spiele. Das hier ist die andere Hälfte dessen, was die Community über Teams denkt — die Tipps auf 3-0, 0-3 und Weiterkommen, gegenübergestellt mit dem, was wirklich passiert ist.",
  "swissPicks.loading": "Phasen-Tipps werden geladen...",
  "swissPicks.errorText": "Die Phasen-Tipps konnten nicht geladen werden.",
  "swissPicks.back": "Zurück zum Turnier",
  "swissPicks.link": "Tipps auf die Swiss-Phasen",
  "swissPicks.group.threeZero": "Wer 3-0 geht",
  "swissPicks.group.zeroThree": "Wer 0-3 ausscheidet",
  "swissPicks.group.advancing": "Wer weiterkommt",
  "swissPicks.total": {
    one: "{count} Tippender",
    other: "{count} Tippende",
  },
  "swissPicks.correct": "richtig",
  // Najmocniej obstawiona druzyna, ktora NIE byla poprawna odpowiedzia.
  // Zmierzone: GamerLegion 84% na 3-0, THUNDER dOWNUNDER 76% na 0-3,
  // B8 71% na awans - zadna nie wyszla.
  "swissPicks.overrated": "Sichere Wette, die scheiterte",
  // Druga polowa tej historii: poprawne odpowiedzi, ktorych tlum nie
  // widzial. Lynn Vision Gaming 1% na 0-3, FlyQuest 1% na 3-0,
  // SINNERS 2% na 0-3 - wszystkie trzy trafione.
  "swissPicks.missed": {
    one: "{count} übersehene Antwort",
    other: "{count} übersehene Antworten",
  },
  "swissPicks.pending": "Für diese Phase gibt es noch kein offizielles Ergebnis, daher ist nur die Stimmenverteilung zu sehen.",
  "swissPicks.note": {
    one: "Als übersehen gilt eine richtige Antwort, die weniger als {count}% der Tippenden genannt haben. Die Liste zeigt die Spitze jeder Gruppe und JEDE richtige Antwort, auch eine, die aus der Spitze herausfiel — denn genau darum geht es auf dieser Seite.",
    other: "Als übersehen gilt eine richtige Antwort, die weniger als {count}% der Tippenden genannt haben. Die Liste zeigt die Spitze jeder Gruppe und JEDE richtige Antwort, auch eine, die aus der Spitze herausfiel — denn genau darum geht es auf dieser Seite.",
  },
  "swissPicks.empty.title": "Dieses Turnier hatte keine Swiss-Phasen",
  "swissPicks.empty.text": "Nicht jedes Format hat eine Swiss-Phase — manche laufen stattdessen mit Play-in oder Double-Elimination. Diese Seite erscheint nur dort, wo auf Swiss-Phasen getippt wurde.",

  // --- Odnosniki do wyniku turnieju i rywali -------------------------------
  // Lista turniejow pokazywala same nazwy w kafelkach, wiec zakonczony
  // turniej nie mowil o sobie nic. Mistrz z procentem trafien robi
  // z listy cos, co da sie czytac - i sam prowadzi na strone turnieju.
  //
  // Etykieta obok nazwy, nigdy zdanie z nazwa w srodku: nazwy druzyn to
  // wolny tekst z bazy i nie da sie ich odmienic.
  "events.outcome.champion": "Champion",
  "events.outcome.called": "{percent}% tippten richtig",
  // Sekcja rywali siedzi na profilu gracza, czyli dwa klikniecia od
  // rankingu - i nic w rankingu nie mowilo, ze cos takiego istnieje.
  // Odnosnik pokazuje sie tylko zalogowanemu, bo tylko wtedy wiadomo,
  // czyich rywali pokazac.
  "leaderboard.myRivals": "Meine Rivalen",

  // --- Strona serwera ------------------------------------------------------
  // Strona pojedynczej spolecznosci.
  //
  // Zmierzone: serwis obsluguje DWIE spolecznosci z turniejami, nie jedna.
  // 848 graczy wylacznie na jednej, 221 wylacznie na drugiej, 41 w obu -
  // a cala strona mieszala ich turnieje w jednej liscie.
  "server.kicker": "Community",
  "server.intro": "Die Turniere dieser Community und ihre eigene Rangliste. Die Seite bedient mehrere Discord-Server gleichzeitig — hier stehen nur die Daten dieses einen.",
  "server.loading": "Server wird geladen...",
  "server.errorText": "Dieser Server konnte nicht geladen werden.",
  "server.back": "Zurück zur Startseite",
  "server.stats.events": "Turniere",
  "server.stats.participants": "Tippende",
  "server.stats.predictions": "Abgegebene Tipps",
  "server.top.kicker": "Die Besten dieser Community",
  "server.top.title": "Server-Rangliste",
  "server.top.intro": "Die Reihenfolge ergibt sich aus der durchschnittlichen Platzierung, nicht aus der Punktsumme — Turniere sind unterschiedlich groß und ihre Punkte nicht vergleichbar. WENIGER ist besser.",
  // Prog dopasowany do serwera, nie sztywne dwa starty.
  //
  // Klasyfikacja wszech czasow wymaga dwoch startow i slusznie. Ale serwer
  // z jednym turniejem nie ma nikogo z dwoma - zmierzone, 221 graczy nie
  // moglo tam wejsc i nie zalezalo to od nich, tylko od tego, ile turniejow
  // zrobil ich serwer.
  "server.top.note": {
    one: "In der Rangliste stehen Spieler mit mindestens {count} Start in dieser Community. Die Schwelle liegt niedriger als in der Allzeit-Wertung, denn ein Server mit einem Turnier hat noch niemanden mit zwei Starts.",
    other: "In der Rangliste stehen Spieler mit mindestens {count} Starts in dieser Community. Die Schwelle liegt niedriger als in der Allzeit-Wertung, denn ein Server mit einem Turnier hat noch niemanden mit zwei Starts.",
  },
  "server.events.title": "Turniere dieser Community",
  "server.empty.title": "Dieser Server hat noch kein Turnier ausgetragen",
  "server.empty.text": "Der Bot ist hier, aber noch hat niemand das Tippen eröffnet. Diese Seite füllt sich mit dem ersten Turnier.",
  "home.servers.view": "Server ansehen",

  // --- Termin zamkniecia typowania -----------------------------------------
  // Strona pozwalala typowac i nigdzie nie pisala, do kiedy.
  //
  // Bot wysyla na Discorda <t:unix:F> i <t:unix:R>, czyli date i zywy
  // odliczacz - ale to jest wiadomosc na kanale, ktory mozna wyciszyc,
  // a typ klika sie na stronie. Termin lezal w active_panels.deadline
  // i byl nawet odczytywany przez bramke, ktora brala z niego samo
  // "czy minal" i wyrzucala wartosc.
  //
  // Data jest formatowana w strefie PRZEGLADARKI wraz z nazwa strefy,
  // bo terminy zapisuje sie w Europe/Warsaw, a serwis ma pieciu jezykow
  // i graczy w roznych strefach.
  "deadline.closesAt": "Tippen schließt {date}",
  "deadline.passedAt": "Die Frist ist am {date} abgelaufen",

  // --- Typy na fazy na stronie druzyny -------------------------------------
  // teamStats.js mowi wprost, ze liczy WYLACZNIE mecze. To jest druga
  // polowa - ta sama wiedza zebrana wokol druzyny.
  //
  // Zmierzone: GamerLegion typowana na awans 484 razy, trafnie 11%;
  // PARIVISION 347 razy, trafnie 87%; Imperial skazywana na 0-3 285 razy
  // i ANI RAZU sluszne, a na awans 76 razy przy 95% trafnosci.
  "team.phase.kicker": "Jenseits der Spiele",
  "team.phase.title": "Phasen-Tipps",
  "team.phase.intro": "Die Statistiken oben zählen nur Spiele. Hier steht, was die Community in den Turnierphasen über dieses Team gesagt hat — und wie oft sie recht hatte.",
  "team.phase.advance": "Aufs Weiterkommen getippt",
  "team.phase.threeZero": "Auf 3-0 getippt",
  "team.phase.zeroThree": "Auf 0-3 abgeschrieben",
  "team.phase.hit": "{percent}% richtig",
  "team.phase.picks": {
    one: "{count} Mal",
    other: "{count} Mal",
  },
  "team.phase.unsettled": "Phase ohne Ergebnis",
  "teams.noMatches": "Nur Phasen-Tipps",
  // Siedem druzyn gralo wylacznie w StarLadder Budapest 2025, ktory nie
  // ma w bazie ani jednego meczu - do tej pory nie istnialy na stronie
  // wcale, mimo setek ocen.
  "team.phaseOnly.title": "Dieses Team hat hier kein Spiel bestritten",
  "team.phaseOnly.text": "Es spielte in einem Turnier, zu dem hier kein einziges Spiel erfasst ist — geblieben sind nur die Phasen-Tipps. Deshalb gibt es weder Spielstatistiken noch eine Spielhistorie.",

  // --- Profil gracza - punkty z faz ----------------------------------------
  // Dymek nad punktem wykresu. Stala tu polska sklejka na sztywno,
  // wiec „Mecz 3" pokazywalo sie tak samo w pieciu jezykach.
  "chart.point.match": "Spiel {n}",
  // Os moze stac na etapach zamiast na meczach - w turnieju bez ani
  // jednego meczu w bazie „Mecz 3" byloby zwyczajnie nieprawda.
  "chart.point.phase": "Phase {n}",
  "chart.tooltip": "{name}: {points} Pkt., insgesamt {total}",
  "chart.seriesPhase": {
    one: "{name}: {points} Punkte nach {count} Phase",
    other: "{name}: {points} Punkte nach {count} Phasen",
  },
  // Klasyfikacja eventu to suma szesciu skladowych, a profil czytal
  // z tego wylacznie match_points.
  //
  // Zmierzone: 708 z 1294 wpisow gracz-turniej nie ma ANI JEDNEGO
  // wiersza w match_points. Pierwsze miejsce StarLadder Budapest 2025
  // ma 47 punktow (stage1 +12, stage2 +16, stage3 +12, playoffs +7)
  // i dostawalo siedem kafelkow z zerem.
  "profile.phase.kicker": "Jenseits der Spiele",
  "profile.phase.title": "Punkte aus den Phasen",
  "profile.phase.intro": "Die Turnierwertung zählt auch Phasen-Tipps — Weiterkommen, 3-0 und 0-3. So viele Punkte brachten sie.",
  "profile.phase.total": "Aus Phasen insgesamt",
  "profile.phase.mvp": "MVP",
  // Budapeszt ma 509 sklasyfikowanych graczy i ZERO meczow w bazie.
  // Kolonia 148 takich graczy na 523, Krakow 51 na 262.
  "profile.noMatches.title": "In dieses Ergebnis ist kein einziges Spiel eingeflossen",
  "profile.noMatches.text": "Das gesamte Ergebnis stammt aus Phasen-Tipps. Deshalb gibt es hier weder Trefferquote noch Serien oder Spielrekorde — es fehlt die Grundlage dafür.",
  "profile.progress.captionPhase": "Auf einen Punkt zeigen, um Phase und Ausbeute zu sehen.",

  // --- Przeceniane i niedoceniane druzyny ----------------------------------
  // Strona druzyny podaje „zaufanie" i „wygrywa" obok siebie i nikt
  // ich od siebie nie odejmuje - a to odejmowanie jest cala trescia.
  //
  // Zmierzone: GamerLegion - stawiano 85%, wygrala 40%. NRG odwrotnie:
  // stawiano 14%, wygrala 44%.
  "bias.kicker": "Wo wir danebenliegen",
  "bias.title": "Überschätzt und unterschätzt",
  // Prog osmiu meczow nie jest okragla liczba z sufitu. Mediana
  // |roznicy| spada z 30 (5-7 meczow) na 12 (8-11) i 9 (12+) - to szum,
  // ktory znika, a nie wiedza, ktora sie pojawia.
  "bias.intro": "Wie bereitwillig auf ein Team getippt wurde und wie oft es wirklich gewann. Gerechnet aus {count} Teams mit mindestens {min} entschiedenen Spielen — darunter ist der Abstand Rauschen, kein Wissen.",
  "bias.overrated": "Zu oft getippt",
  "bias.underrated": "Zu selten getippt",
  "bias.row": "getippt {trust}%, gewonnen {win}%",
  "bias.sample": {
    one: "{count} Spiel",
    other: "{count} Spiele",
  },
  "bias.empty": "Bisher fällt kein Team weit genug heraus, um von einem Irrtum der Allgemeinheit zu sprechen.",

  // --- Punktacja - regulaminy juz nieobowiazujace --------------------------
  // Strona pokazywala JEDNA tabele i przypis o zmianie zasad
  // punktowania MAP. Stawka za SERIE zmienila sie mocniej i nie bylo
  // o niej ani slowa - a strona twierdzila wprost, ze „dokladny wynik
  // serii nie daje nic ponad to".
  //
  // Zmierzone: w IEM Cologne Major 2026 trafiony zwyciezca z dokladnym
  // wynikiem dawal 4 pkt, sam zwyciezca 1 pkt. Kolonia trzyma 12 812
  // punktow za serie; wedlug dzisiejszych stawek byloby 7 988.
  "scoringHistory.title": "Was vorher galt",
  "scoringHistory.lead": "Ein archiviertes Turnier behält die Punkte aus dem Moment der Abrechnung — wir rechnen es nicht neu, denn das würde eine Wertung überschreiben, die für die Spieler bereits endgültig war. Die Tabelle oben beschreibt also nur einen Teil der Turniere.",
  "scoringHistory.applied": "Galt bei: {events}",
  "scoringHistory.was": "damals",
  "scoringHistory.now": "heute",
  "scoringHistory.cologne.seriesWinnerOnly": "nur der richtige Sieger, ohne exaktes Ergebnis",
  // Uczciwosc wobec czytajacego: tych stawek nie ma w zadnym commicie
  // ani wpisie. Sa wyprowadzone z bazy, wiec strona ma to powiedziec.
  "scoringHistory.cologne.reconstructed": "Diese Sätze sind aus den vergebenen Punkten rekonstruiert, nicht aus einem damaligen Regelwerk übernommen — ein solches gibt es nicht. Sie stimmen punktgenau bei 6378 von 6424 Spiel-Tipps und 6224 von 6274 Map-Tipps; der Rest sind später nach der neuen Regel neu berechnete Zeilen.",
  "scoringHistory.doubleElimEqualFinals.note": "Beide Finals der Runden waren damals gleich viel wert, obwohl Finalisten der unteren Runde um ein Vielfaches seltener richtig getippt wurden. Es ist das einzige Turnier, in dem diese Phase überhaupt gewertet wurde — 67 Teilnehmende und 157 Punkte, bestes Ergebnis 5 von 8.",
  "scoringHistory.beforeBonuses.note": "Diese drei Belohnungen kamen erst nach der Abrechnung dieser Turniere dazu und wurden dort nie gezählt. Die Daten zeigen es: Ein Spiel-Tipp brachte dort nur 0 oder 2 Punkte — nie 3, so viel gibt heute ein richtiger Sieger mit exaktem Ergebnis. Mit diesen Boni wurde noch kein Turnier abgerechnet.",

  // --- Ranking - ile typow za wynikiem -------------------------------------
  // Tabela pokazywala, SKAD wziely sie punkty (Swiss 40, Playoffs 8,
  // Mecze 268), ale nie z ILU typow. Te liczby przychodzily w odpowiedzi
  // i byly wyrzucane.
  //
  // Zmierzone w IEM Cologne Major 2026: przy 109 okazjach mediana
  // pokrycia to DWA procent, a 81% z 523 sklasyfikowanych oddalo mniej
  // niz co dziesiaty typ. „Miejsce 200 z 523" czytalo sie wiec jak
  // „za mna 323 rywali".
  //
  // Konkret z tabeli: #38 karwix ma 187 pkt z 99 typow przy 54%,
  // a #39 Feran 181 pkt z 60 typow przy 67%. Szesc punktow roznicy,
  // dwie zupelnie rozne historie - i nic tego nie pokazywalo.
  "leaderboard.picks": "{done} von {all} Tipps",
  "leaderboard.picksHit": "{done} von {all} Tipps · {percent}% richtig",
  "leaderboard.phasePicks": {
    one: "{count} Phasen-Tipp",
    other: "{count} Phasen-Tipps",
  },

  // --- Tlum jako miara odniesienia -----------------------------------------
  // Tlum jako miara odniesienia. Kazda liczba w serwisie jest
  // bezwzgledna - "69% trafien" nie mowi, czy to duzo. Zmierzone:
  // w Kolonii chodzenie za wiekszoscia dalo by SZOSTE miejsce na 410
  // typujacych, w Krakowie dopiero 28. z 252.
  "crowd.kicker": "Der Maßstab",
  "crowd.title": "Die Menge gegen die Spieler",
  "crowd.intro": "Stell dir jemanden vor, der in jedem Spiel einfach das getippt hat, was die Mehrheit tippte — ganz ohne eigenen Gedanken. So gut wäre er gewesen.",
  "crowd.stat.correct": "Die Menge lag richtig",
  "crowd.stat.place": "Platz nach Trefferquote",
  "crowd.stat.beatenBy": "Spieler, die besser waren",
  "crowd.stat.ofPlayers": "von {count} im Feld",
  "crowd.whoBeat": "Besseres Auge als alle zusammen:",
  // To zdanie musi stac na stronie, bo inaczej ktos slusznie zapyta,
  // skad mial wiedziec przed terminem, co wybierze wiekszosc.
  "crowd.disclaimer": "Die Mehrheit wird im Nachhinein aus allen abgegebenen Tipps berechnet — vor dem Stichtag konnte sie niemand kennen. Das ist keine Strategie, sondern ein Maß dafür, ob das eigene Urteil dem der Gruppe etwas hinzufügte.",
  "crowd.player.title": "Du gegen die Menge",
  "crowd.player.intro": "Alles oben sagt, wie viel dieser Spieler getroffen hat. Dies sagt, ob sein eigenes Urteil dem der Gruppe etwas hinzufügte. Die Mehrheit wird ohne seine Stimme gezählt.",
  "crowd.player.gap": "Gegenüber der Menge",
  "crowd.player.gapHint": "Treffer mehr oder weniger in {count} Spielen",
  "crowd.player.you": "Dieser Spieler lag richtig",
  "crowd.player.crowd": "Die Menge hätte getroffen",
  "crowd.player.ofMatches": "von denselben {count} Spielen",

  // --- Ranking ze skutecznosci ---------------------------------------------
  "leaderboard.order.label": "Tabelle sortieren nach",
  "leaderboard.order.points": "Punkte",
  "leaderboard.order.accuracy": "Trefferquote",
  "leaderboard.head.accuracy": "Treffer",
  // Zmierzone w IEM Cologne: mediana typujacego pominela 103 ze 106
  // meczow, a 163 osoby z 409 oddaly dokladnie jeden typ. Suma punktow
  // mierzy wiec w duzej mierze obecnosc - i dlatego ta tabela istnieje.
  "leaderboard.accuracy.intro": "Dieselben Leute, sortiert nach dem Anteil richtig getippter Sieger. Punkte wachsen mit jedem abgegebenen Tipp, die Punktetabelle misst also vor allem Anwesenheit — diese hier misst das Auge.",
  "leaderboard.accuracy.field": {
    one: "{count} Person ist dabei: alle, die mindestens {threshold} von {all} Spielen getippt haben.",
    other: "{count} Personen sind dabei: alle, die mindestens {threshold} von {all} Spielen getippt haben.",
  },
  "leaderboard.accuracy.outside": "Du stehst nicht in dieser Tabelle — dir fehlen Tipps bis zur Schwelle. Wechsle zu Punkten, um deinen Platz zu sehen.",
  "leaderboard.order.earned": "Verdient",
  "leaderboard.head.earned": "Verdient",
  "leaderboard.earned.intro": "Dieselben Leute, sortiert nach Treffern bei Spielen, die das Feld FALSCH getippt hat. Ein richtiger Sieger zählt gleich viel, ob ihn alle tippten oder kaum jemand — diese Tabelle zählt nur Letzteres.",
  "leaderboard.earned.field": {
    one: "{count} Person hat mindestens einen verdienten Treffer. Offensichtliche Spiele: {obvious} von {all}.",
    other: "{count} Personen haben mindestens einen verdienten Treffer. Offensichtliche Spiele: {obvious} von {all}.",
  },
  "leaderboard.earned.afterwards": "Offensichtlich ist ein Spiel ERST IM NACHHINEIN — die Einigkeit des Feldes wird aus allen abgegebenen Tipps berechnet, vor dem Termin kannte sie niemand.",
  "leaderboard.earned.outside": "Du stehst nicht in dieser Tabelle — du hast noch keinen verdienten Treffer. Wechsle zu Punkten, um deinen Platz zu sehen.",
  "leaderboard.pointsRank": "#{rank} nach Punkten",
  // Stalo tu wczesniej „#6 z 410” - miejsce w liczbie TRAFIEN
  // wsrod wszystkich, ktorzy oddali choc jeden typ. Prawdziwe i mylace
  // naraz: tlum typuje kazdy mecz, wiec duza czesc tej przewagi to byla
  // sama obecnosc.
  "crowd.field": "Zum Feld gehören alle, die mindestens {threshold} von {all} Spielen getippt haben. Die Menge hat jedes einzelne getippt — ein Vergleich mit jemandem, der einen Tipp abgab, wäre keiner.",

  // --- Decyzje, ktore zrobily roznice --------------------------------------
  "decisions.title": "Die Spiele, die den Unterschied machten",
  "decisions.intro": "Die Zahl oben ist eine Summe. Sie entsteht aus wenigen Entscheidungen, nicht aus allen Spielen — bei den meisten Tipps ging diese Person mit der Menge und bekam, was alle bekamen.",
  "decisions.best": "Recht gehabt, als fast niemand es hatte",
  // NIE „pomylil sie, choc wiekszosc wiedziala” - ta definicja
  // daje wszystkim TE SAME trzy mecze (w Kolonii: Vitality-9z,
  // MIBR-THUNDER, B8-M80), czyli strone Niespodzianki powtorzona
  // na profilu. Fakt o czlowieku zaczyna sie tam, gdzie czlowiek
  // odszedl od reszty.
  "decisions.worst": "Allein und falsch",
  "decisions.pick": "tippte auf {team}",
  "decisions.support": "{percent}% von {count} sahen es genauso",
  // Osobny napis na zero procent. „razem z nim 0% z 53” brzmi jak
  // usterka zaokraglenia, a to jest najmocniejszy wynik w tej
  // sekcji: karwix przy Spirit - MIBR byl jedyna osoba na 53.
  "decisions.alone": "sonst niemand von {count}",
  "decisions.note": "Die Zustimmung zählt ohne die eigene Stimme und nur in Spielen, die mindestens {count} andere getippt haben — bei drei Tippenden heißt „ich war allein“ gar nichts.",

  // --- Pewnosc typu: 2:0 kontra 2:1 ----------------------------------------
  "confidence.kicker": "Sicherheit",
  "confidence.title": "Wenn er sicher war",
  // Zmierzone na wszystkich turniejach: typy 2:0 trafiaja zwyciezce
  // w 67.2% (3450 typow), typy 2:1 w 52.3% (3509). Kolumna, ktora nie
  // daje ani jednego punktu, niesie najmocniejszy sygnal w tabeli.
  "confidence.intro": "Das Serienergebnis bringt hier keinen einzigen Punkt — es zählt nur der Sieger. Trotzdem sagt es etwas: „2:0“ ist ein sicherer Tipp, „2:1“ ein zögernder. So fielen die beiden aus.",
  "confidence.sure": "Tippte 2:0",
  "confidence.close": "Tippte 2:1",
  "confidence.gap": "Unterschied",
  "confidence.ofPicks": {
    one: "Sieger richtig bei {count} solchen Tipp",
    other: "Sieger richtig bei {count} solchen Tipps",
  },
  "confidence.gapHint": "Prozentpunkte zugunsten der sicheren Tipps",
  "confidence.inverted": "Bei dieser Person läuft die Sicherheit verkehrt herum: die zögernden Tipps gehen besser auf als die überzeugten. Vierzehn von hundertzwei sind so.",
  // TO JEST ZASTRZEZENIE, KTORE MUSI STAC NA EKRANIE. Bez niego
  // sekcja czyta sie jak „badz pewny siebie, a bedziesz trafial”,
  // czyli jak przyczynowosc, ktorej w tych danych nie ma.
  "confidence.note": "Das heißt nicht, dass Selbstsicherheit beim Treffen hilft. „2:1“ schreibt man bei Spielen, die wirklich eng sind, also gehört die niedrigere Quote teils dem Spiel, nicht der Person. Es heißt: die Selbsteinschätzung stimmt. Gezählt bei BO3, ab {count} Tipps je Art.",

  // --- Cena nieobecnosci: mecze bez typu -----------------------------------
  "absence.kicker": "Was vorbeiging",
  "absence.title": "Spiele ohne Tipp",
  // Zmierzone w IEM Cologne: mediana typujacego pominela 103 ze 106
  // meczow, komplet wytypowaly CZTERY osoby, a lacznie pominiec bylo
  // 36 930. Rekordzista zyskalby +142 pkt i skoczyl o 47 miejsc.
  "absence.intro": "Die ganze Seite zählt, was jemand getippt hat. Das ist die andere Seite: Spiele, die ohne seinen Tipp entschieden wurden. Auf jedes davon setzen wir das, was die Mehrheit setzte — der einfachste mögliche Ersatz für eine Entscheidung.",
  "absence.skipped": "Ohne Tipp",
  "absence.ofSettled": "von {count} entschiedenen",
  "absence.points": "Dort lagen",
  "absence.pointsHint": "Punkte, wäre man jedem der Mehrheit gefolgt",
  "absence.coverage": "Turnier abgedeckt",
  "absence.coverageHint": "der Spiele getippt",
  "absence.crowdHit": {
    one: "die Mehrheit lag bei {count} davon richtig",
    other: "die Mehrheit lag bei {count} davon richtig",
  },
  // TO ZASTRZEZENIE MUSI STAC NA EKRANIE. Bez niego liczba czyta sie
  // jak krzywda - a wiekszosci nie dalo sie znac przed terminem, wiec
  // nie byla to strategia, ktora ktokolwiek mogl zastosowac. To samo
  // zdanie stoi pod sekcja tlumu.
  "absence.note": "Das ist keine alternative Wertung und auch nicht, was ihm zugestanden hätte. Die Mehrheit wird im Nachhinein gezählt, aus allen abgegebenen Tipps — vor Abgabeschluss kannte sie niemand. Es ist eine Bewertung dessen, wie viel Turnier vorbeiging, in der einzigen Währung dieser Seite.",

  // --- Trudnosc trafien: oczywiste kontra zarobione ------------------------
  "difficulty.kicker": "War Rechthaben schwer",
  "difficulty.title": "Offensichtliche und verdiente Treffer",
  // Zmierzone: 53 ze 155 meczow w bazie (34%) trafilo ponad 85% pola,
  // dwadziescia trzy z nich ponad 95%. W Kolonii dwa mecze trafili
  // WSZYSCY - Vitality-MOUZ i G2-Monte.
  "difficulty.intro": {
    one: "Ein richtiger Sieger zählt gleich viel, ob ihn das ganze Feld tippte oder fast niemand. In diesem Turnier trafen bei {count} von {matches} entschiedenen Spielen mindestens {threshold}% der Teilnehmer — dort bekam den Punkt jeder, der überhaupt tippte.",
    other: "Ein richtiger Sieger zählt gleich viel, ob ihn das ganze Feld tippte oder fast niemand. In diesem Turnier trafen bei {count} von {matches} entschiedenen Spielen mindestens {threshold}% der Teilnehmer — dort bekam den Punkt jeder, der überhaupt tippte.",
  },
  "difficulty.obvious": "Offensichtlich",
  "difficulty.ofHits": {
    one: "von {count} richtigen Sieger",
    other: "von {count} richtigen Siegern",
  },
  "difficulty.earned": "Verdient",
  "difficulty.earnedHint": {
    one: "{count} Pkt außerhalb der Spiele, die fast alle trafen",
    other: "{count} Pkt außerhalb der Spiele, die fast alle trafen",
  },
  // Bez progu uczestnictwa, bo to LICZBA, a nie odsetek: kto oddal piec
  // typow, ma najwyzej piec zarobionych trafien i sam nie wejdzie wysoko.
  "difficulty.rank": "Platz nach verdienten Treffern",
  "difficulty.rankHint": {
    one: "von {count} Person, die Spiele tippte",
    other: "von {count} Personen, die Spiele tippten",
  },
  "difficulty.compare": "Offensichtliche Spiele sind {mine}% seiner Treffer. Im ganzen Feld sind es {field}%.",
  // TO ZASTRZEZENIE MUSI STAC NA EKRANIE. Bez niego sekcja czyta sie
  // jak druga punktacja, ktora odbiera komus punkty. To samo zdanie
  // stoi pod tlumem i pod nieobecnoscia.
  "difficulty.note": "Offensichtlich ist ein Spiel erst im Nachhinein: die Übereinstimmung des Feldes wird aus allen abgegebenen Tipps gezählt, vor Abgabeschluss kannte sie niemand. Das ist keine zweite Wertung — in der Tabelle zählt jedes dieser Spiele gleich.",
};

export default de;
