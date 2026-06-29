'use client';

import { useState } from 'react';
import { CATEGORIES, formatMoney, toKRW, isIncomeExpense, Expense } from '@/store/account-store';

type Period = 'day' | 'week' | 'month' | '3m' | '6m' | 'year' | 'all';
const PERIOD_TABS: [Period, string][] = [['day', '일별'], ['week', '주간'], ['month', '월별'], ['3m', '3개월'], ['6m', '6개월'], ['year', '연별'], ['all', '전체']];
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const pad2 = (n: number) => String(n).padStart(2, '0');
const fmtDate = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
function fmtDateHeader(ds: string): string {
  const [y, m, d] = ds.split('-').map(Number);
  const wd = new Date(y, m - 1, d).getDay();
  return `${m}월 ${d}일 (${WEEK[wd]})`;
}

interface LedgerPageProps {
  expenses: Expense[];
  reducedCategories: string[];
  onOpenEditModal: (expense: Expense) => void;
  onDeleteExpense: (id: number) => void;
}

export function LedgerPage({ expenses, reducedCategories, onOpenEditModal, onDeleteExpense }: LedgerPageProps) {
  // 기본 기준일 = 가장 최근에 입력한 지출(가장 큰 id)의 날짜 → 방금 입력한 시점이 바로 보이도록
  const latestEntry = expenses.reduce<Expense | null>((a, b) => (a && a.id >= b.id ? a : b), null);
  const initialAnchor = latestEntry?.date || fmtDate(new Date());

  // 기간 단위: 일 / 주 / 월 / 3개월 / 6개월 / 연 / 전체
  const [period, setPeriod] = useState<Period>('month');
  const [anchor, setAnchor] = useState(initialAnchor); // YYYY-MM-DD 기준일

  // 기준일·기간으로 [start, end] (YYYY-MM-DD) 범위 계산
  const rangeFor = (anchorStr: string, p: Period): { start: string; end: string } | null => {
    if (p === 'all') return null;
    const a = new Date(`${anchorStr}T00:00:00`);
    if (p === 'day') return { start: anchorStr, end: anchorStr };
    if (p === 'week') {
      const s = new Date(a); s.setDate(a.getDate() - a.getDay());      // 일요일 시작
      const e = new Date(s); e.setDate(s.getDate() + 6);               // 토요일 끝
      return { start: fmtDate(s), end: fmtDate(e) };
    }
    if (p === 'year') return { start: `${a.getFullYear()}-01-01`, end: `${a.getFullYear()}-12-31` };
    const n = p === 'month' ? 1 : p === '3m' ? 3 : 6;
    const s = new Date(a.getFullYear(), a.getMonth() - (n - 1), 1);
    const e = new Date(a.getFullYear(), a.getMonth() + 1, 0);          // 기준월 말일
    return { start: fmtDate(s), end: fmtDate(e) };
  };
  // 기준일을 한 칸 이동
  const stepAnchor = (anchorStr: string, p: Period, dir: number): string => {
    const a = new Date(`${anchorStr}T00:00:00`);
    if (p === 'day') a.setDate(a.getDate() + dir);
    else if (p === 'week') a.setDate(a.getDate() + dir * 7);
    else if (p === 'month') a.setMonth(a.getMonth() + dir);
    else if (p === '3m') a.setMonth(a.getMonth() + dir * 3);
    else if (p === '6m') a.setMonth(a.getMonth() + dir * 6);
    else if (p === 'year') a.setFullYear(a.getFullYear() + dir);
    return fmtDate(a);
  };
  const moveAnchor = (dir: number) => setAnchor((k) => stepAnchor(k, period, dir));

  const range = rangeFor(anchor, period);
  const inRange = (e: { date?: string }) => {
    if (!range) return true;
    const d = e.date || '';
    return d >= range.start && d <= range.end;
  };

  // 기간 라벨
  const periodLabel = (() => {
    if (period === 'all') return '전체';
    const a = new Date(`${anchor}T00:00:00`);
    if (period === 'day') return `${a.getFullYear()}년 ${a.getMonth() + 1}월 ${a.getDate()}일 (${WEEK[a.getDay()]})`;
    if (period === 'week' && range) {
      const s = range.start.split('-').map(Number), e = range.end.split('-').map(Number);
      return `${s[1]}월 ${s[2]}일 ~ ${e[1]}월 ${e[2]}일`;
    }
    if (period === 'month') return `${a.getFullYear()}년 ${a.getMonth() + 1}월`;
    if (period === 'year') return `${a.getFullYear()}년`;
    const fmt = (d: string) => d.slice(0, 7).replace('-', '.');
    return range ? `${fmt(range.start)} ~ ${fmt(range.end)}` : '';
  })();

  // 선택 기간 집계 (수익성 항목은 지출에서 제외)
  const periodExpenses = expenses.filter(inRange);
  // 외화는 근사 환율로 원화 환산해 합산
  const periodTotal = periodExpenses.reduce((s, e) => s + (isIncomeExpense(e) ? 0 : toKRW(e.amount, e.currency)), 0);
  const byCategory: Record<string, number> = {};
  periodExpenses.forEach((e) => {
    if (!isIncomeExpense(e)) byCategory[e.category] = (byCategory[e.category] || 0) + toKRW(e.amount, e.currency);
  });
  const hasForeign = periodExpenses.some((e) => e.currency && e.currency !== 'KRW');

  // 직전 동일 길이 기간 합계 (비교용; 전체는 비교 없음)
  let prevTotal = 0;
  if (period !== 'all') {
    const prevRange = rangeFor(stepAnchor(anchor, period, -1), period);
    if (prevRange) {
      prevTotal = expenses
        .filter((e) => { const d = e.date || ''; return d >= prevRange.start && d <= prevRange.end && !isIncomeExpense(e); })
        .reduce((s, e) => s + toKRW(e.amount, e.currency), 0);
    }
  }

  const [collapsedDates, setCollapsedDates] = useState<Set<string>>(new Set());
  const toggleDate = (date: string) => {
    setCollapsedDates((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date); else next.add(date);
      return next;
    });
  };

  // 선택 기간의 기록만 날짜별 그룹화 (최신 날짜 순)
  const groups: Record<string, Expense[]> = {};
  periodExpenses.forEach((e) => { (groups[e.date] = groups[e.date] || []).push(e); });
  const dates = Object.keys(groups).sort((a, b) => (a < b ? 1 : -1));

  // 카테고리 비중 파이 차트 데이터 (수익 제외, 비중 큰 순)
  const pieEntries = Object.entries(byCategory)
    .filter(([k]) => k !== 'work')
    .sort((a, b) => b[1] - a[1]);
  const pieTotal = pieEntries.reduce((s, [, v]) => s + v, 0);
  let pieAcc = 0;
  const pieStops = pieEntries.map(([k, v]) => {
    const start = (pieAcc / pieTotal) * 360;
    pieAcc += v;
    const end = (pieAcc / pieTotal) * 360;
    return `${CATEGORIES[k]?.color || '#888'} ${start}deg ${end}deg`;
  }).join(', ');

  return (
    <>
      <div className="acct-card">
        <div className="card-title">💰 지출 분석</div>
        {/* 기간 단위 선택 */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          {PERIOD_TABS.map(([p, lbl]) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              style={{
                fontSize: '0.78em', padding: '5px 11px', borderRadius: 10, cursor: 'pointer',
                border: period === p ? '1px solid var(--primary)' : '1px solid rgba(255,255,255,0.1)',
                background: period === p ? 'var(--primary)' : 'rgba(255,255,255,0.04)',
                color: period === p ? '#0D1117' : 'var(--text-light)',
                fontWeight: period === p ? 800 : 500,
              }}
            >
              {lbl}
            </button>
          ))}
        </div>
        {period !== 'all' && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <button className="btn btn-secondary" style={{ padding: '4px 12px' }} onClick={() => moveAnchor(-1)}>◀</button>
            <div style={{ fontWeight: 800 }}>{periodLabel}</div>
            <button className="btn btn-secondary" style={{ padding: '4px 12px' }} onClick={() => moveAnchor(1)}>▶</button>
          </div>
        )}
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ fontSize: '2em', fontWeight: 900, color: 'var(--red)' }}>
            {formatMoney(periodTotal)}
          </div>
          {period !== 'all' && prevTotal > 0 && (
            <div style={{ fontSize: '0.8em', color: periodTotal > prevTotal ? 'var(--red)' : periodTotal < prevTotal ? 'var(--green-light)' : 'var(--text-light)' }}>
              이전 기간보다 {periodTotal === prevTotal
                ? '동일'
                : `${formatMoney(Math.abs(periodTotal - prevTotal))} ${periodTotal > prevTotal ? '증가 ▲' : '감소 ▼'}`}
            </div>
          )}
          {hasForeign && (
            <div style={{ fontSize: '0.72em', color: 'var(--text-light)', marginTop: 4 }}>
              외화는 근사 환율로 원화 환산해 합산했어요
            </div>
          )}
        </div>

        {/* 카테고리 비중 파이 그래프 */}
        {pieTotal > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 16, flexWrap: 'wrap', justifyContent: 'center' }}>
            <div
              style={{
                width: 130, height: 130, borderRadius: '50%', flexShrink: 0,
                background: `conic-gradient(${pieStops})`,
                boxShadow: '0 2px 12px rgba(0,0,0,0.4)',
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, minWidth: 140 }}>
              {pieEntries.slice(0, 6).map(([k, v], idx) => (
                <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8em' }}>
                  <span style={{ width: 11, height: 11, borderRadius: 3, background: CATEGORIES[k]?.color, flexShrink: 0 }} />
                  <span style={{ fontWeight: idx === 0 ? 800 : 500 }}>
                    {CATEGORIES[k]?.icon} {CATEGORIES[k]?.name}{idx === 0 ? ' 👑' : ''}
                  </span>
                  <span style={{ color: 'var(--text-light)', marginLeft: 'auto', fontWeight: 700 }}>
                    {Math.round((v / pieTotal) * 100)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {Object.entries(byCategory)
          .sort(([, a], [, b]) => b - a)
          .map(([k, v]) => {
            const pct = periodTotal > 0 ? Math.round((v / periodTotal) * 100) : 0;
            const isReduced = reducedCategories.includes(k);
            return (
              <div
                key={k}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  margin: '8px 0',
                  padding: isReduced ? '6px 8px' : 0,
                  borderRadius: 8,
                  border: isReduced ? '1.5px solid var(--red)' : '1.5px solid transparent',
                  background: isReduced ? 'rgba(220,60,60,0.08)' : 'transparent',
                }}
              >
                <span style={{ width: 24, textAlign: 'center' }}>{CATEGORIES[k]?.icon}</span>
                <span style={{ width: 60, fontSize: '0.85em', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                  {CATEGORIES[k]?.name}
                  {isReduced && <span style={{ width: 8, height: 8, background: 'var(--red)', borderRadius: 2, flexShrink: 0 }} title="지출 감소 목표" />}
                </span>
                <div style={{ flex: 1, background: 'rgba(255,255,255,0.05)', height: 8, borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${pct}%`, background: CATEGORIES[k]?.color, borderRadius: 4 }} />
                </div>
                <span style={{ width: 60, textAlign: 'right', fontSize: '0.85em', fontWeight: 700 }}>
                  {formatMoney(v)}
                </span>
                <span style={{ width: 35, textAlign: 'right', fontSize: '0.75em', color: 'var(--text-light)' }}>
                  {pct}%
                </span>
              </div>
            );
          })}
        {reducedCategories.length > 0 && (
          <div style={{ marginTop: 10, fontSize: '0.72em', color: 'var(--text-light)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 10, height: 10, background: 'var(--red)', borderRadius: 2, flexShrink: 0 }} />
            지출 감소 목표로 설정한 카테고리예요
          </div>
        )}
      </div>

      <div className="acct-card">
        <div className="card-title">📋 {periodLabel} 내역 (날짜별)</div>
        {periodExpenses.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-light)' }}>이 기간엔 기록이 없어요</div>
        ) : (
          dates.map((date) => {
            const items = groups[date];
            // 일 합계는 '지출'만 (수익성 항목은 제외)
            const dayTotal = items.reduce((sum, e) => sum + (isIncomeExpense(e) ? 0 : toKRW(e.amount, e.currency)), 0);
            const collapsed = collapsedDates.has(date);
            return (
              <div key={date} style={{ marginBottom: 6 }}>
                {/* 날짜 헤더 (탭하면 접기/펼치기) */}
                <div
                  onClick={() => toggleDate(date)}
                  style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '8px 10px', marginTop: 4, cursor: 'pointer',
                    background: 'rgba(201,169,97,0.1)', borderRadius: 8,
                    fontSize: '0.85em', fontWeight: 700,
                  }}
                >
                  <span>
                    {collapsed ? '▶' : '▼'} {fmtDateHeader(date)}
                    <span style={{ color: 'var(--text-light)', fontWeight: 400, marginLeft: 6 }}>({items.length}건)</span>
                  </span>
                  <span style={{ color: 'var(--red)' }}>-{formatMoney(dayTotal)}</span>
                </div>
                {!collapsed && items.map((e) => (
                  <div
                    key={e.id}
                    className="expense-item"
                    style={reducedCategories.includes(e.category) ? { borderLeft: '3px solid var(--red)', paddingLeft: 8 } : undefined}
                  >
                    <div className="expense-icon">{CATEGORIES[e.category]?.icon || '📦'}</div>
                    <div className="expense-info">
                      <div className="expense-name">{e.name}</div>
                      <div className="expense-meta">{e.time}</div>
                    </div>
                    {isIncomeExpense(e) ? (
                      <div className="expense-amount plus">+{formatMoney(e.amount, e.currency)}</div>
                    ) : (
                      <div className="expense-amount minus">-{formatMoney(e.amount, e.currency)}</div>
                    )}
                    <div style={{ display: 'flex', gap: 4, marginLeft: 8 }}>
                      <button
                        onClick={() => onOpenEditModal(e)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1em', padding: '4px' }}
                        title="수정"
                      >
                        ✏️
                      </button>
                      <button
                        onClick={() => onDeleteExpense(e.id)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1em', padding: '4px' }}
                        title="삭제"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            );
          })
        )}
      </div>
    </>
  );
}