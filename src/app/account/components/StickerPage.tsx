'use client';

import { useState } from 'react';
import { STICKERS, EVENTS, GEM_COSTS, RARITY_INFO, LIMITED_STICKER_IDS } from '@/store/account-store';

interface StickerPageProps {
  collectedStickers: string[];
  drawProgress: number;
  monthlyOtaku: number;
  gems: number;
  onDrawSticker: () => void;
  onDrawGuaranteed: () => void;
  onAddDrawProgress: (amount: number) => void;
  onAddGems: (amount: number) => void;
}

export function StickerPage({
  collectedStickers,
  drawProgress,
  monthlyOtaku,
  gems,
  onDrawSticker,
  onDrawGuaranteed,
  onAddDrawProgress,
  onAddGems,
}: StickerPageProps) {
  const [selected, setSelected] = useState<typeof STICKERS[number] | null>(null);

  // 월 한정 카드에 표시할 보상 스티커
  const limitedReward = STICKERS.find((s) => s.id === EVENTS[0].reward);
  const limitedObtained = limitedReward ? collectedStickers.includes(limitedReward.id) : false;

  // 이미 획득했으면 진행도를 가득 채움 (monthlyOtaku는 달마다 리셋되므로)
  const evtProgress = limitedObtained ? EVENTS[0].target : Math.min(monthlyOtaku, EVENTS[0].target);

  const selectedCollected = selected ? collectedStickers.includes(selected.id) : false;

  return (
    <>
      <div className="acct-card">
        <div className="card-title">
          🎯 스티커 도감{' '}
          <span style={{ fontSize: '0.8em', color: 'var(--text-light)' }}>
            {collectedStickers.length}/{STICKERS.length}
          </span>
        </div>
        <div style={{ textAlign: 'center', marginBottom: 12 }}>
          <div style={{ fontSize: '0.85em', color: 'var(--text-light)' }}>
            기록 5개마다 랜덤 스티커를 뽑을 수 있어요! · 👑 = 월 한정
          </div>
          <div style={{ marginTop: 8, display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={onDrawSticker} disabled={drawProgress < 5}>
              🎁 스티커 뽑기 ({drawProgress}/5)
            </button>
            {/* 보석 확정 뽑기 (에픽 이상 보장) */}
            <button
              className="btn btn-secondary"
              onClick={onDrawGuaranteed}
              disabled={gems < GEM_COSTS.guaranteedDraw}
              title={`보석 ${GEM_COSTS.guaranteedDraw}개로 에픽 이상 확정`}
            >
              💎 확정 뽑기 ({GEM_COSTS.guaranteedDraw}💎 · 보유 {gems})
            </button>
            {/* TODO: 테스트용 디버그 버튼 - 출시 전 제거 */}
            <button className="btn btn-secondary" onClick={() => onAddDrawProgress(50)} title="테스트용: 뽑기 횟수 +50">
              🎲 뽑기 +50 (디버그)
            </button>
            <button className="btn btn-secondary" onClick={() => onAddGems(50)} title="테스트용: 보석 +50">
              💎 보석 +50 (디버그)
            </button>
          </div>
        </div>
        <div className="sticker-grid">
          {STICKERS.map((s) => {
            const collected = collectedStickers.includes(s.id);
            const limited = LIMITED_STICKER_IDS.includes(s.id);
            const rarity = RARITY_INFO[s.rarity];
            return (
              <div
                key={s.id}
                className={`sticker-slot ${collected ? 'collected' : 'locked'}`}
                title={collected ? `${s.name} (${rarity?.label})` : limited ? '월 한정 스티커' : '???'}
                onClick={() => setSelected(s)}
                style={{
                  position: 'relative',
                  cursor: 'pointer',
                  border: limited ? '1.5px solid #FFD700' : undefined,
                  boxShadow: limited ? '0 0 6px rgba(255,215,0,0.5)' : undefined,
                }}
              >
                {limited && (
                  <span style={{ position: 'absolute', top: -6, right: -4, fontSize: '0.9em', zIndex: 2 }}>👑</span>
                )}
                {collected ? (
                  <img
                    src={`/sticker-cache/${s.id}.png?v=4`}
                    alt={s.name}
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    loading="lazy"
                  />
                ) : (
                  ''
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="acct-card">
        <div className="card-title">🏆 월별 한정 스티커</div>
        <div style={{ textAlign: 'center', padding: 16 }}>
          {/* 보상 스티커 미리보기 */}
          <div style={{ width: 80, height: 80, margin: '0 auto 8px', position: 'relative' }}>
            {limitedObtained && limitedReward ? (
              <img
                src={`/sticker-cache/${limitedReward.id}.png?v=4`}
                alt={limitedReward.name}
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                onClick={() => limitedReward && setSelected(limitedReward)}
              />
            ) : (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.5em', filter: 'grayscale(1)', opacity: 0.5 }}>
                🔒
              </div>
            )}
            <span style={{ position: 'absolute', top: -4, right: -4, fontSize: '1.1em' }}>👑</span>
          </div>
          <div style={{ fontWeight: 700, color: 'var(--primary-light)' }}>{EVENTS[0].title}</div>
          <div style={{ fontSize: '0.85em', color: 'var(--text-light)', margin: '4px 0' }}>
            {EVENTS[0].desc}
            {limitedReward && <> ({limitedReward.name})</>}
          </div>
          {limitedObtained && (
            <div style={{ fontSize: '0.85em', color: '#FFD700', fontWeight: 700, marginTop: 4 }}>✅ 획득 완료!</div>
          )}
          <div style={{ background: 'rgba(255,255,255,0.05)', height: 8, borderRadius: 4, margin: '8px 0', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${(evtProgress / EVENTS[0].target) * 100}%`,
                background: 'var(--primary)',
                borderRadius: 4,
                transition: 'width 0.5s',
              }}
            />
          </div>
          <div style={{ fontSize: '0.8em', color: 'var(--text-light)' }}>
            {evtProgress}/{EVENTS[0].target}
          </div>
        </div>
      </div>

      {/* 스티커 상세 모달 */}
      {selected && (
        <div
          className="modal-overlay"
          onClick={(e) => e.target === e.currentTarget && setSelected(null)}
        >
          <div className="modal" style={{ textAlign: 'center', maxWidth: 300 }}>
            <button className="modal-close" onClick={() => setSelected(null)}>✕</button>
            <div style={{ width: 180, height: 180, margin: '8px auto 16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {selectedCollected ? (
                <img
                  src={`/sticker-cache/${selected.id}.png?v=4`}
                  alt={selected.name}
                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                />
              ) : (
                <div style={{ fontSize: '5em', filter: 'grayscale(1)', opacity: 0.5 }}>🔒</div>
              )}
            </div>
            <div style={{ fontSize: '1.3em', fontWeight: 900, marginBottom: 6 }}>
              {selectedCollected ? selected.name : '미획득 스티커'}
            </div>
            <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
              <span style={{
                padding: '3px 12px', borderRadius: 12, fontSize: '0.85em', fontWeight: 700,
                background: `${RARITY_INFO[selected.rarity]?.color}22`,
                color: RARITY_INFO[selected.rarity]?.color,
                border: `1px solid ${RARITY_INFO[selected.rarity]?.color}`,
              }}>
                {RARITY_INFO[selected.rarity]?.label}
              </span>
              {LIMITED_STICKER_IDS.includes(selected.id) && (
                <span style={{ padding: '3px 12px', borderRadius: 12, fontSize: '0.85em', fontWeight: 700, background: 'rgba(255,215,0,0.15)', color: '#FFD700', border: '1px solid #FFD700' }}>
                  👑 월 한정
                </span>
              )}
            </div>
            {!selectedCollected && (
              <div style={{ fontSize: '0.8em', color: 'var(--text-light)', marginTop: 12 }}>
                아직 획득하지 못한 스티커예요
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
