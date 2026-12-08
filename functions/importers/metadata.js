
const API_URL = "https://gdbrowser.com/api/level/";

async function fetchLevelMetadata(levelId) {
  const response = await fetch(`${API_URL}${levelId}`, {
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) return null;

  const data = await response.json();

  return {
    name: data.name || `Level ${levelId}`,
    creator: data.author || "",
  };
}

async function enrichCatalogMetadata(levels) {
  const results = [...levels];

  const pending = levels
    .map((level, index) => ({ level, index }))
    .filter(({ level }) => level.name.startsWith("Level "));

  let completed = 0;
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < pending.length) {
      const item = pending[nextIndex++];

      try {
        const metadata = await fetchLevelMetadata(item.level.id);

        if (metadata) {
          results[item.index] = {
            ...item.level,
            name: metadata.name,
            creator: metadata.creator || item.level.creator,
          };
        }
      } catch (error) {
        console.warn(`Lookup failed: ${item.level.id}`);
      }

      completed++;

      if (completed % 25 === 0 || completed === pending.length) {
        console.log(`Metadata progress: ${completed}/${pending.length}`);
      }
    }
  }

  await Promise.all(
    Array.from({ length: 8 }, () => worker())
  );

  return results;
}

module.exports = {
  fetchLevelMetadata,
  enrichCatalogMetadata,
};      