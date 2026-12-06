// 흐름: 아침(유족 넷과 흥정, 긁기, 진열) → 장사(손님) → 저녁(세, 가게 키우기, 수집장) → 다음 날
import * as R from './rules.js';
import * as C from './config.js';
import { Shop, SELLER_SPOT, spotFor } from './scene.js';
import { sfx } from './audio.js';
import { TRAITS } from './relics.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel');
const shop = new Shop($('stage'));
let g = R.newGameWithHeirloom(Number(new URLSearchParams(location.search).get('seed')) || Date.now());
let sellerIdx = 0;
let seller = null;
let sellerPerson = null;
let eveningShownAt = 0;
let busy = false;

const won = (n) => `${Math.round(n).toLocaleString('ko-KR')} G`; // 2026-12-06 사용자 "전 대신 G(골드)"
const tenth = () => ['영', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'][Math.round(C.QUICK_DROP_CHANCE * 10)];
const tierName = (t) => (t == null ? '녹슨 채' : C.TIERS[t].name);
// 넷째 판: 옛 주인의 힘
const powerDef = (key) => C.POWERS.find((p) => p.key === key);
const powerText = (pw, owner = null) => {
  const P = powerDef(pw.key);
  return `${owner ? `${owner}의 ` : ''}<b>${P.name}</b> · ${P.desc(Math.min(P.cap, P.per * pw.lv), pw.kind)}`;
};
function renderPowers(flashKey = null) {
  const el = $('powers');
  el.innerHTML = R.activePowers(g).map((pw) => `<div class="pw${flashKey === pw.key ? ' flash' : ''}">${powerText(pw)}</div>`).join('');
}
function powerFloat(text) {
  floater(text, innerWidth * 0.5, innerHeight * 0.3);
  const f = $('floaters').lastChild; if (f) f.classList.add('pw');
}
// 넷째 판 고침: 연쇄 계산. 밑값에서 시작해 힘이 하나씩 번쩍이며 숫자를 키운다
const stepName = (st) => (st.key === 'match' ? '옛 주인과 닮은 손님' : `${powerDef(st.key).name}`);
function chain(steps, title, onDone) {
  const box = $('chain');
  const fast = shop.timeScale > 1;
  const gap = fast ? 260 : 620;
  box.innerHTML = `<div class="row"><span>${title}</span></div><div class="row"><span>${steps[0].label}</span><b>${won(steps[0].v)}</b></div><div class="total">${won(steps[0].v)}</div>`;
  box.hidden = false;
  const total = () => box.querySelector('.total');
  let i = 1;
  const next = () => {
    if (i >= steps.length) {
      total().classList.add('bump');
      sfx.coin(Math.min(6, steps.length + 1));
      setTimeout(() => { box.hidden = true; onDone?.(); }, fast ? 500 : 1100);
      return;
    }
    const st = steps[i];
    const row = document.createElement('div');
    row.className = 'row pw';
    row.innerHTML = `<span>${stepName(st)}</span><span class="pct">+${Math.round(st.pct * 100)}%</span>`;
    box.insertBefore(row, total());
    const t = total();
    t.textContent = won(st.v);
    t.classList.remove('bump'); void t.offsetWidth; t.classList.add('bump');
    sfx.tick(i);
    if (st.key !== 'match') renderPowers(st.key);
    i++;
    setTimeout(next, gap);
  };
  setTimeout(next, gap);
}

// 넷째 판 고침: 수집장에 두면 그 힘이 지금보다 얼마나 커지는지
function vaultPreview(r) {
  const P = powerDef(r.power.key);
  const kind = r.power.key === 'luck' ? r.power.kind : null;
  const lv = R.powerLv(g, r.power.key, kind);
  const now = Math.min(P.cap, P.per * lv);
  const after = Math.min(P.cap, P.per * (lv + r.power.lv));
  return lv ? `${P.name}: 지금 ${P.desc(now, r.power.kind)} → <b>${P.desc(after, r.power.kind)}</b>` : `새 힘 <b>${P.name}</b>: ${P.desc(after, r.power.kind)}`;
}

const ownerNote = (r) => (r.traitKnown ? `${TRAITS[r.trait].name} 주인` : '주인 모름');

function hud() {
  renderPowers();
  $('day').textContent = `${g.day}일째`;
  $('league').textContent = C.LEAGUES[g.league].name;
  $('money').textContent = won(g.money);
  $('rent').textContent = `오늘 세 ${won(R.rent(g))}`;
}

function floater(text, x, y, bad = false) {
  const d = document.createElement('div');
  d.className = `floater${bad ? ' bad' : ''}`;
  d.textContent = text;
  d.style.left = `${x}px`; d.style.top = `${y}px`;
  $('floaters').appendChild(d);
  setTimeout(() => d.remove(), 1500);
}

function banner(tier, price) {
  const b = $('banner');
  b.className = `t${tier}`;
  b.innerHTML = price == null ? `${tierName(tier)}` : `${tierName(tier)}<small>값표 ${won(price)}</small>`;
  b.hidden = false;
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  setTimeout(() => { b.hidden = true; }, tier >= 3 ? 2600 : 1600);
}

function save() {
  try { localStorage.setItem('relic07-log', JSON.stringify({ seed: g.seed, log: g.log })); } catch {}
}

function html(s) { panel.innerHTML = s; }

// 아침: 유족이 차례로 온다
function startDay() {
  R.startDay(g);
  sellerIdx = 0;
  shop.setShop(g.shop);
  shop.syncDisplay(g);
  shop.setWindowGlow(R.attraction(g));
  hud();
  if (g.extraSellers) { setTimeout(() => { powerFloat(`소문! 오늘 유족 +${g.extraSellers}`); renderPowers('sellers'); }, 1300); }
  if (g.interest) { setTimeout(() => { powerFloat(`장부 +${won(g.interest)}`); sfx.coin(4); renderPowers('interest'); }, 400); }
  nextSeller();
}

function nextSeller() {
  shop.clearInspect();
  shop.home();
  if (sellerPerson) { shop.release(sellerPerson); sellerPerson = null; }
  if (sellerIdx >= g.sellers.length) return openForTrade();
  seller = g.sellers[sellerIdx++];
  html(`<h2>문이 열린다</h2><div class="muted">${sellerIdx}번째 손님이 들어온다...</div>`);
  sfx.door();
  sellerPerson = shop.addPerson(seller.id * 7 + g.day, SELLER_SPOT, {
    leave: false,
    onArrive: (p) => { shop.facePerson(p, shop.camera.position); showHaggle(); },
  });
}

function showHaggle() {
  shop.inspect(seller, false);
  const L = C.LEAGUES[g.league];
  const offers = C.OFFERS.map((o) => {
    const price = R.offerPrice(seller, o);
    const dis = price > g.money ? 'disabled' : '';
    return `<button class="offer" data-k="${o.key}" ${dis}>${o.label}<span class="sub"><b>${won(price)}</b> · 팔 확률 ${Math.round(o.chance * 100)}%</span></button>`;
  }).join('');
  html(`<h2>${seller.name}</h2>
    <div class="who">${seller.seller} · ${L.name}</div>
    <div class="story">"${seller.story}"</div>
    <div class="ask">바라는 값 ${won(seller.ask)}</div>
    <div class="row">${offers}<button class="ghost" id="pass">돌려보내기</button></div>`);
  panel.querySelectorAll('.offer').forEach((b) => b.onclick = () => doHaggle(b.dataset.k));
  $('pass').onclick = () => { g.log.push({ t: 'pass', day: g.day, ask: seller.ask, hint: seller.hint }); nextSeller(); };
}

const LINES = {
  accept: {
    low2: ['...살기가 어려워서요. 가져가세요.', '하는 수 없죠. 그 값에 드릴게요.'],
    low1: ['...그렇게 하시죠.', '아쉽지만, 그 값에 드리죠.'],
    base: ['잘 부탁드립니다.', '좋은 분께 가면 좋겠네요.'],
    up1: ['생각보다 쳐주시네요. 고맙습니다.', '그 사람도 기뻐할 거예요.'],
    up2: ['이렇게까지... 정말 고맙습니다.', '이 값이면 장례를 제대로 치르겠어요.'],
  },
  reject: {
    low2: ['고인을 모욕하시는군요.', '장난하십니까? 다른 가게로 가겠어요.'],
    low1: ['그 값엔 못 드립니다.', '...다른 데 가 볼게요.'],
    base: ['...역시 못 팔겠어요. 가지고 있을래요.', '죄송해요. 마음이 바뀌었어요.'],
    up1: ['...아니요. 이건 안 팔래요.'],
    up2: ['...아니요.'],
  },
};
const pickLine = (arr) => arr[Math.floor(Math.random() * arr.length)];

function bubble(text, angry = false, who = sellerPerson) {
  const b = $('bubble');
  if (!text) { b.hidden = true; return; }
  const head = who ? who.obj.position.clone() : null;
  if (!head) return;
  head.y += (who.obj.userData.height || 1.7) + 0.15;
  const p = shop.toScreen(head);
  b.className = angry ? 'angry' : '';
  b.innerHTML = text;
  b.style.left = `${p.x}px`; b.style.top = `${p.y}px`;
  b.hidden = false;
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
}

// 흥정: 값을 부르면 유족이 잠시 망설인다. 그 틈이 두근거림이다
function doHaggle(key) {
  if (busy) return;
  const offer = C.OFFERS.find((o) => o.key === key);
  if (R.offerPrice(seller, offer) > g.money) return;
  busy = true;
  panel.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  bubble('<span class="dots"><span>.</span><span>.</span><span>.</span></span>');
  sfx.heartbeat(offer.chance >= 1 ? 1 : 2);
  setTimeout(() => {
    const r = R.haggle(g, seller, key);
    hud(); save();
    const at = shop.toScreen(shop.inspectObj.position);
    if (!r.ok) {
      sfx.fail();
      bubble(`"${pickLine(LINES.reject[key])}"`, key === 'low2');
      html(`<h2>나가 버렸다</h2><div class="muted">${seller.seller}${/[가-힣]/.test(seller.seller.slice(-1)) && (seller.seller.charCodeAt(seller.seller.length - 1) - 0xac00) % 28 ? '은' : '는'} ${seller.name}을(를) 안고 문을 나섰다.</div>`);
      setTimeout(() => { bubble(null); busy = false; nextSeller(); }, 1700);
      return;
    }
    sfx.deal();
    if (r.byPower) { powerFloat('말솜씨! 놓칠 뻔한 흥정이 성사됐다'); renderPowers('haggle'); }
    bubble(`"${pickLine(LINES.accept[key])}"`);
    floater(`-${won(r.price)}`, at.x, at.y - 40, true);
    setTimeout(() => {
      bubble(null);
      if (sellerPerson) { shop.release(sellerPerson); sellerPerson = null; }
      busy = false;
      startScratch();
    }, 1300);
  }, offer.chance >= 1 ? 500 : 950);
}

// 녹 긁기: 물건을 문질러 녹을 벗긴다 (넷째 판: 셋째 판의 반쯤 긁기 도박은 뺌, README "넷째 판 규칙" 5)
function startScratch() {
  shop.stopSpin();
  html(`<h2>전승을 확인한다</h2><div class="muted">물건을 ${matchMedia('(pointer: coarse)').matches ? '손가락으로' : '마우스로'} 문질러 보자. 등급과 옛 주인의 힘이 드러난다. <span id="prog"></span></div>
    <div class="row" style="margin-top:10px"><button id="quick">한 번에 벗기기</button></div>`);
  R.appraise(g, seller);
  save();
  setTimeout(() => {
    shop.setInspectRevealed({ ...seller, tier: seller.hidden });
    shop.inspectObj.userData.relic = seller;
    shop.stopSpin();
    const sc = shop.beginScratch({
      onProgress: (c) => { const el = $('prog'); if (el) el.textContent = `${Math.round(c * 100)}%`; },
      onStroke: (k, v) => { if (k === 'start') sfx.scratchStart(); else if (k === 'stop') sfx.scratchLevel(0); else sfx.scratchLevel(v); },
      onDone: () => { sfx.scratchStop(); R.finishReveal(g, seller, 0, 'hand'); save(); revealed(); },
    });
    $('quick').onclick = () => sc.finish();
    window.__scratch = sc;
  }, 650);
}

function revealed() {
  const t = seller.tier;
  // 힘이 일한 순간을 띄운다 (미련: 꽝을 다시 긁음, 축복: 등급이 오름)
  const ev = seller.events || [];
  if (ev.includes('reroll')) { setTimeout(() => { powerFloat('미련! 꽝을 다시 긁었다'); renderPowers('reroll'); }, 150); }
  if (ev.includes('luck')) { setTimeout(() => { powerFloat('손! 대박을 끌어왔다'); renderPowers('luck'); }, 150); }
  if (ev.includes('promote')) { setTimeout(() => { powerFloat('축복! 등급이 하나 올랐다'); renderPowers('promote'); shop.shake(0.6); }, ev.includes('reroll') ? 900 : 150); }
  sfx.reveal(t);
  const chained = (seller.priceSteps || []).length > 1;
  banner(t, chained ? null : seller.price);
  if (t >= 3) { shop.shake(t === 4 ? 1.6 : 1); shop.punch(t); }
  shop.inspectObj.userData.spin = true;
  const at = shop.toScreen(shop.inspectObj.position);
  const gain = seller.price - seller.paid;
  floater(`${gain >= 0 ? '+' : ''}${won(gain)}`, at.x, at.y + 60, gain < 0);
  const wait = (t >= 3 ? 1200 : 600) + (ev.length ? 900 : 0);
  if (chained) setTimeout(() => chain(seller.priceSteps, '값표가 붙는다', showPlace), wait);
  else setTimeout(showPlace, wait);
}

function showPlace() {
  const cap = (k) => `${g[k].length}/${R.capacity(g, k)}`;
  const full = (k) => g[k].length >= R.capacity(g, k) ? 'disabled' : '';
  const T = TRAITS[seller.trait];
  const head = seller.rusty
    ? `<h2>녹슨 채 · ${seller.name}</h2><div class="muted">산 값 ${won(seller.paid)} → 값표 ${won(seller.price)} · 무엇이 숨었는지는 모른다</div>`
    : `<h2 class="t${seller.tier}">${tierName(seller.tier)} · ${seller.name}</h2>
      <div class="muted">산 값 ${won(seller.paid)} → 값표 ${won(seller.price)}</div>
      <div class="power">옛 주인의 힘: ${powerText(seller.power, seller.owner)}<br>수집장에 두면 ${vaultPreview(seller)}<br><span class="muted">팔면 꺼진다</span></div>
      <div class="story trait">옛 주인은 <b>${T.name}</b> 사람이었다. ${T.owner}</div>`;
  html(`${head}
    <div class="row" style="margin-top:10px">
      <button data-w="windows" ${full('windows')}>정면 유리에 걸기<span class="sub">손님을 끈다 · ${cap('windows')}</span></button>
      <button data-w="stands" ${full('stands')}>가판대에 올리기<span class="sub">${cap('stands')}</span></button>
      <button data-w="vault" ${full('vault')}>수집장에 두기<span class="sub">힘이 켜진다 · 팔지 않음 · ${cap('vault')}</span></button>
      <button class="ghost" id="dump">고물상에 넘기기<span class="sub">${won(Math.round(seller.price * 0.5))} 바로 받음</span></button>
    </div>`);
  panel.querySelectorAll('[data-w]').forEach((b) => b.onclick = () => {
    R.place(g, seller, b.dataset.w);
    shop.clearInspect();
    shop.syncDisplay(g);
    shop.setWindowGlow(R.attraction(g));
    sfx.step();
    save(); hud();
    nextSeller();
  });
  $('dump').onclick = () => {
    const v = Math.round(seller.price * 0.5);
    g.money += v; g.log.push({ t: 'dump', day: g.day, tier: seller.tier, v });
    sfx.coin(2); hud(); save(); nextSeller();
  };
}

// 장사 (셋째 판): 손님이 걸린 것 하나를 골라 값을 부른다. 판다, 더 부른다, 거절한다
function openForTrade() {
  shop.home();
  const n = R.buyerCount(g);
  html(`<h2>문을 연다</h2><div class="muted">오늘은 손님 ${n}명쯤 올 것 같다. ${R.attraction(g) ? '정면 유리의 것이 거리 사람들 눈길을 끈다.' : '정면 유리가 허전하다.'}</div>
    ${R.pw(g, 'showcase') >= 0.5 ? `<div class="power">빛 덕에 손님 +${Math.round(R.pw(g, 'showcase'))}명</div>` : ''}
    <div class="muted">손님이 값을 부르면 팔지, 더 부를지, 거절할지 네가 고른다. 옛 주인과 닮은 손님은 값을 더 쳐 준다.</div>
    <div class="row" style="margin-top:10px"><button class="primary" id="go">장사 시작</button></div>`);
  $('go').onclick = runTrade;
}

let buyerPerson = null;
function runTrade() {
  R.startTrade(g);
  save();
  shop.timeScale = 1;
  nextTradeBuyer();
}

function tradeWait(text) {
  html(`<h2>장사 중</h2><div class="muted" id="tradeinfo">${text}</div><div class="row" style="margin-top:8px"><button id="fast">${shop.timeScale > 1 ? '보통 빠르기' : '빨리 감기'}</button></div>`);
  $('fast').onclick = () => { shop.timeScale = shop.timeScale > 1 ? 1 : 3; $('fast').textContent = shop.timeScale > 1 ? '보통 빠르기' : '빨리 감기'; };
}

function nextTradeBuyer() {
  if (buyerPerson) { shop.release(buyerPerson); buyerPerson = null; }
  bubble(null);
  const b = R.nextBuyer(g);
  hud();
  if (!b) { shop.timeScale = 1; setTimeout(() => evening(g.earned || 0), 600); return; }
  const wait = (ms) => ms / shop.timeScale;
  sfx.door();
  if (!b.want) {
    tradeWait(`${b.desc}이(가) 둘러보다 그냥 나간다. 걸린 게 없다.`);
    shop.addPerson(b.look, new (shop.camera.position.constructor)(0, 0, -3), { stay: 1.0 });
    setTimeout(nextTradeBuyer, wait(1400));
    return;
  }
  tradeWait(`${b.desc}이(가) 들어온다...`);
  const [w, idx] = R.whereIs(g, b.want);
  buyerPerson = shop.addPerson(b.look, spotFor(w, idx), {
    leave: false,
    onArrive: (p) => {
      const obj = shop.objFor(b.want);
      if (obj) shop.facePerson(p, obj.position);
      showBuyer(b);
    },
  });
}

function showBuyer(b) {
  const T = TRAITS[b.trait];
  const r = b.want;
  bubble(`"${b.match ? T.match : T.say}"`, false, buyerPerson);
  const cp = R.counterPrice(b);
  html(`<h2>${b.desc}</h2>
    <div class="who">${T.look}</div>
    <div class="muted">${r.name} · ${r.rusty ? '녹슨 채' : `${tierName(r.tier)} · ${ownerNote(r)}`} · 값표 ${won(r.price)}</div>
    ${b.match ? `<div class="story trait">옛 주인과 닮은 사람이다. 값을 더 쳐 준다.</div>` : ''}
    <div class="ask">${won(b.offer)}에 사겠다고 한다</div>
    <div class="row">
      <button class="primary" id="sell">판다<span class="sub">${won(b.offer)}</span></button>
      <button id="counter">더 부른다<span class="sub">${won(cp)} · 받을 확률 ${Math.round(R.counterChance(b) * 100)}%</span></button>
      <button class="ghost" id="refuse">거절한다<span class="sub">물건은 그대로</span></button>
    </div>`);
  // 넷째 판 고침: 힘이 손님 값을 키우는 것을 연쇄로 보인다. 끝날 때까지 단추를 잠근다
  if ((b.offerSteps || []).length > 1) {
    panel.querySelectorAll('button').forEach((x) => { x.disabled = true; });
    chain(b.offerSteps, '손님이 값을 올린다', () => panel.querySelectorAll('button').forEach((x) => { x.disabled = false; }));
  }
  const obj = shop.objFor(r);
  const at = obj ? shop.toScreen(obj.position) : { x: innerWidth / 2, y: innerHeight / 2 };
  const done = (ms = 900) => { panel.querySelectorAll('button').forEach((x) => { x.disabled = true; }); setTimeout(nextTradeBuyer, ms / shop.timeScale); };
  const paid = (price) => {
    floater(`+${won(price)}`, at.x, at.y - 30);
    sfx.coin(price >= r.price * 1.3 ? 6 : 3);
    if (b.match) shop.shake(0.4);
    if (obj) { shop.scene.remove(obj); shop.displayed.delete(r.id); }
    shop.setWindowGlow(R.attraction(g));
    hud(); save();
  };
  $('sell').onclick = () => { R.sellTo(g, b); paid(b.offer); bubble('"고맙소."', false, buyerPerson); done(); };
  $('counter').onclick = () => {
    panel.querySelectorAll('button').forEach((x) => { x.disabled = true; });
    bubble('<span class="dots"><span>.</span><span>.</span><span>.</span></span>', false, buyerPerson);
    sfx.heartbeat(2);
    setTimeout(() => {
      const res = R.counter(g, b);
      if (res.ok) { paid(res.price); sfx.deal(); bubble('"...좋소. 그 값에 하지."', false, buyerPerson); }
      else { sfx.fail(); bubble('"너무 비싸군. 됐소."', true, buyerPerson); save(); }
      done(1200);
    }, 900 / shop.timeScale);
  };
  $('refuse').onclick = () => { R.refuse(g, b); save(); bubble('"...그럼 할 수 없지."', false, buyerPerson); done(); };
}

// 저녁: 세를 내고, 가게를 키우고, 수집장을 본다
function evening(earned) {
  shop.home();
  const r = R.payRent(g);
  hud(); save();
  if (!r.paid) return crisis(r);
  renderEvening(earned, r.rent);
}

function crisis(r) {
  const items = g.vault.map((v, i) => `<div class="vault-item"><span class="t${v.tier}">${tierName(v.tier)} ${v.name}${v.power ? `<br><small class="power">${powerText(v.power)}</small>` : ''}</span><button data-i="${i}">${won(v.price)}에 팔기<span class="sub">힘이 꺼진다</span></button></div>`).join('');
  const other = [...g.windows, ...g.stands].length;
  html(`<h2 style="color:var(--bad)">세를 낼 돈이 없다</h2>
    <div class="muted">오늘 세 ${won(r.rent)} · 가진 돈 ${won(g.money)} · 모자란 돈 ${won(r.short)}</div>
    ${items ? `<div class="sep"></div><div class="muted">아끼던 것을 내놓을 때다.</div><div class="grid">${items}</div>` : ''}
    ${other ? `<div class="muted">진열대의 것을 고물상에 반값에 넘길 수도 있다.</div><div class="row"><button id="dumpall">진열대 것을 반값에 넘기기</button></div>` : ''}
    <div class="row" style="margin-top:10px"><button class="ghost" id="close">문을 닫는다</button></div>`);
  panel.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => {
    const v = g.vault[Number(b.dataset.i)];
    R.sellFromVault(g, v); sfx.coin(5); shop.syncDisplay(g); hud(); save();
    evening(0);
  });
  const d = $('dumpall');
  if (d) d.onclick = () => {
    for (const k of ['windows', 'stands']) { for (const it of g[k]) { g.money += Math.round(it.price * 0.5); } g[k] = []; }
    g.log.push({ t: 'dumpall', day: g.day, money: g.money });
    sfx.coin(4); shop.syncDisplay(g); hud(); save(); evening(0);
  };
  $('close').onclick = () => { R.closeShop(g); save(); end(true); };
}

function renderEvening(earned, rent) {
  eveningShownAt = performance.now();
  const ups = C.UPGRADES.map((u) => {
    const cost = R.upgradeCost(g, u.key);
    const maxed = g.shop[u.key] >= u.max;
    return `<button data-u="${u.key}" ${maxed || g.money < cost ? 'disabled' : ''}>${u.name}<span class="sub">${maxed ? '끝까지 키움' : `${won(cost)} · 세 +${won(u.rent)}`}</span></button>`;
  }).join('');
  const next = C.LEAGUES[g.league + 1];
  const league = next ? `<button data-l="1" ${g.money < next.open ? 'disabled' : ''}>${next.name}에 간판 걸기<span class="sub">${won(next.open)} · 더 비싼 유품이 들어온다 · 세 +${won(C.RENT_PER_LEAGUE[g.league + 1] - C.RENT_PER_LEAGUE[g.league])}</span></button>` : '';
  const vault = g.vault.map((v, i) => `<div class="vault-item"><span class="t${v.tier}">${tierName(v.tier)} ${v.name}${v.power ? `<br><small class="power">${powerText(v.power)}</small>` : ''}</span><button data-i="${i}">${won(v.price)}에 팔기<span class="sub">힘이 꺼진다</span></button></div>`).join('');
  const displayed = [...g.windows.map((r) => ['windows', r]), ...g.stands.map((r) => ['stands', r])]
    .map(([w, r]) => `<div class="vault-item"><span class="t${r.tier}">${w === 'windows' ? '유리' : '가판'} · ${r.name} · ${ownerNote(r)} ${won(r.price)}</span><button data-m="${r.id}">옮기기</button></div>`).join('');
  html(`<h2>${g.day}일째 저녁</h2>
    <div class="muted">오늘 판 돈 ${won(earned)} · 낸 세 ${won(rent)}${R.rentSaved(g) ? ` (인덕 덕에 -${won(R.rentSaved(g))})` : ''} · 내일 세 ${won(R.rent(g, g.day + 1))}</div>
    <div class="sep"></div><div class="row">${ups}${league}</div>
    ${displayed ? `<div class="sep"></div><div class="muted">걸려 있는 것</div><div class="grid">${displayed}</div>` : ''}
    ${vault ? `<div class="sep"></div><div class="muted">수집장 (여기 둔 것의 힘이 켜져 있다)</div><div class="grid">${vault}</div>` : ''}
    <div class="row" style="margin-top:10px;justify-content:flex-end"><button class="primary" id="next">${g.day >= C.DAYS ? '마지막 날을 마친다' : '다음 날'}</button></div>`);
  panel.querySelectorAll('[data-u]').forEach((b) => b.onclick = () => { R.upgrade(g, b.dataset.u); sfx.coin(2); shop.setShop(g.shop); hud(); save(); renderEvening(earned, rent); });
  panel.querySelectorAll('[data-l]').forEach((b) => b.onclick = () => { R.openLeague(g); sfx.reveal(2); hud(); save(); renderEvening(earned, rent); });
  panel.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => { R.sellFromVault(g, g.vault[Number(b.dataset.i)]); sfx.coin(5); shop.syncDisplay(g); hud(); save(); renderEvening(earned, rent); });
  panel.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => moveMenu(Number(b.dataset.m), earned, rent));
  $('next').onclick = () => {
    g.log.push({ t: 'next', day: g.day, waitMs: Math.round(performance.now() - eveningShownAt) });
    save();
    R.nextDay(g);
    if (g.over) end(false); else startDay();
  };
}

function moveMenu(id, earned, rent) {
  const r = [...g.windows, ...g.stands].find((x) => x.id === id);
  const opt = (k, label) => `<button data-to="${k}" ${g[k].length >= R.capacity(g, k) ? 'disabled' : ''}>${label}</button>`;
  html(`<h2 class="t${r.tier}">${r.name}</h2><div class="row">${opt('windows', '정면 유리로')}${opt('stands', '가판대로')}${opt('vault', '수집장으로')}<button class="ghost" id="back">그대로</button></div>`);
  panel.querySelectorAll('[data-to]').forEach((b) => b.onclick = () => { R.place(g, r, b.dataset.to); shop.syncDisplay(g); shop.setWindowGlow(R.attraction(g)); save(); renderEvening(earned, rent); });
  $('back').onclick = () => renderEvening(earned, rent);
}

function end(closed) {
  shop.home();
  const best = g.log.filter((l) => l.t === 'reveal').reduce((a, l) => Math.max(a, l.tier), 0);
  const count = (t) => g.log.filter((l) => l.t === 'reveal' && l.tier === t).length;
  const n = (t, f = () => true) => g.log.filter((l) => l.t === t && f(l)).length;
  html(`<h2>${closed ? '가게 문을 닫았다' : `${C.DAYS}일이 지났다`}</h2>
    <div class="muted">가진 돈 ${won(g.money)} · ${C.LEAGUES[g.league].name} · 가장 좋았던 것 ${tierName(best)}</div>
    <div class="muted">긁은 전승: 꽝 ${count(0)}, 평범 ${count(1)}, 좋음 ${count(2)}, 대박 ${count(3)}, 전설 ${count(4)} · 힘이 일한 횟수 ${n('power')}</div>
    <div class="muted">판 것 ${n('sell')} (옛 주인과 닮은 손님에게 ${n('sell', (l) => l.match)}) · 거절 ${n('refuse')} · 더 불렀다 놓친 것 ${n('counter-fail')}</div>
    <div class="row" style="margin-top:10px"><button id="dl">기록 내려받기</button><button class="primary" id="again">다시 하기</button></div>`);
  $('dl').onclick = () => {
    const blob = new Blob([JSON.stringify({ seed: g.seed, log: g.log }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `relic07-${g.seed}.json`; a.click();
  };
  $('again').onclick = () => { g.log.push({ t: 'again' }); save(); g = R.newGameWithHeirloom(Date.now()); shop.syncDisplay(g); startDay(); };
}

// 처음: 클릭 한 번으로 소리를 연다
html(`<div class="title">Beneath the Rust</div><div class="title-sub">시험판</div>
  <div class="story">"평범해 보이는 물건에도 숨은 이야기가 있다. 무엇이 나올지는 닦아 봐야 안다."</div>
  <div class="muted">손님이 가져온 물건을 흥정해 사들이고, 문질러 숨은 가치와 옛 주인의 힘을 밝힌다. 걸어서 팔거나, 수집장에 두어 그 힘으로 가게를 키운다. 날마다 오르는 가게 세를 낸다. 닷새 동안.</div>
  <div class="row" style="margin-top:12px"><button class="primary" id="start">가게 문을 연다</button></div>`);
$('start').onclick = () => { sfx.unlock(); startDay(); };
hud();
shop.setShop(g.shop);
setTimeout(() => $('loading').classList.add('done'), 400);
window.__game = () => g;
window.__shop = shop;
window.__step = (n, dt) => shop.step(n, dt);
