import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 생성된 PNG를 저장해 재사용하는 캐시 폴더
const CACHE_DIR = path.join(process.cwd(), 'public', 'sticker-cache');

// 모든 스티커에 공통 적용되는 고퀄 스타일
const STYLE_SUFFIX = 'High-quality kawaii die-cut sticker illustration, glossy finish, soft cel shading, bold clean outline, vibrant saturated colors, single centered subject, plain solid white background, no text, no watermark.';

const STICKER_PROMPTS: Record<string, string> = {
  pikachu: 'A cute yellow electric mouse Pokemon (Pikachu) face, simple cartoon style, red cheeks, black eyes, small smile, transparent background',
  charmander: 'A cute orange lizard Pokemon (Charmander) with flame on tail, simple cartoon style, transparent background',
  squirtle: 'A cute blue turtle Pokemon (Squirtle) with shell, simple cartoon style, transparent background',
  bulbasaur: 'A cute green dinosaur Pokemon (Bulbasaur) with plant bulb on back, simple cartoon style, transparent background',
  jigglypuff: 'A cute pink round balloon Pokemon (Jigglypuff) with big eyes and microphone, simple cartoon style, transparent background',
  eevee: 'A cute brown fox Pokemon (Eevee) with fluffy collar and big ears, simple cartoon style, transparent background',
  snorlax: 'A cute big sleeping Pokemon (Snorlax), dark blue body, round belly, simple cartoon style, transparent background',
  dragonite: 'A cute orange dragon Pokemon (Dragonite) with wings and antennae, simple cartoon style, transparent background',
  mew: 'A cute small pink psychic Pokemon (Mew) with long tail and big eyes, simple cartoon style, transparent background',
  lucario: 'A cute blue and black fighting Pokemon (Lucario) with aura sensors, simple cartoon style, transparent background',
  gardevoir: 'A cute white and green psychic Pokemon (Gardevoir) with elegant dress-like body, simple cartoon style, transparent background',
  mimikyu: 'A cute ghost Pokemon (Mimikyu) wearing Pikachu costume, simple cartoon style, transparent background',
  wichu1: 'A cute green heart-shaped character (Witchu), kawaii style, simple cartoon, transparent background',
  wichu2: 'A cute star-shaped character (Witchu Star), kawaii style, simple cartoon, transparent background',
  wichu3: 'A cute winking character (Witchu Wink), kawaii style, simple cartoon, transparent background',
  wichu4: 'A cute character making V sign (Witchu V), kawaii style, simple cartoon, transparent background',
  wichu5: 'A cute golden character with crown (Witchu Gold), kawaii style, simple cartoon, transparent background',
  wichu6: 'A cute rainbow-colored character (Witchu Rainbow), kawaii style, simple cartoon, transparent background',
  pika_gold: 'A cute golden shiny Pikachu face, legendary style, simple cartoon, transparent background',
  pika_flying: 'A cute Pikachu holding a balloon and flying, simple cartoon style, transparent background',
  wichu_special: 'A cute special Witchu with sparkles and magic effects, kawaii style, simple cartoon, transparent background',
  pika_rainbow: 'A cute rainbow-colored unicorn Pikachu hybrid, simple cartoon style, transparent background',
  heart: 'A cute pink heart with sparkles, kawaii style, simple cartoon, transparent background',
  star: 'A cute golden star with sparkles, kawaii style, simple cartoon, transparent background',
  flower: 'A cute pink cherry blossom flower, kawaii style, simple cartoon, transparent background',
  cat: 'A cute cat face with big eyes and small nose, kawaii style, simple cartoon, transparent background',
  dog: 'A cute dog face with floppy ears and tongue out, kawaii style, simple cartoon, transparent background',
  rabbit: 'A cute white rabbit with long ears and pink nose, kawaii style, simple cartoon, transparent background',
  panda: 'A cute panda face with black and white markings, kawaii style, simple cartoon, transparent background',
  unicorn: 'A cute unicorn head with rainbow mane and golden horn, kawaii style, simple cartoon, transparent background',
  phoenix: 'A cute phoenix bird with flame wings and golden feathers, kawaii style, simple cartoon, transparent background',
};

function pngResponse(buf: Buffer | Uint8Array) {
  return new NextResponse(buf as unknown as BodyInit, {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}

export async function GET(request: NextRequest) {
  const stickerId = request.nextUrl.searchParams.get('id');

  if (!stickerId || !/^[a-z0-9_]+$/i.test(stickerId)) {
    return NextResponse.json({ error: 'Missing or invalid sticker ID' }, { status: 400 });
  }

  const prompt = STICKER_PROMPTS[stickerId];
  if (!prompt) {
    return NextResponse.json({ error: 'Unknown sticker' }, { status: 404 });
  }

  // 1) 디스크 캐시에 있으면 그대로 반환 (생성 비용 없음)
  const cachePath = path.join(CACHE_DIR, `${stickerId}.png`);
  try {
    const cached = await fs.readFile(cachePath);
    return pngResponse(cached);
  } catch {
    /* 캐시 없음 → 생성 진행 */
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'API key not configured' }, { status: 500 });
  }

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
        // 실제 이미지 생성 모델 (나노바나나)
        model: 'google/gemini-2.5-flash-image',
        modalities: ['image', 'text'],
        messages: [
          { role: 'user', content: `${prompt}. ${STYLE_SUFFIX}` },
        ],
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('OpenRouter image API error:', error);
      return NextResponse.json({ error: 'Failed to generate image' }, { status: response.status });
    }

    const data = await response.json();
    // 이미지 출력 모델은 message.images[].image_url.url 에 data:image/png;base64 형태로 반환
    const url: string | undefined = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    if (!url || !url.startsWith('data:')) {
      console.error('No image in response');
      return NextResponse.json({ error: 'No image generated' }, { status: 500 });
    }

    const base64 = url.substring(url.indexOf(',') + 1);
    const buffer = Buffer.from(base64, 'base64');

    // 2) 디스크에 캐시 저장 (다음부터는 무료/즉시)
    try {
      await fs.mkdir(CACHE_DIR, { recursive: true });
      await fs.writeFile(cachePath, buffer);
    } catch (e) {
      console.error('Sticker cache write failed:', e);
    }

    return pngResponse(buffer);
  } catch (error) {
    console.error('Sticker image API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}