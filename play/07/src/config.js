// 프로토타입 07의 조정할 수치를 모두 여기에 둔다 (CLAUDE.md "조정할 수치는 한곳에").
// 숫자는 모두 추론이다. 판정 전에 맞추지 않는다 (README "규칙 점검").

// 2026-11-30 사용자 "열흘은 너무 기니까 짧게 며칠만": 사흘로 줄이고, 사흘 안에 가게 키우기와 다음 거리까지 닿게 돈 흐름을 맞춤(모의 실행, 추론)
// 2026-12-06 넷째 판 고침: 사용자 "골드만 부족한데" → 150에서 250 (추론)
export const START_MONEY = 250;
// 2026-12-06 넷째 판: 힘이 쌓여 눈덩이가 굴러갈 시간으로 닷새 (Claude 판단, 사용자 "짧게 며칠만"을 지켜 일주일 아래)
export const DAYS = 5;

// 흥정: 바라는 값에 곱하는 배수와 성공 확률 (사용자 예: 기본 80%, 웃돈이면 90%, 100%)
export const OFFERS = [
  { key: 'low2', label: '많이 깎기', mul: 0.6, chance: 0.25 },
  { key: 'low1', label: '깎기', mul: 0.8, chance: 0.55 },
  { key: 'base', label: '그대로', mul: 1.0, chance: 0.8 },
  { key: 'up1', label: '웃돈', mul: 1.2, chance: 0.92 },
  { key: 'up2', label: '크게 웃돈', mul: 1.4, chance: 1.0 },
];

// 전승 등급: 값표 배수(바라던 값 기준). 사용자: 평범은 "기본가격보다 아주 살짝 비싼 값", 대박은 "엄청 비싼 값"
export const TIERS = [
  { key: 'rust', name: '꽝', mul: 0.5, attract: 0 },
  { key: 'plain', name: '평범', mul: 1.15, attract: 0 },
  { key: 'fine', name: '좋음', mul: 2.0, attract: 1 },
  { key: 'great', name: '대박', mul: 5.0, attract: 2 },
  { key: 'legend', name: '전설', mul: 15.0, attract: 4 },
];

// 사연 한 줄의 세기(0 흔함, 1 눈에 띔, 2 범상치 않음)에 따른 등급 확률 (꽝, 평범, 좋음, 대박, 전설)
export const TIER_ODDS = [
  // 2026-11-30 사흘 판에서 대박을 한 번쯤은 보게 조금 올림 (열두 번 긁어 대박 이상 기대 약 1.4번, 추론)
  // 2026-12-06 사용자 첫 플레이 "꽝이 좀 많이 나와서 판단하기가 애매" → 꽝을 36/28/18%에서 15/10/6%로 줄이고 대박 이상을 늘림
  // (열두 번 긁어 대박 이상 기대 약 2.5번, 추론). 위기가 더 드물어지는 대가는 받아들인다(README "서로 막는 기준", 판정 질문 4는 원래 비어도 됨)
  // 2026-12-06 사용자 둘째 판 "대박이 너무 잘 뜨던데" → 열두 번 긁어 대박 이상 약 1.6번으로 다시 낮춤(추론). 꽝은 흔한 사연에서도 20% 아래를 지킴
  [0.16, 0.46, 0.28, 0.08, 0.02],
  [0.12, 0.42, 0.32, 0.10, 0.04],
  [0.06, 0.30, 0.34, 0.20, 0.10],
];
export const HINT_WEIGHTS = [0.55, 0.32, 0.13];

// 판의 크기: 들고 오는 유품의 바라는 값 범위. 다음 판을 여는 값 (사용자 "더 큰 판에 건다")
export const LEAGUES = [
  { key: 'alley', name: '뒷골목', min: 12, max: 40, open: 0 },
  { key: 'merchant', name: '상인 거리', min: 40, max: 140, open: 200 },
  { key: 'knight', name: '기사단 거리', min: 140, max: 480, open: 1800 },
  { key: 'noble', name: '귀족 언덕', min: 480, max: 1600, open: 7000 },
];

// 가게 (사용자 "가게를 키운다"). 값은 산 횟수마다 오른다
// 넷째 판: 수집장 = 힘의 자리라 세 칸으로 시작
export const SHOP_START = { stands: 3, windows: 1, lamps: 0, vault: 4 };
export const UPGRADES = [
  { key: 'stands', name: '가판대 한 칸', base: 70, step: 50, max: 8, rent: 4 },
  { key: 'windows', name: '정면 유리 한 칸', base: 160, step: 120, max: 4, rent: 8 },
  { key: 'lamps', name: '등불', base: 120, step: 120, max: 3, rent: 6 },
  { key: 'vault', name: '수집장 한 칸', base: 90, step: 90, max: 5, rent: 2 },
];

// 가게 세 (사용자 "위기", Claude 판단: 날마다, 키울수록 오름)
export const RENT_BASE = 8;
export const RENT_PER_LEAGUE = [0, 5, 15, 40]; // 넷째 판: 판을 열면 세가 너무 뛰어 문을 닫던 것 (모의 실행)

// 하루의 손님
export const SELLERS_PER_DAY = 4;
export const BUYERS_BASE = 5; // 넷째 판: 3에서 5로. 물건이 팔리지 않고 쌓여 돈이 묶이던 것 (모의 실행)
export const BUYER_PER_ATTRACT = 1;   // 정면 유리에 건 것의 끄는 힘 1마다 손님 한 명
export const BUYER_PER_LAMP = 1;
export const BUY_CHANCE_WINDOW = 0.9; // 손님이 정면 유리의 것을 고르는 쪽으로 기우는 정도

// 셋째 판 (2026-12-06, 사용자 "둘 다 해보는게 좋아보여", README "셋째 판 규칙"). 숫자는 모두 추론
// 반쯤 긁기 도박
export const CLUE_AT = 0.45;          // 이만큼 벗기면 손이 멈추고 단서가 보인다
export const CLUE_TRUE = 0.7;         // 단서가 맞을 확률. 나머지는 한 등급 어긋난다
export const RUST_SELL_MUL = 1.7;     // 녹슨 채로 둘 때 값표(바라던 값 기준). 평범 1.15와 좋음 2 사이
export const NICK_SPEED = 3;          // 단서 뒤에 1초에 물건 긴 쪽의 이 배보다 빨리 문지르면 흠집
export const NICKS_PER_DROP = 3;      // 흠집 셋이면 한 등급 떨어진다 (한 번만)
export const QUICK_DROP_CHANCE = 0.4; // 단서 뒤 한 번에 벗기면 한 등급 떨어질 확률
// 성격 잇기와 파는 흥정
export const BUYER_OFFER = [0.75, 1.05]; // 손님이 부르는 값 (값표 기준)
export const MATCH_MUL = 1.5;            // 옛 주인과 성격이 맞는 손님의 웃돈
export const MATCH_PICK = 0.8;           // 맞는 물건이 걸려 있으면 그것을 고를 확률
export const COUNTER_MUL = 1.25;         // 더 부를 때 값
export const COUNTER_CHANCE = 0.5;       // 더 부른 값을 받을 확률
export const COUNTER_CHANCE_MATCH = 0.75;

// 넷째 판 (2026-12-06, 사용자 "근본적인 시스템적인 도파민", README "넷째 판 규칙"). 숫자는 모두 추론
export const POWER_LV = [1, 2, 4, 7, 12]; // 등급별 힘의 세기 (꽝..전설). 대박과 전설의 힘이 판을 바꾸게
export const RENT_GROWTH = 0.15; // 넷째 판 고침: 0.3에서 0.15 (사용자 "골드만 부족한데") // 가게 세가 날마다 이만큼(첫날 세 기준 비율) 커진다
// 옛 주인의 힘. 같은 힘은 세기(lv)를 더하고, 효과 = min(cap, per × lv). name 앞에 옛 주인 이름이 붙는다
// 2026-12-06 모의 실행(두는 흉내 대 다 파는 흉내)으로 세기를 처음 값의 두세 배로 올림 (README "만든 것 (넷째 판)")
export const POWERS = [
  { key: 'luck', name: '손', per: 0.12, cap: 1.5, desc: (v, kind) => `${KIND_NAME[kind]}의 대박 이상 무게 +${Math.round(v * 100)}%p` },
  { key: 'reroll', name: '미련', per: 0.5, cap: 1, desc: (v) => `꽝이면 ${Math.round(v * 100)}% 확률로 다시 긁기` },
  { key: 'promote', name: '축복', per: 0.08, cap: 0.6, desc: (v) => `긁을 때 ${Math.round(v * 100)}% 확률로 등급 하나 위` },
  { key: 'appraise', name: '눈', per: 0.15, cap: 3, desc: (v) => `새로 긁는 것의 값표 +${Math.round(v * 100)}%` },
  { key: 'collector', name: '집착', per: 0.05, cap: 0.6, desc: (v) => `수집장 유품 하나마다 값표 +${Math.round(v * 100)}%` },
  { key: 'haggle', name: '말솜씨', per: 0.08, cap: 0.6, desc: (v) => `흥정 성공 확률 +${Math.round(v * 100)}%p` },
  { key: 'sellers', name: '소문', per: 0.5, cap: 4, desc: (v) => `하루 유족 +${Math.ceil(v)}` },
  { key: 'rumor', name: '연줄', per: 0.06, cap: 0.8, desc: (v) => `센 사연 무게 +${Math.round(v * 100)}%p` },
  { key: 'showcase', name: '빛', per: 1, cap: 6, desc: (v) => `하루 손님 +${Math.round(v)}` },
  { key: 'generous', name: '명성', per: 0.1, cap: 2, desc: (v) => `손님이 부르는 값 +${Math.round(v * 100)}%` },
  { key: 'rent', name: '인덕', per: 0.1, cap: 0.6, desc: (v) => `가게 세 -${Math.round(v * 100)}%` },
  { key: 'interest', name: '장부', per: 0.02, cap: 0.2, desc: (v) => `아침마다 수집장 값표 합의 ${Math.round(v * 100)}%` },
];
export const KIND_NAME = { blade: '날붙이', armor: '방어구', trinket: '장신구' };
export const START_HEIRLOOM_TIER = 2; // 물려받은 유품의 등급 (좋음)

// ── 다섯째 판: 사서 긁고, 강화해서, 내가 판다 (README "다섯째 판 규칙") ──
// 2026-12-06 사용자 "초기금을 좀 넉넉하게" (추론으로 1,000)
export const R5_START_MONEY = 1000;
export const R5_START_LEAGUE = 1; // 상인 거리
export const R5_OFFERS = 3;
export const R5_STORE = 8; // 창고 선반 칸
// 강화: 08 의 숫자를 그대로 옮김. 판매가 배수는 08 을 0.8로 나눠 +0이 기본 판매가가 되게 함 (멈출 자리 +7은 같음)
export const ENH_MAX = 10;
export const ENH_SUCCESS = [0.95, 0.9, 0.85, 0.75, 0.65, 0.55, 0.45, 0.38, 0.32, 0.27];
export const ENH_SELL = [1, 1.5, 2, 2.75, 3.75, 5.25, 7.5, 11.25, 17.5, 27.5, 50];
export const ENH_COST = [0.1, 0.125, 0.15, 0.19, 0.25, 0.33, 0.43, 0.56, 0.75, 1.0];
export const ENH_KEEP_UNTIL = 3;
export const ENH_DROP_UNTIL = 6;
export const ENH_DESTROY = 0.4;
export const ENH_NEAR = 0.06;

// ── 여섯째 판: 빚 기한 판 (README "여섯째 판 규칙"). 빚 숫자는 모의 실행(tools/sim6.mjs)으로 맞춤 ──
export const R6_START_MONEY = 120;
export const R6_START_PER_CLEAR = 5;  // 영구 해금: 지금까지 넘긴 기한 하나마다 시작 돈 +
export const R6_START_CAP = 200;      // 시작 돈 해금 상한
export const R6_DAYS = 3;             // 기한마다 사흘
export const R6_OFFERS = 4;           // 아침마다 매물
export const R6_DEBT0 = 150;          // 첫 빚
export const R6_DEBT_GROW = 4.1;      // 기한마다 빚 배수 (모의 실행: 3.3이면 +6 봇이 77% 이겨 너무 쉬움, 4.1에서 44%)
export const R6_ASK_GROW = 2.0;       // 끝 거리 뒤로 기한마다 매입가 배수
// 가게 힘: 같은 것을 또 고르면 n 이 오른다. desc(n) 은 화면 글
export const R6_POWERS = [
  { key: 'anvil', name: '단단한 모루', desc: (n) => `강화 성공 확률 +${5 * n}%p` },
  { key: 'haggle', name: '흥정 솜씨', desc: (n) => `매입가 -${Math.round((1 - 0.85 ** n) * 100)}%` },
  { key: 'eye', name: '감정사의 눈', desc: (n) => `판매가 +${20 * n}%` },
  { key: 'coal', name: '좋은 숯', desc: (n) => `강화 비용 -${Math.round((1 - 0.75 ** n) * 100)}%` },
  { key: 'guard', name: '수호 부적', desc: (n) => `기한마다 파괴 ${n}번을 하락으로 막는다` },
  { key: 'stall', name: '넓은 좌판', desc: (n) => `아침 매물 +${n}` },
  { key: 'luck', name: '행운의 손', desc: (n) => `긁을 때 ${15 * n}% 확률로 등급 +1` },
  { key: 'interest', name: '이자 장부', desc: (n) => `하루가 끝날 때 가진 골드의 ${5 * n}%` },
  // 영구 해금으로 열리는 힘 (unlock: 지금까지 넘긴 기한 수)
  { key: 'bless', name: '대장장이의 축복', unlock: 4, desc: (n) => `강화 성공 때 ${10 * n}% 확률로 한 단계 더` },
  { key: 'scrap', name: '고철상 연줄', unlock: 10, desc: (n) => `파괴되면 판매가의 ${25 * n}%를 돌려받는다` },
];
export const R6_CHOICES = 3;
export const R6_WIN = 8; // 기한 여덟을 넘기면 판을 이긴다 (발라트로의 끝처럼 판 길이를 묶음, 추론)
// 여섯째 판 판매가 배수: 다섯째 판보다 낮은 단계를 납작하게, 높은 단계를 가파르게 (+3에서 팔고 되사는 것만이 답이 되지 않게, 모의 실행)
export const R6_SELL = [1, 1.05, 1.1, 1.2, 1.7, 2.6, 4.2, 7, 12, 20, 40];
export const R6_COST_MUL = 0.5; // 강화 비용에 곱함 (모의 실행으로 맞춤)
