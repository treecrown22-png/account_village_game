import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { getBuildingEvolution } from '@/store/account-store';

const CACHE_DIR = path.join(process.cwd(), 'public', 'building-cache');

// 레벨별 등급 묘사 (점점 웅장하게)
const TIER_DESC = ['small and humble', 'a bit larger and tidier', 'mid-size and well-built', 'large and impressive', 'a massive grand landmark'];

// 공통 스타일 — 나니아 골든에이지풍 아이소메트릭 건물
const BUILDING_STYLE = 'Cute isometric 3D fantasy game building, Narnia golden-age aesthetic: grey stone walls with half-timbered wood, warm glowing windows, autumn orange foliage, sitting on a small floating grassy island, soft golden rim light, stylized high detail, single building centered. IMPORTANT: isolated on a plain pure solid white (#FFFFFF) background only — no sky, no clouds, no scenery, no ground shadow. Studio product shot.';

const BG_PROMPT = 'Fantasy night village panorama for a game map background: floating islands linked by grey stone bridges, golden aurora ribbons across a starry night sky, large glowing full moon, warm magical golden glow, autumn trees, isometric digital painting, atmospheric, no characters, no text, wide cinematic format.';

const BUILDING_PROMPTS: Record<string, string> = {
  convenience: 'a small cozy fantasy general store / market shop with awning and crates',
  cafe: 'a cozy fantasy tea house cafe with a chimney and outdoor sign',
  dessert: 'a charming fantasy bakery and dessert shop with pastel awning',
  restaurant: 'a warm fantasy tavern restaurant with a hanging sign and lanterns',
  beauty_shop: 'an elegant fantasy beauty salon boutique with pink accents',
  station: 'a fantasy train station house with a clock and platform',
  hospital: 'a fantasy healer infirmary house with a red cross banner',
  pharmacy: 'a fantasy alchemist apothecary shop with bottles in the window',
  piggybank: 'a sturdy fantasy bank treasury vault building with gold coins',
  gym: 'a fantasy training hall gym with banners and weights',
  cinema: 'a fantasy theater playhouse with a marquee and curtains',
  activity: 'a festive fantasy amusement pavilion with flags and a small ferris wheel',
  otaku_shop: 'a quirky fantasy collector curio hobby shop full of trinkets',
  department: 'a grand multi-story fantasy department store market hall',
  gift_shop: 'a cute fantasy gift shop decorated with ribbons and bows',
  airport: 'a fantasy skyport tower with a moored airship balloon',
  port: 'a fantasy harbor dock house with a sailboat and barrels',
  portal: 'a glowing fantasy magic portal stone arch with runes',
  tower: 'a tall fantasy wizard tower with a pointed glowing roof',
};

function pngResponse(buf: Buffer | Uint8Array) {
  return new NextResponse(buf as unknown as BodyInit, {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
}

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get('id') || '';
  if (!id || !/^[a-z0-9_]+$/i.test(id)) {
    return NextResponse.json({ error: 'invalid id' }, { status: 400 });
  }
  const levelParam = request.nextUrl.searchParams.get('level');
  const level = levelParam ? Math.max(1, Math.min(5, parseInt(levelParam, 10) || 1)) : 0;

  let prompt: string | null;
  let cacheName: string;
  if (id === '_bg') {
    prompt = BG_PROMPT; cacheName = '_bg';
  } else if (!BUILDING_PROMPTS[id]) {
    return NextResponse.json({ error: 'unknown building' }, { status: 404 });
  } else if (level >= 1) {
    // 레벨별: 진화 단계명 + 점점 웅장하게
    const evo = getBuildingEvolution(id, level);
    prompt = `${BUILDING_PROMPTS[id]}, evolved tier ${level} of 5 named "${evo.name}": ${TIER_DESC[level - 1]}, progressively grander and more detailed at higher tier. ${BUILDING_STYLE}`;
    cacheName = `${id}_L${level}`;
  } else {
    prompt = `${BUILDING_PROMPTS[id]}. ${BUILDING_STYLE}`; cacheName = id;
  }

  const cachePath = path.join(CACHE_DIR, `${cacheName}.png`);
  try {
    const cached = await fs.readFile(cachePath);
    return pngResponse(cached);
  } catch { /* 생성 진행 */ }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'API key not configured' }, { status: 500 });

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
        'X-OpenRouter-Title': 'My AI App',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash-image',
        modalities: ['image', 'text'],
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!response.ok) {
      const error = await response.text();
      console.error('Building image API error:', error);
      return NextResponse.json({ error: 'Failed to generate' }, { status: response.status });
    }
    const data = await response.json();
    const url: string | undefined = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    if (!url || !url.startsWith('data:')) {
      return NextResponse.json({ error: 'No image generated' }, { status: 500 });
    }
    const base64 = url.substring(url.indexOf(',') + 1);
    const buffer = Buffer.from(base64, 'base64');
    try {
      await fs.mkdir(CACHE_DIR, { recursive: true });
      await fs.writeFile(cachePath, buffer);
    } catch (e) {
      console.error('Building cache write failed:', e);
    }
    return pngResponse(buffer);
  } catch (error) {
    console.error('Building image API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
