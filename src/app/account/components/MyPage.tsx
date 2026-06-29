'use client';

import { useState } from 'react';
import { MIND_CARE_MESSAGES, type NightEatRecord } from '@/store/account-store';
import { NightCalendar } from './NightCalendar';

interface MyPageProps {
  totalRecords: number;
  nightStreak: number;
  stickers: string[];
  expenses: Array<{ amount: number; category: string }>;
  nightEatRecords: NightEatRecord[];
  nightCheckHistory: Record<string, boolean>;
  onOpenNightEatModal: () => void;
  onToggleNightClear: (date: string) => void;
  onResetAll: () => void;
}

const REASON_LABELS: Record<string, string> = {
  stress: '😰 스트레스',
  boredom: '😑 심심해서',
  habit: '🔄 습관적으로',
  hunger: '🍽️ 배가 고파서',
  emotion: '💔 감정적 이유',
  social: '👥 모임/사회적',
  other: '📝 기타',
};

const EMOTION_LABELS: Record<string, string> = {
  guilty: '😔 죄책감',
  relieved: '😌 해소됨',
  happy: '😊 행복',
  anxious: '😟 불안',
  neutral: '😐 보통',
  regret: '😢 후회',
};

export function MyPage({
  totalRecords,
  nightStreak,
  stickers,
  nightEatRecords,
  nightCheckHistory,
  onOpenNightEatModal,
  onToggleNightClear,
  onResetAll,
}: MyPageProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  // 야식 참기 = 달력에서 '안 먹음(🦁)'으로 표시된 날의 총합
  const nightClearDays = Object.values(nightCheckHistory).filter(v => v === true).length;
  // 연속 일수 = 오늘(또는 어제)부터 거꾸로 '안 먹음'이 이어진 일수
  const nightStreakDays = (() => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const cur = new Date();
    if (nightCheckHistory[key(cur)] !== true) cur.setDate(cur.getDate() - 1); // 오늘 미표시면 어제부터
    let s = 0;
    while (nightCheckHistory[key(cur)] === true) { s++; cur.setDate(cur.getDate() - 1); }
    return s;
  })();
  return (
    <>
      <div className="acct-card" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '3em', marginBottom: 8 }}>🦁</div>
        <div style={{ fontWeight: 900, fontSize: '1.2em', color: 'var(--primary-light)' }}>
          나의 성장 기록
        </div>
        <div style={{ marginTop: 16, fontSize: '0.9em', color: 'var(--text-light)', lineHeight: 1.8 }}>
          <div>총 기록: {totalRecords}회</div>
          <div>야식 참기: {nightClearDays}일{nightStreakDays > 0 ? ` (연속 ${nightStreakDays}일)` : ''}</div>
          <div>스티커: {stickers.length}개</div>
        </div>
      </div>

      <NightCalendar
        nightEatRecords={nightEatRecords}
        nightCheckHistory={nightCheckHistory}
        onToggleNightClear={onToggleNightClear}
      />

      <div className="acct-card">
        <div className="card-title">🧘 마음 돌보기</div>
        <div style={{ fontSize: '0.9em', lineHeight: 1.8 }}>
          <div style={{ padding: 12, background: 'rgba(0,0,0,0.2)', borderRadius: 12, marginBottom: 8 }}>
            {MIND_CARE_MESSAGES[Math.floor(Math.random() * MIND_CARE_MESSAGES.length)]}
          </div>
          <div style={{ textAlign: 'center', marginTop: 12 }}>
            <button className="btn btn-secondary" onClick={onOpenNightEatModal}>
              🌙 야식 먹었어 (기록)
            </button>
          </div>
        </div>
      </div>

      <div className="acct-card">
        <div className="card-title">🌙 야식 기록</div>
        {nightEatRecords.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-light)' }}>
            아직 야식 기록이 없어요
          </div>
        ) : (
          nightEatRecords.slice(0, 10).map((record) => (
            <div
              key={record.id}
              style={{
                padding: 12,
                background: 'rgba(255,255,255,0.03)',
                borderRadius: 12,
                marginBottom: 8,
                border: '1px solid rgba(255,255,255,0.05)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div style={{ fontWeight: 700, fontSize: '1.05em' }}>🍽️ {record.food}</div>
                <div style={{ fontSize: '0.8em', color: 'var(--text-light)' }}>{record.date} {record.time}</div>
              </div>
              {record.quantity && (
                <div style={{ fontSize: '0.85em', color: 'var(--text-light)', marginBottom: 4 }}>
                  📏 양: {record.quantity}
                </div>
              )}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                {record.reason && (
                  <span style={{ padding: '4px 10px', background: 'rgba(201,169,97,0.15)', borderRadius: 12, fontSize: '0.8em' }}>
                    💭 {REASON_LABELS[record.reason] || record.reason}
                  </span>
                )}
                {record.emotion && (
                  <span style={{ padding: '4px 10px', background: 'rgba(100,150,200,0.15)', borderRadius: 12, fontSize: '0.8em' }}>
                    💖 {EMOTION_LABELS[record.emotion] || record.emotion}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="acct-card">
        <div className="card-title">⚙️ 데이터 관리</div>
        {!confirmReset ? (
          <>
            <div style={{ fontSize: '0.85em', color: 'var(--text-light)', marginBottom: 12, lineHeight: 1.6 }}>
              마을·영수증·스티커·시민·야식 기록 등 <b>모든 데이터</b>를 처음 상태로 되돌립니다. 되돌릴 수 없어요.
            </div>
            <button
              className="btn btn-secondary btn-full"
              style={{ color: '#ff6b6b' }}
              onClick={() => setConfirmReset(true)}
            >
              🗑️ 전체 초기화
            </button>
          </>
        ) : (
          <>
            <div style={{ fontSize: '0.9em', color: '#ff8a8a', marginBottom: 12, textAlign: 'center', fontWeight: 700 }}>
              정말 모든 기록을 삭제할까요?<br />이 작업은 되돌릴 수 없습니다.
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setConfirmReset(false)}>
                취소
              </button>
              <button
                className="btn btn-primary"
                style={{ flex: 1, background: 'var(--red)', borderColor: 'var(--red)' }}
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
              >
                전체 삭제
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}