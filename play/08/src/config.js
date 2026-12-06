// 프로토타입 08의 조정할 수치를 모두 여기에 둔다 (CLAUDE.md "조정할 수치는 한곳에").
// 숫자는 모두 추론이다. 판정 전에 맞추지 않는다. 다만 멈출 자리가 +6~+8에 오게 기댓값을 계산해 두었다 (README "만든 것")

export const START_MONEY = 300;
export const MAX_LEVEL = 10;

// 지금 단계(+0..+9)에서 한 번 누를 때의 성공 확률
export const SUCCESS = [0.95, 0.9, 0.85, 0.75, 0.65, 0.55, 0.45, 0.38, 0.32, 0.27];
// 단계(+0..+10)별 판매가 (매입가의 배수)
export const SELL_MUL = [0.8, 1.2, 1.6, 2.2, 3.0, 4.2, 6, 9, 14, 22, 40];
// 지금 단계(+0..+9)에서 한 번 누를 때의 강화 비용 (매입가의 배수)
export const COST_MUL = [0.08, 0.1, 0.12, 0.15, 0.2, 0.26, 0.34, 0.45, 0.6, 0.8];
// 실패: 이 단계까지는 그대로, 그다음 구간은 한 단계 내려감, 그 위로는 내려가거나 파괴
export const KEEP_UNTIL = 3;   // +0..+3 실패: 그대로
export const DROP_UNTIL = 6;   // +4..+6 실패: 한 단계 아래
export const DESTROY_CHANCE = 0.4; // +7..+9 실패 가운데 파괴되는 몫 (나머지는 한 단계 아래)

// 매입: 늘 셋이 놓인다. 매입가 범위
export const OFFERS = 3;
export const BUY_MIN = 20;
export const BUY_MAX = 120;

// 아깝다: 바늘이 성공 칸에서 이만큼 안쪽으로 빗나가면
export const NEAR_MISS = 0.06;

// 단계별 겉모습 등급 (07 유품 모형의 등급 0..4, -1은 녹슨 모습)
export const LOOK_TIER = [-1, 0, 1, 1, 2, 2, 2, 3, 3, 4, 4];
