import { NextRequest, NextResponse } from 'next/server';

// 거래 당시 환율 조회 (무료·무키 currency-api 사용)
// 예: /api/exchange-rate?from=JPY&date=2014-11-28  → { rate: 9.2(원/엔), date }
// from: 원화로 바꿀 통화(JPY/USD 등), date: YYYY-MM-DD 또는 latest
export async function GET(request: NextRequest) {
  const fromRaw = request.nextUrl.searchParams.get('from') || '';
  const from = fromRaw.toLowerCase();
  let date = request.nextUrl.searchParams.get('date') || 'latest';

  if (!/^[a-z]{3}$/.test(from)) {
    return NextResponse.json({ error: 'invalid from' }, { status: 400 });
  }
  if (from === 'krw') return NextResponse.json({ rate: 1, date });
  if (date !== 'latest' && !/^\d{4}-\d{2}-\d{2}$/.test(date)) date = 'latest';

  // 지정 날짜 → 실패 시 latest 순으로 시도
  const datesToTry = date === 'latest' ? ['latest'] : [date, 'latest'];
  for (const d of datesToTry) {
    const urls = [
      `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${d}/v1/currencies/${from}.json`,
      `https://${d}.currency-api.pages.dev/v1/currencies/${from}.json`,
    ];
    for (const url of urls) {
      try {
        const r = await fetch(url, { cache: 'no-store' });
        if (!r.ok) continue;
        const data = await r.json();
        const rate = data?.[from]?.krw;
        if (typeof rate === 'number' && rate > 0) {
          return NextResponse.json({ rate, date: data.date || d, requestedDate: date });
        }
      } catch {
        /* 다음 후보 시도 */
      }
    }
  }
  return NextResponse.json({ error: 'rate not found' }, { status: 502 });
}
