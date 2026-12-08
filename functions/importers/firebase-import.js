
const path = require("path");
const { initializeApp, applicationDefault } = require("firebase-admin/app");
const {
  getFirestore,
  FieldValue,
} = require("firebase-admin/firestore");

initializeApp({
  credential: applicationDefault(),
  projectId: "sys-dashdeck-2026",
});

const db = getFirestore();

async function importCatalog() {
  const filePath = path.join(__dirname, "../../data/catalog.json");
  const catalog = require(filePath);

  console.log(`Preparing to import ${catalog.length} levels...`);

  const batchSize = 400;

  for (let i = 0; i < catalog.length; i += batchSize) {
    const batch = db.batch();
    const levels = catalog.slice(i, i + batchSize);

    for (const level of levels) {
      const ref = db.collection("cardCatalog").doc(level.id);

      batch.set(ref, {
        ...level,
        importedAt: FieldValue.serverTimestamp(),
      });
    }

    await batch.commit();

    console.log(
      `Imported ${Math.min(i + levels.length, catalog.length)}/${catalog.length}`
    );
  }

  console.log("Catalog import complete!");
}

importCatalog().catch((error) => {
  console.error("Catalog import failed:", error);
  process.exit(1);
});
