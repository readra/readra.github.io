// 프로토타입 07의 조정할 수치를 모두 여기에 둔다 (CLAUDE.md "조정할 수치는 한곳에").
// 숫자는 모두 추론이다. 판정 전에 맞추지 않는다 (README "규칙 점검").

// 2026-11-30 사용자 "열흘은 너무 기니까 짧게 며칠만": 사흘로 줄이고, 사흘 안에 가게 키우기와 다음 거리까지 닿게 돈 흐름을 맞춤(모의 실행, 추론)
export const START_MONEY = 150;
export const DAYS = 3;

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
  [0.36, 0.36, 0.17, 0.08, 0.03],
  [0.28, 0.33, 0.23, 0.12, 0.04],
  [0.18, 0.28, 0.28, 0.19, 0.07],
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
export const SHOP_START = { stands: 3, windows: 1, lamps: 0, vault: 2 };
export const UPGRADES = [
  { key: 'stands', name: '가판대 한 칸', base: 70, step: 50, max: 8, rent: 4 },
  { key: 'windows', name: '정면 유리 한 칸', base: 160, step: 120, max: 4, rent: 8 },
  { key: 'lamps', name: '등불', base: 120, step: 120, max: 3, rent: 6 },
  { key: 'vault', name: '수집장 한 칸', base: 90, step: 90, max: 5, rent: 2 },
];

// 가게 세 (사용자 "위기", Claude 판단: 날마다, 키울수록 오름)
export const RENT_BASE = 8;
export const RENT_PER_LEAGUE = [0, 10, 30, 80];

// 하루의 손님
export const SELLERS_PER_DAY = 4;
export const BUYERS_BASE = 3;
export const BUYER_PER_ATTRACT = 1;   // 정면 유리에 건 것의 끄는 힘 1마다 손님 한 명
export const BUYER_PER_LAMP = 1;
export const BUY_CHANCE_WINDOW = 0.9; // 손님이 정면 유리의 것을 고르는 쪽으로 기우는 정도
