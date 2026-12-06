// 여섯째 판 규칙 (화면 없이): 빚 기한 판. 매입 → 긁기 → 창고 → 강화 → 판매, 사흘마다 빚을 갚는다
import * as C from './config.js';
import { newGame, newSeller, appraise, finishReveal } from './rules.js';
import { TYPES } from './relics.js';

export const debtAt = (k) => Math.round(C.R6_DEBT0 * C.R6_DEBT_GROW ** k);
export const startMoney = (meta) => Math.min(C.R6_START_CAP, C.R6_START_MONEY + C.R6_START_PER_CLEAR * (meta?.total || 0));
export const powerPool = (meta) => C.R6_POWERS.filter((p) => !p.unlock || (meta?.total || 0) >= p.unlock);

export function newRun(seed = Date.now(), meta = { total: 0, best: 0 }) {
  const g = newGame(seed);
  Object.assign(g, {
    meta, money: startMoney(meta), league: 0, deadline: 0, day: 1, debt: debtAt(0),
    powers: {}, guardLeft: 0, best: 0, presses: 0, cleared: 0, over: false, choices: null, offers: [],
  });
  g.shop = { stands: C.R5_STORE, windows: 0, lamps: 3, vault: 0 };
  g.vault = [];
  startDay(g);
  return g;
}

export const pw = (g, key) => g.powers[key] || 0;

export function startDay(g) {
  g.offers = [];
  const n = C.R6_OFFERS + pw(g, 'stall');
  const extra = Math.max(0, g.deadline - (C.LEAGUES.length - 1));
  for (let i = 0; i < n; i++) {
    const r = newSeller(g);
    r.ask = Math.round(r.ask * C.R6_ASK_GROW ** extra);
    g.offers.push(r);
  }
}

export const buyPrice = (g, r) => Math.max(1, Math.round(r.ask * 0.85 ** pw(g, 'haggle')));
export const storeFull = (g) => g.stands.length >= C.R5_STORE;

export function buy(g, idx) {
  const r = g.offers[idx];
  if (!r || storeFull(g)) return null;
  const price = buyPrice(g, r);
  if (g.money < price) return null;
  g.money -= price;
  r.paid = price; r.lv = 0;
  r.plain = TYPES.find((t) => t.key === r.type).name;
  g.offers.splice(idx, 1);
  appraise(g, r);
  r.lucky = false;
  if (r.hidden < 4 && g.rng() < 0.15 * pw(g, 'luck')) { r.hidden += 1; r.lucky = true; }
  g.log.push({ t: 'buy', d: g.deadline, day: g.day, price, money: g.money });
  return r;
}

export function reveal(g, r) {
  finishReveal(g, r, 0, 'hand');
  r.base = r.price;
  r.lv = 0;
  g.stands.push(r);
  return r.tier;
}

export const sellPrice = (g, r) => Math.max(1, Math.round(r.base * C.R6_SELL[r.lv] * (1 + 0.2 * pw(g, 'eye'))));
export const cost = (g, r) => Math.max(1, Math.round(r.base * C.ENH_COST[r.lv] * C.R6_COST_MUL * 0.75 ** pw(g, 'coal')));
export const chance = (g, r) => Math.min(0.97, C.ENH_SUCCESS[r.lv] + 0.05 * pw(g, 'anvil'));
export const canPress = (g, r) => r.lv < C.ENH_MAX && g.money >= cost(g, r);
export const worth = (g) => g.money + g.stands.reduce((a, r) => a + sellPrice(g, r), 0);

export function press(g, r) {
  if (!canPress(g, r)) return null;
  const c = cost(g, r); const p = chance(g, r); const from = r.lv;
  g.money -= c; g.presses += 1;
  const roll = g.rng();
  let result; let bonus = false; let guarded = false; let refund = 0;
  if (roll < p) {
    r.lv += 1; result = 'success';
    if (r.lv < C.ENH_MAX && g.rng() < 0.1 * pw(g, 'bless')) { r.lv += 1; bonus = true; }
    g.best = Math.max(g.best, r.lv);
  } else if (from <= C.ENH_KEEP_UNTIL) result = 'keep';
  else if (from <= C.ENH_DROP_UNTIL) { r.lv -= 1; result = 'drop'; }
  else if (g.rng() < C.ENH_DESTROY) {
    if (g.guardLeft > 0) { g.guardLeft -= 1; r.lv -= 1; result = 'drop'; guarded = true; }
    else {
      result = 'destroy';
      refund = Math.round(sellPrice(g, r) * 0.25 * pw(g, 'scrap'));
      g.money += refund;
      g.stands.splice(g.stands.indexOf(r), 1);
    }
  } else { r.lv -= 1; result = 'drop'; }
  const near = result !== 'success' && roll - p < C.ENH_NEAR;
  g.log.push({ t: 'press', d: g.deadline, from, to: r.lv, result, p, money: g.money });
  return { result, from, to: result === 'destroy' ? null : r.lv, roll, p, near, cost: c, bonus, guarded, refund };
}

export function sell(g, r) {
  const i = g.stands.indexOf(r);
  if (i < 0) return 0;
  const v = sellPrice(g, r);
  g.stands.splice(i, 1);
  g.money += v;
  g.log.push({ t: 'sell', d: g.deadline, lv: r.lv, v, money: g.money });
  return v;
}

// 하루 마감. 기한 날이면 빚을 갚는다: { due: false, interest } | { due: true, paid, debt }
export function endDay(g) {
  const interest = Math.round(g.money * 0.05 * pw(g, 'interest'));
  g.money += interest;
  if (g.day < C.R6_DAYS) {
    g.day += 1; startDay(g);
    return { due: false, interest };
  }
  const debt = g.debt;
  if (g.money < debt) {
    g.over = true;
    g.log.push({ t: 'over', d: g.deadline, money: g.money, debt });
    return { due: true, paid: false, debt, interest };
  }
  g.money -= debt; g.cleared += 1;
  g.log.push({ t: 'paid', d: g.deadline, debt, money: g.money });
  if (g.cleared >= C.R6_WIN) { g.over = true; g.won = true; g.log.push({ t: 'won', money: g.money }); return { due: true, paid: true, won: true, debt, interest }; }
  g.choices = pickChoices(g);
  return { due: true, paid: true, debt, interest };
}

function pickChoices(g) {
  const pool = [...powerPool(g.meta)];
  const out = [];
  while (out.length < C.R6_CHOICES && pool.length) out.push(pool.splice(Math.floor(g.rng() * pool.length), 1)[0].key);
  return out;
}

// 힘을 고르면 다음 기한이 시작된다 (빚이 커지고 거리가 오른다)
export function choosePower(g, key) {
  if (!g.choices || !g.choices.includes(key)) return false;
  g.powers[key] = pw(g, key) + 1;
  g.choices = null;
  g.deadline += 1;
  g.league = Math.min(C.LEAGUES.length - 1, g.deadline);
  g.debt = debtAt(g.deadline);
  g.day = 1;
  g.guardLeft = pw(g, 'guard');
  g.log.push({ t: 'power', key, n: g.powers[key] });
  startDay(g);
  return true;
}

// 판이 끝난 뒤 영구 기록에 더한다
export function settle(meta, g) {
  return { total: (meta.total || 0) + g.cleared, best: Math.max(meta.best || 0, g.cleared), runs: (meta.runs || 0) + 1, wins: (meta.wins || 0) + (g.won ? 1 : 0) };
}
