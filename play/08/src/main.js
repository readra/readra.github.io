// 흐름: 매입(셋 중 하나) → 강화를 누르거나 판매 → 다시 매입. 돈이 바닥나면 끝
import * as R from './rules.js';
import * as C from './config.js';
import { Forge } from './scene.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel');
const forge = new Forge($('stage'));
let g = R.newGame(Number(new URLSearchParams(location.search).get('seed')) || Date.now());
let busy = false;

const gold = (n) => `${Math.round(n).toLocaleString('ko-KR')} G`;
const pct = (p) => `${Math.round(p * 100)}%`;
const lookTier = (lv) => C.LOOK_TIER[lv];

function hud() {
  $('money').textContent = gold(g.money);
  $('best').textContent = `최고 +${g.best}`;
  $('presses').textContent = `강화 ${g.presses}번`;
}

function save() {
  try { localStorage.setItem('enhance08-log', JSON.stringify({ seed: g.seed, log: g.log })); } catch {}
}

function pop(text, cls = '') {
  const d = document.createElement('div');
  d.className = `pop ${cls}`;
  d.innerHTML = text;
  const at = forge.toScreen();
  d.style.left = `${at.x}px`; d.style.top = `${at.y - 40}px`;
  $('pops').appendChild(d);
  setTimeout(() => d.remove(), 1800);
}

function failText(lv) {
  if (lv <= C.KEEP_UNTIL) return '실패해도 그대로';
  if (lv <= C.DROP_UNTIL) return `실패하면 +${lv - 1}로 하락`;
  return `실패하면 하락, <b class="bad">${pct(C.DESTROY_CHANCE)}는 파괴</b>`;
}

// 매입: 셋 중 하나를 고른다
function showShop() {
  forge.setItem(null);
  if (R.broke(g)) return showBroke();
  const offers = g.offers.map((o, i) => `<button class="offer" data-i="${i}" ${o.buy > g.money ? 'disabled' : ''}>${o.name}<span class="sub">매입가 <b>${gold(o.buy)}</b> · +10 판매가 ${gold(o.buy * C.SELL_MUL[10])}</span></button>`).join('');
  panel.innerHTML = `<h2>무엇을 강화할까</h2><div class="muted">녹슨 유품을 사서 강화한다. 단계가 오를수록 판매가가 크게 뛴다. 높은 단계에서 실패하면 깨질 수 있다.</div><div class="row">${offers}</div>`;
  panel.querySelectorAll('.offer').forEach((b) => b.onclick = () => {
    if (!R.buy(g, Number(b.dataset.i))) return;
    sfx.coin(2); hud(); save();
    forge.setItem(g.item, lookTier(0));
    forge.hammer(0.6);
    showItem();
  });
}

function showItem() {
  const it = g.item;
  if (!it) return showShop();
  const lv = it.level;
  const max = lv >= C.MAX_LEVEL;
  const p = max ? 0 : R.chance(it);
  panel.innerHTML = `
    <div class="title-row"><h2 class="lv lv${Math.min(10, lv)}">+${lv}</h2><div><div class="name">${lv > 0 ? it.base : it.name}</div><div class="muted">매입가 ${gold(it.buy)}</div></div>
      <div class="sellbox">판매가<b>${gold(R.sellPrice(it))}</b></div></div>
    ${max ? '<div class="muted">끝까지 강화했다!</div>' : `
    <div class="gauge"><div class="zone" style="width:${p * 100}%"></div><div class="needle" id="needle"></div><span class="glabel">성공 확률 ${pct(p)}</span></div>
    <div class="muted">${failText(lv)} · 다음 판매가 ${gold(it.buy * C.SELL_MUL[lv + 1])}</div>`}
    <div class="row">
      ${max ? '' : `<button class="primary big" id="press" ${R.canPress(g) ? '' : 'disabled'}>강화<span class="sub">강화 비용 ${gold(R.cost(it))}</span></button>`}
      <button id="sell" class="${max ? 'primary big' : ''}">판매<span class="sub">${gold(R.sellPrice(it))} 받기</span></button>
    </div>`;
  if (!max) $('press').onclick = doPress;
  $('sell').onclick = doSell;
}

// 누른다: 바늘이 돌다 멈추는 동안 망치질과 심장 소리. 멈춘 자리가 결과다
function doPress() {
  if (busy || !R.canPress(g)) return;
  busy = true;
  panel.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  const lv = g.item.level;
  const r = R.press(g);
  hud(); save();
  const needle = $('needle');
  const dur = 650 + lv * 90; // 높은 단계일수록 길게 끈다
  const start = performance.now();
  const sweeps = 2 + Math.floor(lv / 3);
  sfx.heartbeat(lv >= 6 ? 3 : 2);
  let lastTick = -1;
  const anim = (now) => {
    const k = Math.min(1, (now - start) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    // 앞쪽은 막대를 여러 번 훑고, 끝에서 멈출 자리로 느려진다
    const x = k < 1 ? ((e * (sweeps + r.roll)) % 1) : r.roll;
    needle.style.left = `${x * 100}%`;
    const tick = Math.floor(e * (sweeps + r.roll) * 6);
    if (tick !== lastTick) { lastTick = tick; if (k < 0.97) sfx.tick(Math.min(10, lv)); }
    if (k < 1) requestAnimationFrame(anim);
  };
  // 결과는 그림 틀과 따로 시계로 낸다 (탭이 가려져 그림이 멈춰도 결과는 나온다)
  setTimeout(() => { needle.style.left = `${r.roll * 100}%`; land(r); }, dur + 120);
  forge.hammer(0.7);
  setTimeout(() => forge.hammer(0.9), dur * 0.45);
  requestAnimationFrame(anim);
}

function land(r) {
  const it = g.item;
  if (r.result === 'success') {
    sfx.reveal(Math.min(4, lookTier(r.to)));
    if (r.to >= 7) setTimeout(() => sfx.coin(6), 250);
    forge.success(r.to, lookTier(r.to), it);
    pop(`+${r.to} 성공!`, `ok lv${r.to}`);
  } else if (r.result === 'destroy') {
    sfx.fail(); setTimeout(() => sfx.fail(), 180);
    forge.destroy();
    pop('파괴', 'bad big');
    if (r.near) setTimeout(() => pop('아깝다...', 'near'), 500);
  } else {
    sfx.fail();
    forge.fail(r.result === 'drop');
    if (r.result === 'drop') forge.setItem(it, lookTier(it.level));
    pop(r.result === 'drop' ? `실패 · +${r.from} → +${r.to}` : '실패', 'bad');
    if (r.near) setTimeout(() => pop('아깝다!', 'near'), 350);
  }
  hud();
  setTimeout(() => { busy = false; if (r.result === 'destroy') showShop(); else showItem(); }, r.result === 'destroy' ? 1500 : 700);
}

function doSell() {
  if (busy) return;
  const lv = g.item.level;
  const v = R.sell(g);
  sfx.coin(lv >= 7 ? 6 : 3);
  if (lv >= 7) sfx.reveal(3);
  pop(`+${gold(v)}`, 'gold');
  hud(); save();
  setTimeout(showShop, 600);
}

function showBroke() {
  panel.innerHTML = `<h2>돈이 바닥났다</h2><div class="muted">최고 +${g.best} · 강화 ${g.presses}번</div>
    <div class="row"><button class="primary" id="again">처음부터</button></div>`;
  $('again').onclick = () => { g.log.push({ t: 'again' }); save(); g = R.newGame(Date.now()); hud(); showShop(); };
}

panel.innerHTML = `<div class="title">강화 시험판</div><div class="muted">녹슨 유품을 사서 +10까지 강화한다. 언제 팔지는 네가 정한다. 소리를 켜고 하자.</div>
  <div class="row"><button class="primary big" id="start">시작</button></div>`;
$('start').onclick = () => { sfx.unlock(); hud(); showShop(); };
hud();
setTimeout(() => $('loading').classList.add('done'), 300);
window.__game = () => g;
window.__forge = forge;
