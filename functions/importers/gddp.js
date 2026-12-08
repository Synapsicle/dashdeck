const GDDP_URL =
  "https://raw.githubusercontent.com/Minemaker0430/gddp-mod-database/main/main-list.json";

async function fetchGddpLevels() {
  const response = await fetch(GDDP_URL);

  if (!response.ok) {
    throw new Error(`GDDP download failed: HTTP ${response.status}`);
  }

  const data = await response.json();

  if (!data || typeof data !== "object") {
    throw new Error("GDDP returned an invalid data format.");
  }

  const levels = new Map();

  for (const [category, groups] of Object.entries(data)) {
    if (!Array.isArray(groups)) continue;

    for (const group of groups) {
      if (!Array.isArray(group.levelIDs)) continue;

      for (const rawId of group.levelIDs) {
        const id = String(rawId);

        if (!/^\d+$/.test(id)) continue;

        if (!levels.has(id)) {
          levels.set(id, {
            id,
            name: `Level ${id}`,
            creator: "",
            tier: group.name || category,
            difficulty: "Demon",
            symbol: "◆",
            color: "#43e4ef",
            sources: {
              gddp: {
                included: true,
                tier: group.name || null,
                categories: [category],
                groups: [group.name || category],
              },
              aredl: {
                included: false,
                rank: null,
              },
            },
          });
        } else {
          const level = levels.get(id);

          if (!level.sources.gddp.categories.includes(category)) {
            level.sources.gddp.categories.push(category);
          }

          const groupName = group.name || category;

          if (!level.sources.gddp.groups.includes(groupName)) {
            level.sources.gddp.groups.push(groupName);
          }
        }
      }
    }
  }

  if (levels.size === 0) {
    throw new Error("No valid levels were found in the GDDP data.");
  }

  return [...levels.values()];
}

module.exports = { fetchGddpLevels };