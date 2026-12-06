// 강화 규칙 (화면 없이). 모든 무작위는 넘겨받은 rng 로 한다 (테스트에서 고정).
import * as C from './config.js';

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

const TYPES = [
  { key: 'greatsword', name: '대검' }, { key: 'longsword', name: '장검' }, { key: 'axe', name: '전투 도끼' },
  { key: 'dagger', name: '단검' }, { key: 'shield', name: '방패' }, { key: 'helm', name: '투구' }, { key: 'amulet', name: '목걸이' },
];
const ADJ = ['녹슨', '이 빠진', '얼룩진', '낡은', '그을린', '금 간', '무뎌진', '흙 묻은'];

export function newGame(seed = Date.now()) {
  const g = { seed, rng: mulberry32(seed), money: C.START_MONEY, item: null, offers: [], best: 0, presses: 0, log: [], nextId: 1 };
  refillOffers(g);
  return g;
}

function makeItem(g) {
  const t = TYPES[Math.floor(g.rng() * TYPES.length)];
  const buy = Math.round(C.BUY_MIN + (C.BUY_MAX - C.BUY_MIN) * Math.pow(g.rng(), 1.6));
  return { id: g.nextId++, type: t.key, name: `${ADJ[Math.floor(g.rng() * ADJ.length)]} ${t.name}`, base: t.name, look: Math.floor(g.rng() * 1e9), buy, level: 0 };
}

export function refillOffers(g) {
  g.offers = [];
  for (let i = 0; i < C.OFFERS; i++) g.offers.push(makeItem(g));
}

export const sellPrice = (it) => Math.round(it.buy * C.SELL_MUL[it.level]);
export const cost = (it) => Math.max(1, Math.round(it.buy * C.COST_MUL[it.level]));
export const chance = (it) => C.SUCCESS[it.level];

export function buy(g, idx) {
  const it = g.offers[idx];
  if (!it || g.item || g.money < it.buy) return false;
  g.money -= it.buy;
  g.item = it;
  g.offers.splice(idx, 1);
  g.log.push({ t: 'buy', buy: it.buy, money: g.money });
  return true;
}

export function canPress(g) {
  return !!g.item && g.item.level < C.MAX_LEVEL && g.money >= cost(g.item);
}

// 한 번 누른다. 결과: success / keep / drop / destroy. roll 은 바늘이 멈춘 자리(0..1, 확률보다 작으면 성공)
export function press(g) {
  if (!canPress(g)) return null;
  const it = g.item;
  const c = cost(it);
  const p = chance(it);
  g.money -= c;
  g.presses++;
  const roll = g.rng();
  const from = it.level;
  let result;
  if (roll < p) { it.level++; result = 'success'; } else if (from <= C.KEEP_UNTIL) result = 'keep';
  else if (from <= C.DROP_UNTIL) { it.level--; result = 'drop'; } else if (g.rng() < C.DESTROY_CHANCE) { result = 'destroy'; } else { it.level--; result = 'drop'; }
  const near = result !== 'success' && roll - p < C.NEAR_MISS;
  if (result === 'destroy') { g.item = null; refillOffers(g); }
  g.best = Math.max(g.best, it.level);
  g.log.push({ t: 'press', from, to: result === 'destroy' ? -1 : it.level, result, p, roll, cost: c, buy: it.buy, money: g.money });
  return { result, from, to: it.level, roll, p, near, cost: c };
}

export function sell(g) {
  const it = g.item;
  if (!it) return 0;
  const v = sellPrice(it);
  g.money += v;
  g.item = null;
  refillOffers(g);
  g.log.push({ t: 'sell', level: it.level, buy: it.buy, v, money: g.money });
  return v;
}

// 살 수 있는 것도 없고 들고 있는 것도 없으면 끝
export function broke(g) {
  return !g.item && g.offers.every((o) => o.buy > g.money);
}
