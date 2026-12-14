/**
 * Turniej panelu: jedna odpowiedz "nie znaleziono" i jedno miejsce, z ktorego
 * trasa bierze jego id.
 *
 * SKAD TO SIE WZIELO
 *
 * Bramka requireGuildAdmin(guildIdFromEventSlug) pobiera wiersz turnieju, zeby
 * poznac jego gildie - i zostawia id na req (patrz server/app.js). Mimo to
 * kazda trasa pod ta bramka pobierala ten sam wiersz DRUGI RAZ, tym samym
 * zapytaniem, w 19 miejscach:
 *
 *   SELECT id FROM events WHERE guild_id = ? AND slug = ? LIMIT 1
 *
 * Blok 404 pod tamtym zapytaniem byl przy tym nieosiagalny: guild_id bralo sie
 * z tego samego wiersza, wiec warunek zawsze trafial. Nieistniejacy slug nie
 * dochodzi do handlera - zatrzymuje go bramka (404 server.notFound).
 *
 * DLACZEGO SPRAWDZENIE MIMO TO ZOSTAJE
 *
 * Bo gwarancji pilnuja testy, ktore wolaja handler BEZPOSREDNIO, z atrapa
 * bramki - i tak samo zadziala przyszla trasa zarejestrowana bez tej bramki.
 * Bez tej jednej linijki handler policzylby zapytania z event_id = undefined
 * i oddal puste dane z kodem 200 zamiast 404. Test "odczyt nieistniejacego
 * turnieju to 404, a NIE puste dane" nazywa dokladnie ten blad.
 *
 * Sprawdzenie kosztuje jedno porownanie zamiast jednego zapytania do bazy.
 */

export function brakTurnieju(res) {
  return res.status(404).json({
    error: "Nie znaleziono turnieju.",
    code: "server.eventNotFound",
  });
}
