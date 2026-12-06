// 다섯째 판 흐름 (README "다섯째 판 규칙"): 가게(매입 셋, 창고) → 사면 긁기 → 모루(강화, 판매) → 가게
// 넷째 판까지의 흐름(유족, 흥정, 손님, 저녁)은 git 기록에 있다
import * as R from './rules.js';
import * as F from './forge.js';
import * as C from './config.js';
import { Shop } from './scene.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel');
const shop = new Shop($('stage'));
let g = F.newGame5(Number(new URLSearchParams(location.search).get('seed')) || Date.now());
let busy = false;

const gold = (n) => `${Math.round(n).toLocaleString('ko-KR')} G`;
const pct = (p) => `${Math.round(p * 100)}%`;
const tierName = (t) => C.TIERS[t].name;
const lvTag = (lv) => `<span class="lv lv${lv}">+${lv}</span>`;
const html = (s) => { panel.innerHTML = s; };

function hud() {
  $('day').textContent = `최고 +${g.best}`;
  $('league').textContent = C.LEAGUES[g.league].name;
  $('rent').textContent = `창고 ${g.stands.length}/${C.R5_STORE}`;
  $('money').textContent = gold(g.money);
}

function save() {
  try { localStorage.setItem('relic07-5-log', JSON.stringify({ seed: g.seed, log: g.log })); } catch {}
}

function floater(text, cls = '') {
  const at = shop.inspectObj ? shop.toScreen(shop.inspectObj.position) : { x: innerWidth / 2, y: innerHeight * 0.35 };
  const d = document.createElement('div');
  d.className = `floater ${cls}`;
  d.innerHTML = text;
  d.style.left = `${at.x}px`; d.style.top = `${at.y - 30}px`;
  $('floaters').appendChild(d);
  setTimeout(() => d.remove(), 1800);
}

function banner(tier, price) {
  const b = $('banner');
  b.className = `t${tier}`;
  b.innerHTML = `${tierName(tier)}<small>판매가 ${gold(price)}</small>`;
  b.hidden = false;
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  setTimeout(() => { b.hidden = true; }, tier >= 3 ? 2400 : 1500);
}

function failText(lv) {
  if (lv <= C.ENH_KEEP_UNTIL) return '실패해도 그대로';
  if (lv <= C.ENH_DROP_UNTIL) return `실패하면 +${lv - 1}로 하락`;
  return `실패하면 하락, <b class="bad">${pct(C.ENH_DESTROY)}는 파괴</b>`;
}

// 가게: 매입 셋과 창고
function market() {
  shop.clearInspect();
  shop.home();
  shop.syncDisplay(g);
  hud();
  if (F.broke(g)) return showBroke();
  const full = F.storeFull(g);
  const offers = g.offers.map((o, i) => `<button class="offer" data-i="${i}" ${o.ask > g.money || full ? 'disabled' : ''}>${o.name}<span class="sub">매입가 <b>${gold(o.ask)}</b></span></button>`).join('');
  const store = g.stands.map((r, i) => `<div class="store-item">${lvTag(r.lv)} <span class="t${r.tier}">${tierName(r.tier)}</span> ${r.plain}<small>판매가 ${gold(F.sellPrice(r))}</small>
    <span class="btns"><button class="primary" data-f="${i}">강화</button><button data-s="${i}">판매</button></span></div>`).join('');
  const next = F.nextLeague(g);
  html(`<div class="muted">녹슨 유품을 사서 문질러 등급을 밝힌다. ${full ? '<b class="bad">창고가 찼다. 팔아야 더 살 수 있다.</b>' : ''}</div>
    <div class="row">${offers}</div>
    ${store ? `<div class="sep"></div><div class="store">${store}</div>` : ''}
    ${next ? `<div class="row"><button class="ghost" id="league" ${g.money < next.open ? 'disabled' : ''}>${next.name}로 옮기기<span class="sub">${gold(next.open)} · 더 비싼 유품이 나온다</span></button></div>` : ''}`);
  panel.querySelectorAll('.offer').forEach((b) => b.onclick = () => doBuy(Number(b.dataset.i)));
  panel.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => forge(g.stands[Number(b.dataset.f)]));
  panel.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => { const r = g.stands[Number(b.dataset.s)]; doSell(r, false); });
  const lg = $('league');
  if (lg) lg.onclick = () => { if (F.moveLeague(g)) { sfx.reveal(2); save(); market(); } };
}

function doBuy(i) {
  if (busy) return;
  const r = F.buy(g, i);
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
  F.reveal(g, r);
  save(); hud();
  const t = r.tier;
  sfx.reveal(t);
  banner(t, r.base);
  if (t >= 3) { shop.shake(t === 4 ? 1.6 : 1); shop.punch(t); }
  shop.syncDisplay(g);
  const o = shop.objFor(r); if (o) o.visible = false;
  setTimeout(() => forge(r, true), t >= 3 ? 1400 : 800);
}

// 모루: 고른 유품을 강화하거나 판다
function forge(r, fromReveal = false) {
  if (!fromReveal || !shop.inspectObj) shop.inspect(r, true);
  shop.inspectObj.userData.spin = true;
  shop.levelFx(r.lv);
  const o = shop.objFor(r); if (o) o.visible = false;
  hud();
  const lv = r.lv;
  const max = lv >= C.ENH_MAX;
  const p = max ? 0 : F.chance(r);
  html(`<div class="title-row">${lvTag(lv).replace('class="lv', 'class="lv big')}<div><div class="name"><span class="t${r.tier}">${tierName(r.tier)}</span> ${lv ? r.plain : r.name}</div><div class="muted">매입가 ${gold(r.paid)}</div></div>
      <div class="sellbox">판매가<b>${gold(F.sellPrice(r))}</b></div></div>
    ${max ? '<div class="muted">끝까지 강화했다!</div>' : `
    <div class="gauge"><div class="zone" style="width:${p * 100}%"></div><div class="needle" id="needle"></div><span class="glabel">성공 확률 ${pct(p)}</span></div>
    <div class="muted">${failText(lv)} · 성공하면 판매가 ${gold(r.base * C.ENH_SELL[lv + 1])}</div>`}
    <div class="row">
      ${max ? '' : `<button class="primary big" id="press" ${F.canPress(g, r) ? '' : 'disabled'}>강화<span class="sub">강화 비용 ${gold(F.cost(r))}</span></button>`}
      <button id="sell" class="${max ? 'primary big' : ''}">판매<span class="sub">${gold(F.sellPrice(r))} 받기</span></button>
      <button class="ghost" id="back">창고에 두기</button>
    </div>
    ${!max && !F.canPress(g, r) ? '<div class="muted bad">골드가 모자라다. 다른 유품을 팔아 마련하자.</div>' : ''}`);
  if (!max) $('press').onclick = () => doPress(r);
  $('sell').onclick = () => doSell(r, true);
  $('back').onclick = () => { if (!busy) { sfx.step(); market(); } };
}

// 누른다: 바늘이 훑다가 느려지며 멈춘다. 멈춘 자리가 결과다
function doPress(r) {
  if (busy || !F.canPress(g, r)) return;
  busy = true;
  panel.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  const lv = r.lv;
  const res = F.press(g, r);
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
  // 결과는 그림 틀과 따로 시계로 낸다 (탭이 가려져도 결과가 나온다)
  setTimeout(() => { needle.style.left = `${res.roll * 100}%`; land(r, res); }, dur + 120);
}

function land(r, res) {
  if (res.result === 'success') {
    sfx.reveal(Math.min(4, Math.floor(res.to / 2.5)));
    if (res.to >= 7) setTimeout(() => sfx.coin(6), 250);
    shop.levelFx(res.to);
    shop.enhanceSuccess(res.to);
    floater(`+${res.to} 성공!`, `ok lv${res.to}`);
  } else if (res.result === 'destroy') {
    sfx.fail(); setTimeout(() => sfx.fail(), 180);
    shop.enhanceDestroy();
    floater('파괴', 'bad big');
    if (res.near) setTimeout(() => floater('아깝다...', 'near'), 500);
  } else {
    sfx.fail();
    shop.enhanceFail(res.result === 'drop');
    if (res.result === 'drop') shop.levelFx(res.to);
    floater(res.result === 'drop' ? `실패 · +${res.from} → +${res.to}` : '실패', 'bad');
    if (res.near) setTimeout(() => floater('아깝다!', 'near'), 350);
  }
  hud(); save();
  const destroyed = res.result === 'destroy';
  setTimeout(() => { busy = false; if (destroyed) market(); else forge(r, true); }, destroyed ? 1600 : 700);
}

function doSell(r, atForge) {
  if (busy) return;
  const lv = r.lv;
  const v = F.sell(g, r);
  if (!v) return;
  sfx.coin(lv >= 7 ? 6 : 3);
  if (lv >= 7) sfx.reveal(3);
  floater(`+${gold(v)}`, 'gold');
  hud(); save();
  if (atForge) { busy = true; setTimeout(() => { busy = false; market(); }, 700); } else market();
}

function showBroke() {
  html(`<h2>골드가 바닥났다</h2><div class="muted">창고도 비었다. 최고 +${g.best} · 강화 ${g.presses}번</div>
    <div class="row"><button class="primary" id="again">처음부터</button></div>`);
  $('again').onclick = () => { g.log.push({ t: 'again' }); save(); g = F.newGame5(Date.now()); market(); };
}

html(`<div class="title">Beneath the Rust</div><div class="title-sub">시험판 · 다섯째 판</div>
  <div class="story">"녹 아래에 무엇이 있는지는 닦아 봐야 안다. 얼마나 빛나게 할지는 네 손에 달렸다."</div>
  <div class="muted">녹슨 유품을 사서 문질러 등급을 밝히고, 모루에서 강화해 판매가를 올린다. 높은 단계에서 실패하면 깨질 수 있다. 언제 팔지는 네가 정한다. 소리를 켜고 하자.</div>
  <div class="row" style="margin-top:12px"><button class="primary" id="start">가게 문을 연다</button></div>`);
$('start').onclick = () => { sfx.unlock(); market(); };
hud();
shop.setShop(g.shop);
setTimeout(() => $('loading').classList.add('done'), 400);
window.__game = () => g;
window.__shop = shop;
window.__step = (n, dt) => shop.step(n, dt);
