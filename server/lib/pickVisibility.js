// Kiedy wolno pokazać CUDZE typy.
//
// Dopóki da się typować, cudzy typ to podpowiedź: wystarczyło otworzyć profil
// lidera rankingu i przepisać jego typy przed meczem. Własne typy gracz widzi
// zawsze.

/** Czy zalogowany ogląda samego siebie. */
export function isOwnPicks(req, userId) {
  const viewer = req.session?.user?.id;

  return Boolean(viewer) && String(viewer) === String(userId);
}

/**
 * Czy typy na ten mecz są już zamknięte: mecz ma wynik albo blokadę.
 *
 * Pytamy o blokadę SAMEGO MECZU, a nie o termin fazy z panelu. Termin admin
 * może przesunąć i typowanie wraca, a raz pokazanego typu nie da się ukryć.
 *
 * @param row wiersz z res_a, res_b, is_locked, lock_override, start_time_utc
 */
export function areMatchPicksRevealed(row, isMatchLocked) {
  const finished = row.res_a != null && row.res_b != null;

  return finished || isMatchLocked(row);
}

// Nazwy, pod którymi bramka typowania zna fazy z loadTeamPicks.
const GATE_KINDS = {
  swiss: "SWISS",
  playin: "PLAYIN",
  playoffs: "PLAYOFFS",
  doubleelim: "DOUBLEELIM",
};

/**
 * Odsiewa typy drużynowe na fazy, które jeszcze przyjmują typy.
 *
 * Bramka odpowiada za OTWARTY turniej serwera, więc o zamknięty nie pytamy
 * wcale - inaczej trwający Swiss ukrywałby Swissa sprzed roku.
 */
export async function hideOpenPhasePicks(teamPicks, { event, checkPickemGate }) {
  const isOpen =
    event.status === "OPEN" &&
    Number(event.is_open) === 1 &&
    Number(event.is_active) === 1;

  if (!isOpen || !teamPicks.length) return teamPicks;

  const gates = await Promise.all(
    teamPicks.map(({ kind, phase }) =>
      checkPickemGate(
        event.guild_id,
        GATE_KINDS[kind],
        kind === "swiss" ? phase : null,
      ),
    ),
  );

  return teamPicks.filter((_faza, i) => !gates[i].allowed);
}
