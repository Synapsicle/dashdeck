
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const {
  getFirestore,
  FieldValue,
} = require("firebase-admin/firestore");

initializeApp();

const db = getFirestore();

const packs = {
  starter: {
    price: 100,
    cards: 3,
    pool: "beginner",
  },
  demon: {
    price: 300,
    cards: 5,
    pool: "all-demons",
  },
  extreme: {
    price: 750,
    cards: 5,
    pool: "aredl",
  },
  collector: {
    price: 1500,
    cards: 7,
    pool: "all",
  },
};

const rarityOdds = [
  ["Common", 40],
  ["Uncommon", 25],
  ["Rare", 18],
  ["Epic", 10],
  ["Legendary", 5],
  ["Mythic", 1.8],
  ["Secret", 0.2],
];

const finishOdds = [
  ["Normal", 80],
  ["Holographic", 15],
  ["Gold", 4],
  ["Prismatic", 1],
];

const duplicateCoins = {
  Common: 5,
  Uncommon: 10,
  Rare: 25,
  Epic: 50,
  Legendary: 125,
  Mythic: 300,
  Secret: 750,
};

function roll(entries) {
  let random = Math.random() * 100;

  for (const [value, probability] of entries) {
    random -= probability;

    if (random < 0) {
      return value;
    }
  }

  return entries.at(-1)[0];
}

function isEligible(level, pool) {
  const gddp = level.sources?.gddp;
  const aredl = level.sources?.aredl;

  switch (pool) {
    case "beginner":
      return (
        gddp?.included === true &&
        gddp.tier === "Beginner"
      );

    case "all-demons":
      return (
        gddp?.included === true ||
        aredl?.included === true
      );

    case "aredl":
      return aredl?.included === true;

    case "all":
      return true;

    default:
      return false;
  }
}

exports.initializePlayer = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Sign in first."
    );
  }

  const ref = db.doc(`users/${request.auth.uid}`);

  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);

    if (!snapshot.exists) {
      transaction.create(ref, {
        playerName: "Guest Player",
        coins: 500,
        xp: 0,
        level: 1,
        createdAt: FieldValue.serverTimestamp(),
      });
    }
  });

  return { ok: true };
});

exports.openPack = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Sign in first."
    );
  }

  const pack = packs[request.data?.packId];

  if (!pack) {
    throw new HttpsError(
      "invalid-argument",
      "Unknown pack."
    );
  }

  const uid = request.auth.uid;
  const userRef = db.doc(`users/${uid}`);

  // Load the level catalog.
  const catalogSnapshot = await db
    .collection("cardCatalog")
    .get();

  const eligible = catalogSnapshot.docs
    .map((document) => ({
      id: document.id,
      ...document.data(),
    }))
    .filter((level) => isEligible(level, pack.pool));

  if (eligible.length === 0) {
    throw new HttpsError(
      "failed-precondition",
      "No eligible catalog levels are imported yet."
    );
  }

  // Generate random card draws.
  const draws = Array.from(
    { length: pack.cards },
    () => {
      const selected =
        eligible[Math.floor(Math.random() * eligible.length)];

      return {
        selected,
        rarity: roll(rarityOdds),
        finish: roll(finishOdds),
      };
    }
  );

  return db.runTransaction(async (transaction) => {
    const userSnapshot = await transaction.get(userRef);

    const user = userSnapshot.exists
      ? userSnapshot.data()
      : {
          coins: 0,
          xp: 0,
          level: 1,
        };

    if ((user.coins || 0) < pack.price) {
      throw new HttpsError(
        "failed-precondition",
        "Not enough coins."
      );
    }

    // Complete all inventory reads before writing.
    const seen = new Set();
    const checks = [];

    for (const draw of draws) {
      const key =
        `${draw.selected.id}|${draw.rarity}|${draw.finish}`;

      if (seen.has(key)) {
        checks.push({
          draw,
          key,
          duplicate: true,
        });

        continue;
      }

      seen.add(key);

      const inventoryQuery = db
        .collection(`userInventory/${uid}/cards`)
        .where("levelId", "==", draw.selected.id)
        .where("rarity", "==", draw.rarity)
        .where("finish", "==", draw.finish)
        .limit(1);

      const existing = await transaction.get(inventoryQuery);

      checks.push({
        draw,
        key,
        duplicate: !existing.empty,
      });
    }

    // Calculate rewards and create cards.
    let coins = (user.coins || 0) - pack.price;
    let xp = user.xp || 0;
    let level = user.level || 1;
    let duplicateTotal = 0;

    const cards = [];
    const newKeys = new Set();

    for (const check of checks) {
      const { draw } = check;

      if (check.duplicate || newKeys.has(check.key)) {
        const reward = duplicateCoins[draw.rarity];

        coins += reward;
        duplicateTotal += reward;

        continue;
      }

      newKeys.add(check.key);

      const cardRef = db
        .collection(`userInventory/${uid}/cards`)
        .doc();

      const card = {
        instanceId: cardRef.id,
        levelId: draw.selected.id,
        rarity: draw.rarity,
        finish: draw.finish,
        serialNumber: cardRef.id
          .slice(0, 8)
          .toUpperCase(),
        obtainedAt: FieldValue.serverTimestamp(),
      };

      transaction.create(cardRef, card);

      cards.push({
        ...card,
        obtainedAt: new Date().toISOString(),
      });

      const discoveryRef = db.doc(
        `userDiscoveries/${uid}/levels/${draw.selected.id}`
      );

      transaction.set(
        discoveryRef,
        {
          levelId: draw.selected.id,
          firstDiscoveredAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      xp += 10;

      if (xp >= 100) {
        xp -= 100;
        level++;
        coins += 50;
      }
    }

    transaction.set(
      userRef,
      {
        coins,
        xp,
        level,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return {
      coins,
      xp,
      level,
      cards,
      duplicateCoins: duplicateTotal,
    };
  });
});
