'use client';

import { useState, useRef, useEffect } from 'react';
import { BUILDINGS, getBuildingEvolution, CATEGORY_BUILDING_MAP, CATEGORIES, computeHourlyIncome, GEM_COSTS, THIEF_CHANCE, type Building, type Citizen } from '@/store/account-store';
import { createConfetti } from './utils';

interface VillagePageProps {
  buildings: Building[];
  villageLevel: number;
  citizens: number;
  citizenList: Citizen[];
  coins: number;
  gems: number;
  thiefEvent: { targets: { buildingId: string; damage: number }[]; active: boolean } | null;
  reducedCategories: string[];
  onBuyBuilding: (id: string) => void;
  onRemoveBuilding: (id: string) => void;
  onSwapBuildings: (idA: string, idB: string) => void;
  onMoveBuilding: (id: string, x: number, y: number) => void;
  onShowToast: (icon: string, msg: string) => void;
  onGenerateCitizen: () => Citizen | null;
  onHireCitizen: (id: string) => void;
  onHireAllCitizens: () => number;
  onAssignCitizen: (citizenId: string, buildingId: string) => void;
  onAutoAssignCitizens: () => number;
  onRerollCitizen: (id: string) => boolean;
  onBustThief: () => boolean;
  onFireCitizen: (id: string) => void;
  onToggleReducedCategory: (cat: string) => void;
  onRepairBuilding: (buildingId: string) => void;
  onTriggerThiefEvent: () => void;
  onForceThiefEvent: () => void;
  onDismissCitizen: (id: string) => void;
  onAddCoins: (amount: number) => void;
  onRecordWork: (name: string, amount: number, memo?: string) => void;
}

const POSITIONS = [
  { x: 12, y: 44 }, { x: 31, y: 41 }, { x: 50, y: 44 }, { x: 69, y: 41 }, { x: 88, y: 44 },
  { x: 21, y: 56 }, { x: 40, y: 58 }, { x: 59, y: 55 }, { x: 78, y: 57 },
  { x: 12, y: 68 }, { x: 31, y: 70 }, { x: 50, y: 67 }, { x: 69, y: 70 }, { x: 88, y: 68 },
  { x: 21, y: 80 }, { x: 40, y: 82 }, { x: 59, y: 79 }, { x: 78, y: 81 },
  { x: 12, y: 92 }, { x: 31, y: 93 }, { x: 50, y: 92 }, { x: 69, y: 93 }, { x: 88, y: 92 },
];

// 슬롯 수를 넘는 건물도 항상 위치를 갖도록 (재생성된 건물이 숨지 않게)
function posFor(i: number) {
  if (i < POSITIONS.length) return POSITIONS[i];
  const col = i % 5;
  const row = Math.floor(i / 5);
  return { x: 12 + col * 19, y: 44 + row * 12 };
}

const STAT_LABELS: Record<string, { label: string; icon: string }> = {
  cooking: { label: '요리', icon: '🍳' },
  cleaning: { label: '청소', icon: '🧹' },
  service: { label: '서비스', icon: '💁' },
  luck: { label: '운', icon: '🍀' },
  charm: { label: '매력', icon: '✨' },
};

function StatBar({ value, max = 10 }: { value: number; max?: number }) {
  return (
    <div style={{ display: 'flex', gap: 2, alignItems: 'center' }}>
      {Array.from({ length: max }).map((_, i) => (
        <div
          key={i}
          style={{
            width: 6,
            height: 12,
            borderRadius: 2,
            background: i < value ? 'var(--primary)' : 'rgba(255,255,255,0.1)',
          }}
        />
      ))}
      <span style={{ fontSize: '0.7em', color: 'var(--text-light)', marginLeft: 4 }}>{value}</span>
    </div>
  );
}

export function VillagePage({
  buildings,
  villageLevel,
  citizens,
  citizenList,
  coins,
  gems,
  thiefEvent,
  reducedCategories,
  onBuyBuilding,
  onRemoveBuilding,
  onSwapBuildings,
  onMoveBuilding,
  onShowToast,
  onGenerateCitizen,
  onHireCitizen,
  onHireAllCitizens,
  onAssignCitizen,
  onAutoAssignCitizens,
  onRerollCitizen,
  onBustThief,
  onFireCitizen,
  onToggleReducedCategory,
  onRepairBuilding,
  onTriggerThiefEvent,
  onForceThiefEvent,
  onDismissCitizen,
  onAddCoins,
  onRecordWork,
}: VillagePageProps) {
  const [tab, setTab] = useState<'buildings' | 'citizens' | 'defense' | 'work'>('buildings');
  const [assignModal, setAssignModal] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [moveMode, setMoveMode] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const sceneRef = useRef<HTMLDivElement>(null);

  // 지도 테마: 밤하늘 / 양피지(기존 단순 아이콘) / RPG(일러스트) — localStorage 저장
  type MapTheme = 'night' | 'parchment' | 'rpg';
  const THEME_ORDER: MapTheme[] = ['night', 'parchment', 'rpg'];
  const THEME_LABEL: Record<MapTheme, string> = { night: '🌙 밤하늘', parchment: '📜 양피지', rpg: '⚔️ RPG' };
  const [mapTheme, setMapTheme] = useState<MapTheme>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('villageMapTheme') as MapTheme) || 'rpg';
    }
    return 'rpg';
  });
  const toggleMapTheme = () => setMapTheme((t) => {
    const next = THEME_ORDER[(THEME_ORDER.indexOf(t) + 1) % THEME_ORDER.length];
    if (typeof window !== 'undefined') localStorage.setItem('villageMapTheme', next);
    return next;
  });
  const isRpg = mapTheme === 'rpg';

  // 레벨업 황금 이펙트: 직전 레벨과 비교해 오른 건물 표시
  const prevLevels = useRef<Record<string, number>>({});
  const [leveledUp, setLeveledUp] = useState<Set<string>>(new Set());
  useEffect(() => {
    const justLeveled: string[] = [];
    buildings.forEach((b) => {
      const prev = prevLevels.current[b.id];
      if (prev !== undefined && b.level > prev) justLeveled.push(b.id);
      prevLevels.current[b.id] = b.level;
    });
    if (justLeveled.length > 0) {
      setLeveledUp((s) => new Set([...s, ...justLeveled]));
      const t = setTimeout(() => {
        setLeveledUp((s) => { const n = new Set(s); justLeveled.forEach((i) => n.delete(i)); return n; });
      }, 1500);
      return () => clearTimeout(t);
    }
  }, [buildings]);

  // 건물의 실제 위치 (사용자 지정 좌표가 있으면 그곳, 없으면 기본 슬롯)
  const posFn = (b: Building, i: number) => (b.x != null && b.y != null ? { x: b.x, y: b.y } : posFor(i));

  // 마우스/터치 좌표를 마을 장면 기준 % 로 변환
  const pctFromEvent = (e: React.PointerEvent) => {
    const rect = sceneRef.current?.getBoundingClientRect();
    if (!rect) return { x: 50, y: 50 };
    return {
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    };
  };
  const startDrag = (e: React.PointerEvent, buildingId: string) => {
    if (!moveMode) return;
    e.preventDefault();
    setDragId(buildingId);
    setDragPos(pctFromEvent(e));
  };
  const onScenePointerMove = (e: React.PointerEvent) => {
    if (!dragId) return;
    setDragPos(pctFromEvent(e));
  };
  const endDrag = (e: React.PointerEvent) => {
    if (!dragId) { return; }
    const p = pctFromEvent(e);
    // 떨어뜨린 위치로 자유 배치 (위/아래 어디든 이동 가능). 화면 안쪽으로 약간 제한
    const x = Math.max(6, Math.min(94, p.x));
    const y = Math.max(40, Math.min(95, p.y));
    onMoveBuilding(dragId, x, y);
    onShowToast('📍', '건물을 옮겼어요!');
    setDragId(null);
    setDragPos(null);
  };
  const [workName, setWorkName] = useState('');
  const [workAmount, setWorkAmount] = useState('');
  const [workMemo, setWorkMemo] = useState('');

  const maxCitizens = villageLevel * 2;
  const hiredCitizens = citizenList.filter(c => c.hired);
  const hourlyIncome = computeHourlyIncome(buildings, citizenList);
  const availableBuildings = BUILDINGS.filter((b) => {
    const owned = buildings.find((ob) => ob.id === b.id);
    return !owned || owned.level < 5;
  }).sort((a, b) => {
    // 보유 중(레벨업 가능)인 건물을 먼저 보여줘 slice(0,6)에 잘리지 않게 함
    const aOwned = buildings.some((ob) => ob.id === a.id);
    const bOwned = buildings.some((ob) => ob.id === b.id);
    return aOwned === bOwned ? 0 : aOwned ? -1 : 1;
  });

  const handleGenerate = () => {
    const c = onGenerateCitizen();
    if (!c) {
      onShowToast('⚠️', '고용 슬롯이 가득 찼습니다!');
    } else {
      onShowToast('🎲', `${c.icon} ${c.name} 등장!`);
      createConfetti();
    }
  };

  return (
    <>
      {/* 도둑 이벤트 배너 */}
      {thiefEvent?.active && (
        <div className="acct-card" style={{ background: 'linear-gradient(135deg, rgba(200,50,50,0.3), rgba(150,30,30,0.2))', border: '2px solid rgba(255,100,100,0.4)' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2em', marginBottom: 8 }}>
              🦹 도둑 등장!{thiefEvent.targets.length > 1 ? ' (2곳 동시!)' : ''}
            </div>
            <div style={{ fontSize: '0.9em', color: 'var(--text-light)', marginBottom: 12 }}>
              피해 건물을 하나씩 복구하세요
            </div>
            {/* 건물별 개별 복구 */}
            {thiefEvent.targets.map((t) => {
              const evo = getBuildingEvolution(t.buildingId, buildings.find(b => b.id === t.buildingId)?.level || 1);
              return (
                <div key={t.buildingId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 8px', marginBottom: 6, background: 'rgba(0,0,0,0.25)', borderRadius: 10 }}>
                  <span style={{ fontSize: '0.9em', fontWeight: 700 }}>{evo.icon} {evo.name}</span>
                  <button
                    className="btn btn-primary"
                    style={{ fontSize: '0.8em', padding: '5px 10px' }}
                    onClick={() => {
                      if (coins < t.damage) {
                        onShowToast('⚠️', '코인이 부족해요!');
                        return;
                      }
                      onRepairBuilding(t.buildingId);
                      onShowToast('🔧', `${evo.name} 복구 완료!`);
                      createConfetti();
                    }}
                  >
                    🔧 복구 ({t.damage}코인)
                  </button>
                </div>
              );
            })}
            <button
              className="btn btn-secondary"
              style={{ marginTop: 4 }}
              disabled={gems < GEM_COSTS.bustThief}
              onClick={() => {
                if (onBustThief()) {
                  onShowToast('💎', '도둑을 즉시 격퇴했어요!');
                  createConfetti();
                } else {
                  onShowToast('⚠️', `보석이 부족해요 (${GEM_COSTS.bustThief}💎 필요)`);
                }
              }}
            >
              💎 한꺼번에 즉시 격퇴 ({GEM_COSTS.bustThief}💎)
            </button>
          </div>
        </div>
      )}

      {/* 마을 장면 */}
      <div className="acct-card" style={{ padding: 8 }}>
        <div
          className={`village-scene ${mapTheme}`}
          ref={sceneRef}
          onPointerMove={onScenePointerMove}
          onPointerUp={endDrag}
          onPointerLeave={endDrag}
        >
          {/* RPG 테마: 고퀄 배경 일러스트 */}
          {isRpg && (
            <img className="village-bg" src="/building-cache/_bg.png?v=2" alt="" />
          )}
          {/* 밤하늘/양피지(단순 아이콘) 테마: 별 + CSS/SVG 장식 */}
          {!isRpg && <div className="village-sky" />}
          {!isRpg && (
            <svg className="village-scenery" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M0,40 L9,30 L16,37 L26,24 L36,36 L48,27 L60,35 L70,22 L80,34 L90,28 L100,38 L100,43 L0,43 Z" fill="var(--map-mtn1)" />
              <path d="M0,41 L12,33 L22,39 L34,30 L46,38 L58,31 L70,39 L82,32 L94,39 L100,36 L100,44 L0,44 Z" fill="var(--map-mtn2)" />
              <ellipse cx="19" cy="90" rx="15" ry="4.5" fill="var(--map-water-fill)" stroke="var(--map-water)" strokeWidth="0.4" />
              <path d="M19,90 Q33,82 27,73 Q22,65 40,60" fill="none" stroke="var(--map-water)" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          )}
          {/* 건물을 잇는 여정의 길 */}
          {buildings.length > 1 && (
            <svg className="village-scenery" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path
                d={buildings.map((b, i) => { const p = posFn(b, i); return `${i === 0 ? 'M' : 'L'}${p.x},${p.y - 2}`; }).join(' ')}
                fill="none" stroke="var(--map-path)" strokeWidth="0.7" strokeDasharray="1.5 2" strokeLinecap="round" strokeLinejoin="round"
              />
            </svg>
          )}
          {!isRpg && <div className="village-ground" />}
          {/* 장식용 나무·깃발 (단순 아이콘 테마만 — RPG는 배경 이미지에 포함) */}
          {!isRpg && [{ x: 5, y: 50, s: 1.4 }, { x: 95, y: 48, s: 1.2 }, { x: 4, y: 78, s: 1.7 }, { x: 96, y: 80, s: 1.5 }].map((t, i) => (
            <span key={`tree-${i}`} style={{ position: 'absolute', left: `${t.x}%`, top: `${t.y}%`, transform: 'translate(-50%,-50%)', fontSize: `${t.s}em`, opacity: 0.45, zIndex: 1, pointerEvents: 'none', filter: 'drop-shadow(0 0 3px rgba(0,0,0,0.5))' }}>🌲</span>
          ))}
          {!isRpg && [{ x: '27%', y: '24%', c: 'rgba(200,90,90,0.85)' }, { x: '70%', y: '20%', c: 'rgba(90,140,200,0.85)' }].map((f, i) => (
            <svg key={`flag-${i}`} viewBox="0 0 20 24" style={{ position: 'absolute', left: f.x, top: f.y, width: 13, height: 16, opacity: 0.7, zIndex: 1, pointerEvents: 'none' }}>
              <line x1="3" y1="2" x2="3" y2="22" stroke="rgba(201,169,97,0.85)" strokeWidth="1.3" />
              <path d="M3,2 L16,5 L3,9 Z" fill={f.c} />
            </svg>
          ))}
          {/* 나침반 */}
          <svg viewBox="0 0 100 100" style={{ position: 'absolute', right: 10, bottom: 10, width: 42, height: 42, opacity: 0.55, zIndex: 2, pointerEvents: 'none' }}>
            <circle cx="50" cy="50" r="45" fill="rgba(10,15,25,0.4)" stroke="rgba(201,169,97,0.85)" strokeWidth="3" />
            <polygon points="50,10 57,50 50,90 43,50" fill="rgba(238,214,150,0.9)" />
            <polygon points="10,50 50,43 90,50 50,57" fill="rgba(201,169,97,0.4)" />
            <circle cx="50" cy="50" r="4" fill="#eed696" />
            <text x="50" y="26" textAnchor="middle" fontSize="17" fontWeight="bold" fill="#eed696">N</text>
          </svg>
          <div className="village-banner">✦ 나니아의 숲 ✦</div>
          {/* 지도 테마 토글 (밤하늘 → 양피지 → RPG) */}
          <button
            onClick={toggleMapTheme}
            title="지도 테마 전환 (밤하늘/양피지/RPG)"
            style={{
              position: 'absolute', top: 8, left: 8, zIndex: 11,
              fontSize: '0.7em', fontWeight: 700, padding: '5px 10px', borderRadius: 12,
              cursor: 'pointer', border: '1px solid rgba(201,169,97,0.6)',
              background: 'rgba(0,0,0,0.45)', color: 'var(--primary-light)',
            }}
          >
            {THEME_LABEL[mapTheme]}
          </button>
          {/* 위치 이동 토글 */}
          {buildings.length > 1 && (
            <button
              onClick={() => { setMoveMode(m => !m); setDragId(null); setDragPos(null); }}
              style={{
                position: 'absolute', top: 8, right: 8, zIndex: 11,
                fontSize: '0.7em', fontWeight: 700, padding: '5px 10px', borderRadius: 12,
                cursor: 'pointer', border: '1px solid rgba(201,169,97,0.6)',
                background: moveMode ? 'var(--primary)' : 'rgba(0,0,0,0.5)',
                color: moveMode ? '#0D1117' : 'var(--primary-light)',
              }}
            >
              {moveMode ? '✓ 완료' : '🔀 위치 이동'}
            </button>
          )}
          {moveMode && (
            <div style={{ position: 'absolute', top: 40, left: '50%', transform: 'translateX(-50%)', zIndex: 11, fontSize: '0.7em', color: 'var(--text-light)', background: 'rgba(0,0,0,0.5)', padding: '3px 10px', borderRadius: 10, whiteSpace: 'nowrap' }}>
              건물을 드래그해서 원하는 곳(위·아래 어디든)에 놓으면 이동돼요
            </div>
          )}
          {buildings.map((building: Building, i: number) => {
            const evo = getBuildingEvolution(building.id, building.level);
            const slot = posFn(building, i);
            const isDragging = dragId === building.id;
            const pos = isDragging && dragPos ? dragPos : slot;
            const assignedCitizens = hiredCitizens.filter(c => c.assignedBuilding === building.id);
            const underAttack = !!thiefEvent?.active && thiefEvent.targets.some(t => t.buildingId === building.id);
            const justLeveled = leveledUp.has(building.id);
            return (
              <div
                key={building.id}
                className={`village-building${underAttack ? ' under-attack' : ''}${justLeveled ? ' level-up' : ''}`}
                onPointerDown={(e) => startDrag(e, building.id)}
                style={{
                  left: `${pos.x}%`, top: `${pos.y}%`,
                  transform: `translate(-50%,-100%)${isDragging ? ' scale(1.15)' : ''}`,
                  borderRadius: 8,
                  touchAction: moveMode ? 'none' : undefined,
                  cursor: moveMode ? (isDragging ? 'grabbing' : 'grab') : undefined,
                  zIndex: isDragging ? 20 : justLeveled ? 8 : undefined,
                  opacity: isDragging ? 0.9 : undefined,
                  outline: moveMode ? '2px dashed rgba(201,169,97,0.6)' : undefined,
                  outlineOffset: 4,
                  transition: isDragging ? 'none' : undefined,
                }}
              >
                {underAttack && <div className="thief-alert">🚨</div>}
                {justLeveled && <div className="level-up-burst">✨</div>}
                <div className="b-icon">
                  {isRpg ? (
                    <img
                      src={`/building-cache/${building.id}_L${building.level}.png?v=3`}
                      alt={evo.name}
                      draggable={false}
                      onError={(e) => { const t = e.currentTarget; if (!t.dataset.fb) { t.dataset.fb = '1'; t.src = `/building-cache/${building.id}.png?v=3`; } }}
                      style={{ width: 42 + (building.level - 1) * 9, height: 42 + (building.level - 1) * 9 }}
                    />
                  ) : (
                    evo.icon
                  )}
                </div>
                <div className="b-name">
                  {evo.name}
                  {building.level > 1 && (
                    <span style={{ color: '#FFD700', marginLeft: 4 }}>LV.{building.level}</span>
                  )}
                </div>
                {assignedCitizens.length > 0 && (
                  <div
                    style={{
                      display: 'flex', gap: 1, justifyContent: 'center', alignItems: 'center',
                      marginTop: 2, padding: '1px 5px', borderRadius: 8,
                      background: 'rgba(0,0,0,0.45)', border: '1px solid rgba(201,169,97,0.35)',
                      width: 'fit-content', marginLeft: 'auto', marginRight: 'auto',
                    }}
                    title={`근무 중: ${assignedCitizens.map(c => c.name).join(', ')}`}
                  >
                    {assignedCitizens.map(c => (
                      <span key={c.id} style={{ fontSize: '0.5em', lineHeight: 1 }}>{c.icon}</span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 마을 정보 */}
      <div className="acct-card">
        <div className="card-title">🏘️ 마을 정보</div>
        <div style={{ display: 'flex', justifyContent: 'space-around', textAlign: 'center' }}>
          <div>
            <div style={{ fontSize: '1.5em', fontWeight: 900, color: 'var(--primary-light)' }}>{villageLevel}</div>
            <div style={{ fontSize: '0.75em', color: 'var(--text-light)' }}>마을 레벨</div>
          </div>
          <div>
            <div style={{ fontSize: '1.5em', fontWeight: 900, color: 'var(--primary-light)' }}>{buildings.length}</div>
            <div style={{ fontSize: '0.75em', color: 'var(--text-light)' }}>건물 수</div>
          </div>
          <div>
            <div style={{ fontSize: '1.5em', fontWeight: 900, color: 'var(--primary-light)' }}>{hiredCitizens.length}/{maxCitizens}</div>
            <div style={{ fontSize: '0.75em', color: 'var(--text-light)' }}>시민 (고용/최대)</div>
          </div>
        </div>
        <div style={{ marginTop: 12, padding: '10px 12px', background: 'rgba(255,215,0,0.08)', borderRadius: 10, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '0.85em', color: 'var(--text-light)' }}>⏱️ 시간당 수익</span>
          <span style={{ fontSize: '1.1em', fontWeight: 900, color: '#FFD700' }}>+{hourlyIncome.toLocaleString()}코인</span>
        </div>
      </div>

      {/* 탭 네비게이션 */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
      {(['buildings', 'citizens', 'work', 'defense'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              flex: 1,
              padding: '10px 0',
              borderRadius: 12,
              border: 'none',
              background: tab === t ? 'var(--primary)' : 'rgba(255,255,255,0.05)',
              color: tab === t ? '#000' : 'var(--text)',
              fontWeight: tab === t ? 900 : 400,
              cursor: 'pointer',
              fontSize: '0.85em',
            }}
          >
            {t === 'buildings' ? '🏪 건물' : t === 'citizens' ? '👥 시민' : t === 'work' ? '💰 수익' : '🛡️ 방어'}
          </button>
        ))}
      </div>

      {/* 건물 탭 */}
      {tab === 'buildings' && (
        <div className="acct-card">
          <div className="card-title">🏪 사용 가능한 건물</div>
          {availableBuildings.slice(0, 6).map((b) => {
            const owned = buildings.find((ob) => ob.id === b.id);
            const isUpgrade = !!owned;
            return (
              <div
                key={b.id}
                className="expense-item"
                onClick={() => {
                  if (coins < b.cost) {
                    onShowToast('⚠️', '코인이 부족해요!');
                    return;
                  }
                  onBuyBuilding(b.id);
                  const nextLevel = isUpgrade ? owned.level + 1 : 1;
                  const evo = getBuildingEvolution(b.id, nextLevel);
                  onShowToast('🏗️', isUpgrade ? `${evo.name}(으)로 진화!` : `${evo.name} 건설 완료!`);
                  createConfetti();
                }}
              >
                <div className="expense-icon">{isUpgrade ? getBuildingEvolution(b.id, owned.level + 1).icon : b.icon}</div>
                <div className="expense-info">
                  <div className="expense-name">
                    {isUpgrade ? `${owned.level}→${owned.level + 1} 진화` : b.name}
                  </div>
                  <div className="expense-meta">
                    {isUpgrade ? getBuildingEvolution(b.id, owned.level + 1).name : `수익: +${b.income}코인/시간`}
                  </div>
                </div>
                <div className="expense-amount" style={{ color: 'var(--primary)' }}>
                  {b.cost}코인
                </div>
              </div>
            );
          })}
          {availableBuildings.length === 0 && (
            <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-light)' }}>
              모든 건물이 최대 레벨입니다! 🎉
            </div>
          )}
        </div>
      )}

      {/* 보유 건물 관리 (철거) */}
      {tab === 'buildings' && buildings.length > 0 && (
        <div className="acct-card">
          <div className="card-title">🏛️ 보유 건물 관리 ({buildings.length}채)</div>
          {buildings.map((building) => {
            const evo = getBuildingEvolution(building.id, building.level);
            const isConfirming = pendingDelete === building.id;
            return (
              <div key={building.id} className="expense-item">
                <div className="expense-icon">{evo.icon}</div>
                <div className="expense-info">
                  <div className="expense-name">
                    {evo.name}
                    <span style={{ color: '#FFD700', marginLeft: 6, fontSize: '0.85em' }}>LV.{building.level}</span>
                  </div>
                  <div className="expense-meta">
                    {isConfirming ? '정말 철거할까요? 되돌릴 수 없어요' : '철거하면 다른 건물을 지을 공간이 생겨요'}
                  </div>
                </div>
                {isConfirming ? (
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '6px 10px', fontSize: '0.8em' }}
                      onClick={() => setPendingDelete(null)}
                    >
                      취소
                    </button>
                    <button
                      className="btn btn-primary"
                      style={{ padding: '6px 10px', fontSize: '0.8em', background: 'var(--red)', borderColor: 'var(--red)' }}
                      onClick={() => {
                        onRemoveBuilding(building.id);
                        onShowToast('🏗️', `${evo.name} 철거 완료`);
                        setPendingDelete(null);
                      }}
                    >
                      철거
                    </button>
                  </div>
                ) : (
                  <button
                    style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.1em', padding: '4px 8px' }}
                    title="철거"
                    onClick={() => setPendingDelete(building.id)}
                  >
                    🗑️
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 시민 탭 */}
      {tab === 'citizens' && (
        <>
          <div className="acct-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div className="card-title" style={{ margin: 0 }}>🎲 시민 뽑기 (50코인)</div>
              <button className="btn btn-secondary" onClick={handleGenerate} style={{ fontSize: '0.85em', padding: '6px 12px' }}>
                🎲 뽑기
              </button>
            </div>
            <div style={{ fontSize: '0.8em', color: 'var(--text-light)' }}>
              고용 가능: {hiredCitizens.length}/{maxCitizens}명 (마을 레벨 {villageLevel} × 2)
            </div>
          </div>

          {/* 미고용 시민 */}
          {citizenList.filter(c => !c.hired).length > 0 && (
            <div className="acct-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div className="card-title" style={{ margin: 0 }}>📋 고용 대기 중</div>
                <button
                  className="btn btn-primary"
                  style={{ fontSize: '0.8em', padding: '6px 12px' }}
                  onClick={() => {
                    const n = onHireAllCitizens();
                    if (n > 0) {
                      onShowToast('✅', `${n}명 일괄 고용 완료! (-${n * 50}코인)`);
                      createConfetti();
                    } else if (hiredCitizens.length >= maxCitizens) {
                      onShowToast('⚠️', '고용 슬롯이 가득 찼어요!');
                    } else {
                      onShowToast('⚠️', '코인이 부족해요!');
                    }
                  }}
                >
                  ⚡ 전부 고용
                </button>
              </div>
              {citizenList.filter(c => !c.hired).map((c) => (
                <div key={c.id} style={{ padding: 12, background: 'rgba(255,255,255,0.03)', borderRadius: 12, marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <div style={{ fontWeight: 700 }}>{c.icon} {c.name}</div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        className="btn btn-primary"
                        style={{ fontSize: '0.8em', padding: '4px 12px' }}
                        onClick={() => {
                          onHireCitizen(c.id);
                          onShowToast('✅', `${c.name} 고용 완료!`);
                        }}
                      >
                        고용 (50코인)
                      </button>
                      <button
                        className="btn btn-secondary"
                        style={{ fontSize: '0.8em', padding: '4px 12px', color: '#ff6b6b' }}
                        onClick={() => {
                          onDismissCitizen(c.id);
                          onShowToast('👋', `${c.name} 퇴출됨`);
                        }}
                      >
                        퇴출
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                    {Object.entries(c.stats).map(([key, val]) => (
                      <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.8em' }}>
                        <span>{STAT_LABELS[key]?.icon}</span>
                        <span style={{ color: 'var(--text-light)', width: 36 }}>{STAT_LABELS[key]?.label}</span>
                        <StatBar value={val} />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 고용된 시민 */}
          <div className="acct-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div className="card-title" style={{ margin: 0 }}>👥 고용된 시민</div>
              {hiredCitizens.length > 0 && (
                <button
                  className="btn btn-primary"
                  style={{ fontSize: '0.8em', padding: '6px 12px' }}
                  onClick={() => {
                    if (buildings.length === 0) {
                      onShowToast('⚠️', '먼저 건물을 지어주세요!');
                      return;
                    }
                    const n = onAutoAssignCitizens();
                    onShowToast('🤖', n > 0 ? `${n}명을 적성에 맞게 배치했어요!` : '이미 최적으로 배치돼 있어요');
                  }}
                >
                  🤖 자동 배치
                </button>
              )}
            </div>
            {hiredCitizens.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-light)' }}>
                고용된 시민이 없습니다
              </div>
            ) : (
              hiredCitizens.map((c) => {
                const assignedBuilding = c.assignedBuilding ? buildings.find(b => b.id === c.assignedBuilding) : null;
                const assignedEvo = assignedBuilding ? getBuildingEvolution(assignedBuilding.id, assignedBuilding.level) : null;
                return (
                  <div key={c.id} style={{ padding: 12, background: 'rgba(255,255,255,0.03)', borderRadius: 12, marginBottom: 8, border: '1px solid rgba(255,255,255,0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <div style={{ fontWeight: 700 }}>{c.icon} {c.name}</div>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          className="btn btn-secondary"
                          style={{ fontSize: '0.75em', padding: '4px 8px' }}
                          title={`보석 ${GEM_COSTS.rerollCitizen}개로 능력치 다시 뽑기`}
                          onClick={() => {
                            if (onRerollCitizen(c.id)) {
                              onShowToast('🎲', `${c.name}의 능력치를 다시 뽑았어요!`);
                            } else {
                              onShowToast('⚠️', `보석이 부족해요 (${GEM_COSTS.rerollCitizen}💎 필요)`);
                            }
                          }}
                        >
                          🎲 리롤 ({GEM_COSTS.rerollCitizen}💎)
                        </button>
                        <button
                          className="btn btn-secondary"
                          style={{ fontSize: '0.75em', padding: '4px 8px' }}
                          onClick={() => setAssignModal(c.id)}
                        >
                          📍 배치
                        </button>
                        <button
                          className="btn btn-secondary"
                          style={{ fontSize: '0.75em', padding: '4px 8px', color: '#ff6b6b' }}
                          onClick={() => {
                            onFireCitizen(c.id);
                            onShowToast('👋', `${c.name} 해고됨`);
                          }}
                        >
                          해고
                        </button>
                      </div>
                    </div>
                    {assignedEvo && (
                      <div style={{ fontSize: '0.85em', color: 'var(--primary-light)', marginBottom: 4 }}>
                        📍 배치: {assignedEvo.icon} {assignedEvo.name}
                      </div>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                      {Object.entries(c.stats).map(([key, val]) => (
                        <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.8em' }}>
                          <span>{STAT_LABELS[key]?.icon}</span>
                          <span style={{ color: 'var(--text-light)', width: 36 }}>{STAT_LABELS[key]?.label}</span>
                          <StatBar value={val} />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* 배치 모달 */}
          {assignModal && (
            <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setAssignModal(null)}>
              <div className="modal">
                <button className="modal-close" onClick={() => setAssignModal(null)}>✕</button>
                <div className="modal-title">📍 건물 배치</div>
                {buildings.map((b) => {
                  const evo = getBuildingEvolution(b.id, b.level);
                  return (
                    <div
                      key={b.id}
                      className="expense-item"
                      onClick={() => {
                        onAssignCitizen(assignModal, b.id);
                        onShowToast('📍', `${evo.name}에 배치 완료!`);
                        setAssignModal(null);
                      }}
                    >
                      <div className="expense-icon">{evo.icon}</div>
                      <div className="expense-info">
                        <div className="expense-name">{evo.name}</div>
                        <div className="expense-meta">LV.{b.level}</div>
                      </div>
                    </div>
                  );
                })}
                {buildings.length === 0 && (
                  <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-light)' }}>
                    배치할 건물이 없습니다
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* 근무 탭 */}
      {tab === 'work' && (
        <div className="acct-card">
          <div className="card-title">💰 수익 기록 (급여/알바)</div>
          <div style={{ fontSize: '0.85em', color: 'var(--text-light)', marginBottom: 12, lineHeight: 1.6 }}>
            급여·알바 등으로 번 수익을 기록하세요.<br/>
            기록할 때마다 <span style={{ color: '#FFD700' }}>저금통 → 금고 → 은행 → 투자회사 → 금융제국</span>으로 성장합니다!
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
            <input
              type="text"
              placeholder="회사명 / 알바처 (예: GS25 알바)"
              value={workName}
              onChange={(e) => setWorkName(e.target.value)}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                border: '1px solid rgba(255,255,255,0.1)',
                background: 'rgba(255,255,255,0.05)',
                color: 'var(--text)',
                fontSize: '0.9em',
              }}
            />
            <input
              type="number"
              placeholder="수익 금액 (예: 50000)"
              value={workAmount}
              onChange={(e) => setWorkAmount(e.target.value)}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                border: '1px solid rgba(255,255,255,0.1)',
                background: 'rgba(255,255,255,0.05)',
                color: 'var(--text)',
                fontSize: '0.9em',
              }}
            />
            <input
              type="text"
              placeholder="메모 (선택)"
              value={workMemo}
              onChange={(e) => setWorkMemo(e.target.value)}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                border: '1px solid rgba(255,255,255,0.1)',
                background: 'rgba(255,255,255,0.05)',
                color: 'var(--text)',
                fontSize: '0.9em',
              }}
            />
          </div>
          <button
            className="btn btn-primary"
            style={{ width: '100%', padding: '12px 0' }}
            onClick={() => {
              if (!workName.trim() || !workAmount) {
                onShowToast('️', '회사명과 금액을 입력해주세요');
                return;
              }
              const amount = parseInt(workAmount);
              if (amount <= 0) {
                onShowToast('️', '올바른 금액을 입력해주세요');
                return;
              }
              onRecordWork(workName.trim(), amount, workMemo.trim());
              onShowToast('💰', `${workName.trim()} ${amount.toLocaleString()}원 기록!`);
              createConfetti();
              setWorkName('');
              setWorkAmount('');
              setWorkMemo('');
            }}
          >
            💰 수익 기록하기
          </button>

          {/* 저금통 진화 안내 */}
          <div style={{ marginTop: 16, padding: 12, background: 'rgba(255,215,0,0.1)', borderRadius: 12, border: '1px solid rgba(255,215,0,0.3)' }}>
            <div style={{ fontWeight: 700, marginBottom: 8, color: '#FFD700' }}> 저금통 진화 단계</div>
            <div style={{ fontSize: '0.85em', color: 'var(--text-light)', lineHeight: 1.8 }}>
              <div>LV.1 🐷 저금통 → LV.2 🔒 금고</div>
              <div>LV.2 🔒 금고 → LV.3 🏦 은행</div>
              <div>LV.3 🏦 은행 → LV.4 📈 투자 회사</div>
              <div>LV.4 📈 투자 회사 → LV.5 💎 금융 제국</div>
            </div>
          </div>
        </div>
      )}

      {/* 방어 탭 */}
      {tab === 'defense' && (
        <div className="acct-card">
          <div className="card-title">🛡️ 지출 방어 설정</div>
          <div style={{ fontSize: '0.85em', color: 'var(--text-light)', marginBottom: 12, lineHeight: 1.6 }}>
            지출을 줄이고 싶은 카테고리를 선택하세요.<br/>
            선택된 카테고리에 지출을 기록하면 <span style={{ color: '#ff6b6b', fontWeight: 700 }}>{Math.round(THIEF_CHANCE * 100)}% 확률</span>로 도둑이 들어<br/>
            복구 비용을 지불해야 건물을 운영할 수 있습니다.
          </div>
          {Object.entries(CATEGORIES).filter(([k]) => CATEGORY_BUILDING_MAP[k]).map(([key, cat]) => {
            const isReduced = reducedCategories.includes(key);
            const hasBuilding = buildings.some(b => b.id === CATEGORY_BUILDING_MAP[key]);
            return (
              <div
                key={key}
                className="expense-item"
                onClick={() => {
                  if (!hasBuilding) {
                    onShowToast('⚠️', '먼저 건물을 지어주세요!');
                    return;
                  }
                  onToggleReducedCategory(key);
                }}
                style={{ opacity: hasBuilding ? 1 : 0.4 }}
              >
                <div className="expense-icon">{cat.icon}</div>
                <div className="expense-info">
                  <div className="expense-name">{cat.name}</div>
                  <div className="expense-meta">
                    {isReduced ? '🔴 지출 감소 목표' : hasBuilding ? '🟢 정상 운영' : '건물 필요'}
                  </div>
                </div>
                <div style={{ fontSize: '1.2em' }}>
                  {isReduced ? '✅' : hasBuilding ? '○' : '🔒'}
                </div>
              </div>
            );
          })}

          <div style={{ marginTop: 16, textAlign: 'center', display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              className="btn btn-secondary"
              onClick={() => {
                const targetBuildings = buildings.filter(b =>
                  reducedCategories.some(cat => CATEGORY_BUILDING_MAP[cat] === b.id)
                );
                if (targetBuildings.length === 0) {
                  onShowToast('⚠️', '먼저 지출 감소 카테고리를 설정하고 건물을 지어주세요!');
                  return;
                }
                onForceThiefEvent();
                onShowToast('🦹', targetBuildings.length >= 2 ? '도둑이 2곳에 들었습니다!' : '도둑이 들었습니다!');
              }}
            >
              🎲 도둑 이벤트 테스트
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => {
                onAddCoins(10000);
                onShowToast('💰', '10,000코인 충전!');
              }}
            >
              💰 +10,000코인
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => {
                onAddCoins(50000);
                onShowToast('💰', '50,000코인 충전!');
              }}
            >
              💰 +50,000코인
            </button>
          </div>
        </div>
      )}
    </>
  );
}