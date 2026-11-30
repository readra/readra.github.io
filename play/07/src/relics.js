// 유품 만들기: 종류, 이름, 사연 한 줄. 사연의 세기(hint)가 좋은 등급의 확률을 조금 올린다 (config TIER_ODDS)

export const TYPES = [
  { key: 'greatsword', name: '대검' },
  { key: 'longsword', name: '장검' },
  { key: 'axe', name: '전투 도끼' },
  { key: 'dagger', name: '단검' },
  { key: 'shield', name: '방패' },
  { key: 'helm', name: '투구' },
  { key: 'amulet', name: '목걸이' },
];

const OWNERS = ['용병', '순례 기사', '성문지기', '사냥꾼', '도굴꾼', '파수꾼', '방랑 검사', '수도사', '대장장이의 딸', '늙은 기사'];
const ADJ = ['녹슨', '이 빠진', '얼룩진', '낡은', '그을린', '금 간', '무뎌진', '흙 묻은'];

const STORIES = [
  // 0 흔함
  [
    '{o}가 쓰던 것이라 합니다. 별다른 이야기는 없어요.',
    '광에서 나왔어요. 누가 썼는지도 모릅니다.',
    '{o}였던 오라비 것인데, 장례 치를 돈이 필요해서요.',
    '시장에서 샀다던 물건이에요. 쓸 일이 없어서.',
    '{o}의 유품입니다. 그냥 평범한 사람이었어요.',
  ],
  // 1 눈에 띔
  [
    '{o}는 이걸 절대 남에게 맡기지 않았어요. 잘 때도 곁에 두었죠.',
    '손잡이 밑에 작은 문장이 새겨져 있는데, 저는 읽을 줄 몰라요.',
    '{o}가 북쪽 성채에서 돌아온 날부터 이걸 들고 다녔어요.',
    '밤마다 이걸 닦았어요. 칼날보다 그 손이 먼저 닳더군요.',
    '어느 기사가 {o}에게 빚을 갚는다며 주고 갔다 합니다.',
  ],
  // 2 범상치 않음
  [
    '{o}는 이걸로 잿빛 용의 비늘을 땄다고 했어요. 아무도 안 믿었지만.',
    '녹 밑으로 가끔 빛이 새요. 밤에 보면 무서울 정도예요.',
    '왕실 대장간의 낙인이 반쯤 남아 있어요. 진짜인지는 모르겠습니다.',
    '{o}가 죽던 날, 이것만은 한 점 피도 묻지 않았답니다.',
    '이걸 노리고 도둑이 세 번이나 들었어요. 이유는 모르겠어요.',
  ],
];

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];

export function makeRelic(rng, hint, league = 0) {
  const type = pick(TYPES, rng);
  const owner = pick(OWNERS, rng);
  const story = pick(STORIES[hint], rng).replaceAll('{o}', owner);
  return {
    type: type.key,
    name: `${pick(ADJ, rng)} ${type.name}`,
    owner,
    story,
    hint,
    league,
    look: Math.floor(rng() * 1e9), // 겉모습의 작은 차이를 정하는 씨앗
    tier: null,
    price: null,
    paid: null,
  };
}
