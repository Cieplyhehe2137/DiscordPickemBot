// Podsumowanie turnieju jako wiadomość na kanale.
//
// Wysyłane raz, po zakończeniu turnieju - w jedynym momencie, kiedy wszyscy
// patrzą. Trzy nazwy z podium i linki do stron, które te wyniki tłumaczą.
//
// GRACZE PRZEZ WZMIANKĘ, nie przez nazwę. `<@id>` w opisie wiadomości Discord
// zamienia na aktualny nick i nie wysyła przy tym powiadomienia. Nazwa
// z rankingu idzie obok jako zapas: gdy ktoś wyszedł z serwera, wzmianka
// pokaże surowy identyfikator, a wtedy widać przynajmniej, kto to był.

const { EmbedBuilder } = require("discord.js");

const MEDALE = ["🥇", "🥈", "🥉"];

/*
 * Czym rozstrzygnięto remis - nazwy szczebli z server/lib/tieBreak.js.
 *
 * To jest JEDYNA wiadomość, w której ogłaszamy zwycięzcę, i jedyny moment,
 * kiedy wszyscy patrzą. Dwa razy to samo "156 pkt" bez słowa o tym, czym
 * rozdzielono te dwie osoby, wygląda tu na błąd bota - tak samo jak
 * wyglądało na błąd strony, zanim dostała ten sam podpis.
 *
 * Brakujący szczebel nie drukuje się wcale: gdyby serwis dołożył kolejny,
 * lepiej nie napisać nic niż wstawić do ogłoszenia jego surową nazwę.
 */
const SZCZEBLE = {
  earned_hits: "zarobione trafienia",
  exact_maps: "dokładne wyniki map",
  accuracy: "skuteczność",
};

function remis(wpis) {
  const tie = wpis?.tieBreak;

  if (!tie) return "";

  if (!tie.step) return "\n   ↳ remis punktowy, nie do rozdzielenia — ex aequo";

  const nazwa = SZCZEBLE[tie.step];

  if (!nazwa) return "";

  // Mianownik idzie tam, gdzie serwis go podał - przy skuteczności, bo
  // "34/50 do 32/50" mówi to, czego nie mówi zaokrąglony procent.
  const strona = (wartosc, mianownik) =>
    mianownik === undefined || mianownik === null
      ? String(wartosc)
      : `${wartosc}/${mianownik}`;

  return (
    `\n   ↳ remis punktowy: ${nazwa} ` +
    `${strona(tie.value, tie.of)} do ${strona(tie.rivalValue, tie.rivalOf)}`
  );
}

function miejsce(wpis, index) {
  const medal = MEDALE[index] || `**${wpis.rank || index + 1}.**`;

  const kto = wpis.userId ? `<@${wpis.userId}>` : wpis.name;

  // Przy remisie serwis daje dwa razy to samo miejsce - i tak ma zostać,
  // bo tak wygląda tabela, do której ta wiadomość linkuje.
  const nazwa = wpis.userId && wpis.name ? ` (${wpis.name})` : "";

  return `${medal} ${kto}${nazwa} — **${wpis.points}** pkt${remis(wpis)}`;
}

function linie(links) {
  if (!links) return null;

  const wpisy = [];

  if (links.leaderboard) wpisy.push(`[Cała klasyfikacja](${links.leaderboard})`);
  if (links.myStats) wpisy.push(`[Twoje statystyki](${links.myStats})`);
  if (links.upsets) wpisy.push(`[Niespodzianki](${links.upsets})`);
  if (links.allTime) wpisy.push(`[Wszystkie czasy](${links.allTime})`);

  return wpisy.length ? wpisy.join(" • ") : null;
}

/**
 * @param {object} standings wynik fetchTournamentStandings
 * @param {object|null} links wynik siteLinks (null = post bez linków)
 */
function buildTournamentRecapEmbed({ eventName, standings, links }) {
  const podium = standings?.podium || [];

  const embed = new EmbedBuilder()
    .setColor(0xf5b342)
    .setTitle(`🏁 Koniec typowania — ${eventName || "turniej"}`)
    .setDescription(
      podium.length
        ? podium.map(miejsce).join("\n")
        : "Nikt nie zdobył punktów w tym turnieju.",
    )
    .setTimestamp();

  const ilu = Number(standings?.players || 0);

  if (ilu > 0) {
    embed.addFields({
      name: "Stawka",
      value:
        `**${ilu}** ${ilu === 1 ? "osoba" : "osób"} w klasyfikacji` +
        (standings?.matches ? ` • **${standings.matches}** meczów` : ""),
      inline: false,
    });
  }

  const nawigacja = linie(links);

  if (nawigacja) {
    embed.addFields({ name: "Zobacz na stronie", value: nawigacja, inline: false });
  } else {
    // Brak PUBLIC_SITE_URL w config/_base.env. Wiadomość i tak ma sens,
    // więc nie jest to powód do pominięcia jej - ale stopka mówi, czego brak.
    embed.setFooter({ text: "Linki do serwisu: ustaw PUBLIC_SITE_URL" });
  }

  return embed;
}

module.exports = { buildTournamentRecapEmbed };
