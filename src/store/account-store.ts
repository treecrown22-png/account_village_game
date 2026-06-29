 import { create } from 'zustand';

let _nextId = Date.now();
function nextExpenseId(): number {
  return ++_nextId;
}

export interface NightEatRecord {
  id: number;
  food: string;
  quantity: string;
  time: string;
  reason: string;
  emotion: string;
  date: string;
}

export interface Expense {
  id: number;
  name: string;
  amount: number;
  category: string;
  memo: string;
  date: string;
  time: string;
  currency?: string; // 'KRW' | 'USD' | 'JPY' (없으면 KRW)
}

export interface Building {
  id: string;
  level: number;
  x?: number; // 마을 내 사용자 지정 위치 (%) — 없으면 기본 슬롯
  y?: number;
}

export interface Evolution {
  name: string;
  icon: string;
}

// 시민 캐릭터 스탯
export interface Citizen {
  id: string;
  name: string;
  icon: string;
  stats: {
    cooking: number;    // 요리 (0-10)
    cleaning: number;   // 청소 (0-10)
    service: number;    // 서비스 (0-10)
    luck: number;       // 운 (0-10)
    charm: number;      // 매력 (0-10)
  };
  assignedBuilding: string | null;
  hired: boolean;
}

// 도둑 이벤트 상태 (1~2개 건물 동시 발생 가능, 건물별 복구)
export interface ThiefEvent {
  targets: { buildingId: string; damage: number }[];
  active: boolean;
}

export interface AccountState {
  expenses: Expense[];
  coins: number;
  gems: number;
  streak: number;
  nightStreak: number;
  lastNightCheck: string | null;
  lastNightEat: string | null;
  totalRecords: number;
  stickers: string[];
  drawProgress: number;
  buildings: Building[];
  citizens: number;
  citizenList: Citizen[];
  villageLevel: number;
  monthlyOtaku: number;
  monthlyOtakuMonth: number;
  nightCheckHistory: Record<string, boolean>;
  lastOpenDate: string | null;
  praisedToday: boolean;
  nightEatRecords: NightEatRecord[];
  thiefEvent: ThiefEvent | null;
  reducedCategories: string[];

  addExpense: (name: string, amount: number, category: string, memo?: string, currency?: string) => void;
  addExpenseNoBuilding: (name: string, amount: number, category: string, memo?: string, date?: string, currency?: string) => void;
  levelUpBuildingForCategory: (category: string) => void;
  editExpense: (id: number, name: string, amount: number, category: string, memo?: string, currency?: string) => void;
  deleteExpense: (id: number) => void;
  drawSticker: () => { sticker: { id: string; name: string; icon: string; rarity: string }; isNew: boolean } | null;
  drawStickerGuaranteed: () => { sticker: { id: string; name: string; icon: string; rarity: string }; isNew: boolean } | null;
  buyBuilding: (id: string) => void;
  removeBuilding: (id: string) => void;
  swapBuildings: (idA: string, idB: string) => void;
  moveBuildingTo: (id: string, x: number, y: number) => void;
  recordNightEat: () => void;
  recordNightEatWithDetails: (food: string, quantity: string, time: string, reason: string, emotion: string) => void;
  checkNightSnack: () => void;
  toggleNightClear: (date: string) => void;
  generateCitizen: () => Citizen | null;
  hireCitizen: (citizenId: string) => void;
  hireAllCitizens: () => number;
  assignCitizen: (citizenId: string, buildingId: string) => void;
  autoAssignCitizens: () => number;
  rerollCitizenStats: (citizenId: string) => boolean;
  fireCitizen: (citizenId: string) => void;
  dismissCitizen: (citizenId: string) => void;
  toggleReducedCategory: (category: string) => void;
  triggerThiefEvent: (categories: string[]) => boolean;
  forceThiefEvent: () => void;
  repairBuilding: (buildingId: string) => void;
  bustThief: () => boolean;
  addCoins: (amount: number) => void;
  addDrawProgress: (amount: number) => void;
  addGems: (amount: number) => void;
  collectIncome: () => void;
  resetAll: () => void;
  recordWork: (name: string, amount: number, memo?: string) => void;
}

export const MAX_BUILDING_LEVEL = 5;

export const CATEGORIES: Record<string, { name: string; icon: string; color: string; cls: string; keywords: string[] }> = {
  restaurant: { name: '식당', icon: '🍽️', color: '#D4956B', cls: 'cat-food', keywords: ['김밥','밥','식사','점심','저녁','아침','치킨','피자','라면','국밥','분식','고기','회','초밥','떡볶이','마라탕','짬뽕','탕수육','칼국수','비빔밥','정식','백반','우동','덮밥','카레','파스타','스테이크','삼겹살','닭갈비','불고기','갈비','족발','보쌈','설렁탕','곰탕','된장찌개','김치찌개','순두부찌개','부대찌개'] },
  convenience: { name: '편의점·마트', icon: '🏪', color: '#8EBB8E', cls: 'cat-convenience', keywords: ['편의점','GS25','CU','세븐일레븐','이마트24','미니ストップ','PB','도시락','삼각김밥','컵라면','생수','계란','햄','소시지','마트','식료품','슈퍼','슈퍼마켓','장보기','이마트','홈플러스','롯데마트','코스트코','채소','정육','농산물','반찬'] },
  cafe: { name: '음료', icon: '☕', color: '#C9A961', cls: 'cat-cafe', keywords: ['카페','커','스타벅스','투썸','이디야','메가','컴포즈','할메니','음료','음료수','주스','스무디','아메리카노','라떼','에이드','우유','두유','콜라','사이다','탄산음료','탄산','요구르트','요거트','이온음료'] },
  dessert: { name: '디저트', icon: '🍰', color: '#E8A0BF', cls: 'cat-dessert', keywords: ['디저트','베이커리','빵','케이크','마카롱','쿠키','타르트','와플','크로플','크루아상','슈크림','푸딩','마들렌','휘낭시에','스콘','파이','초콜릿','베이글','아이스크림','젤라또','빙수','팥빙수','설빙','배스킨','도넛','제과','파리바게뜨','뚜레쥬르','소금빵','약과','양갱','한과','과자','간식','사탕','젤리','캔디','껌','스낵','초코','비스킷','크래커','감자칩','새우깡','초코바','에너지바','그래놀라바','막대사탕','젤리'] },
  beauty: { name: '뷰티', icon: '💄', color: '#E8B5B5', cls: 'cat-beauty', keywords: ['올리브영','올영','세화','뷰티','화장품','스킨케어','선크림','립','파운데이션','쿠션','마스크팩'] },
  transport: { name: '교통', icon: '🚇', color: '#A5CCE0', cls: 'cat-transport', keywords: ['지하철','버스','택시','카카오T','티머니','교통','KTX','SRT','기차','주유소','주차'] },
  otaku: { name: '덕질', icon: '🎭', color: '#C4A0C7', cls: 'cat-otaku', keywords: ['굿즈','키링','포카','앨범','티셔츠','_md','콜라보','한정','위츄','엔시티위시','nct wish','nctwish','wish','포켓몬','피카츄','캐릭터','애니','피규어','아크릴','스티커','띠부띠부','일회용 카메라','필름 카메라','기획팩','특전','랜덤','덕질'] },
  shopping: { name: '쇼핑', icon: '🛍️', color: '#D4A878', cls: 'cat-shopping', keywords: ['쿠팡','네이버','쇼핑','옷','신발','가방','전자','기기','액세서리','다이소','무인'] },
  medical: { name: '병원', icon: '🏥', color: '#9AC1D9', cls: 'cat-medical', keywords: ['병원','병원비','진료','진료비','진찰','치과','안과','내과','외과','정형외과','피부과','이비인후과','산부인과','의원','입원','수술','검진','건강검진','한의원','한약','보약','물리치료','도수치료'] },
  health: { name: '건강', icon: '💪', color: '#8AAA8A', cls: 'cat-health', keywords: ['헬스','운동','건강','피트니스','요가','필라테스','PT'] },
  pharmacy: { name: '약국', icon: '💊', color: '#88CC88', cls: 'cat-pharmacy', keywords: ['약','약국','처방','조제','의약품','상비약','진통제','감기약','소화제','영양제','비타민'] },
  leisure: { name: '영화', icon: '🎬', color: '#B8B8E8', cls: 'cat-leisure', keywords: ['영화','CGV','롯데시네마','메가박스','시네마','영화관','IMAX','상영','조조','심야영화'] },
  activity: { name: '액티비티', icon: '🎡', color: '#8FCBB3', cls: 'cat-activity', keywords: ['액티비티','글램핑','캠핑','레저','수영장','워터파크','뮤지컬','연극','공연','콘서트','전시','놀이공원','테마파크','볼링','당구','PC방','노래방','게임','방탈출','클라이밍','서핑','스키','보드','카트','페스티벌','놀이기구','짚라인','승마','스케이트','다트'] },
  gift: { name: '선물', icon: '🎁', color: '#F0A0B0', cls: 'cat-gift', keywords: ['선물','꽃배달','생일','기념일','졸업식','입학식','어버이날','스승의날','발렌타인','화이트데이','추석','설날','선물하기','기프티콘'] },
  travel: { name: '여행', icon: '✈️', color: '#88CCEE', cls: 'cat-travel', keywords: ['항공','비행기','호텔','숙박','에어비앤비','여행','패키지','해외','국내여행','게스트하우스','리조트'] },
  work: { name: '수익', icon: '💰', color: '#FFD700', cls: 'cat-work', keywords: ['알바','근무','출근','퇴근','월급','급여','시급','일당','주급','연봉','인센티브','보너스','수당','야간수당','잔업','기본급','직책수당','상여금','식대','차량유지비','소득','명세서','급여명세서','정근수당','가족수당','직급보조비','실수령','세후','성과급','상여','연차수당','복리후생'] },
  etc: { name: '기타', icon: '', color: '#A09880', cls: 'cat-etc', keywords: [] },
};

export const STICKERS = [
  { id: 'pikachu', name: '피카츄', icon: '', rarity: 'common' },
  { id: 'charmander', name: '리자몽', icon: '🔥', rarity: 'common' },
  { id: 'squirtle', name: '꼬부기', icon: '💧', rarity: 'common' },
  { id: 'bulbasaur', name: '이상해씨', icon: '🌿', rarity: 'common' },
  { id: 'jigglypuff', name: '푸린', icon: '', rarity: 'common' },
  { id: 'eevee', name: '이브이', icon: '🦊', rarity: 'rare' },
  { id: 'snorlax', name: '잠만보', icon: '', rarity: 'rare' },
  { id: 'dragonite', name: '망나뇽', icon: '🐉', rarity: 'rare' },
  { id: 'mew', name: '뮤', icon: '✨', rarity: 'epic' },
  { id: 'lucario', name: '루카리오', icon: '🥊', rarity: 'epic' },
  { id: 'gardevoir', name: '가디안', icon: '💃', rarity: 'epic' },
  { id: 'mimikyu', name: '따라큐', icon: '👻', rarity: 'epic' },
  { id: 'wichu1', name: '위츄 하트', icon: '💚', rarity: 'common' },
  { id: 'wichu2', name: '위츄 스타', icon: '⭐', rarity: 'common' },
  { id: 'wichu3', name: '위츄 윙크', icon: '😉', rarity: 'rare' },
  { id: 'wichu4', name: '위츄 브이', icon: '️', rarity: 'rare' },
  { id: 'wichu5', name: '위츄 골드', icon: '👑', rarity: 'epic' },
  { id: 'wichu6', name: '위츄 레인보우', icon: '🌈', rarity: 'legendary' },
  { id: 'pika_gold', name: '골드 피카츄', icon: '🌟', rarity: 'legendary' },
  { id: 'pika_flying', name: '날아다니는 피카츄', icon: '🎈', rarity: 'legendary' },
  { id: 'wichu_special', name: '위츄 스페셜', icon: '💫', rarity: 'legendary' },
  { id: 'pika_rainbow', name: '무지개 피카츄', icon: '🦄', rarity: 'legendary' },
  { id: 'heart', name: '하트', icon: '❤️', rarity: 'common' },
  { id: 'star', name: '별', icon: '🌟', rarity: 'common' },
  { id: 'flower', name: '꽃', icon: '', rarity: 'common' },
  { id: 'cat', name: '고양이', icon: '🐱', rarity: 'common' },
  { id: 'dog', name: '강아지', icon: '🐶', rarity: 'common' },
  { id: 'rabbit', name: '토끼', icon: '🐰', rarity: 'rare' },
  { id: 'panda', name: '판다', icon: '🐼', rarity: 'rare' },
  { id: 'unicorn', name: '유니콘', icon: '🦄', rarity: 'epic' },
  { id: 'phoenix', name: '불사조', icon: '', rarity: 'epic' },
];

// 건물 정의 + 레벨별 진화 데이터 (LV1~LV5)
// 각 건물은 고유한 아이콘을 가짐 (중복 없음)
export const BUILDINGS: Array<{ id: string; name: string; icon: string; cost: number; income: number; evolutions: Evolution[] }> = [
  { id: 'convenience', name: '편의점', icon: '🏪', cost: 0, income: 5, evolutions: [
    { name: '편의점', icon: '🏪' }, { name: '마트', icon: '🛒' }, { name: '슈퍼마켓', icon: '🥬' }, { name: '메가마트', icon: '🏗' }, { name: '풍요의 전당', icon: '🏙' },
  ]},
  { id: 'cafe', name: '카페', icon: '☕', cost: 100, income: 8, evolutions: [
    { name: '카페', icon: '☕' }, { name: '티 하우스', icon: '🍵' }, { name: '음료 전문점', icon: '🧋' }, { name: '드링크 팩토리', icon: '🥤' }, { name: '음료의 전당', icon: '🍹' },
  ]},
  { id: 'dessert', name: '디저트 노점', icon: '🍩', cost: 120, income: 9, evolutions: [
    { name: '디저트 노점', icon: '🍩' }, { name: '베이커리', icon: '🥐' }, { name: '디저트 전문점', icon: '🍪' }, { name: '스위트 부티크', icon: '🎂' }, { name: '디저트 낙원', icon: '🍮' },
  ]},
  { id: 'restaurant', name: '식당', icon: '🍽️', cost: 200, income: 12, evolutions: [
    { name: '식당', icon: '🍽️' }, { name: '레스토랑', icon: '🍳' }, { name: '파인 다이닝', icon: '🥘' }, { name: '미슐랭 식당', icon: '⭐' }, { name: '요리 전당', icon: '🏯' },
  ]},
  { id: 'beauty_shop', name: '뷰티샵', icon: '💄', cost: 300, income: 15, evolutions: [
    { name: '뷰티샵', icon: '💄' }, { name: '에스테 살롱', icon: '💅' }, { name: '뷰티 스파', icon: '🧖' }, { name: '미의 전당', icon: '👸' }, { name: '아프로디테 신전', icon: '🏛️' },
  ]},
  { id: 'station', name: '역', icon: '🚉', cost: 350, income: 12, evolutions: [
    { name: '역', icon: '🚉' }, { name: '기차역', icon: '🚂' }, { name: '고속철역', icon: '🚄' }, { name: '교통 허브', icon: '🚅' }, { name: '마법 관문', icon: '🌐' },
  ]},
  { id: 'hospital', name: '병원', icon: '🏥', cost: 400, income: 14, evolutions: [
    { name: '병원', icon: '🏥' }, { name: '클리닉', icon: '🩺' }, { name: '종합병원', icon: '🚑' }, { name: '메디컬 센터', icon: '🧬' }, { name: '치유의 신전', icon: '✨' },
  ]},
  { id: 'pharmacy', name: '약국', icon: '💊', cost: 350, income: 13, evolutions: [
    { name: '약국', icon: '💊' }, { name: '조제약국', icon: '🧪' }, { name: '메디컬 약국', icon: '⚕️' }, { name: '약학 연구소', icon: '🔬' }, { name: '생명의 약방', icon: '🌿' },
  ]},
  { id: 'piggybank', name: '저금통', icon: '🐷', cost: 0, income: 3, evolutions: [
    { name: '저금통', icon: '🐷' }, { name: '금고', icon: '🔒' }, { name: '은행', icon: '🏦' }, { name: '투자 회사', icon: '📈' }, { name: '금융 제국', icon: '💎' },
  ]},
  { id: 'gym', name: '헬스장', icon: '💪', cost: 450, income: 16, evolutions: [
    { name: '헬스장', icon: '💪' }, { name: '피트니스 센터', icon: '🏋️' }, { name: '스포츠 컴플렉스', icon: '🤸' }, { name: '스포츠센터', icon: '🏟' }, { name: '전사의 성역', icon: '⚔️' },
  ]},
  { id: 'cinema', name: '영화관', icon: '🎬', cost: 500, income: 18, evolutions: [
    { name: '영화관', icon: '🎬' }, { name: '멀티플렉스', icon: '🎥' }, { name: 'IMAX 극장', icon: '📽️' }, { name: '엔터테인먼트 센터', icon: '🎟️' }, { name: '환상의 전당', icon: '🎪' },
  ]},
  { id: 'activity', name: '액티비티 센터', icon: '🎡', cost: 550, income: 19, evolutions: [
    { name: '액티비티 센터', icon: '🎡' }, { name: '레저 파크', icon: '🏕️' }, { name: '테마파크', icon: '🎢' }, { name: '컬처 아레나', icon: '🎭' }, { name: '액티비티 천국', icon: '🎠' },
  ]},
  { id: 'otaku_shop', name: '취미의 전당', icon: '🎮', cost: 600, income: 22, evolutions: [
    { name: '취미의 전당', icon: '🎮' }, { name: '컬렉션 홀', icon: '🎴' }, { name: '덕후 성지', icon: '⛩️' }, { name: '서브컬처 제국', icon: '🌟' }, { name: '창조 전당', icon: '🎨' },
  ]},
  { id: 'department', name: '백화점', icon: '🏬', cost: 800, income: 28, evolutions: [
    { name: '백화점', icon: '🏬' }, { name: '쇼핑몰', icon: '🛍️' }, { name: '메가 쇼핑몰', icon: '🏢' }, { name: '쇼핑 왕국', icon: '👑' }, { name: '상업 제국', icon: '💰' },
  ]},
  { id: 'gift_shop', name: '기적의 선물상자', icon: '🎁', cost: 550, income: 20, evolutions: [
    { name: '기적의 선물상자', icon: '🎁' }, { name: '소원 공방', icon: '🎀' }, { name: '축복의 보물상자', icon: '💝' }, { name: '기적 모음집', icon: '🌈' }, { name: '마법의 선물전당', icon: '🪄' },
  ]},
  { id: 'airport', name: '공항', icon: '✈️', cost: 1200, income: 35, evolutions: [
    { name: '공항', icon: '✈️' }, { name: '국제공항', icon: '🛫' }, { name: '항공 허브', icon: '🛬' }, { name: '스카이 포트', icon: '🌤️' }, { name: '하늘 제국', icon: '🚀' },
  ]},
  { id: 'port', name: '항구', icon: '⚓', cost: 1000, income: 30, evolutions: [
    { name: '항구', icon: '⚓' }, { name: '무역항', icon: '🚢' }, { name: '크루즈 터미널', icon: '🛳️' }, { name: '해양 기지', icon: '🌊' }, { name: '바다의 성채', icon: '🗽' },
  ]},
  { id: 'portal', name: '마법진', icon: '🌀', cost: 1800, income: 45, evolutions: [
    { name: '마법진', icon: '🌀' }, { name: '차원의 문', icon: '🔮' }, { name: '포탈 게이트', icon: '⚡' }, { name: '공간 이동기', icon: '💫' }, { name: '우주의 관문', icon: '🌌' },
  ]},
  { id: 'tower', name: '마법의 탑', icon: '🗼', cost: 2500, income: 60, evolutions: [
    { name: '마법의 탑', icon: '🗼' }, { name: '마법사의 탑', icon: '🏰' }, { name: '현자의 탑', icon: '🔯' }, { name: '대마법사의 성', icon: '🧙' }, { name: '신들의 전당', icon: '🔱' },
  ]},
];

// 레벨에 따른 건물 진화 정보 반환
export function getBuildingEvolution(buildingId: string, level: number): Evolution {
  const building = BUILDINGS.find(b => b.id === buildingId);
  if (!building) return { name: buildingId, icon: '' };
  const idx = Math.max(0, Math.min(level - 1, building.evolutions.length - 1));
  return building.evolutions[idx];
}

export const CATEGORY_BUILDING_MAP: Record<string, string> = {
  restaurant: 'restaurant',
  convenience: 'convenience',
  cafe: 'cafe',
  dessert: 'dessert',
  beauty: 'beauty_shop',
  transport: 'station',
  otaku: 'otaku_shop',
  shopping: 'department',
  medical: 'hospital',
  health: 'gym',
  pharmacy: 'pharmacy',
  leisure: 'cinema',
  activity: 'activity',
  gift: 'gift_shop',
  travel: 'airport',
  work: 'piggybank',
};

// 건물별 핵심 스탯 (시민 자동 배치 기준)
export type CitizenStat = 'cooking' | 'cleaning' | 'service' | 'luck' | 'charm';
export const BUILDING_PRIMARY_STAT: Record<string, CitizenStat> = {
  restaurant: 'cooking',
  cafe: 'cooking',
  dessert: 'cooking',
  convenience: 'service',
  beauty_shop: 'charm',
  station: 'service',
  hospital: 'cleaning',
  pharmacy: 'cleaning',
  piggybank: 'luck',
  gym: 'service',
  cinema: 'charm',
  activity: 'service',
  otaku_shop: 'charm',
  department: 'service',
  gift_shop: 'charm',
  airport: 'service',
  port: 'cleaning',
  portal: 'luck',
  tower: 'luck',
};

// 시민 핵심 스탯 1당 시간당 추가 코인
export const CITIZEN_INCOME_PER_STAT = 2;

// 지출 감소 목표 카테고리에 지출 시 도둑 등장 확률
export const THIEF_CHANCE = 0.35;

// 보석(💎) 사용처별 비용
export const GEM_COSTS = {
  guaranteedDraw: 3, // 확정 뽑기 (에픽 이상 보장)
  rerollCitizen: 2,  // 시민 능력치 리롤
  bustThief: 2,      // 도둑 즉시 격퇴
};

// 건물 1채의 시간당 수익 (기본 수익 + 배치된 시민 보너스)
export function computeBuildingIncome(building: Building, citizenList: Citizen[]): number {
  const bDef = BUILDINGS.find(x => x.id === building.id);
  if (!bDef) return 0;
  let income = bDef.income * building.level;
  const stat = BUILDING_PRIMARY_STAT[building.id];
  if (stat) {
    citizenList.forEach(c => {
      if (c.hired && c.assignedBuilding === building.id) {
        income += c.stats[stat] * CITIZEN_INCOME_PER_STAT;
      }
    });
  }
  return income;
}

// 마을 전체 시간당 수익
export function computeHourlyIncome(buildings: Building[], citizenList: Citizen[]): number {
  return buildings.reduce((sum, b) => sum + computeBuildingIncome(b, citizenList), 0);
}

export const PRAISE_MESSAGES = [
  '어제 야식 안 먹었구나! 의지력이 점점 강해지고 있는 게 느껴져. 정말 대단해! 🧡',
  '또 참았구나! 너는 정말 강한 사람이야. 내가 다 뿌듯해! ⭐',
  '하루하루 성장하는 너의 모습, 내가 항상 보고 있어. 자랑스럽다! 💪',
  '어제도 이겨냈네! 이 흐름이면 곧 완전히 자유로워질 수 있을 거야! 🌟',
  '참는 게 쉽지 않은데, 해냈잖아? 너 진짜 대단한 사람이다! 🏆',
  '오늘도 네 자신을 잘 컨트롤하고 있구나. 이대로 쭉 가보자! 💚',
];
export const RECORD_PRAISE_MESSAGES = [
  '오늘도 지출을 꼼꼼히 기록했구나! 이렇게 쌓는 습관이 진짜 자산이야. 🧡',
  '기록 완료! 작은 기록 하나하나가 모여 큰 변화를 만들어. 정말 잘하고 있어! ⭐',
  '또 기록했네! 꾸준함이 너의 가장 큰 무기야. 이대로 쭉 가보자! 💪',
  '지출을 놓치지 않고 기록하는 너, 정말 멋지다. 이 습관이 너를 더 단단하게 만들 거야! 🌟',
  '오늘도 기록 실천 성공! 매일의 작은 노력이 쌓여 멋진 결과가 될 거야. 💚',
  '꾸준히 기록하는 모습이 정말 대단해. 미래의 너가 분명 고마워할 거야! 🏆',
];
export const NIGHT_EAT_MESSAGES = [
  '기록한 것만으로도 이미 달라지고 있어. 스스로를 돌보려는 마음이 중요해. ',
  '괜찮아, 내일 다시 시작하면 돼. 너의 노력은 절대 사라지지 않아. 💚',
  '기록해줘서 고마워. 알아차리는 것 자체가 큰 변화야. 🌱',
  '오늘은 좀 힘들었구나. 내일은 좀 더 편한 하루가 되길 바라. ☀️',
];
export const MIND_CARE_MESSAGES = [
  '오늘 하루도 수고했어. 너는 충분히 잘하고 있어. 🧡',
  '쉬어도 돼. 멈춰도 돼. 중요한 건 다시 일어나는 거야. 💚',
  '너의 감정은 모두 소중해. 슬퍼도, 기뻐도, 다 괜찮아. 🌈',
  '혼자가 아니야. 내가 항상 여기 있을게. 🤗',
  '작은 성공도 성공이야. 오늘 기록한 것, 다 의미 있어. ',
];
export const HEALTH_TIPS = [
  '💡 가공식품 대신 자연식을 선해보세요. 몸이 가벼워질 거예요!',
  '💡 물을 하루 8잔 마시면 피부도 좋아지고 소비도 줄어요.',
  ' 마트 갈 때 리스트를 적어가면 충동구매가 30% 줄어든대요.',
  '💡 간식이 당길 땐 견과류나 과일을 대신 먹어보세요.',
  '💡 한 달 소비를 기록하면 평균 15% 절약할 수 있어요!',
];
export const EVENTS = [
  { title: '덕질 지출 1회 기록 시', desc: '위츄 골드 스티커 획득!', target: 1, type: 'otaku', reward: 'wichu5' },
  { title: '야식 2일 참기', desc: '피카 골드 스티커 획득!', target: 2, type: 'night', reward: 'pika_gold' },
  { title: '기록 3개 달성', desc: '타워 해금!', target: 3, type: 'record', reward: 'tower' },
];

// 등급별 한글 라벨/색상
export const RARITY_INFO: Record<string, { label: string; color: string }> = {
  common: { label: '커먼', color: '#B8B8B8' },
  rare: { label: '레어', color: '#5AA9E6' },
  epic: { label: '에픽', color: '#C77DFF' },
  legendary: { label: '레전더리', color: '#FFD700' },
};

// 월 한정(이벤트 보상) 스티커 ID 목록 (건물 보상인 tower 등은 제외)
export const LIMITED_STICKER_IDS = EVENTS
  .filter(e => STICKERS.some(s => s.id === e.reward))
  .map(e => e.reward);

export function todayFn() { return new Date().toISOString().slice(0, 10); }
// 지원 통화 (rate = 1단위당 원화 환율, 고정 근사값)
export const CURRENCIES: Record<string, { symbol: string; label: string; rate: number }> = {
  KRW: { symbol: '₩', label: '원', rate: 1 },
  USD: { symbol: '$', label: '달러', rate: 1350 },
  JPY: { symbol: '¥', label: '엔', rate: 9 },
};
export function formatMoney(n: number, currency = 'KRW') {
  const c = CURRENCIES[currency] || CURRENCIES.KRW;
  return c.symbol + n.toLocaleString();
}
// 집계용: 해당 통화 금액을 원화로 환산
export function toKRW(amount: number, currency = 'KRW') {
  return amount * (CURRENCIES[currency]?.rate ?? 1);
}
// 영수증에서 추출한 날짜 문자열을 YYYY-MM-DD로 정규화 (인식 실패 시 '')
export function parseReceiptDate(raw?: string): string {
  if (!raw) return '';
  const s = String(raw).trim();
  // YYYY-MM-DD, YYYY.MM.DD, YYYY/MM/DD, YYYY년 MM월 DD일 등
  let m = s.match(/(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/);
  let yy = '', mm = '', dd = '';
  if (m) {
    yy = m[1]; mm = m[2]; dd = m[3];
  } else {
    // YY.MM.DD (두 자리 연도)
    m = s.match(/(\d{2})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})/);
    if (m) { yy = `20${m[1]}`; mm = m[2]; dd = m[3]; }
  }
  if (!yy) return '';
  const mi = parseInt(mm, 10), di = parseInt(dd, 10);
  if (mi < 1 || mi > 12 || di < 1 || di > 31) return '';
  return `${yy}-${String(mi).padStart(2, '0')}-${String(di).padStart(2, '0')}`;
}

// 지급·환급·캐시백 등 '수익성' 항목 (가계부에서 +로 표시, 지출 합계에서 제외)
const INCOME_NAME_PATTERN = /지급|환급|캐시백|페이백|리워드|환불|돌려받|적립금|입금|급여|월급/;
export function isIncomeExpense(e: { category: string; name: string }): boolean {
  return e.category === 'work' || INCOME_NAME_PATTERN.test(e.name);
}

export function getCategory(text: string) {
  const lower = text.toLowerCase();
  for (const [key, cat] of Object.entries(CATEGORIES)) {
    if (cat.keywords.some(k => lower.includes(k.toLowerCase()))) return key;
  }
  return 'etc';
}

// 가게명을 못 읽었을 때 카테고리로 대체할 영수증 제목
export const RECEIPT_CATEGORY_TITLES: Record<string, string> = {
  convenience: '장보기', restaurant: '외식', cafe: '음료', dessert: '디저트', beauty: '뷰티 쇼핑',
  transport: '교통', otaku: '덕질', shopping: '쇼핑', health: '건강 관리',
  pharmacy: '약국', leisure: '영화', activity: '액티비티', gift: '선물', travel: '여행', work: '수익', etc: '기타 지출',
};

const UNKNOWN_STORE_NAMES = ['', '알 수 없음', '미상', '없음', '불명', 'unknown', 'n/a', 'null'];

// 영수증 제목 결정: 가게명이 있으면 그대로, 없으면 대표 카테고리 기반 제목(예: 장보기)
export function getReceiptTitle(data: { store?: string; items?: { name: string; category?: string }[] }): string {
  const store = (data.store || '').trim();
  if (!UNKNOWN_STORE_NAMES.includes(store.toLowerCase())) return store;
  const items = data.items || [];
  if (items.length > 0) {
    const counts: Record<string, number> = {};
    items.forEach((it) => {
      const cat = it.category && CATEGORIES[it.category] ? it.category : getCategory(it.name);
      counts[cat] = (counts[cat] || 0) + 1;
    });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (top && RECEIPT_CATEGORY_TITLES[top]) return RECEIPT_CATEGORY_TITLES[top];
  }
  return '장보기';
}

function defaultAcctState() {
  return {
    expenses: [] as Expense[],
    coins: 0, gems: 0, streak: 0, nightStreak: 0,
    lastNightCheck: null as string | null,
    lastNightEat: null as string | null,
    totalRecords: 0, stickers: [] as string[],
    drawProgress: 0, buildings: [] as Building[],
    citizens: 0, citizenList: [] as Citizen[], villageLevel: 1,
    monthlyOtaku: 0, monthlyOtakuMonth: new Date().getMonth(),
    nightCheckHistory: {} as Record<string, boolean>,
    lastOpenDate: null as string | null,
    praisedToday: false,
    nightEatRecords: [] as NightEatRecord[],
    thiefEvent: null as ThiefEvent | null,
    reducedCategories: [] as string[],
  };
}

function loadAcctState() {
  if (typeof window === 'undefined') return defaultAcctState();
  try {
    const s = localStorage.getItem('pocketAccount');
    if (s) {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed.buildings) && typeof parsed.buildings[0] === 'string') {
        parsed.buildings = parsed.buildings.map((id: string) => ({ id, level: 1 }));
      }
      // 기존 시민: 이름 '~ 숫자' 접미사 제거(+중복 시 성 부여) & 빈 아이콘 채우기
      if (Array.isArray(parsed.citizenList)) {
        const seen = new Set<string>();
        parsed.citizenList = parsed.citizenList.map((c: { name?: string; icon?: string }) => {
          let nm = (c.name || '시민').replace(/\s+\d+$/, '');
          if (seen.has(nm)) {
            for (const sur of CITIZEN_SURNAMES) {
              if (!seen.has(`${sur}${nm}`)) { nm = `${sur}${nm}`; break; }
            }
          }
          seen.add(nm);
          const icon = c.icon && c.icon.trim() ? c.icon : CITIZEN_ICONS[Math.floor(Math.random() * CITIZEN_ICONS.length)];
          return { ...c, name: nm, icon };
        });
      }
      // 구버전 도둑 이벤트 → 건물별 targets 구조로 변환
      const te = parsed.thiefEvent;
      if (te && !te.targets) {
        if (Array.isArray(te.buildingIds)) {
          // {buildingIds, damage(총합)} → 건물별로 균등 분배
          const per = Math.round((te.damage || 0) / Math.max(1, te.buildingIds.length));
          parsed.thiefEvent = { targets: te.buildingIds.map((id: string) => ({ buildingId: id, damage: per })), active: te.active };
        } else if (te.buildingId) {
          // {buildingId, damage} 단일
          parsed.thiefEvent = { targets: [{ buildingId: te.buildingId, damage: te.damage }], active: te.active };
        }
      }
      if (Array.isArray(parsed.expenses) && parsed.expenses.length > 0) {
        const idMap = new Map<number, number>();
        parsed.expenses.forEach((exp: { id: number }, index: number) => {
          if (idMap.has(exp.id)) {
            parsed.expenses[index] = { ...exp, id: nextExpenseId() };
          } else {
            idMap.set(exp.id, index);
          }
        });
      }
      return { ...defaultAcctState(), ...parsed };
    }
  } catch { /* empty */ }
  return defaultAcctState();
}

function persistAcct(s: AccountState) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('pocketAccount', JSON.stringify({
      expenses: s.expenses, coins: s.coins, gems: s.gems, streak: s.streak,
      nightStreak: s.nightStreak, lastNightCheck: s.lastNightCheck, lastNightEat: s.lastNightEat,
      totalRecords: s.totalRecords, stickers: s.stickers, drawProgress: s.drawProgress,
      buildings: s.buildings, citizens: s.citizens, citizenList: s.citizenList, villageLevel: s.villageLevel,
      monthlyOtaku: s.monthlyOtaku, monthlyOtakuMonth: s.monthlyOtakuMonth,
      nightCheckHistory: s.nightCheckHistory, lastOpenDate: s.lastOpenDate, praisedToday: s.praisedToday,
      nightEatRecords: s.nightEatRecords, thiefEvent: s.thiefEvent, reducedCategories: s.reducedCategories,
    }));
  }
}

// 랜덤 시민 생성
const CITIZEN_NAMES = ['민수', '지영', '철수', '영희', '준호', '수진', '동현', '하늘', '태양', '별이', '구름', '바다', '산들', '하람', '나래', '서연', '지우', '도윤', '시우', '하준', '주원', '예준', '수아', '지민', '채원', '유진', '은우', '다은', '시현', '윤서', '건우', '소율', '지안', '현우', '가은', '재윤', '서준', '하린', '민준', '예린'];
const FOREIGN_NAMES = ['에밀리', '잭', '소피아', '리암', '올리비아', '루카', '한나', '다니엘', '미아', '노아', '클로이', '마르코', '유키', '첸', '아나', '이반', '나탈리', '케빈', '엠마', '톰', '사쿠라', '링링', '후안', '마리아', '빅토르', '레오', '줄리아', '핫산', '아유미', '카를로스', '밍', '라울', '소냐', '피터', '나오미', '디에고'];
const CITIZEN_SURNAMES = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권'];
const CITIZEN_ICONS = ['👦', '👧', '🧑', '👩', '👨', '👱', '🧒', '👴', '🤴', '🧙', '🧝', '🧚', '👸', '🧛', '🧜', '🧕', '👲', '🧓'];

// 너무 흔해서 자주 겹치는 이름 (등장 확률을 낮춤)
const LOW_FREQ_NAMES = new Set(['영희', '철수', '민수']);

// 풀에서 아직 안 쓴 이름을 하나 뽑음 (흔한 이름은 다운웨이트). 남는 게 없으면 null
function pickUnusedName(pool: string[], used: Set<string>): string | null {
  const avail = pool.filter(n => !used.has(n));
  if (avail.length === 0) return null;
  let n = avail[Math.floor(Math.random() * avail.length)];
  for (let i = 0; i < 2 && LOW_FREQ_NAMES.has(n) && Math.random() < 0.7; i++) {
    const a = avail.filter(x => !LOW_FREQ_NAMES.has(x));
    if (a.length === 0) break;
    n = a[Math.floor(Math.random() * a.length)];
  }
  return n;
}

function generateRandomCitizen(existingNames: string[] = []): Citizen {
  const used = new Set(existingNames);
  // 외국인 이름 20% 비율로 섞기 (해당 풀에 남은 이름이 없으면 다른 풀에서)
  const isForeign = Math.random() < 0.2;
  const primary = isForeign ? FOREIGN_NAMES : CITIZEN_NAMES;
  const secondary = isForeign ? CITIZEN_NAMES : FOREIGN_NAMES;
  let name = pickUnusedName(primary, used) ?? pickUnusedName(secondary, used);

  // 모든 기본 이름을 다 쓴 경우에만 성을 붙여 유니크하게 (예: 김에밀리) — '~2' 표기는 쓰지 않음
  if (!name) {
    const all = [...CITIZEN_NAMES, ...FOREIGN_NAMES];
    for (const sur of CITIZEN_SURNAMES) {
      const found = all.find(g => !used.has(`${sur}${g}`));
      if (found) { name = `${sur}${found}`; break; }
    }
    if (!name) name = `시민${used.size + 1}`;
  }

  const icon = CITIZEN_ICONS[Math.floor(Math.random() * CITIZEN_ICONS.length)];

  return {
    id: `citizen_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    name,
    icon,
    stats: {
      cooking: Math.floor(Math.random() * 11),
      cleaning: Math.floor(Math.random() * 11),
      service: Math.floor(Math.random() * 11),
      luck: Math.floor(Math.random() * 11),
      charm: Math.floor(Math.random() * 11),
    },
    assignedBuilding: null,
    hired: false,
  };
}

// 배열에서 서로 다른 n개를 무작위로 뽑음
function pickDistinct<T>(arr: T[], n: number): T[] {
  const copy = [...arr];
  const out: T[] = [];
  for (let i = 0; i < n && copy.length > 0; i++) {
    const idx = Math.floor(Math.random() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

function applyBuildingUpdate(buildings: Building[], buildingId: string): Building[] {
  const existing = buildings.find(b => b.id === buildingId);
  if (existing) {
    if (existing.level < MAX_BUILDING_LEVEL) {
      return buildings.map(b => b.id === buildingId ? { ...b, level: b.level + 1 } : b);
    }
    return buildings;
  }
  return [...buildings, { id: buildingId, level: 1 }];
}

export const useAccountStore = create<AccountState>((set, get) => {
  const init = loadAcctState();

  return {
    ...init,

    addExpense: (name, amount, category, memo = '', currency = 'KRW') => {
      set((s) => {
        const expenses = [{ id: nextExpenseId(), name, amount, category, memo, currency, date: todayFn(), time: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) }, ...s.expenses];
        const cm = new Date().getMonth();
        let mo = s.monthlyOtaku, mom = s.monthlyOtakuMonth;
        if (category === 'otaku') {
          if (s.monthlyOtakuMonth !== cm) { mo = 1; mom = cm; } else { mo++; }
        }
        const newCoins = s.coins + Math.floor(toKRW(amount, currency) / 1000) + 1;
        const newTotalRecords = s.totalRecords + 1;

        let buildings = [...s.buildings];
        const buildingId = CATEGORY_BUILDING_MAP[category];
        if (buildingId) {
          buildings = applyBuildingUpdate(buildings, buildingId);
        }

        let stickers = [...s.stickers];
        EVENTS.forEach(event => {
          let completed = false;
          if (event.type === 'otaku' && mo >= event.target) completed = true;
          if (event.type === 'record' && newTotalRecords >= event.target) completed = true;
          if (event.type === 'night' && s.nightStreak >= event.target) completed = true;
          if (completed && !stickers.includes(event.reward)) {
            stickers.push(event.reward);
          }
        });

        const villageLevel = Math.floor((buildings.length + 1) / 3) + 1;

        const next: AccountState = {
          ...s, expenses,
          totalRecords: newTotalRecords,
          drawProgress: s.drawProgress + 1,
          coins: newCoins,
          buildings,
          villageLevel,
          stickers,
          monthlyOtaku: mo, monthlyOtakuMonth: mom,
        };
        persistAcct(next);
        return next;
      });
    },

    // 건물 업데이트 없이 지출만 추가 (영수증 스캔용)
    addExpenseNoBuilding: (name, amount, category, memo = '', date, currency = 'KRW') => {
      set((s) => {
        const expenses = [{ id: nextExpenseId(), name, amount, category, memo, currency, date: date || todayFn(), time: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) }, ...s.expenses];
        const newCoins = s.coins + Math.floor(toKRW(amount, currency) / 1000) + 1;
        const newTotalRecords = s.totalRecords + 1;

        // 월 한정 덕질 카운트 (직접 입력과 동일하게 처리)
        const cm = new Date().getMonth();
        let mo = s.monthlyOtaku, mom = s.monthlyOtakuMonth;
        if (category === 'otaku') {
          if (s.monthlyOtakuMonth !== cm) { mo = 1; mom = cm; } else { mo++; }
        }

        // 이벤트 스티커 해금 체크
        const stickers = [...s.stickers];
        EVENTS.forEach(event => {
          let completed = false;
          if (event.type === 'otaku' && mo >= event.target) completed = true;
          if (event.type === 'record' && newTotalRecords >= event.target) completed = true;
          if (event.type === 'night' && s.nightStreak >= event.target) completed = true;
          if (completed && !stickers.includes(event.reward)) {
            stickers.push(event.reward);
          }
        });

        const next: AccountState = {
          ...s, expenses,
          totalRecords: newTotalRecords,
          drawProgress: s.drawProgress + 1,
          coins: newCoins,
          monthlyOtaku: mo, monthlyOtakuMonth: mom,
          stickers,
        };
        persistAcct(next);
        return next;
      });
    },

    // 카테고리별 건물 1회 레벨업 (영수증 저장 후 카테고리당 1회 호출)
    levelUpBuildingForCategory: (category) => {
      set((s) => {
        const buildingId = CATEGORY_BUILDING_MAP[category];
        if (!buildingId) return s;
        let buildings = [...s.buildings];
        buildings = applyBuildingUpdate(buildings, buildingId);
        const villageLevel = Math.floor((buildings.length + 1) / 3) + 1;
        const next = { ...s, buildings, villageLevel };
        persistAcct(next);
        return next;
      });
    },

    editExpense: (id, name, amount, category, memo = '', currency) => {
      const s = get();
      const expenses = s.expenses.map(e => e.id === id ? { ...e, name, amount, category, memo, ...(currency ? { currency } : {}) } : e);
      set({ expenses });
    },

    deleteExpense: (id) => {
      const s = get();
      const expenses = s.expenses.filter(e => e.id !== id);
      set({ expenses });
    },

    drawSticker: () => {
      const s = get();
      if (s.drawProgress < 5) return null;
      const roll = Math.random() * 100;
      const rarity = roll < 3 ? 'legendary' : roll < 15 ? 'epic' : roll < 40 ? 'rare' : 'common';
      const pool = STICKERS.filter(st => st.rarity === rarity);
      const sticker = pool[Math.floor(Math.random() * pool.length)];
      const isNew = !s.stickers.includes(sticker.id);
      let gems = s.gems, coins = s.coins;
      if (sticker.rarity === 'epic') gems++;
      if (sticker.rarity === 'legendary') { gems += 3; coins += 50; }
      const next: AccountState = {
        ...s,
        drawProgress: s.drawProgress - 5,
        stickers: isNew ? [...s.stickers, sticker.id] : s.stickers,
        gems, coins,
      };
      persistAcct(next);
      set(next);
      // 뽑은 스티커를 그대로 반환 → UI 팝업이 저장된 것과 동일하게 표시
      return { sticker, isNew };
    },

    // 보석 확정 뽑기: 보석을 소모하고 에픽 이상 스티커 보장 (뽑기 게이지 불필요)
    drawStickerGuaranteed: () => {
      const s = get();
      if (s.gems < GEM_COSTS.guaranteedDraw) return null;
      const roll = Math.random() * 100;
      const rarity = roll < 30 ? 'legendary' : 'epic'; // 30% 레전더리, 70% 에픽
      const pool = STICKERS.filter(st => st.rarity === rarity);
      const sticker = pool[Math.floor(Math.random() * pool.length)];
      const isNew = !s.stickers.includes(sticker.id);
      const next: AccountState = {
        ...s,
        gems: s.gems - GEM_COSTS.guaranteedDraw,
        stickers: isNew ? [...s.stickers, sticker.id] : s.stickers,
      };
      persistAcct(next);
      set(next);
      return { sticker, isNew };
    },

    buyBuilding: (id) => {
      const b = BUILDINGS.find(x => x.id === id);
      if (!b) return;
      set((s) => {
        if (s.coins < b.cost) return s;
        const existingBuilding = s.buildings.find(bi => bi.id === id);
        let buildings: Building[];
        if (existingBuilding) {
          if (existingBuilding.level >= MAX_BUILDING_LEVEL) return s;
          buildings = s.buildings.map(bi => bi.id === id ? { ...bi, level: bi.level + 1 } : bi);
        } else {
          buildings = [...s.buildings, { id, level: 1 }];
        }
        const next: AccountState = {
          ...s, coins: s.coins - b.cost,
          buildings,
          villageLevel: Math.floor((buildings.length + 1) / 3) + 1,
        };
        persistAcct(next);
        return next;
      });
    },

    // 건물을 마을 내 임의 좌표로 이동 (자유 배치)
    moveBuildingTo: (id, x, y) => {
      set((s) => {
        const buildings = s.buildings.map(b => b.id === id ? { ...b, x, y } : b);
        const next = { ...s, buildings };
        persistAcct(next);
        return next;
      });
    },

    // 두 건물의 마을 내 위치(배열 순서) 교환
    swapBuildings: (idA, idB) => {
      set((s) => {
        const ia = s.buildings.findIndex(b => b.id === idA);
        const ib = s.buildings.findIndex(b => b.id === idB);
        if (ia < 0 || ib < 0 || ia === ib) return s;
        const buildings = [...s.buildings];
        [buildings[ia], buildings[ib]] = [buildings[ib], buildings[ia]];
        const next = { ...s, buildings };
        persistAcct(next);
        return next;
      });
    },

    // 건물 철거 (삭제)
    removeBuilding: (id) => {
      set((s) => {
        const buildings = s.buildings.filter(b => b.id !== id);
        // 철거된 건물에 배치된 시민은 배치 해제
        const citizenList = s.citizenList.map(c =>
          c.assignedBuilding === id ? { ...c, assignedBuilding: null } : c
        );
        // 도둑 이벤트 대상에서 이 건물 제거 (남은 대상 없으면 이벤트 해제)
        let thiefEvent = s.thiefEvent;
        if (thiefEvent?.active) {
          const remaining = thiefEvent.targets.filter(t => t.buildingId !== id);
          thiefEvent = remaining.length > 0 ? { ...thiefEvent, targets: remaining } : null;
        }
        const next: AccountState = {
          ...s,
          buildings,
          citizenList,
          thiefEvent,
          villageLevel: Math.floor((buildings.length + 1) / 3) + 1,
        };
        persistAcct(next);
        return next;
      });
    },

    recordNightEat: () => {
      set((s) => {
        const next: AccountState = {
          ...s, lastNightEat: new Date().toISOString(), nightStreak: 0, praisedToday: false,
          // 달력에 오늘을 '먹은 날'로 표시 (false = 먹음)
          nightCheckHistory: { ...s.nightCheckHistory, [todayFn()]: false },
        };
        persistAcct(next);
        return next;
      });
    },

    recordNightEatWithDetails: (food, quantity, time, reason, emotion) => {
      set((s) => {
        const record: NightEatRecord = {
          id: nextExpenseId(),
          food,
          quantity,
          time,
          reason,
          emotion,
          date: todayFn(),
        };
        const next: AccountState = {
          ...s,
          lastNightEat: new Date().toISOString(),
          nightStreak: 0,
          praisedToday: false,
          nightEatRecords: [record, ...s.nightEatRecords].slice(0, 50),
          // 달력에 오늘을 '먹은 날'로 표시 (false = 먹음)
          nightCheckHistory: { ...s.nightCheckHistory, [todayFn()]: false },
        };
        persistAcct(next);
        return next;
      });
    },

    checkNightSnack: () => {
      const todayStr = todayFn();
      set((s) => {
        if (s.lastOpenDate === todayStr) return s;
        let ns = s.nightStreak;
        const le = s.lastNightEat;
        if (le) {
          const eatDate = new Date(le);
          const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
          ns = eatDate.toISOString().slice(0, 10) === yesterday ? 0 : s.nightStreak + 1;
        } else {
          ns++;
        }
        const next: AccountState = { ...s, lastOpenDate: todayStr, nightStreak: ns };
        persistAcct(next);
        return next;
      });
    },

    // 달력에서 날짜 클릭 → '안 먹음(칭찬)' 표시 토글 (먹은 날은 변경 불가, UI에서 차단)
    toggleNightClear: (date) => {
      set((s) => {
        const h = { ...s.nightCheckHistory };
        if (h[date] === false) return s; // 먹은 날은 토글하지 않음
        if (h[date] === true) {
          delete h[date]; // 표시 해제
        } else {
          h[date] = true; // 안 먹음(칭찬) 표시
        }
        const next: AccountState = { ...s, nightCheckHistory: h };
        persistAcct(next);
        return next;
      });
    },

    // 시민 생성 (고용 가능 슬롯이 있을 때만)
    generateCitizen: () => {
      const s = get();
      const maxCitizens = s.villageLevel * 2; // 마을 레벨 * 2명까지 고용 가능
      const hiredCount = s.citizenList.filter(c => c.hired).length;
      if (hiredCount >= maxCitizens) return null;
      
      const existingNames = s.citizenList.map(c => c.name);
      const newCitizen = generateRandomCitizen(existingNames);
      set((s) => {
        const next = { ...s, citizenList: [...s.citizenList, newCitizen] };
        persistAcct(next);
        return next;
      });
      return newCitizen;
    },

    // 고용 대기 중인 시민 삭제 (퇴출)
    dismissCitizen: (citizenId: string) => {
      set((s) => {
        const citizenList = s.citizenList.filter(c => c.id !== citizenId);
        const next = { ...s, citizenList };
        persistAcct(next);
        return next;
      });
    },

    // 시민 고용
    hireCitizen: (citizenId) => {
      set((s) => {
        const maxCitizens = s.villageLevel * 2;
        const hiredCount = s.citizenList.filter(c => c.hired).length;
        if (hiredCount >= maxCitizens) return s;
        
        const hireCost = 50; // 고용 비용
        if (s.coins < hireCost) return s;
        
        const citizenList = s.citizenList.map(c => 
          c.id === citizenId ? { ...c, hired: true } : c
        );
        const next = { ...s, citizenList, coins: s.coins - hireCost, citizens: hiredCount + 1 };
        persistAcct(next);
        return next;
      });
    },

    // 고용 대기 중인 시민을 가능한 만큼 한꺼번에 고용 (고용 슬롯·코인 한도 내에서)
    hireAllCitizens: () => {
      const s = get();
      const maxCitizens = s.villageLevel * 2;
      const hireCost = 50;
      let hiredCount = s.citizenList.filter(c => c.hired).length;
      let coins = s.coins;
      const hiredIds: string[] = [];
      for (const c of s.citizenList) {
        if (c.hired) continue;
        if (hiredCount >= maxCitizens || coins < hireCost) break;
        hiredIds.push(c.id);
        hiredCount++;
        coins -= hireCost;
      }
      if (hiredIds.length === 0) return 0;
      set((st) => {
        const citizenList = st.citizenList.map(c =>
          hiredIds.includes(c.id) ? { ...c, hired: true } : c
        );
        const next = { ...st, citizenList, coins, citizens: citizenList.filter(c => c.hired).length };
        persistAcct(next);
        return next;
      });
      return hiredIds.length;
    },

    // 시민을 건물에 배치
    assignCitizen: (citizenId, buildingId) => {
      set((s) => {
        const citizenList = s.citizenList.map(c =>
          c.id === citizenId ? { ...c, assignedBuilding: buildingId } : c
        );
        const next = { ...s, citizenList };
        persistAcct(next);
        return next;
      });
    },

    // 고용된 시민을 각자 가장 잘하는 스탯의 건물에 자동 배치
    autoAssignCitizens: () => {
      const s = get();
      const owned = s.buildings;
      const hired = s.citizenList.filter(c => c.hired);
      if (owned.length === 0 || hired.length === 0) return 0;
      let assignedCount = 0;
      const citizenList = s.citizenList.map((c) => {
        if (!c.hired) return c;
        // 보유 건물 중, 그 건물의 핵심 스탯 점수가 가장 높은 곳으로 배치
        let bestBuilding: string | null = null;
        let bestScore = -1;
        owned.forEach((b) => {
          const stat = BUILDING_PRIMARY_STAT[b.id] || 'service';
          const score = c.stats[stat];
          if (score > bestScore) { bestScore = score; bestBuilding = b.id; }
        });
        if (bestBuilding && c.assignedBuilding !== bestBuilding) assignedCount++;
        return bestBuilding ? { ...c, assignedBuilding: bestBuilding } : c;
      });
      set((st) => {
        const next = { ...st, citizenList };
        persistAcct(next);
        return next;
      });
      return assignedCount;
    },

    // 보석으로 시민 능력치 다시 뽑기 (리롤)
    rerollCitizenStats: (citizenId) => {
      const s = get();
      if (s.gems < GEM_COSTS.rerollCitizen) return false;
      if (!s.citizenList.some(c => c.id === citizenId)) return false;
      const citizenList = s.citizenList.map(c => c.id === citizenId ? {
        ...c,
        stats: {
          cooking: Math.floor(Math.random() * 11),
          cleaning: Math.floor(Math.random() * 11),
          service: Math.floor(Math.random() * 11),
          luck: Math.floor(Math.random() * 11),
          charm: Math.floor(Math.random() * 11),
        },
      } : c);
      set((st) => {
        const next = { ...st, citizenList, gems: st.gems - GEM_COSTS.rerollCitizen };
        persistAcct(next);
        return next;
      });
      return true;
    },

    // 시민 해고
    fireCitizen: (citizenId) => {
      set((s) => {
        const citizenList = s.citizenList.filter(c => c.id !== citizenId);
        const hiredCount = citizenList.filter(c => c.hired).length;
        const next = { ...s, citizenList, citizens: hiredCount };
        persistAcct(next);
        return next;
      });
    },

    // 지출 줄이고 싶은 카테고리 토글
    toggleReducedCategory: (category) => {
      set((s) => {
        const reducedCategories = s.reducedCategories.includes(category)
          ? s.reducedCategories.filter(c => c !== category)
          : [...s.reducedCategories, category];
        const next = { ...s, reducedCategories };
        persistAcct(next);
        return next;
      });
    },

    // 도둑 이벤트 발생 (35% 확률, 대상 2개 이상이면 30% 확률로 2곳 동시) → 발생하면 true 반환
    // categories: 방금 지출한 카테고리들. 그중 '지출 감소 목표'로 설정된 카테고리의 건물만 대상이 됨
    triggerThiefEvent: (categories) => {
      const s = get();
      if (s.thiefEvent?.active) return false; // 이미 도둑 이벤트 진행 중

      // 방금 지출한 카테고리 ∩ 지출감소 목표 → 해당 건물만 대상 (예: 필라테스=건강 → 헬스장만)
      const targetBuildingIds = new Set(
        (categories || [])
          .filter(c => s.reducedCategories.includes(c) && CATEGORY_BUILDING_MAP[c])
          .map(c => CATEGORY_BUILDING_MAP[c])
      );
      const targetBuildings = s.buildings.filter(b => targetBuildingIds.has(b.id));

      if (targetBuildings.length === 0) return false;

      // 도둑 등장 확률 (THIEF_CHANCE)
      if (Math.random() > THIEF_CHANCE) return false;

      const count = (targetBuildings.length >= 2 && Math.random() < 0.3) ? 2 : 1;
      const picked = pickDistinct(targetBuildings, count);
      const targets = picked.map(b => ({ buildingId: b.id, damage: Math.floor(Math.random() * 100) + 50 }));

      set((st) => {
        const next = {
          ...st,
          thiefEvent: { targets, active: true }
        };
        persistAcct(next);
        return next;
      });
      return true;
    },

    // 강제로 도둑 이벤트 발생 (테스트용: 대상이 2개 이상이면 2곳 동시 발생)
    forceThiefEvent: () => {
      const s = get();
      const targetBuildings = s.buildings.filter(b =>
        s.reducedCategories.some(cat => CATEGORY_BUILDING_MAP[cat] === b.id)
      );
      if (targetBuildings.length === 0) return;
      const count = Math.min(2, targetBuildings.length);
      const picked = pickDistinct(targetBuildings, count);
      const targets = picked.map(b => ({ buildingId: b.id, damage: Math.floor(Math.random() * 100) + 50 }));
      set((st) => {
        const next = {
          ...st,
          thiefEvent: { targets, active: true }
        };
        persistAcct(next);
        return next;
      });
    },

    // 코인 충전 (디버그용)
    addCoins: (amount: number) => {
      set((s) => {
        const next = { ...s, coins: s.coins + amount };
        persistAcct(next);
        return next;
      });
    },

    // 스티커 뽑기 횟수 충전 (디버그용)
    addDrawProgress: (amount: number) => {
      set((s) => {
        const next = { ...s, drawProgress: s.drawProgress + amount };
        persistAcct(next);
        return next;
      });
    },

    // 보석 충전 (디버그용)
    addGems: (amount: number) => {
      set((s) => {
        const next = { ...s, gems: s.gems + amount };
        persistAcct(next);
        return next;
      });
    },

    // 1분마다 호출: 건물 기본수익 + 시민 보너스를 코인에 적립 (시간당 수익 ÷ 60)
    collectIncome: () => {
      set((s) => {
        const hourly = computeHourlyIncome(s.buildings, s.citizenList);
        const gain = Math.floor(hourly / 60);
        if (gain <= 0) return s;
        const next = { ...s, coins: s.coins + gain };
        persistAcct(next);
        return next;
      });
    },

    // 전체 초기화 (마을·영수증·스티커·시민·야식 등 모든 기록 삭제)
    resetAll: () => {
      set(() => {
        const fresh = defaultAcctState();
        persistAcct(fresh as AccountState);
        return fresh;
      });
    },

    // 근무 기록 (알바/회사)
    recordWork: (name, amount, memo = '') => {
      set((s) => {
        const expenses = [{ id: nextExpenseId(), name, amount, category: 'work', memo, date: todayFn(), time: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) }, ...s.expenses];
        const newCoins = s.coins + Math.floor(amount / 1000) + 1;
        const newTotalRecords = s.totalRecords + 1;

        let buildings = [...s.buildings];
        const buildingId = CATEGORY_BUILDING_MAP['work'];
        if (buildingId) {
          buildings = applyBuildingUpdate(buildings, buildingId);
        }

        const villageLevel = Math.floor((buildings.length + 1) / 3) + 1;

        const next: AccountState = {
          ...s, expenses,
          totalRecords: newTotalRecords,
          drawProgress: s.drawProgress + 1,
          coins: newCoins,
          buildings,
          villageLevel,
        };
        persistAcct(next);
        return next;
      });
    },

    // 도둑 피해 복구 (건물 하나씩) — 코인 차감 후 해당 건물만 대상에서 제거
    repairBuilding: (buildingId) => {
      set((s) => {
        if (!s.thiefEvent?.active) return s;
        const target = s.thiefEvent.targets.find(t => t.buildingId === buildingId);
        if (!target || s.coins < target.damage) return s;
        const remaining = s.thiefEvent.targets.filter(t => t.buildingId !== buildingId);
        const next = {
          ...s,
          coins: s.coins - target.damage,
          thiefEvent: remaining.length > 0 ? { ...s.thiefEvent, targets: remaining } : null,
        };
        persistAcct(next);
        return next;
      });
    },

    // 보석으로 도둑 즉시 격퇴 (코인 피해 없이 해결)
    bustThief: () => {
      const s = get();
      if (!s.thiefEvent?.active) return false;
      if (s.gems < GEM_COSTS.bustThief) return false;
      set((st) => {
        const next = { ...st, gems: st.gems - GEM_COSTS.bustThief, thiefEvent: null };
        persistAcct(next);
        return next;
      });
      return true;
    },
  };
});