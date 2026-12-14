const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");

const { withGuild } = require("../../utils/guildContext");
const { logError } = require("../../utils/logger");

// Zostaly tylko te, ktorych uzywaja SKLADACZE embedow. Caly potok liczenia
// przeniosl sie do utils/playerEventStats.js, wspolnego ze strona.
const {
  pct,
  percentageNumber,
  isWinnerCorrect,
  calculateRecentForm,
} = require("../../utils/playerStats");

const { loadPlayerEventStats } = require("../../utils/playerEventStats");

// ======================================================
// HELPERY FORMATOWANIA DISCORDA
// ======================================================

function formatDifference(value) {
  const number = Number(value || 0);

  if (Math.abs(number) < 0.05) {
    return "**0 pp**";
  }

  const sign = number > 0 ? "+" : "";
  const emoji = number > 0 ? "🟢" : "🔴";

  return `${emoji} **${sign}${number.toFixed(1).replace(".0", "")} pp**`;
}

function formatPointsDifference(value) {
  const number = Number(value || 0);

  if (Math.abs(number) < 0.005) {
    return "**0.00 pkt**";
  }

  const sign = number > 0 ? "+" : "";
  const emoji = number > 0 ? "🟢" : "🔴";

  return `${emoji} **${sign}${number.toFixed(2)} pkt**`;
}

function formatBestMatch(row) {
  if (!row) {
    return "—";
  }

  const label = row.match_no ? `#${row.match_no} • ` : "";

  return (
    `${label}${row.team_a} vs ${row.team_b}\n` +
    `⭐ **${Number(row.points || 0)} pkt**`
  );
}

function formatPercentTrend(value) {
  const number = Number(value || 0);

  if (Math.abs(number) < 0.05) {
    return "➡️ **0 pp**";
  }

  if (number > 0) {
    return `📈 **+${number.toFixed(1).replace(".0", "")} pp**`;
  }

  return `📉 **${number.toFixed(1).replace(".0", "")} pp**`;
}

function formatPointsTrend(value) {
  const number = Number(value || 0);

  if (Math.abs(number) < 0.005) {
    return "➡️ **0.00 pkt**";
  }

  if (number > 0) {
    return `📈 **+${number.toFixed(2)} pkt**`;
  }

  return `📉 **${number.toFixed(2)} pkt**`;
}

// ======================================================
// BUTTONY ZAKŁADEK
// ======================================================

function buildStatsButtons(eventId, activeTab) {
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`my_stats_tab:${eventId}:general`)
      .setLabel("Ogólne")
      .setEmoji("📊")
      .setStyle(
        activeTab === "general" ? ButtonStyle.Primary : ButtonStyle.Secondary,
      )
      .setDisabled(activeTab === "general"),

    new ButtonBuilder()
      .setCustomId(`my_stats_tab:${eventId}:accuracy`)
      .setLabel("Skuteczność")
      .setEmoji("🎯")
      .setStyle(
        activeTab === "accuracy" ? ButtonStyle.Primary : ButtonStyle.Secondary,
      )
      .setDisabled(activeTab === "accuracy"),

    new ButtonBuilder()
      .setCustomId(`my_stats_tab:${eventId}:form`)
      .setLabel("Forma")
      .setEmoji("🔥")
      .setStyle(
        activeTab === "form" ? ButtonStyle.Primary : ButtonStyle.Secondary,
      )
      .setDisabled(activeTab === "form"),

    new ButtonBuilder()
      .setCustomId(`my_stats_tab:${eventId}:comparison`)
      .setLabel("Porównanie")
      .setEmoji("👥")
      .setStyle(
        activeTab === "comparison"
          ? ButtonStyle.Primary
          : ButtonStyle.Secondary,
      )
      .setDisabled(activeTab === "comparison"),
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`my_stats_tab:${eventId}:analysis`)
      .setLabel("Analiza")
      .setEmoji("🧠")
      .setStyle(
        activeTab === "analysis" ? ButtonStyle.Primary : ButtonStyle.Secondary,
      )
      .setDisabled(activeTab === "analysis"),

    new ButtonBuilder()
      .setCustomId(`my_stats_tab:${eventId}:style`)
      .setLabel("Styl")
      .setEmoji("🎭")
      .setStyle(
        activeTab === "style" ? ButtonStyle.Primary : ButtonStyle.Secondary,
      )
      .setDisabled(activeTab === "style"),

    new ButtonBuilder()
      .setCustomId(`my_stats_tab:${eventId}:trends`)
      .setLabel("Trendy")
      .setEmoji("📈")
      .setStyle(
        activeTab === "trends" ? ButtonStyle.Primary : ButtonStyle.Secondary,
      )
      .setDisabled(activeTab === "trends"),
  );

  return [row1, row2];
}

// ======================================================
// EMBED: OGÓLNE
// ======================================================

function buildGeneralEmbed({
  event,
  playerName,
  playerAvatar,

  totalPredictions,
  settledMatches,

  winnerHits,
  seriesExacts,

  settledMaps,
  mapWinnerHits,
  exactMaps,

  totalPoints,
  seriesPoints,
  mapPoints,
  punktyFaz,
  averagePoints,

  rank,
  participantCount,
  topPercent,

  style,
  trends,
}) {
  let formText = "➡️ Stabilna";

  if (trends?.direction?.name === "Forma rośnie") {
    formText = "📈 Rośnie";
  } else if (trends?.direction?.name === "Forma spada") {
    formText = "📉 Spada";
  }

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`📊 Twoje statystyki — ${event.name}`)
    .setDescription("Szybkie podsumowanie Twojego Pick'Ema.")
    .addFields(
      {
        name: "🏅 Ranking",
        value:
          participantCount > 0
            ? `**#${rank} / ${participantCount}**\nTOP **${topPercent}%**`
            : "Brak danych",
        inline: true,
      },

      {
        name: "⭐ Punkty",
        value: `**${totalPoints} pkt**\n` + `${averagePoints} pkt / mecz`,
        inline: true,
      },

      {
        name: "🎭 Profil",
        value: `**${style?.name || "—"}**\n` + formText,
        inline: true,
      },

      {
        name: "🎮 Typy",
        value:
          `Oddane: **${totalPredictions}**\n` +
          `Rozliczone: **${settledMatches}**`,
        inline: true,
      },

      {
        name: "🏆 Zwycięzcy",
        value:
          `**${winnerHits}/${settledMatches}**\n` +
          `${pct(winnerHits, settledMatches)}`,
        inline: true,
      },

      {
        name: "🎯 Exact serii",
        value:
          `**${seriesExacts}/${settledMatches}**\n` +
          `${pct(seriesExacts, settledMatches)}`,
        inline: true,
      },

      {
        name: "🗺️ Mapy",
        value:
          `Zwycięzca: **${mapWinnerHits}/${settledMaps}** ` +
          `(${pct(mapWinnerHits, settledMaps)})\n` +
          `Exact: **${exactMaps}/${settledMaps}** ` +
          `(${pct(exactMaps, settledMaps)})`,
        inline: false,
      },

      {
        name: "📦 Punkty",

        // Rozbicie MUSI sumowac sie do liczby wyzej. Punkty fazowe
        // (Swiss, Play-In, playoffy, double elim, MVP) dochodza tylko
        // wtedy, gdy sa - przy turnieju bez typow fazowych ta czesc
        // bylaby zerem i tylko zasmiecalaby karte.
        value:
          `Serie: **${seriesPoints} pkt** • ` +
          `Mapy: **${mapPoints} pkt**` +
          (punktyFaz > 0 ? ` • Fazy: **${punktyFaz} pkt**` : ""),
        inline: false,
      },
    )
    .setFooter({
      text: "Szczegółowe dane znajdziesz w zakładkach poniżej.",
    });

  if (playerName) {
    embed.setAuthor({
      name: playerName,
      ...(playerAvatar ? { iconURL: playerAvatar } : {}),
    });
  }

  return embed;
}

// ======================================================
// EMBED: SKUTECZNOŚĆ
// ======================================================

function buildAccuracyEmbed({
  event,
  settledMatches,
  winnerHits,
  seriesExacts,
  settledMaps,
  mapWinnerHits,
  exactMaps,
  bo1,
  bo3,
  bo5,
}) {
  const formatBo = (label, stats) => {
    if (!stats.total) {
      return `${label}: **brak danych**`;
    }

    return (
      `${label}: **${stats.winnerHits}/${stats.total}** ` +
      `(${pct(stats.winnerHits, stats.total)})`
    );
  };

  const formatBoExact = (label, stats) => {
    if (!stats.total) {
      return `${label}: **brak danych**`;
    }

    return (
      `${label}: **${stats.exactHits}/${stats.total}** ` +
      `(${pct(stats.exactHits, stats.total)})`
    );
  };

  return new EmbedBuilder()
    .setTitle(`🎯 Skuteczność — ${event.name}`)
    .setColor(0x57f287)
    .setDescription("Dokładna analiza skuteczności Twoich typów.")
    .addFields(
      {
        name: "🏆 Zwycięzca meczu",
        value:
          `Trafione: **${winnerHits}/${settledMatches}**\n` +
          `Skuteczność: **${pct(winnerHits, settledMatches)}**`,
        inline: true,
      },

      {
        name: "🎯 Dokładny wynik serii",
        value:
          `Trafione: **${seriesExacts}/${settledMatches}**\n` +
          `Skuteczność: **${pct(seriesExacts, settledMatches)}**`,
        inline: true,
      },

      {
        name: "🗺️ Zwycięzca mapy",
        value:
          `Trafione: **${mapWinnerHits}/${settledMaps}**\n` +
          `Skuteczność: **${pct(mapWinnerHits, settledMaps)}**`,
        inline: true,
      },

      {
        name: "💯 Exact mapy",
        value:
          `Trafione: **${exactMaps}/${settledMaps}**\n` +
          `Skuteczność: **${pct(exactMaps, settledMaps)}**`,
        inline: true,
      },

      {
        name: "🎮 Zwycięzcy według formatu",
        value: [
          formatBo("BO1", bo1),
          formatBo("BO3", bo3),
          formatBo("BO5", bo5),
        ].join("\n"),
        inline: false,
      },

      {
        name: "🎯 Exact według formatu",
        value: [
          formatBoExact("BO1", bo1),
          formatBoExact("BO3", bo3),
          formatBoExact("BO5", bo5),
        ].join("\n"),
        inline: false,
      },
    )
    .setFooter({
      text: "Exact BO1 oznacza dokładny wynik mapy.",
    });
}

// ======================================================
// EMBED: FORMA
// ======================================================

function buildFormEmbed({
  event,
  settledRows,
  currentStreak,
  bestStreak,
  bestMatch,
}) {
  const last5 = calculateRecentForm(settledRows, 5);

  const last10 = calculateRecentForm(settledRows, 10);

  const form = settledRows
    .slice(-10)
    .map((row) => (isWinnerCorrect(row) ? "✅" : "❌"))
    .join(" ");

  return new EmbedBuilder()
    .setTitle(`🔥 Twoja forma — ${event.name}`)
    .setColor(0xfee75c)
    .setDescription(
      "Forma liczona jest na podstawie poprawnie wytypowanych zwycięzców meczów.",
    )
    .addFields(
      {
        name: "📈 Ostatnie mecze",
        value: form || "Brak rozliczonych typów.",
        inline: false,
      },

      {
        name: "⚡ Ostatnie 5",
        value: last5.total
          ? `**${last5.hits}/${last5.total}**\n` +
            `Skuteczność: **${last5.percentage}**`
          : "Brak danych.",
        inline: true,
      },

      {
        name: "📊 Ostatnie 10",
        value: last10.total
          ? `**${last10.hits}/${last10.total}**\n` +
            `Skuteczność: **${last10.percentage}**`
          : "Brak danych.",
        inline: true,
      },

      {
        name: "🔥 Aktualna seria",
        value:
          `**${currentStreak}** ` +
          (currentStreak === 1 ? "trafienie" : "trafień"),
        inline: true,
      },

      {
        name: "🏅 Rekordowa seria",
        value:
          `**${bestStreak}** ` + (bestStreak === 1 ? "trafienie" : "trafień"),
        inline: true,
      },

      {
        name: "💎 Najlepszy mecz",
        value: formatBestMatch(bestMatch),
        inline: false,
      },
    )
    .setFooter({
      text: "✅ poprawny zwycięzca • ❌ błędny zwycięzca",
    });
}

// ======================================================
// EMBED: PORÓWNANIE
// ======================================================

function buildComparisonEmbed({
  event,

  rank,
  participantCount,
  topPercent,

  winnerHits,
  settledMatches,

  communityWinnerHits,
  communitySettledMatches,

  seriesExacts,
  communitySeriesExacts,

  averagePoints,
  communityAveragePoints,

  totalPoints,
  communityAverageTotalPoints,
}) {
  const userWinnerAccuracy = percentageNumber(winnerHits, settledMatches);

  const communityWinnerAccuracy = percentageNumber(
    communityWinnerHits,
    communitySettledMatches,
  );

  const userExactAccuracy = percentageNumber(seriesExacts, settledMatches);

  const communityExactAccuracy = percentageNumber(
    communitySeriesExacts,
    communitySettledMatches,
  );

  const winnerDifference = userWinnerAccuracy - communityWinnerAccuracy;

  const exactDifference = userExactAccuracy - communityExactAccuracy;

  const pointsDifference =
    Number(averagePoints) - Number(communityAveragePoints);

  const totalPointsDifference =
    Number(totalPoints) - Number(communityAverageTotalPoints);

  let rankEmoji = "🏅";

  if (rank === 1) {
    rankEmoji = "🥇";
  } else if (rank === 2) {
    rankEmoji = "🥈";
  } else if (rank === 3) {
    rankEmoji = "🥉";
  }

  return new EmbedBuilder()
    .setTitle(`👥 Na tle graczy — ${event.name}`)
    .setColor(0xeb459e)
    .setDescription(
      "Zobacz, jak Twoje typowanie wypada na tle pozostałych uczestników eventu.",
    )
    .addFields(
      {
        name: `${rankEmoji} Ranking`,
        value:
          `Pozycja: **#${rank} / ${participantCount}**\n` +
          `TOP **${topPercent}%** graczy`,
        inline: true,
      },

      {
        name: "⭐ Punkty",
        value:
          `Ty: **${totalPoints} pkt**\n` +
          `Średnia: **${communityAverageTotalPoints.toFixed(2)} pkt**\n` +
          `Różnica: ${formatPointsDifference(totalPointsDifference)}`,
        inline: true,
      },

      {
        name: "📈 Punkty / mecz",
        value:
          `Ty: **${Number(averagePoints).toFixed(2)}**\n` +
          `Średnia: **${communityAveragePoints.toFixed(2)}**\n` +
          `Różnica: ${formatPointsDifference(pointsDifference)}`,
        inline: true,
      },

      {
        name: "🏆 Trafieni zwycięzcy",
        value:
          `Ty: **${pct(winnerHits, settledMatches)}**\n` +
          `Średnia eventu: **${pct(
            communityWinnerHits,
            communitySettledMatches,
          )}**\n` +
          `Różnica: ${formatDifference(winnerDifference)}`,
        inline: true,
      },

      {
        name: "🎯 Exact serii",
        value:
          `Ty: **${pct(seriesExacts, settledMatches)}**\n` +
          `Średnia eventu: **${pct(
            communitySeriesExacts,
            communitySettledMatches,
          )}**\n` +
          `Różnica: ${formatDifference(exactDifference)}`,
        inline: true,
      },

      {
        name: "👥 Próba porównawcza",
        value:
          `Graczy: **${participantCount}**\n` +
          `Rozliczonych typów: **${communitySettledMatches}**`,
        inline: true,
      },
    )
    .setFooter({
      text: "Średnie liczone są na podstawie rozliczonych typów w tym evencie.",
    });
}

// ======================================================
// EMBED: ANALIZA
// ======================================================

function buildAnalysisEmbed({
  event,
  teamStats,
  mapAccuracy,
  communityAnalysis,
}) {
  const { best, nemesis, mostPicked } = teamStats;

  const {
    mostOneSided,
    mostDivided,
    mostPopularTeam,
    mostPopularScore,
    matchesAnalyzed,
  } = communityAnalysis;

  const formatTeam = (team) => {
    if (!team) {
      return "Brak wystarczającej liczby danych.";
    }

    return (
      `**${team.name}**\n` +
      `${team.correct}/${team.picked} trafień ` +
      `(**${team.accuracy.toFixed(1).replace(".0", "")}%**)`
    );
  };

  const formatMostPicked = (team) => {
    if (!team) {
      return "Brak danych.";
    }

    return (
      `**${team.name}**\n` +
      `Typowana na zwycięzcę: ` +
      `**${team.picked} razy**`
    );
  };

  const formatOneSided = (match) => {
    if (!match) {
      return "Brak wystarczającej liczby danych.";
    }

    const label = match.matchNo ? `#${match.matchNo} • ` : "";

    return (
      `${label}**${match.teamA} vs ${match.teamB}**\n` +
      `👑 ${match.majorityTeam}: ` +
      `**${match.majorityPercent.toFixed(1).replace(".0", "")}%** ` +
      `(${match.total} typów)`
    );
  };

  const formatDivided = (match) => {
    if (!match) {
      return "Brak wystarczającej liczby danych.";
    }

    const label = match.matchNo ? `#${match.matchNo} • ` : "";

    return (
      `${label}**${match.teamA} vs ${match.teamB}**\n` +
      `${match.teamA}: **${match.teamAPercent
        .toFixed(1)
        .replace(".0", "")}%** • ` +
      `${match.teamB}: **${match.teamBPercent.toFixed(1).replace(".0", "")}%**`
    );
  };

  const popularTeamText = mostPopularTeam
    ? `**${mostPopularTeam.team}**\n` +
      `Wybrana **${mostPopularTeam.count} razy** ` +
      `(${mostPopularTeam.percent
        .toFixed(1)
        .replace(".0", "")}% wszystkich picków)`
    : "Brak danych.";

  const popularScoreText = mostPopularScore
    ? `**${mostPopularScore.score}**\n` +
      `Wybrane **${mostPopularScore.count} razy** ` +
      `(${mostPopularScore.percent.toFixed(1).replace(".0", "")}%)`
    : "Brak danych BO3 / BO5.";

  return new EmbedBuilder()
    .setTitle(`🧠 Analiza — ${event.name}`)
    .setColor(0x9b59b6)
    .setDescription(
      "Głębsze spojrzenie na Twoje typowanie oraz wybory całej społeczności.",
    )
    .addFields(
      {
        name: "🟢 Najlepiej typowana drużyna",
        value: formatTeam(best),
        inline: true,
      },

      {
        name: "😈 Nemesis",
        value: formatTeam(nemesis),
        inline: true,
      },

      {
        name: "❤️ Najczęściej wybierana",
        value: formatMostPicked(mostPicked),
        inline: true,
      },

      {
        name: "🔥 Najbardziej jednostronny mecz",
        value: formatOneSided(mostOneSided),
        inline: false,
      },

      {
        name: "⚔️ Najbardziej podzielony mecz",
        value: formatDivided(mostDivided),
        inline: false,
      },

      {
        name: "👥 Najpopularniejszy pick społeczności",
        value: popularTeamText,
        inline: true,
      },

      {
        name: "🎯 Najpopularniejszy wynik serii",
        value: popularScoreText,
        inline: true,
      },

      {
        name: "🗺️ Dokładność wyników map",
        value: mapAccuracy.total
          ? `💯 Exact: **${mapAccuracy.exact}/${mapAccuracy.total} ` +
            `(${pct(mapAccuracy.exact, mapAccuracy.total)})**\n` +
            `🟢 Błąd 1: **${mapAccuracy.error1}/${mapAccuracy.total} ` +
            `(${pct(mapAccuracy.error1, mapAccuracy.total)})**\n` +
            `🟡 Błąd 2: **${mapAccuracy.error2}/${mapAccuracy.total} ` +
            `(${pct(mapAccuracy.error2, mapAccuracy.total)})**\n` +
            `🔴 Błąd 3+: **${mapAccuracy.error3plus}/${mapAccuracy.total} ` +
            `(${pct(mapAccuracy.error3plus, mapAccuracy.total)})**`
          : "Brak danych.",
        inline: false,
      },

      {
        name: "📏 Średni błąd wyniku mapy",
        value: mapAccuracy.total
          ? `**${mapAccuracy.averageError.toFixed(2)} rundy**`
          : "Brak danych.",
        inline: true,
      },
    )
    .setFooter({
      text:
        `Analiza społeczności: ${matchesAnalyzed} meczów • ` +
        "statystyki drużyn wymagają minimum 3 Twoich typów.",
    });
}

// ======================================================
// EMBED: STYL
// ======================================================

function buildStyleEmbed({ event, style, contrarianStats, settledMatches }) {
  const {
    contrarianPicks,
    contrarianHits,

    majorityPicks,
    majorityHits,

    rarestHit,
  } = contrarianStats;

  const contrarianRate = pct(contrarianPicks, settledMatches);

  const contrarianAccuracy = pct(contrarianHits, contrarianPicks);

  const majorityRate = pct(majorityPicks, settledMatches);

  const majorityAccuracy = pct(majorityHits, majorityPicks);

  let rarestHitText = "Brak trafionego picku przeciwko większości.";

  if (rarestHit) {
    const matchLabel = rarestHit.matchNo ? `#${rarestHit.matchNo} • ` : "";

    rarestHitText =
      `${matchLabel}**${rarestHit.team}** vs ${rarestHit.opponent}\n` +
      `Tylko **${rarestHit.percent
        .toFixed(1)
        .replace(".0", "")}%** graczy wybrało tę drużynę.`;
  }

  return new EmbedBuilder()
    .setTitle(`🎭 Styl gracza — ${event.name}`)
    .setColor(0xe67e22)
    .setDescription(
      `${style.emoji} Twój profil: **${style.name}**\n\n` + style.description,
    )
    .addFields(
      {
        name: "💎 Przeciwko większości",
        value:
          `Picki: **${contrarianPicks}/${settledMatches}** ` +
          `(${contrarianRate})\n` +
          `Trafione: **${contrarianHits}/${contrarianPicks}** ` +
          `(${contrarianAccuracy})`,
        inline: true,
      },

      {
        name: "👥 Z większością",
        value:
          `Picki: **${majorityPicks}/${settledMatches}** ` +
          `(${majorityRate})\n` +
          `Trafione: **${majorityHits}/${majorityPicks}** ` +
          `(${majorityAccuracy})`,
        inline: true,
      },

      {
        name: "💠 Najrzadszy trafiony pick",
        value: rarestHitText,
        inline: false,
      },
    )
    .setFooter({
      text: "Pick przeciwko większości = drużyna wybrana przez mniej niż 50% typujących.",
    });
}

// ======================================================
// EMBED: TRENDY
// ======================================================

function buildTrendsEmbed({ event, trends }) {
  if (!trends.enoughData) {
    return new EmbedBuilder()
      .setTitle(`📈 Trendy — ${event.name}`)
      .setColor(0x3498db)
      .setDescription(
        "Potrzeba trochę więcej danych, żeby sensownie porównać początek i późniejszą część eventu.",
      )
      .addFields({
        name: "📊 Aktualnie",
        value:
          `Rozliczone mecze: **${trends.totalMatches}**\n` +
          "Minimum do analizy trendów: **4 mecze**",
        inline: false,
      })
      .setFooter({
        text: "Trendy pojawią się automatycznie po rozegraniu większej liczby meczów.",
      });
  }

  const {
    first,
    second,
    winnerDelta,
    seriesDelta,
    mapDelta,
    pointsDelta,
    direction,
    bestImprovement,
    worstChange,
  } = trends;

  const firstMapText = first.maps > 0 ? pct(first.mapExacts, first.maps) : "—";

  const secondMapText =
    second.maps > 0 ? pct(second.mapExacts, second.maps) : "—";

  let improvementText = "Brak wyraźnej poprawy.";

  if (bestImprovement && bestImprovement.value > 0) {
    improvementText =
      `**${bestImprovement.name}**\n` +
      formatPercentTrend(bestImprovement.value);
  }

  let declineText = "Brak wyraźnego spadku.";

  if (worstChange && worstChange.value < 0) {
    declineText =
      `**${worstChange.name}**\n` + formatPercentTrend(worstChange.value);
  }

  return new EmbedBuilder()
    .setTitle(`📈 Trendy — ${event.name}`)
    .setColor(
      direction.name === "Forma rośnie"
        ? 0x57f287
        : direction.name === "Forma spada"
          ? 0xed4245
          : 0x3498db,
    )
    .setDescription(
      `${direction.emoji} **${direction.name}**\n\n` + direction.description,
    )
    .addFields(
      {
        name: "🏆 Skuteczność zwycięzców",
        value:
          `Początek: **${pct(first.winnerHits, first.matches)}**\n` +
          `Druga część: **${pct(second.winnerHits, second.matches)}**\n` +
          `Zmiana: ${formatPercentTrend(winnerDelta)}`,
        inline: true,
      },

      {
        name: "🎯 Exacty serii",
        value:
          `Początek: **${pct(first.seriesExacts, first.matches)}**\n` +
          `Druga część: **${pct(second.seriesExacts, second.matches)}**\n` +
          `Zmiana: ${formatPercentTrend(seriesDelta)}`,
        inline: true,
      },

      {
        name: "⭐ Punkty / mecz",
        value:
          `Początek: **${first.averagePoints.toFixed(2)}**\n` +
          `Druga część: **${second.averagePoints.toFixed(2)}**\n` +
          `Zmiana: ${formatPointsTrend(pointsDelta)}`,
        inline: true,
      },

      {
        name: "🗺️ Exacty map",
        value:
          `Początek: **${firstMapText}**\n` +
          `Druga część: **${secondMapText}**\n` +
          (first.maps > 0 && second.maps > 0
            ? `Zmiana: ${formatPercentTrend(mapDelta)}`
            : "Zmiana: **—**"),
        inline: true,
      },

      {
        name: "🚀 Największa poprawa",
        value: improvementText,
        inline: true,
      },

      {
        name: "⚠️ Największy spadek",
        value: declineText,
        inline: true,
      },

      {
        name: "📊 Podział danych",
        value:
          `Pierwsza część: **${first.matches} meczów**\n` +
          `Druga część: **${second.matches} meczów**`,
        inline: false,
      },
    )
    .setFooter({
      text: "Trendy porównują pierwszą i drugą połowę Twoich rozliczonych meczów.",
    });
}

// ======================================================
// MAIN
// ======================================================

module.exports = async function showMyStats(interaction) {
  try {
    const customId = String(interaction.customId || "");

    const parts = customId.split(":");

    const action = parts[0];

    let eventId;
    let activeTab = "general";

    // Pierwsze wejście:
    // my_stats:123

    if (action === "my_stats") {
      eventId = Number(parts[1]);
      activeTab = "general";
    }

    // Zmiana zakładki:
    // my_stats_tab:123:accuracy
    else if (action === "my_stats_tab") {
      eventId = Number(parts[1]);

      activeTab = parts[2] || "general";
    } else {
      return;
    }

    if (!eventId) {
      if (!interaction.replied && !interaction.deferred) {
        return interaction.reply({
          content: "❌ Brak informacji o evencie.",
          ephemeral: true,
        });
      }

      return interaction.editReply({
        content: "❌ Brak informacji o evencie.",
        embeds: [],
        components: [],
      });
    }

    // ==================================================
    // DEFER
    // ==================================================

    if (!interaction.deferred && !interaction.replied) {
      if (action === "my_stats_tab") {
        await interaction.deferUpdate();
      } else {
        await interaction.deferReply({
          ephemeral: true,
        });
      }
    }

    return withGuild(interaction, async ({ pool, guildId }) => {
      const userId = interaction.user.id;

      // ==================================================
      // EVENT
      // ==================================================

      const [[event]] = await pool.query(
        `
              SELECT
                id,
                name
              FROM events
              WHERE id = ?
                AND guild_id = ?
              LIMIT 1
              `,
        [eventId, guildId],
      );

      if (!event) {
        return interaction.editReply({
          content: "❌ Nie znaleziono tego eventu.",
          embeds: [],
          components: [],
        });
      }

      // ==================================================
      // LICZBA WSZYSTKICH TYPÓW
      // ==================================================

      const stats = await loadPlayerEventStats(pool, {
        guildId,
        eventId,
        userId,
      });

      if (!stats.hasData) {
        return interaction.editReply({
          content:
            `Nie masz jeszcze typów meczowych ` +
            `w evencie **${event.name}**.`,
          embeds: [],
          components: [],
        });
      }

      const {
        totalPredictions,

        settledRows,
        settledMatches,
        winnerHits,
        seriesExacts,
        currentStreak,
        bestStreak,
        bo1,
        bo3,
        bo5,
        teamStats,

        settledMaps,
        mapWinnerHits,
        exactMaps,
        mapAccuracy,

        seriesPoints,
        mapPoints,
        matchPoints: punktyMeczowe,
        trends,

        communitySettledMatches,
        communityWinnerHits,
        communitySeriesExacts,
        contrarianStats,
        communityAnalysis,
        style,

        klasyfikacja,
        participantCount,
        communityAverageTotalPoints,
        communityAveragePoints,

        bestMatch,
      } = stats;

      // Embed dostaje gotowy NAPIS, nie liczbe - inaczej 3,5 pokazaloby sie
      // jako "3.5" zamiast "3.50".
      const averagePoints = settledMatches
        ? (punktyMeczowe / settledMatches).toFixed(2)
        : "0.00";

      // ==================================================
      // MIEJSCE W KLASYFIKACJI
      // ==================================================
      //
      // Punkty CALOSCI bierzemy z klasyfikacji, bo to do niej
      // rebuildEventLeaderboard sumuje takze typy fazowe. Wczesniej stalo
      // tu wlasne zapytanie po samych match_points, wiec bot pomijal punkty
      // za fazy i stawial gracza nizej, niz stoi naprawde: gracz z 198
      // punktami (170 meczowych + 28 ze Swiss) widzial u bota 170 punktow
      // i miejsce #13, a na stronie #10.

      const ranking = klasyfikacja
        .map((row) => ({
          userId: String(row.user_id),
          points: Number(row.total_points || 0),
        }))
        .sort((a, b) => b.points - a.points);

      const totalPoints =
        ranking.find((gracz) => gracz.userId === String(userId))?.points ??
        punktyMeczowe;

      // Punkty za typy fazowe to reszta po odjeciu meczowych. Liczone,
      // a nie pytane osobno - dzieki temu rozbicie ZAWSZE sumuje sie
      // do calosci, nawet gdy dojdzie nowa faza.
      const punktyFaz = Math.max(0, totalPoints - punktyMeczowe);

      const rank =
        ranking.filter((player) => Number(player.points) > Number(totalPoints))
          .length + 1;

      // TA SAMA FORMULA, CO NA STRONIE (server/routes/playerProfile.js).
      // Zaokraglenie W GORE, bo "TOP x%" znaczy "miesci sie w najlepszych
      // x procentach" - przy 5,35% to szosty procent, nie piaty. Bot
      // pokazywal tu ulamek, strona liczbe calkowita, wiec ten sam gracz
      // widzial dwie rozne wartosci.
      const topPercent = participantCount
        ? Math.max(1, Math.ceil((rank / participantCount) * 100))
        : "—";

      // ==================================================
      // WYBÓR EMBEDA
      // ==================================================

      let embed;

      if (activeTab === "accuracy") {
        embed = buildAccuracyEmbed({
          event,

          settledMatches,
          winnerHits,
          seriesExacts,

          settledMaps,
          mapWinnerHits,
          exactMaps,

          bo1,
          bo3,
          bo5,
        });
      } else if (activeTab === "form") {
        embed = buildFormEmbed({
          event,
          settledRows,
          currentStreak,
          bestStreak,
          bestMatch,
        });
      } else if (activeTab === "comparison") {
        embed = buildComparisonEmbed({
          event,

          rank,
          participantCount,
          topPercent,

          winnerHits,
          settledMatches,

          communityWinnerHits,
          communitySettledMatches,

          seriesExacts,
          communitySeriesExacts,

          averagePoints,
          communityAveragePoints,

          totalPoints,
          communityAverageTotalPoints,
        });
      } else if (activeTab === "analysis") {
        embed = buildAnalysisEmbed({
          event,
          teamStats,
          mapAccuracy,
          communityAnalysis,
        });
      } else if (activeTab === "style") {
        embed = buildStyleEmbed({
          event,
          style,
          contrarianStats,
          settledMatches,
        });
      } else if (activeTab === "trends") {
        embed = buildTrendsEmbed({
          event,
          trends,
        });
      } else {
        activeTab = "general";

        embed = buildGeneralEmbed({
          event,

          playerName:
            interaction.member?.displayName || interaction.user.username,

          playerAvatar: interaction.user.displayAvatarURL(),

          totalPredictions,
          settledMatches,

          winnerHits,
          seriesExacts,

          settledMaps,
          mapWinnerHits,
          exactMaps,

          totalPoints,
          seriesPoints,
          mapPoints,
          punktyFaz,
          averagePoints,

          rank,
          participantCount,
          topPercent,

          style,
          trends,
        });
      }

      // ==================================================
      // RESPONSE
      // ==================================================

      return interaction.editReply({
        content: "",
        embeds: [embed],
        components: buildStatsButtons(eventId, activeTab),
      });
    });
  } catch (err) {
    logError("matches", "showMyStats failed", {
      message: err.message,
      stack: err.stack,
    });

    try {
      if (!interaction.deferred && !interaction.replied) {
        return interaction.reply({
          content: "❌ Nie udało się pobrać Twoich statystyk.",
          ephemeral: true,
        });
      }

      return interaction.editReply({
        content: "❌ Nie udało się pobrać Twoich statystyk.",
        embeds: [],
        components: [],
      });
    } catch (_) {
      return null;
    }
  }
};
