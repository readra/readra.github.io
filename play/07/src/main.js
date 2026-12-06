// 여섯째 판 흐름 (README "여섯째 판 규칙"): 빚 기한 판
// 아침(매물) → 사기, 긁기, 모루(강화, 판매) → 하루 마감 → 사흘째 끝에 빚 갚기 → 힘 고르기 → 다음 기한. 못 갚으면 끝, 여덟을 넘기면 이김
// 다섯째 판까지의 흐름은 git 기록에 있다
import * as R from './run.js';
import * as C from './config.js';
import { Shop } from './scene.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel');
const shop = new Shop($('stage'));
const META_KEY = 'relic07-6-meta';
const loadMeta = () => { try { return JSON.parse(localStorage.getItem(META_KEY)) || { total: 0, best: 0, runs: 0, wins: 0 }; } catch { return { total: 0, best: 0, runs: 0, wins: 0 }; } };
let meta = loadMeta();
const seedArg = Number(new URLSearchParams(location.search).get('seed'));
let g = R.newRun(seedArg || Date.now(), meta);
let busy = false;

const gold = (n) => `${Math.round(n).toLocaleString('ko-KR')} G`;
const pct = (p) => `${Math.round(p * 100)}%`;
const tierName = (t) => C.TIERS[t].name;
const lvTag = (lv) => `<span class="lv lv${lv}">+${lv}</span>`;
const html = (s) => { panel.innerHTML = s; };
const powerDef = (k) => C.R6_POWERS.find((p) => p.key === k);
const daysLeft = () => C.R6_DAYS - g.day + 1;

function renderPowers(flash = null) {
  $('powers').innerHTML = Object.entries(g.powers).map(([k, n]) => `<div class="pw${flash === k ? ' flash' : ''}"><b>${powerDef(k).name}</b> · ${powerDef(k).desc(n)}${k === 'guard' ? ` (남은 ${g.guardLeft})` : ''}</div>`).join('');
}

function hud() {
  $('day').textContent = `기한 ${g.deadline + 1}/${C.R6_WIN} · ${g.day}일째`;
  $('league').textContent = C.LEAGUES[g.league].name;
  $('rent').innerHTML = `빚 <b class="debt">${gold(g.debt)}</b> · ${daysLeft() === 1 ? '오늘 마감' : `${daysLeft()}일 남음`}`;
  $('money').textContent = gold(g.money);
  renderPowers();
}

function save() {
  try { localStorage.setItem('relic07-6-log', JSON.stringify({ seed: g.seed, log: g.log })); } catch {}
}

function floater(text, cls = '', dy = 0) {
  const at = shop.inspectObj ? shop.toScreen(shop.inspectObj.position) : { x: innerWidth / 2, y: innerHeight * 0.35 };
  const d = document.createElement('div');
  d.className = `floater ${cls}`;
  d.innerHTML = text;
  d.style.left = `${at.x}px`; d.style.top = `${at.y - 30 + dy}px`;
  $('floaters').appendChild(d);
  setTimeout(() => d.remove(), 1800);
}

function banner(title, sub, cls = 't3', ms = 1800) {
  const b = $('banner');
  b.className = cls;
  b.innerHTML = `${title}${sub ? `<small>${sub}</small>` : ''}`;
  b.hidden = false;
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  setTimeout(() => { b.hidden = true; }, ms);
}

// 빚 막대: 가진 골드(진한 칸)와 창고를 다 팔면(옅은 칸)이 빚에 얼마나 닿았나
function debtBar() {
  const worth = R.worth(g);
  const m = Math.min(1, g.money / g.debt); const w = Math.min(1, worth / g.debt);
  const ok = g.money >= g.debt;
  return `<div class="debtbar${ok ? ' ok' : ''}"><div class="dw" style="width:${w * 100}%"></div><div class="dm" style="width:${m * 100}%"></div>
    <span>빚 ${gold(g.debt)} · 가진 골드 ${gold(g.money)}${g.stands.length ? ` · 창고를 다 팔면 ${gold(worth)}` : ''} · ${daysLeft() === 1 ? '<b>오늘 마감</b>' : `${daysLeft()}일 남음`}</span></div>`;
}

function failText(r) {
  const lv = r.lv;
  if (lv <= C.ENH_KEEP_UNTIL) return '실패해도 그대로';
  if (lv <= C.ENH_DROP_UNTIL) return `실패하면 +${lv - 1}로 하락`;
  return `실패하면 하락, <b class="bad">${pct(C.ENH_DESTROY)}는 파괴</b>${g.guardLeft ? ` (수호 부적 ${g.guardLeft}번 남음)` : ''}`;
}

// 가게: 빚 막대, 매물, 창고, 하루 마감
function market() {
  shop.clearInspect();
  shop.home();
  shop.syncDisplay(g);
  hud();
  const full = R.storeFull(g);
  const offers = g.offers.map((o, i) => { const p = R.buyPrice(g, o); return `<button class="offer" data-i="${i}" ${p > g.money || full ? 'disabled' : ''}>${o.name}<span class="sub">매입가 <b>${gold(p)}</b></span></button>`; }).join('');
  const store = g.stands.map((r, i) => `<div class="store-item">${lvTag(r.lv)} <span class="t${r.tier}">${tierName(r.tier)}</span> ${r.plain}<small>판매가 ${gold(R.sellPrice(g, r))}</small>
    <span class="btns"><button class="primary" data-f="${i}">강화</button><button data-s="${i}">판매</button></span></div>`).join('');
  const last = g.day === C.R6_DAYS;
  html(`${debtBar()}
    <div class="muted">오늘의 매물${offers ? '' : ' (다 샀다)'} ${full ? '<b class="bad">· 창고가 찼다</b>' : ''}</div>
    <div class="row">${offers}</div>
    ${store ? `<div class="store">${store}</div>` : ''}
    <div class="row"><button class="${last ? 'primary big' : 'ghost'}" id="endday">${last ? `하루 마감 · 빚 ${gold(g.debt)} 갚기` : '하루 마감'}<span class="sub">${last ? (g.money >= g.debt ? '갚을 골드가 있다' : `골드 ${gold(g.debt - g.money)} 모자람`) : '내일 아침 새 매물이 들어온다'}</span></button></div>`);
  panel.querySelectorAll('.offer').forEach((b) => b.onclick = () => doBuy(Number(b.dataset.i)));
  panel.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => forge(g.stands[Number(b.dataset.f)]));
  panel.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => doSell(g.stands[Number(b.dataset.s)], false));
  $('endday').onclick = () => endDay();
}

function doBuy(i) {
  if (busy) return;
  const r = R.buy(g, i);
  if (!r) return;
  sfx.coin(2); sfx.door(); hud(); save();
  shop.inspect(r, false);
  shop.stopSpin();
  html(`<h2>${r.name}</h2><div class="story">"${r.story}"</div><div class="muted">${matchMedia('(pointer: coarse)').matches ? '손가락으로' : '마우스로'} 문질러 녹을 벗기자. <span id="prog"></span></div>
    <div class="row"><button id="quick">한 번에 벗기기</button></div>`);
  setTimeout(() => {
    shop.setInspectRevealed({ ...r, tier: r.hidden });
    shop.stopSpin();
    const sc = shop.beginScratch({
      onProgress: (c) => { const el = $('prog'); if (el) el.textContent = `${Math.round(c * 100)}%`; },
      onStroke: (k, v) => { if (k === 'start') sfx.scratchStart(); else if (k === 'stop') sfx.scratchLevel(0); else sfx.scratchLevel(v); },
      onDone: () => { sfx.scratchStop(); revealed(r); },
    });
    $('quick').onclick = () => sc.finish();
    window.__scratch = sc;
  }, 650);
}

function revealed(r) {
  R.reveal(g, r);
  save(); hud();
  const t = r.tier;
  sfx.reveal(t);
  banner(tierName(t), `판매가 ${gold(R.sellPrice(g, r))}`, `t${t}`, t >= 3 ? 2400 : 1500);
  if (r.lucky) { setTimeout(() => { floater('행운의 손! 등급 +1', 'pw'); renderPowers('luck'); }, 300); }
  if (t >= 3) { shop.shake(t === 4 ? 1.6 : 1); shop.punch(t); }
  shop.syncDisplay(g);
  const o = shop.objFor(r); if (o) o.visible = false;
  setTimeout(() => forge(r, true), t >= 3 ? 1400 : 800);
}

// 모루
function forge(r, keep = false) {
  if (!keep || !shop.inspectObj) shop.inspect(r, true);
  shop.inspectObj.userData.spin = true;
  shop.levelFx(r.lv);
  const o = shop.objFor(r); if (o) o.visible = false;
  hud();
  const lv = r.lv;
  const max = lv >= C.ENH_MAX;
  const p = max ? 0 : R.chance(g, r);
  const anvil = R.pw(g, 'anvil');
  const next = max ? 0 : Math.round(r.base * C.R6_SELL[lv + 1] * (1 + 0.2 * R.pw(g, 'eye')));
  html(`${debtBar()}
    <div class="title-row">${lvTag(lv).replace('class="lv', 'class="lv big')}<div><div class="name"><span class="t${r.tier}">${tierName(r.tier)}</span> ${lv ? r.plain : r.name}</div><div class="muted">매입가 ${gold(r.paid)}</div></div>
      <div class="sellbox">판매가<b>${gold(R.sellPrice(g, r))}</b></div></div>
    ${max ? '<div class="muted">끝까지 강화했다!</div>' : `
    <div class="gauge"><div class="zone" style="width:${p * 100}%"></div><div class="needle" id="needle"></div><span class="glabel">성공 확률 ${pct(p)}${anvil ? ` (모루 +${5 * anvil}%p)` : ''}</span></div>
    <div class="muted">${failText(r)} · 성공하면 판매가 ${gold(next)}</div>`}
    <div class="row">
      ${max ? '' : `<button class="primary big" id="press" ${R.canPress(g, r) ? '' : 'disabled'}>강화<span class="sub">강화 비용 ${gold(R.cost(g, r))}</span></button>`}
      <button id="sell" class="${max ? 'primary big' : ''}">판매<span class="sub">${gold(R.sellPrice(g, r))} 받기</span></button>
      <button class="ghost" id="back">창고에 두기</button>
    </div>
    ${!max && !R.canPress(g, r) ? '<div class="muted bad">골드가 모자라다. 다른 유품을 팔아 마련하자.</div>' : ''}`);
  if (!max) $('press').onclick = () => doPress(r);
  $('sell').onclick = () => doSell(r, true);
  $('back').onclick = () => { if (!busy) { sfx.step(); market(); } };
}

function doPress(r) {
  if (busy || !R.canPress(g, r)) return;
  busy = true;
  panel.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  const lv = r.lv;
  const res = R.press(g, r);
  hud(); save();
  const needle = $('needle');
  const dur = 650 + lv * 90;
  const sweeps = 2 + Math.floor(lv / 3);
  const start = performance.now();
  sfx.heartbeat(lv >= 6 ? 3 : 2);
  shop.hammer(0.6);
  setTimeout(() => shop.hammer(0.9), dur * 0.5);
  let lastTick = -1;
  const anim = (now) => {
    const k = Math.min(1, (now - start) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    needle.style.left = `${(k < 1 ? (e * (sweeps + res.roll)) % 1 : res.roll) * 100}%`;
    const tick = Math.floor(e * (sweeps + res.roll) * 6);
    if (tick !== lastTick) { lastTick = tick; if (k < 0.97) sfx.tick(Math.min(10, lv)); }
    if (k < 1) requestAnimationFrame(anim);
  };
  requestAnimationFrame(anim);
  setTimeout(() => { needle.style.left = `${res.roll * 100}%`; land(r, res); }, dur + 120);
}

function land(r, res) {
  if (res.result === 'success') {
    sfx.reveal(Math.min(4, Math.floor(res.to / 2.5)));
    if (res.to >= 7) setTimeout(() => sfx.coin(6), 250);
    shop.levelFx(res.to);
    shop.enhanceSuccess(res.to);
    floater(`+${res.to} 성공!`, `ok lv${res.to}`);
    if (res.bonus) setTimeout(() => { floater('대장장이의 축복! 한 단계 더', 'pw', 50); renderPowers('bless'); }, 450);
  } else if (res.result === 'destroy') {
    sfx.fail(); setTimeout(() => sfx.fail(), 180);
    shop.enhanceDestroy();
    floater('파괴', 'bad big');
    if (res.refund) setTimeout(() => floater(`고철상 연줄 +${gold(res.refund)}`, 'pw', 50), 500);
    else if (res.near) setTimeout(() => floater('아깝다...', 'near'), 500);
  } else {
    sfx.fail();
    shop.enhanceFail(res.result === 'drop');
    if (res.result === 'drop') shop.levelFx(res.to);
    if (res.guarded) { floater('수호 부적이 파괴를 막았다!', 'pw'); renderPowers('guard'); }
    else floater(res.result === 'drop' ? `실패 · +${res.from} → +${res.to}` : '실패', 'bad');
    if (res.near && !res.guarded) setTimeout(() => floater('아깝다!', 'near'), 350);
  }
  hud(); save();
  const destroyed = res.result === 'destroy';
  setTimeout(() => { busy = false; if (destroyed) market(); else forge(r, true); }, destroyed ? 1600 : 700);
}

function doSell(r, atForge) {
  if (busy) return;
  const lv = r.lv;
  const v = R.sell(g, r);
  if (!v) return;
  sfx.coin(lv >= 7 ? 6 : 3);
  if (lv >= 7) sfx.reveal(3);
  floater(`+${gold(v)}`, 'gold');
  hud(); save();
  if (atForge) { busy = true; setTimeout(() => { busy = false; market(); }, 700); } else market();
}

// 하루 마감. 마지막 날 골드가 모자라면 한 번 더 묻는다
function endDay() {
  if (busy) return;
  if (g.day === C.R6_DAYS && g.money < g.debt) {
    html(`${debtBar()}<h2 class="bad">이대로 마감하면 가게를 빼앗긴다</h2>
      <div class="muted">골드 ${gold(g.debt - g.money)}가 모자란다.${g.stands.length ? ' 창고의 유품을 팔면 마련할 수 있을지도 모른다.' : ''}</div>
      <div class="row"><button class="primary" id="back">돌아가기</button><button class="ghost" id="go">그래도 마감</button></div>`);
    $('back').onclick = market;
    $('go').onclick = () => finishDay();
    return;
  }
  finishDay();
}

function finishDay() {
  const res = R.endDay(g);
  save();
  if (res.interest) { floater(`이자 +${gold(res.interest)}`, 'gold'); renderPowers('interest'); }
  if (!res.due) { sfx.door(); banner(`${g.day}일째 아침`, `빚 ${gold(g.debt)}까지 ${daysLeft()}일`, 't1', 1300); return market(); }
  if (!res.paid) return gameOver();
  sfx.coin(6); sfx.reveal(3); shop.shake(0.6);
  if (res.won) return victory();
  banner('빚을 갚았다!', `${gold(res.debt)}`, 't3', 1800);
  choosePower();
}

function choosePower() {
  hud();
  const nextDebt = R.debtAt(g.deadline + 1);
  const opts = g.choices.map((k) => { const P = powerDef(k); const n = R.pw(g, k); return `<button class="power-opt" data-k="${k}"><b>${P.name}</b>${n ? `<span class="sub">지금 ${P.desc(n)}</span>` : ''}<span class="sub">→ ${P.desc(n + 1)}</span></button>`; }).join('');
  html(`<h2>기한 ${g.cleared}/${C.R6_WIN}을 넘겼다</h2>
    <div class="muted">다음 빚은 <b class="debt">${gold(nextDebt)}</b>, 사흘 안에. 가게 힘을 하나 고른다.</div>
    <div class="row">${opts}</div>`);
  panel.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => {
    R.choosePower(g, b.dataset.k);
    save(); sfx.reveal(2);
    renderPowers(b.dataset.k);
    banner(`기한 ${g.deadline + 1}`, `빚 ${gold(g.debt)} · ${C.LEAGUES[g.league].name}`, 't2', 1800);
    market();
  });
}

function settleRun() {
  const before = meta;
  meta = R.settle(meta, g);
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch {}
  const opened = C.R6_POWERS.filter((p) => p.unlock && before.total < p.unlock && meta.total >= p.unlock);
  const startUp = R.startMoney(meta) - R.startMoney(before);
  return [
    ...opened.map((p) => `새 힘이 열렸다: <b>${p.name}</b> (${p.desc(1)})`),
    startUp > 0 ? `다음 판 시작 골드 +${gold(startUp)} (${gold(R.startMoney(meta))})` : '',
  ].filter(Boolean);
}

function endScreen(title, cls) {
  const unlocks = settleRun();
  shop.clearInspect(); shop.home();
  const nextLock = C.R6_POWERS.filter((p) => p.unlock && meta.total < p.unlock).sort((a, b) => a.unlock - b.unlock)[0];
  html(`<h2 class="${cls}">${title}</h2>
    <div class="muted">넘긴 기한 ${g.cleared}/${C.R6_WIN} · 최고 강화 +${g.best} · 강화 ${g.presses}번</div>
    <div class="muted">지금까지 넘긴 기한 ${meta.total} · 최고 기록 ${meta.best}${meta.wins ? ` · 이긴 판 ${meta.wins}` : ''}</div>
    ${unlocks.map((u) => `<div class="power">${u}</div>`).join('')}
    ${nextLock ? `<div class="muted">다음 해금: 넘긴 기한 합 ${nextLock.unlock}에 <b>${nextLock.name}</b></div>` : ''}
    <div class="row" style="margin-top:10px"><button class="primary big" id="again">한 판 더</button></div>`);
  $('again').onclick = () => { g = R.newRun(Date.now(), meta); shop.syncDisplay(g); hud(); banner('기한 1', `빚 ${gold(g.debt)}`, 't2', 1500); market(); };
}

function gameOver() { sfx.fail(); setTimeout(() => sfx.fail(), 200); shop.shake(1.5); endScreen('빚을 못 갚았다. 가게를 빼앗겼다', 'bad'); }
function victory() { sfx.reveal(4); shop.punch(4); endScreen(`기한 ${C.R6_WIN}을 모두 넘겼다! 가게를 지켰다`, 't4'); }

html(`<div class="title">Beneath the Rust</div><div class="title-sub">시험판 · 여섯째 판</div>
  <div class="story">"빚을 안고 가게를 열었다. 녹 아래에 무엇이 있는지는 닦아 봐야 안다."</div>
  <div class="muted">녹슨 유품을 사서 문질러 등급을 밝히고, 모루에서 강화해 판다. 사흘마다 빚을 갚아야 하고, 갚을 때마다 빚이 커진다. 못 갚으면 가게를 빼앗긴다. 기한 ${C.R6_WIN}을 넘기면 이긴다. 소리를 켜고 하자.</div>
  ${meta.runs ? `<div class="muted">지금까지 ${meta.runs}판 · 최고 기록 기한 ${meta.best} · 넘긴 기한 합 ${meta.total}</div>` : ''}
  <div class="row" style="margin-top:12px"><button class="primary" id="start">가게 문을 연다</button></div>`);
$('start').onclick = () => { sfx.unlock(); banner('기한 1', `빚 ${gold(g.debt)} · 사흘 안에`, 't2', 1600); market(); };
hud();
shop.setShop(g.shop);
setTimeout(() => $('loading').classList.add('done'), 400);
window.__game = () => g;
window.__shop = shop;
window.__step = (n, dt) => shop.step(n, dt);
