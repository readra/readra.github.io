// 게임 규칙 (화면 없이). 모든 무작위는 넘겨받은 rng 로 한다 (테스트에서 고정).
import * as C from './config.js';
import { makeRelic, TRAITS } from './relics.js';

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
    used: new Set(), // 한 판 안에서 쓴 사연과 옛 주인 (같은 사연을 다시 쓰지 않는다)
  };
}

// 넷째 판: 가게를 물려받을 때 수집장에 유품 하나가 있다. 첫날부터 힘 하나를 쥐고 시작한다
// (README 넷째 판 비평가 점검 "앞 이틀이 그대로 지루하면", Claude 판단)
export function newGameWithHeirloom(seed = Date.now()) {
  const g = newGame(seed);
  const r = newSeller(g);
  r.paid = 0;
  r.hidden = C.START_HEIRLOOM_TIER;
  r.events = [];
  finishReveal(g, r, 0, 'start');
  g.vault.push(r);
  return g;
}

// 넷째 판: 수집장에 둔 유품의 힘만 켜진다. 같은 힘은 세기를 더한다
export function powerLv(g, key, kind = null) {
  return g.vault.reduce((a, r) => a + (r.power && r.power.key === key && (!kind || r.power.kind === kind) ? r.power.lv : 0), 0);
}

// 힘의 효과 크기 = min(cap, per × lv)
export function pw(g, key, kind = null) {
  const P = C.POWERS.find((x) => x.key === key);
  return Math.min(P.cap, P.per * powerLv(g, key, kind));
}

export function activePowers(g) {
  const m = new Map();
  for (const r of g.vault) {
    if (!r.power) continue;
    const id = r.power.key === 'luck' ? `luck:${r.power.kind}` : r.power.key;
    const cur = m.get(id) || { key: r.power.key, kind: r.power.kind, lv: 0 };
    cur.lv += r.power.lv;
    m.set(id, cur);
  }
  return [...m.values()];
}

export function rent(g, day = g.day) {
  const ups = C.UPGRADES.reduce((a, u) => a + g.bought[u.key] * u.rent, 0);
  const base = C.RENT_BASE + ups + C.RENT_PER_LEAGUE[g.league];
  const grow = 1 + C.RENT_GROWTH * (day - 1);
  return Math.round(base * grow * (1 - pw(g, 'rent')));
}

// 인덕이 깎아 준 세 (화면에 보이려고)
export function rentSaved(g, day = g.day) {
  const r = pw(g, 'rent');
  return r ? Math.round(rent(g, day) / (1 - r) * r) : 0;
}

export function startDay(g) {
  g.sellers = [];
  // 장부: 아침마다 수집장 값표 합의 lv%
  const il = pw(g, 'interest');
  g.interest = il ? Math.round(g.vault.reduce((a, r) => a + r.price, 0) * il) : 0;
  if (g.interest) { g.money += g.interest; g.log.push({ t: 'power', day: g.day, key: 'interest', v: g.interest }); }
  g.extraSellers = Math.ceil(pw(g, 'sellers'));
  const n = C.SELLERS_PER_DAY + g.extraSellers;
  for (let i = 0; i < n; i++) g.sellers.push(newSeller(g));
  return g.sellers;
}

export function newSeller(g) {
  const L = C.LEAGUES[g.league];
  const rl = pw(g, 'rumor');
  const w = C.HINT_WEIGHTS.map((x, i) => x + (i > 0 ? rl / 2 : 0));
  const hint = pickWeighted(w, g.rng);
  const relic = makeRelic(g.rng, hint, g.league, g.used);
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
  const roll = g.rng();
  const success = roll < offer.chance + pw(g, 'haggle');
  const byPower = success && roll >= offer.chance; // 말솜씨가 없었으면 실패했을 흥정
  g.log.push({ t: 'haggle', day: g.day, offer: offerKey, ask: relic.ask, price, success, hint: relic.hint });
  if (!success) return { ok: false, reason: 'left', price };
  g.money -= price;
  relic.paid = price;
  return { ok: true, price, byPower };
}

// 전승을 긁어 등급과 값표를 정한다 (사용자: 사고 나면 값이 고정된다). 셋째 판부터는 세 걸음이다:
// appraise(숨은 등급을 정함) → clue(반쯤 긁으면 단서) → finishReveal(끝까지) 또는 keepRusty(녹슨 채로)
export function appraise(g, relic) {
  const ll = pw(g, 'luck', relic.kind);
  const w = [...C.TIER_ODDS[relic.hint]];
  w[3] += ll * 0.7; w[4] += ll * 0.3;
  relic.events = [];
  relic.hidden = pickWeighted(w, g.rng);
  if (ll && relic.hidden >= 3) relic.events.push('luck');
  // 미련: 꽝이면 다시 긁는다
  const rr = pw(g, 'reroll');
  if (relic.hidden === 0 && rr && g.rng() < rr) {
    relic.hidden = pickWeighted(w, g.rng);
    relic.events.push('reroll');
    g.log.push({ t: 'power', day: g.day, key: 'reroll', tier: relic.hidden });
  }
  // 축복: 등급이 하나 오른다
  const pl = pw(g, 'promote');
  if (relic.hidden < 4 && pl && g.rng() < pl) {
    relic.hidden += 1;
    relic.events.push('promote');
    g.log.push({ t: 'power', day: g.day, key: 'promote', tier: relic.hidden });
  }
  return relic.hidden;
}

// 단서: 열에 일곱은 맞고, 나머지는 한 등급 어긋난다 (README "셋째 판 규칙" 2)
export function clue(g, relic) {
  let t = relic.hidden;
  if (g.rng() >= C.CLUE_TRUE) t = t === 0 ? 1 : t === 4 ? 3 : t + (g.rng() < 0.5 ? -1 : 1);
  relic.clue = t;
  return t;
}

// 단서 뒤 한 번에 벗기면 열에 넷은 한 등급 떨어진다
export function quickDrop(g) {
  return g.rng() < C.QUICK_DROP_CHANCE ? 1 : 0;
}

// 끝까지 벗긴다. drop: 흠집이나 한 번에 벗기기로 떨어지는 등급 수. 옛 주인의 성격이 드러난다
export function finishReveal(g, relic, drop = 0, how = 'hand') {
  const tier = Math.max(0, relic.hidden - drop);
  relic.tier = tier;
  relic.dropped = relic.hidden - tier;
  relic.rusty = false;
  relic.traitKnown = true;
  // 값이 쌓이는 단계 (화면의 연쇄 계산에 쓴다)
  let v = relic.ask * C.TIERS[tier].mul;
  const steps = [{ label: `바라던 값 × ${C.TIERS[tier].name}`, v }];
  const ap = pw(g, 'appraise');
  if (ap) { v *= 1 + ap; steps.push({ key: 'appraise', pct: ap, v }); }
  const co = pw(g, 'collector') * g.vault.length;
  if (co) { v *= 1 + co; steps.push({ key: 'collector', pct: co, v }); }
  relic.price = Math.max(1, Math.round(v));
  relic.priceSteps = steps;
  // 옛 주인의 힘: 종류는 고르게, 세기는 등급을 따른다
  relic.power = { key: C.POWERS[Math.floor(g.rng() * C.POWERS.length)].key, lv: C.POWER_LV[tier], kind: relic.kind };
  g.log.push({ t: 'reveal', power: relic.power.key, day: g.day, tier, hidden: relic.hidden, clue: relic.clue, how, drop: relic.dropped, paid: relic.paid, price: relic.price });
  return tier;
}

// 녹슨 채로 둔다. 등급도 성격도 모른 채 정해진 값으로 판다
export function keepRusty(g, relic) {
  relic.rusty = true;
  relic.tier = null;
  relic.traitKnown = false;
  relic.price = Math.max(1, Math.round(relic.ask * C.RUST_SELL_MUL));
  g.log.push({ t: 'rusty', day: g.day, hidden: relic.hidden, clue: relic.clue, paid: relic.paid, price: relic.price });
}

// 한 번에 정하기 (테스트와 예전 흐름용)
export function reveal(g, relic) {
  appraise(g, relic);
  return finishReveal(g, relic, 0, 'all');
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
  return g.windows.reduce((a, r) => a + (r.tier == null ? 0 : C.TIERS[r.tier].attract), 0);
}

export function buyerCount(g) {
  return C.BUYERS_BASE + C.BUYER_PER_ATTRACT * attraction(g) + C.BUYER_PER_LAMP * g.shop.lamps + Math.round(pw(g, 'showcase'));
}

// 장사 (셋째 판, 사용자 "내가 팔고 싶을때만 팔 수 있어야할 거 같은데"): 손님이 하나를 골라 값을 부르고, 가게 주인이 판다, 더 부른다, 거절한다
export function startTrade(g) {
  g.buyersLeft = buyerCount(g);
  g.earned = 0;
  g.log.push({ t: 'open', day: g.day, buyers: g.buyersLeft });
  return g.buyersLeft;
}

export function whereIs(g, relic) {
  for (const k of ['windows', 'stands']) { const i = g[k].indexOf(relic); if (i >= 0) return [k, i]; }
  return null;
}

// 다음 손님. 없으면 null. want 가 null 이면 둘러보다 나간다
export function nextBuyer(g) {
  if (!(g.buyersLeft > 0)) return null;
  g.buyersLeft -= 1;
  const trait = Math.floor(g.rng() * TRAITS.length);
  const T = TRAITS[trait];
  const buyer = { trait, desc: T.buyers[Math.floor(g.rng() * T.buyers.length)], look: Math.floor(g.rng() * 1e6), want: null, offer: 0, match: false };
  const pool = [...g.windows, ...g.stands];
  if (!pool.length) return buyer;
  const matches = pool.filter((r) => r.traitKnown && r.trait === trait);
  let want;
  if (matches.length && g.rng() < C.MATCH_PICK) want = matches[Math.floor(g.rng() * matches.length)];
  else {
    const fromWindow = g.windows.length && g.rng() < C.BUY_CHANCE_WINDOW * (g.windows.length / pool.length + 0.3);
    const choices = fromWindow ? g.windows : pool;
    want = choices[Math.floor(g.rng() * choices.length)];
  }
  buyer.want = want;
  buyer.match = !!want.traitKnown && want.trait === trait;
  const [lo, hi] = C.BUYER_OFFER;
  let v = want.price * (lo + (hi - lo) * g.rng());
  const steps = [{ label: '처음 부른 값', v }];
  if (buyer.match) { v *= C.MATCH_MUL; steps.push({ key: 'match', pct: C.MATCH_MUL - 1, v }); }
  const ge = pw(g, 'generous');
  if (ge) { v *= 1 + ge; steps.push({ key: 'generous', pct: ge, v }); }
  buyer.offer = Math.max(1, Math.round(v));
  buyer.offerSteps = steps;
  return buyer;
}

function sold(g, buyer, price, how) {
  const at = whereIs(g, buyer.want);
  if (at) g[at[0]].splice(at[1], 1);
  g.money += price;
  g.earned = (g.earned || 0) + price;
  g.log.push({ t: 'sell', day: g.day, how, price, tag: buyer.want.price, tier: buyer.want.tier, rusty: !!buyer.want.rusty, match: buyer.match, money: g.money });
  return price;
}

export function sellTo(g, buyer) { return sold(g, buyer, buyer.offer, 'offer'); }

export function counterPrice(buyer) { return Math.max(1, Math.round(buyer.offer * C.COUNTER_MUL)); }
export function counterChance(buyer) { return buyer.match ? C.COUNTER_CHANCE_MATCH : C.COUNTER_CHANCE; }

// 더 부른다: 받으면 그 값에 팔리고, 아니면 손님이 나간다
export function counter(g, buyer) {
  const price = counterPrice(buyer);
  if (g.rng() < counterChance(buyer)) return { ok: true, price: sold(g, buyer, price, 'counter') };
  g.log.push({ t: 'counter-fail', day: g.day, price, match: buyer.match });
  return { ok: false, price };
}

export function refuse(g, buyer) {
  g.log.push({ t: 'refuse', day: g.day, offer: buyer.offer, tag: buyer.want.price, match: buyer.match });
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
