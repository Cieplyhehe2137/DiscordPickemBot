import { useEffect, useState } from "react";

// Pobranie danych do strony: dane + loading + error, z anulowaniem.
//
// ZASTANE
//
// Ten sam blok stał w siedmiu stronach, co do bajtu ten sam poza nazwą funkcji
// z lib/api.js i etykietą w console.error. Trzy useState, useEffect, flaga
// `anulowane`, try/catch/finally i sprzątanie - 27 linii na jedno zapytanie.
//
// DLACZEGO TO NIE JEST KOSMETYKA
//
// W tym bloku siedzi jedna rzecz, której nie widać, dopóki nie zniknie: flaga
// `anulowane`. Bez niej odpowiedź, która wróci po zamknięciu strony, woła
// setState na odmontowanym komponencie - a kiedy użytkownik klika szybko po
// turniejach, wraca też odpowiedź POPRZEDNIEJ strony i nadpisuje dane bieżącej.
// Przy siedmiu kopiach wystarczy, żeby ktoś pisząc ósmą stronę o tym zapomniał;
// nic się nie wysypie, dane będą tylko czasem cudze.
//
// Tutaj flaga jest raz i nie da się jej pominąć.
//
// CZEGO TU NIE MA
//
// Trzynastu pozostałych miejsc z `anulowane`: pobierają po kilka rzeczy naraz,
// warunkowo, albo trzymają dane w stanie o własnych nazwach (AdminPage,
// LeaderboardPage, HomePage, panele administracyjne). To nie są kopie tego
// bloku i wciskanie ich tutaj znaczyłoby przepisanie ich logiki.

// Hook oddaje TRZY rzeczy i przyjmuje DWIE opcje, bo tylko tyle czyta
// ktorakolwiek z siedmiu stron. Odswiezanie na zadanie, recznie
// podstawiane dane i wlasna wartosc poczatkowa nie maja tu odbiorcy -
// dolozone 'na zapas' bylyby martwym kodem od pierwszego dnia.

/**
 * @param pobierz      funkcja bez argumentów, oddaje obietnicę z danymi
 * @param zaleznosci   tablica zależności - dokładnie to, co szło do useEffect
 * @param opcje.log    etykieta do console.error (pusta = bez logowania)
 * @param opcje.zapasowyBlad  tekst, gdy błąd nie ma własnej treści
 */
export function useApiData(pobierz, zaleznosci = [], opcje = {}) {
  const { log = "", zapasowyBlad = "" } = opcje;

  const [dane, setDane] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let anulowane = false;

    async function wczytaj() {
      try {
        setLoading(true);
        setError("");

        // `pobierz`, `log` i `zapasowyBlad` bierzemy wprost z domknięcia:
        // efekt chodzi na zależnościach podanych przez stronę, więc w chwili
        // uruchomienia widzi wartości z tego renderu, który go wywołał.
        // Ref byłby tu nie tylko zbędny, ale i zapisem w trakcie renderu.
        const odp = await pobierz();

        if (!anulowane) setDane(odp);
      } catch (err) {
        if (log) console.error(log, err);

        if (!anulowane) setError(err.message || zapasowyBlad);
      } finally {
        if (!anulowane) setLoading(false);
      }
    }

    wczytaj();

    return () => {
      anulowane = true;
    };
    // Zależności przychodzą od strony, bo tylko ona wie, co ma wymusić
    // ponowne pobranie (slug, userId, t...). ESLint nie umie ich policzyć
    // z tablicy przekazanej dalej - dlatego ta linijka, a nie dlatego,
    // że reguła przeszkadza.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, zaleznosci);

  return { dane, loading, error };
}
