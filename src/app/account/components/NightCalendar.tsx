'use client';

import { useState } from 'react';
import type { NightEatRecord } from '@/store/account-store';

interface NightCalendarProps {
  nightEatRecords: NightEatRecord[];
  nightCheckHistory: Record<string, boolean>;
  onToggleNightClear: (date: string) => void;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const pad = (n: number) => String(n).padStart(2, '0');
const fmt = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

export function NightCalendar({ nightEatRecords, nightCheckHistory, onToggleNightClear }: NightCalendarProps) {
  const now = new Date();
  const [ym, setYm] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const todayStr = fmt(now.getFullYear(), now.getMonth(), now.getDate());

  // 먹은 날: 야식 기록이 있거나 history가 false인 날
  const eatenDates = new Set(nightEatRecords.map((r) => r.date));
  Object.entries(nightCheckHistory).forEach(([d, v]) => { if (v === false) eatenDates.add(d); });

  const firstWeekday = new Date(ym.year, ym.month, 1).getDay();
  const daysInMonth = new Date(ym.year, ym.month + 1, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const prevMonth = () => setYm((s) => (s.month === 0 ? { year: s.year - 1, month: 11 } : { year: s.year, month: s.month - 1 }));
  const nextMonth = () => setYm((s) => (s.month === 11 ? { year: s.year + 1, month: 0 } : { year: s.year, month: s.month + 1 }));

  // 이번 달 통계
  let eatenCount = 0, clearCount = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = fmt(ym.year, ym.month, d);
    if (eatenDates.has(ds)) eatenCount++;
    else if (nightCheckHistory[ds] === true) clearCount++;
  }

  return (
    <div className="acct-card">
      <div className="card-title">📅 야식 달력</div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <button className="btn btn-secondary" style={{ padding: '4px 12px' }} onClick={prevMonth}>◀</button>
        <div style={{ fontWeight: 800 }}>{ym.year}년 {ym.month + 1}월</div>
        <button className="btn btn-secondary" style={{ padding: '4px 12px' }} onClick={nextMonth}>▶</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
        {WEEKDAYS.map((w, i) => (
          <div
            key={w}
            style={{ textAlign: 'center', fontSize: '0.75em', fontWeight: 700, padding: '2px 0', color: i === 0 ? '#ff8a8a' : i === 6 ? '#8ab4ff' : 'var(--text-light)' }}
          >
            {w}
          </div>
        ))}
        {cells.map((d, idx) => {
          if (d === null) return <div key={`empty-${idx}`} />;
          const ds = fmt(ym.year, ym.month, d);
          const isEaten = eatenDates.has(ds);
          const isClear = nightCheckHistory[ds] === true && !isEaten;
          const isFuture = ds > todayStr;
          const isToday = ds === todayStr;
          const tappable = !isEaten && !isFuture;
          return (
            <div
              key={ds}
              onClick={() => { if (tappable) onToggleNightClear(ds); }}
              title={isEaten ? '야식 먹은 날' : isClear ? '야식 안 먹은 날 (칭찬)' : tappable ? '눌러서 안 먹음 표시' : ''}
              style={{
                aspectRatio: '1 / 1',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 8,
                cursor: tappable ? 'pointer' : 'default',
                opacity: isFuture ? 0.35 : 1,
                background: isEaten ? 'rgba(220,80,80,0.18)' : isClear ? 'rgba(201,169,97,0.15)' : 'rgba(255,255,255,0.03)',
                border: isToday ? '1.5px solid var(--primary)' : '1px solid rgba(255,255,255,0.05)',
              }}
            >
              <div style={{ fontSize: '0.65em', color: 'var(--text-light)' }}>{d}</div>
              <div style={{ fontSize: '1.3em', lineHeight: 1, height: '1.3em' }}>
                {isEaten ? '🌙' : isClear ? '🦁' : ''}
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 12, fontSize: '0.8em', color: 'var(--text-light)' }}>
        <span>🦁 안 먹음 {clearCount}일</span>
        <span>🌙 먹음 {eatenCount}일</span>
      </div>
      <div style={{ textAlign: 'center', marginTop: 6, fontSize: '0.72em', color: 'var(--text-light)' }}>
        빈 날짜를 누르면 “안 먹음(칭찬)”으로 표시돼요
      </div>
    </div>
  );
}
