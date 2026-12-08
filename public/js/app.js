import { catalog } from "./catalog.js";
import { auth, db, functions, firebaseConfigured } from "./firebase.js";
import {
  onAuthStateChanged,
  signInAnonymously,
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { httpsCallable } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-functions.js";

const RARITIES = [
  "Common",
  "Uncommon",
  "Rare",
  "Epic",
  "Legendary",
  "Mythic",
  "Secret",
];
const FINISHES = ["Normal", "Holographic", "Gold", "Prismatic"];
const rarityOdds = {
  Common: 40,
  Uncommon: 25,
  Rare: 18,
  Epic: 10,
  Legendary: 5,
  Mythic: 1.8,
  Secret: 0.2,
};
const finishOdds = { Normal: 80, Holographic: 15, Gold: 4, Prismatic: 1 };
const rarityPoints = {
  Common: 1,
  Uncommon: 3,
  Rare: 5,
  Epic: 10,
  Legendary: 25,
  Mythic: 50,
  Secret: 100,
};
const duplicateCoins = {
  Common: 5,
  Uncommon: 10,
  Rare: 25,
  Epic: 50,
  Legendary: 125,
  Mythic: 300,
  Secret: 750,
};
const packs = [
  {
    id: "starter",
    name: "Starter Pack",
    desc: "A small pack to kick off your collection.",
    cards: 3,
    price: 100,
    tier: "Starter",
    glyph: "◆",
  },
  {
    id: "demon",
    name: "Demon Pack",
    desc: "A balanced pack for dedicated collectors.",
    cards: 5,
    price: 300,
    tier: "All",
    glyph: "✦",
  },
  {
    id: "extreme",
    name: "Extreme Pack",
    desc: "A premium pack with a focused level pool.",
    cards: 5,
    price: 750,
    tier: "All",
    glyph: "⬟",
  },
  {
    id: "collector",
    name: "Collector Pack",
    desc: "More cards. More chances. More discoveries.",
    cards: 7,
    price: 1500,
    tier: "All",
    glyph: "◈",
  },
];
const STORAGE_KEY = "dashdeck-v1-state";
const defaultState = () => ({
  coins: 500,
  earned: 0,
  xp: 0,
  level: 1,
  inventory: [],
  discoveries: [],
  serial: 1,
  playerName: "Guest Player",
});
let state = loadState(),
  collectionTab = "owned",
  user = null,
  soundOn = false;
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
function loadState() {
  try {
    return {
      ...defaultState(),
      ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"),
    };
  } catch {
    return defaultState();
  }
}
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  renderAll();
}
function toast(message, error = false) {
  const el = document.createElement("div");
  el.className = "toast" + (error ? " error" : "");
  el.textContent = message;
  $("#toast-region").append(el);
  setTimeout(() => el.remove(), 3000);
}
function page(name) {
  $$(".page").forEach((p) =>
    p.classList.toggle("active", p.id === `page-${name}`),
  );
  $$(".nav-item").forEach((b) =>
    b.classList.toggle("active", b.dataset.page === name),
  );
  $("#page-crumb").textContent = name.toUpperCase();
  if (name === "collection") renderCollection();
  if (name === "index") renderIndex();
  if (name === "fusion") renderFusion();
}
function roll(table) {
  const r = Math.random() * 100;
  let total = 0;
  for (const [key, value] of Object.entries(table)) {
    total += value;
    if (r < total) return key;
  }
  return Object.keys(table).at(-1);
}
function cardKey(c) {
  return `${c.levelId}|${c.rarity}|${c.finish}`;
}
function createCard(level, rarity, finish) {
  return {
    instanceId: `local-${Date.now()}-${state.serial}`,
    levelId: level.id,
    rarity,
    finish,
    serial: state.serial++,
    obtainedAt: new Date().toISOString(),
  };
}
function ownedKeyExists(card) {
  return state.inventory.some((c) => cardKey(c) === cardKey(card));
}
function cardMarkup(card, compact = false) {
  const level = catalog.find((l) => l.id === card.levelId) || {
    name: "Unknown Level",
    creator: "Unknown",
    symbol: "?",
    color: "#43e4ef",
    tier: "Unlisted",
  };
  return `<article class="game-card ${compact ? "compact" : ""} rarity-${card.rarity.toLowerCase()} finish-${card.finish.toLowerCase()}" data-card="${card.instanceId}"><div class="card-art" style="--art-color:${level.color}"><span class="card-rarity">${card.rarity.toUpperCase()}</span><span class="card-finish">${card.finish.toUpperCase()}</span><span class="shape">${level.symbol}</span></div><div class="card-body"><h3 title="${escapeHtml(level.name)}">${escapeHtml(level.name)}</h3><p>${escapeHtml(level.creator)} · ${escapeHtml(level.tier)}</p><div class="card-footer"><span>#${String(card.serial || "—").padStart(5, "0")}</span><span>${card.finish}</span></div></div></article>`;
}
function escapeHtml(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
function renderAll() {
  $("#coin-count").textContent = state.coins.toLocaleString();
  $("#welcome-name").textContent = state.playerName.split(" ")[0];
  $("#account-name").textContent = state.playerName;
  $("#player-level").textContent = String(state.level).padStart(2, "0");
  $("#xp-fill").style.width = `${state.xp % 100}%`;
  $("#xp-label").textContent = `${state.xp % 100} / 100 XP`;
  $("#stat-owned").textContent = state.inventory.length;
  $("#stat-discovered").textContent = state.discoveries.length;
  $("#stat-points").textContent = state.inventory
    .reduce((a, c) => a + (rarityPoints[c.rarity] || 0), 0)
    .toLocaleString();
  $("#stat-earned").textContent = state.earned.toLocaleString();
  const recent = state.inventory.slice(-4).reverse();
  $("#recent-cards").innerHTML = recent.length
    ? recent.map((c) => cardMarkup(c, true)).join("")
    : '<div class="empty-state">Your first card is waiting in a pack.</div>';
  renderPacks();
  renderOdds();
  renderRarityOptions();
  renderCollection();
  renderIndex();
  renderFusion();
}
function renderPacks() {
  $("#pack-grid").innerHTML = packs
    .map(
      (p) =>
        `<article class="pack-card"><div class="pack-visual"><span class="pack-glyph">${p.glyph}</span></div><h2>${p.name}</h2><p>${p.desc}</p><div class="pack-meta"><span>${p.cards} CARDS</span><b>${p.price.toLocaleString()} ◈</b></div><div class="pack-meta"><span>LEVEL POOL</span><b>${p.tier}</b></div><button class="primary-button pack-buy" data-buy="${p.id}">OPEN PACK <span>↗</span></button></article>`,
    )
    .join("");
}
function renderOdds() {
  $("#odds-list").innerHTML = Object.entries(rarityOdds)
    .map(
      ([r, v]) =>
        `<div class="odds-item"><b style="color:var(--${r === "Legendary" ? "gold" : r === "Mythic" ? "pink" : r === "Secret" ? "pink" : "cyan"})">${r}</b><small>${v}% chance</small></div>`,
    )
    .join("");
}
function renderRarityOptions() {
  const sel = $("#rarity-filter");
  const current = sel.value;
  sel.innerHTML =
    '<option value="all">All rarities</option>' +
    RARITIES.map((r) => `<option>${r}</option>`).join("");
  sel.value = current || "all";
}
function renderCollection() {
  const q = $("#collection-search").value.toLowerCase(),
    rarity = $("#rarity-filter").value,
    finish = $("#finish-filter").value;
  let cards =
    collectionTab === "owned"
      ? state.inventory
      : [...state.discoveries].map((id) => ({ levelId: id, discovered: true }));
  cards = cards.filter((c) => {
    const l = catalog.find((x) => x.id === c.levelId);
    return (
      l &&
      l.name.toLowerCase().includes(q) &&
      (collectionTab !== "owned" ||
        ((rarity === "all" || c.rarity === rarity) &&
          (finish === "all" || c.finish === finish)))
    );
  });
  $("#collection-count").textContent =
    `${cards.length} ${collectionTab === "owned" ? "cards" : "discoveries"}`;
  $("#collection-grid").innerHTML = cards.length
    ? cards
        .map((c) =>
          collectionTab === "owned"
            ? cardMarkup(c)
            : `<article class="game-card"><div class="card-art" style="--art-color:${catalog.find((l) => l.id === c.levelId).color}"><span class="shape">${catalog.find((l) => l.id === c.levelId).symbol}</span></div><div class="card-body"><h3>${escapeHtml(catalog.find((l) => l.id === c.levelId).name)}</h3><p>${escapeHtml(catalog.find((l) => l.id === c.levelId).creator)}</p><div class="card-footer"><span>DISCOVERED</span><span>✓</span></div></div></article>`,
        )
        .join("")
    : '<div class="empty-grid">No cards found. Try changing your filters or opening a pack.</div>';
}
function renderIndex() {
  const q = $("#index-search").value.toLowerCase();
  const levels = catalog.filter((l) =>
    (l.name + " " + l.creator).toLowerCase().includes(q),
  );
  $("#index-total").textContent = catalog.length;
  $("#index-grid").innerHTML =
    levels
      .map((l) => {
        const found = state.discoveries.includes(l.id);
        return `<article class="game-card"><div class="card-art" style="--art-color:${l.color}"><span class="shape">${l.symbol}</span></div><div class="card-body"><h3>${escapeHtml(l.name)}</h3><p>${escapeHtml(l.creator)} · ${l.difficulty}</p><div class="card-footer"><span>${l.tier.toUpperCase()}</span><span>${found ? "DISCOVERED" : "UNDISCOVERED"}</span></div></div></article>`;
      })
      .join("") || '<div class="empty-grid">No levels match your search.</div>';
}
function renderFusion() {
  const target = $("#fusion-target"),
    old = target.value;
  const eligible = state.inventory.filter(
    (c) => FINISHES.indexOf(c.finish) < 3,
  );
  target.innerHTML =
    '<option value="">Choose a card...</option>' +
    eligible
      .map((c) => {
        const l = catalog.find((x) => x.id === c.levelId);
        return `<option value="${c.instanceId}">${escapeHtml(l?.name || c.levelId)} — ${c.rarity} ${c.finish} (#${c.serial})</option>`;
      })
      .join("");
  if (eligible.some((c) => c.instanceId === old)) target.value = old;
  renderMaterials();
}
function renderMaterials() {
  const id = $("#fusion-target").value,
    target = state.inventory.find((c) => c.instanceId === id);
  if (!target) {
    $("#fusion-materials").innerHTML =
      '<p class="muted">Choose a target to see eligible materials.</p>';
    $("#fusion-button").disabled = true;
    return;
  }
  const mats = state.inventory.filter(
    (c) =>
      c.instanceId !== id &&
      c.rarity === target.rarity &&
      c.finish === target.finish,
  );
  $("#fusion-materials").innerHTML = mats.length
    ? mats
        .map((c) => {
          const l = catalog.find((x) => x.id === c.levelId);
          return `<label class="material-option"><input type="checkbox" value="${c.instanceId}"><b>${escapeHtml(l?.name || c.levelId)}</b><span>${c.rarity} ${c.finish} · #${c.serial}</span></label>`;
        })
        .join("")
    : '<p class="muted">You need three other cards with the same rarity and finish.</p>';
  $("#fusion-button").disabled = mats.length < 3;
  $("#fusion-materials")
    .querySelectorAll("input")
    .forEach((i) =>
      i.addEventListener("change", () => {
        const checked = [
          ...$("#fusion-materials").querySelectorAll("input:checked"),
        ];
        if (checked.length > 3) {
          i.checked = false;
          toast("Choose exactly three material cards.", true);
        }
        $("#fusion-button").disabled = checked.length !== 3;
      }),
    );
}
async function openPack(packId) {
  const pack = packs.find((p) => p.id === packId);
  if (!pack) return;
  if (state.coins < pack.price) {
    toast("Not enough coins for this pack.", true);
    return;
  }
  let generated = [];
  try {
    if (firebaseConfigured && user) {
      const call = httpsCallable(functions, "openPack");
      const result = await call({ packId });
      generated = result.data.cards.map((card) => ({
        ...card,
        serial: card.serial ?? card.serialNumber,
      }));
      state.coins = result.data.coins;
      state.xp = result.data.xp;
      state.level = result.data.level;
      state.inventory.push(...generated);
      state.discoveries = [
        ...new Set([...state.discoveries, ...generated.map((c) => c.levelId)]),
      ];
      saveState();
      showPackReveal(pack, generated, result.data.duplicateCoins || 0);
      return;
    }
  } catch (e) {
    toast(
      "Online pack opening failed. Check your Firebase Functions deployment.",
      true,
    );
    console.error(e);
    return;
  }
  state.coins -= pack.price;
  for (let i = 0; i < pack.cards; i++) {
    let pool =
      pack.id === "starter"
        ? catalog.filter((l) => l.tier === "Starter")
        : catalog;
    const level = pool[Math.floor(Math.random() * pool.length)];
    const card = createCard(level, roll(rarityOdds), roll(finishOdds));
    if (ownedKeyExists(card)) {
      const reward = duplicateCoins[card.rarity];
      state.coins += reward;
      state.earned += reward;
      continue;
    }
    state.inventory.push(card);
    if (!state.discoveries.includes(level.id)) state.discoveries.push(level.id);
    generated.push(card);
    state.xp += 10;
    if (state.xp >= 100) {
      state.xp -= 100;
      state.level++;
      state.coins += 50;
      toast("Level up! +50 coins.");
    }
  }
  saveState();
  showPackReveal(pack, generated, pack.cards - generated.length);
}
function showPackReveal(pack, cards, duplicates) {
  $("#modal-content").innerHTML =
    `<div class="eyebrow">PACK OPENED</div><h2>${pack.name}</h2><p>${cards.length ? `You pulled ${cards.length} new card${cards.length === 1 ? "" : "s"}!` : "No new cards this time."}${duplicates ? ` ${duplicates} duplicate pull(s) were converted into coins.` : ""}</p><div class="reveal-grid">${cards.map((c) => cardMarkup(c)).join("")}</div><div class="modal-actions"><button class="primary-button" id="reveal-done">CONTINUE <span>→</span></button></div>`;
  openModal();
  $("#reveal-done").onclick = closeModal;
}
function openModal() {
  const m = $("#modal-backdrop");
  m.classList.add("show");
  m.setAttribute("aria-hidden", "false");
}
function closeModal() {
  const m = $("#modal-backdrop");
  m.classList.remove("show");
  m.setAttribute("aria-hidden", "true");
}
function fuse() {
  const targetId = $("#fusion-target").value,
    target = state.inventory.find((c) => c.instanceId === targetId),
    selected = [
      ...$("#fusion-materials").querySelectorAll("input:checked"),
    ].map((i) => i.value);
  if (!target || selected.length !== 3) return;
  const mats = selected.map((id) =>
    state.inventory.find((c) => c.instanceId === id),
  );
  if (
    mats.some(
      (c) =>
        !c ||
        c.instanceId === targetId ||
        c.rarity !== target.rarity ||
        c.finish !== target.finish,
    )
  ) {
    toast("Those materials are not eligible.", true);
    return;
  }
  const next = FINISHES[FINISHES.indexOf(target.finish) + 1];
  state.inventory = state.inventory.filter(
    (c) => !selected.includes(c.instanceId),
  );
  target.finish = next;
  state.xp += 15;
  saveState();
  toast(`Fusion successful! ${next} finish unlocked.`);
}
function initEvents() {
  $$(".nav-item").forEach((b) =>
    b.addEventListener("click", () => page(b.dataset.page)),
  );
  $$("[data-go]").forEach((b) =>
    b.addEventListener("click", () => page(b.dataset.go)),
  );
  $("#pack-grid").addEventListener("click", (e) => {
    const b = e.target.closest("[data-buy]");
    if (b) openPack(b.dataset.buy);
  });
  $("#collection-search").addEventListener("input", renderCollection);
  $("#index-search").addEventListener("input", renderIndex);
  $("#rarity-filter").addEventListener("change", renderCollection);
  $("#finish-filter").addEventListener("change", renderCollection);
  $$("[data-collection-tab]").forEach((b) =>
    b.addEventListener("click", () => {
      collectionTab = b.dataset.collectionTab;
      $$("[data-collection-tab]").forEach((x) =>
        x.classList.toggle("active", x === b),
      );
      renderCollection();
    }),
  );
  $("#fusion-target").addEventListener("change", renderMaterials);
  $("#fusion-button").addEventListener("click", fuse);
  $("#modal-close").addEventListener("click", closeModal);
  $("#modal-backdrop").addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") closeModal();
  });
  $("#sound-toggle").addEventListener("click", () => {
    soundOn = !soundOn;
    $("#sound-toggle").style.color = soundOn ? "var(--cyan)" : "#aabbd0";
    toast(
      `Sound ${soundOn ? "enabled" : "muted"} (effects not yet implemented).`,
    );
  });
  $("#account-button").addEventListener("click", accountAction);
}
async function accountAction() {
  if (!firebaseConfigured) {
    toast("Add your Firebase web config to js/firebase.js to enable accounts.");
    return;
  }
  if (!user) {
    try {
      await signInAnonymously(auth);
    } catch (e) {
      toast(
        "Sign-in failed. Enable Anonymous Authentication in Firebase.",
        true,
      );
    }
  } else {
    toast(`Signed in as ${user.uid.slice(0, 8)}…`);
  }
}
async function initFirebase() {
  if (!firebaseConfigured) {
    $("#connection-label").textContent = "Local demo mode";
    return;
  }
  $("#connection-label").textContent = "Connecting…";
  onAuthStateChanged(auth, async (u) => {
    user = u;
    if (u) {
      $("#connection-label").textContent = "Firebase connected";
      $("#account-status").textContent = "Firebase account";
      try {
        await httpsCallable(functions, "initializePlayer")({});
        const snap = await getDoc(doc(db, "users", u.uid));
        if (snap.exists()) {
          const cloud = snap.data();
          state = {
            ...state,
            coins: cloud.coins ?? state.coins,
            xp: cloud.xp ?? 0,
            level: cloud.level ?? 1,
            playerName: cloud.playerName || state.playerName,
          };
        }
        const inv = await getDocs(
          collection(db, `userInventory/${u.uid}/cards`),
        );
        if (!inv.empty) {
          state.inventory = inv.docs.map((d) => ({
            instanceId: d.id,
            ...d.data(),
            obtainedAt:
              d.data().obtainedAt?.toDate?.().toISOString?.() ||
              new Date().toISOString(),
          }));
        }
        const disc = await getDocs(
          collection(db, `userDiscoveries/${u.uid}/levels`),
        );
        if (!disc.empty) {
          state.discoveries = disc.docs.map((d) => d.id);
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        renderAll();
      } catch (e) {
        console.warn(e);
        toast("Firebase connected, but player data could not be loaded.", true);
      }
    } else {
      $("#connection-label").textContent = "Firebase ready";
      $("#account-status").textContent = "Not signed in";
    }
  });
}
initEvents();
renderAll();
initFirebase();
