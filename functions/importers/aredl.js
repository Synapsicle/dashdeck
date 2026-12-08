const AREDL_URL =
  "https://api.aredl.net/v2/api/aredl/levels?exclude_pending=true&exclude_removed=true";

async function fetchAredlLevels() {
  const response = await fetch(AREDL_URL);

  if (!response.ok) {
    throw new Error(`AREDL download failed: HTTP ${response.status}`);
  }

  const data = await response.json();

  if (!Array.isArray(data)) {
    throw new Error("AREDL returned an unexpected data format.");
  }

  return data.map((level) => {
    const gdId = String(level.level_id);
    const isTwoPlayer = Boolean(level.two_player);

    return {
      id: isTwoPlayer ? `${gdId}_2p` : gdId,
      name: level.name,
      creator: "",
      tier: "AREDL",
      difficulty: "Extreme Demon",
      symbol: "◆",
      color: "#ff78c6",

      sources: {
        gddp: {
          included: false,
          tier: null,
        },
        aredl: {
          included: true,
          rank: level.position ?? null,
          status: level.status ?? null,
          points: level.points ?? null,
          twoPlayer: isTwoPlayer,
          internalId: level.id ?? null,
        },
      },
    };
  });
}

module.exports = { fetchAredlLevels };