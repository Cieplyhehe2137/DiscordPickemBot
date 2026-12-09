// Ranking dzień po dniu jako API.
//
// Dwie trasy, bo strona pyta o dwie różne rzeczy w dwóch różnych momentach:
// o LISTĘ dni raz, przy wejściu (żeby wiedzieć, czy pokazać przełącznik
// i jakie ma pozycje), a o TABELĘ dnia dopiero wtedy, gdy ktoś dzień wybierze.
// Jedna trasa oddająca wszystko naraz wysyłałaby piętnaście tabel po
// dwieście wierszy do kogoś, kto najczęściej nie kliknie żadnej.
//
// OBIE MAJĄ WIĘCEJ SEGMENTÓW niż /api/events/:slug/leaderboard, więc ta
// trasa ich nie przysłania - Express bierze pierwszą pasującą, a ":slug"
// nie pasuje do dwóch segmentów. Pilnuje tego test/routeShadowing.test.js,
// a kolejności rejestracji - npm run routes.
//
// Liczenie siedzi w lib/leaderboardDays.js, pamięć podręczna jest ta sama
// co pod bieżącym rankingiem (lib/leaderboardCache.js): scala żądania
// o ten sam turniej i trzyma wynik 30 sekund. W dniu turnieju to jest
// różnica między jednym przeliczeniem a pięciuset.

import { createLeaderboardCache } from "../lib/leaderboardCache.js";
import { loadLeaderboardDays } from "../lib/leaderboardDays.js";

// Dzień przychodzi ścieżką, więc trafia do zapytań jako klucz mapy - ale
// zanim tam trafi, musi wyglądać jak dzień. Nie chodzi o SQL (dzień nie
// dotyka bazy, jest kluczem w policzonej mapie), a o to, żeby odpowiedź na
// śmieci brzmiała "nie ma takiego dnia", a nie "coś się stało".
const DZIEN = /^\d{4}-\d{2}-\d{2}$/;

export function registerEventLeaderboardDaysRoutes(app, { pool }) {
  const dni = createLeaderboardCache({
    load: (slug) => loadLeaderboardDays({ slug, pool }),
  });

  // GET /api/events/:slug/leaderboard/days
  //
  // Sama lista dni, bez tabel: dzień, ile meczów, jakie fazy, ile punktów
  // przyniósł i ilu graczy miało wtedy choć punkt.
  app.get("/api/events/:slug/leaderboard/days", async (req, res) => {
    try {
      const dane = await dni.get(req.params.slug);

      if (dane.powod === "BRAK_TURNIEJU") {
        return res.status(404).json({
          error: "Nie znaleziono turnieju.",
          code: "server.eventNotFound",
        });
      }

      // Turniej bez godzin meczów to NIE błąd - odpowiedź 200 z dostepne:
      // false. Strona ma wtedy po prostu nie pokazywać przełącznika, a nie
      // pokazywać komunikatu o awarii.
      res.json({
        dostepne: dane.dostepne,
        powod: dane.powod,
        dni: dane.dni,
        pktBezDaty: dane.pktBezDaty ?? 0,
      });
    } catch (err) {
      console.error("[leaderboard/days]", err);

      res.status(500).json({
        error: "Nie udalo sie wczytac dni turnieju.",
        code: "server.leaderboardDaysFailed",
      });
    }
  });

  // GET /api/events/:slug/leaderboard/days/:dzien
  //
  // Cała tabela tego dnia, już po miejscach. Front stronicuje ją u siebie:
  // lista jest kompletna i ustawiona, więc wycinanie strony tutaj dawałoby
  // tylko kolejne żądanie na każde przewinięcie - w przeciwieństwie do
  // bieżącego rankingu, gdzie front dostaje jedną stronę i NIE MOŻE sam
  // sortować, bo przesortowałby tylko to, co widzi.
  app.get("/api/events/:slug/leaderboard/days/:dzien", async (req, res) => {
    try {
      const { slug, dzien } = req.params;

      if (!DZIEN.test(String(dzien))) {
        return res.status(400).json({
          error: "Dzien musi byc w formacie RRRR-MM-DD.",
          code: "server.leaderboardDayFormat",
        });
      }

      const dane = await dni.get(slug);

      if (dane.powod === "BRAK_TURNIEJU") {
        return res.status(404).json({
          error: "Nie znaleziono turnieju.",
          code: "server.eventNotFound",
        });
      }

      const tabela = dane.tabele.get(String(dzien));

      if (!tabela) {
        return res.status(404).json({
          error: "Ten turniej nie ma takiego dnia.",
          code: "server.leaderboardDayNotFound",
        });
      }

      const indeks = dane.dni.findIndex((d) => d.dzien === String(dzien));
      const opis = dane.dni[indeks];

      res.json({
        dzien: String(dzien),

        // Który to dzień turnieju i ile ich jest - żeby nagłówek mógł
        // napisać "dzień 4 z 13" bez drugiego żądania o listę.
        numer: indeks + 1,
        dniRazem: dane.dni.length,
        ostatni: indeks === dane.dni.length - 1,

        meczow: opis?.meczow ?? 0,
        fazy: opis?.fazy ?? [],
        punktowDnia: opis?.punktowDnia ?? 0,

        ranking: tabela,
      });
    } catch (err) {
      console.error("[leaderboard/days/:dzien]", err);

      res.status(500).json({
        error: "Nie udalo sie wczytac rankingu z tego dnia.",
        code: "server.leaderboardDayFailed",
      });
    }
  });
}
