// 게임 규칙 (화면 없이). 모든 무작위는 넘겨받은 rng 로 한다 (테스트에서 고정).
import * as C from './config.js';
import { makeRelic } from './relics.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickWeighted(weights, rng) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r < 0) return i;
  }
  return weights.length - 1;
}

export function newGame(seed = Date.now()) {
  return {
    seed,
    rng: mulberry32(seed),
    day: 1,
    money: C.START_MONEY,
    league: 0,
    shop: { ...C.SHOP_START },
    bought: { stands: 0, windows: 0, lamps: 0, vault: 0 },
    stands: [],   // 가판대에 건 유품
    windows: [],  // 정면 유리에 건 유품
    vault: [],    // 수집장
    sellers: [],
    log: [],
    over: false,
    nextId: 1,
  };
}

export function rent(g) {
  const ups = C.UPGRADES.reduce((a, u) => a + g.bought[u.key] * u.rent, 0);
  return C.RENT_BASE + ups + C.RENT_PER_LEAGUE[g.league];
}

export function startDay(g) {
  g.sellers = [];
  for (let i = 0; i < C.SELLERS_PER_DAY; i++) g.sellers.push(newSeller(g));
  return g.sellers;
}

export function newSeller(g) {
  const L = C.LEAGUES[g.league];
  const hint = pickWeighted(C.HINT_WEIGHTS, g.rng);
  const relic = makeRelic(g.rng, hint, g.league);
  relic.id = g.nextId++;
  const ask = Math.round(L.min + (L.max - L.min) * Math.pow(g.rng(), 1.3));
  relic.ask = ask;
  return relic;
}

export function offerPrice(relic, offer) {
  return Math.max(1, Math.round(relic.ask * offer.mul));
}

// 흥정. 돈이 모자라면 부를 수 없다
export function haggle(g, relic, offerKey) {
  const offer = C.OFFERS.find((o) => o.key === offerKey);
  const price = offerPrice(relic, offer);
  if (price > g.money) return { ok: false, reason: 'money', price };
  const success = g.rng() < offer.chance;
  g.log.push({ t: 'haggle', day: g.day, offer: offerKey, ask: relic.ask, price, success, hint: relic.hint });
  if (!success) return { ok: false, reason: 'left', price };
  g.money -= price;
  relic.paid = price;
  return { ok: true, price };
}

// 전승을 긁어 등급과 값표를 정한다 (사용자: 사고 나면 값이 고정된다)
export function reveal(g, relic) {
  const tier = pickWeighted(C.TIER_ODDS[relic.hint], g.rng);
  relic.tier = tier;
  relic.price = Math.max(1, Math.round(relic.ask * C.TIERS[tier].mul));
  g.log.push({ t: 'reveal', day: g.day, tier, paid: relic.paid, price: relic.price });
  return tier;
}

export function capacity(g, where) {
  return where === 'stands' ? g.shop.stands : where === 'windows' ? g.shop.windows : g.shop.vault;
}

export function place(g, relic, where) {
  const list = g[where];
  if (list.length >= capacity(g, where)) return false;
  for (const k of ['stands', 'windows', 'vault']) {
    const i = g[k].indexOf(relic);
    if (i >= 0) g[k].splice(i, 1);
  }
  list.push(relic);
  if (where === 'vault') g.log.push({ t: 'vault-in', day: g.day, tier: relic.tier, price: relic.price });
  return true;
}

// 수집장에서 꺼내 바로 판다 (사용자: 위기 때 소장하려던 것을 갖다 판다)
export function sellFromVault(g, relic) {
  const i = g.vault.indexOf(relic);
  if (i < 0) return 0;
  g.vault.splice(i, 1);
  g.money += relic.price;
  g.log.push({ t: 'vault-out', day: g.day, tier: relic.tier, price: relic.price, money: g.money });
  return relic.price;
}

export function attraction(g) {
  return g.windows.reduce((a, r) => a + C.TIERS[r.tier].attract, 0);
}

export function buyerCount(g) {
  return C.BUYERS_BASE + C.BUYER_PER_ATTRACT * attraction(g) + C.BUYER_PER_LAMP * g.shop.lamps;
}

// 장사: 손님마다 걸린 것 하나를 값표대로 산다. 정면 유리 쪽을 먼저 본다
export function trade(g) {
  const sales = [];
  const n = buyerCount(g);
  for (let i = 0; i < n; i++) {
    const pool = [...g.windows.map((r) => ['windows', r]), ...g.stands.map((r) => ['stands', r])];
    if (!pool.length) { sales.push(null); continue; }
    const fromWindow = g.windows.length && g.rng() < C.BUY_CHANCE_WINDOW * (g.windows.length / (g.windows.length + g.stands.length) + 0.3);
    const choices = fromWindow ? pool.filter(([w]) => w === 'windows') : pool;
    const [where, relic] = choices[Math.floor(g.rng() * choices.length)];
    g[where].splice(g[where].indexOf(relic), 1);
    g.money += relic.price;
    sales.push({ where, relic });
  }
  g.log.push({ t: 'trade', day: g.day, buyers: n, sold: sales.filter(Boolean).length, money: g.money });
  return sales;
}

export function upgradeCost(g, key) {
  const u = C.UPGRADES.find((x) => x.key === key);
  return u.base + u.step * g.bought[key];
}

export function canUpgrade(g, key) {
  const u = C.UPGRADES.find((x) => x.key === key);
  return g.shop[key] < (u.key === 'stands' ? u.max : u.max) && g.money >= upgradeCost(g, key);
}

export function upgrade(g, key) {
  if (!canUpgrade(g, key)) return false;
  g.money -= upgradeCost(g, key);
  g.shop[key] += 1;
  g.bought[key] += 1;
  g.log.push({ t: 'upgrade', day: g.day, key, money: g.money });
  return true;
}

export function canOpenLeague(g) {
  const next = C.LEAGUES[g.league + 1];
  return !!next && g.money >= next.open;
}

export function openLeague(g) {
  if (!canOpenLeague(g)) return false;
  g.money -= C.LEAGUES[g.league + 1].open;
  g.league += 1;
  g.log.push({ t: 'league', day: g.day, league: g.league, money: g.money });
  return true;
}

// 하루 끝: 세를 낸다. 모자라면 { short } 를 돌려주고, 수집장에서 팔게 한다
export function payRent(g) {
  const r = rent(g);
  if (g.money < r) return { paid: false, short: r - g.money, rent: r };
  g.money -= r;
  g.log.push({ t: 'rent', day: g.day, rent: r, money: g.money });
  return { paid: true, rent: r };
}

export function closeShop(g) {
  g.over = true;
  g.log.push({ t: 'closed', day: g.day, money: g.money });
}

export function nextDay(g) {
  g.day += 1;
  if (g.day > C.DAYS) g.over = true;
}
