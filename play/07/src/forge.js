// 다섯째 판 규칙 (화면 없이): 매입(흥정 없음) → 긁기(rules.appraise/finishReveal) → 창고 → 강화 → 판매
import * as C from './config.js';
import { newGame, newSeller, appraise, finishReveal } from './rules.js';
import { TYPES } from './relics.js';

export function newGame5(seed = Date.now()) {
  const g = newGame(seed);
  g.money = C.R5_START_MONEY;
  g.league = C.R5_START_LEAGUE;
  g.shop = { stands: C.R5_STORE, windows: 0, lamps: 3, vault: 0 };
  g.store = g.stands; // 창고 = 선반 (장면의 syncDisplay 가 stands 를 그린다)
  g.vault = [];
  g.best = 0; g.presses = 0;
  g.offers = [];
  fillOffers(g);
  return g;
}

export function fillOffers(g) {
  while (g.offers.length < C.R5_OFFERS) g.offers.push(newSeller(g));
}

export const buyPrice = (r) => r.ask;
export const storeFull = (g) => g.stands.length >= C.R5_STORE;

export function buy(g, idx) {
  const r = g.offers[idx];
  if (!r || g.money < r.ask || storeFull(g)) return null;
  g.money -= r.ask;
  r.paid = r.ask;
  r.lv = 0;
  r.plain = TYPES.find((t) => t.key === r.type).name; // 녹을 벗긴 뒤 부를 이름 (앞말을 뗌)
  g.offers.splice(idx, 1);
  fillOffers(g);
  appraise(g, r);
  g.log.push({ t: 'buy', ask: r.ask, hint: r.hint, league: g.league, money: g.money });
  return r;
}

// 긁기가 끝나면 등급과 기본 판매가가 정해지고 창고로 간다
export function reveal(g, r) {
  finishReveal(g, r, 0, 'hand');
  r.base = r.price;
  r.lv = 0;
  g.stands.push(r);
  return r.tier;
}

export const sellPrice = (r) => Math.max(1, Math.round(r.base * C.ENH_SELL[r.lv]));
export const cost = (r) => Math.max(1, Math.round(r.base * C.ENH_COST[r.lv]));
export const chance = (r) => C.ENH_SUCCESS[r.lv];
export const canPress = (g, r) => r.lv < C.ENH_MAX && g.money >= cost(r);

export function press(g, r) {
  if (!canPress(g, r)) return null;
  const c = cost(r); const p = chance(r); const from = r.lv;
  g.money -= c; g.presses += 1;
  const roll = g.rng();
  let result;
  if (roll < p) { r.lv += 1; result = 'success'; g.best = Math.max(g.best, r.lv); }
  else if (from <= C.ENH_KEEP_UNTIL) result = 'keep';
  else if (from <= C.ENH_DROP_UNTIL) { r.lv -= 1; result = 'drop'; }
  else if (g.rng() < C.ENH_DESTROY) { result = 'destroy'; g.stands.splice(g.stands.indexOf(r), 1); }
  else { r.lv -= 1; result = 'drop'; }
  const near = result !== 'success' && roll - p < C.ENH_NEAR;
  g.log.push({ t: 'press', from, to: r.lv, result, p, tier: r.tier, cost: c, money: g.money });
  return { result, from, to: result === 'destroy' ? null : r.lv, roll, p, near, cost: c };
}

export function sell(g, r) {
  const i = g.stands.indexOf(r);
  if (i < 0) return 0;
  const v = sellPrice(r);
  g.stands.splice(i, 1);
  g.money += v;
  g.log.push({ t: 'sell', lv: r.lv, tier: r.tier, paid: r.paid, v, money: g.money });
  return v;
}

export function nextLeague(g) { return C.LEAGUES[g.league + 1] || null; }
export function moveLeague(g) {
  const n = nextLeague(g);
  if (!n || g.money < n.open) return false;
  g.money -= n.open; g.league += 1;
  g.offers = []; fillOffers(g);
  g.log.push({ t: 'league', league: g.league, money: g.money });
  return true;
}

// 더 할 수 없음: 창고가 비었고, 살 돈도 없다
export function broke(g) {
  return !g.stands.length && g.offers.every((o) => o.ask > g.money);
}
