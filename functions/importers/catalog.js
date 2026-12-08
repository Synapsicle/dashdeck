
const { fetchGddpLevels } = require("./gddp");
const { fetchAredlLevels } = require("./aredl");

async function fetchCombinedCatalog() {
  const [gddpLevels, aredlLevels] = await Promise.all([
    fetchGddpLevels(),
    fetchAredlLevels(),
  ]);

  const catalog = new Map();

  for (const level of gddpLevels) {
    catalog.set(level.id, level);
  }

  for (const level of aredlLevels) {
    const existing = catalog.get(level.id);

    if (existing) {
      existing.name = level.name || existing.name;
      existing.sources.aredl = level.sources.aredl;
    } else {
      catalog.set(level.id, level);
    }
  }

  return [...catalog.values()];
}

async function buildCatalog() {
  console.log("Downloading and merging GDDP and AREDL...");

  const merged = await fetchCombinedCatalog();

  console.log(`Merged ${merged.length} unique levels.`);
  console.log("Enriching missing level metadata...");

  console.log("Skipping slow metadata lookups.");

    return merged;
}

module.exports = {
  fetchCombinedCatalog,
  buildCatalog,
};
