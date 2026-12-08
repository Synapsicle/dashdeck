const fs = require("fs");
const path = require("path");
const { buildCatalog } = require("./catalog");

async function main() {
  console.log("Building DashDeck catalog...");

  const catalog = await buildCatalog();

  const outputPath = path.join(__dirname, "../../data/catalog.json");

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  fs.writeFileSync(
    outputPath,
    JSON.stringify(catalog, null, 2),
    "utf8"
  );

  console.log(`Exported ${catalog.length} levels.`);
  console.log(`Saved to: ${outputPath}`);
}

main().catch(error => {
  console.error("Catalog export failed:", error);
  process.exit(1);
});