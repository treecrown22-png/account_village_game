// 캐시 이미지 축소 (표시 크기가 작으므로 용량 대폭 절감). _bg.png는 배경이라 제외
import { readdir } from 'fs/promises';
import path from 'path';
import Jimp from 'jimp';

const targets = [
  { dir: path.join(process.cwd(), 'public', 'building-cache'), size: 256, skip: ['_bg.png'] },
  { dir: path.join(process.cwd(), 'public', 'sticker-cache'), size: 256, skip: [] },
];

for (const t of targets) {
  const files = (await readdir(t.dir)).filter((f) => f.endsWith('.png') && !t.skip.includes(f));
  for (const f of files) {
    const p = path.join(t.dir, f);
    const img = await Jimp.read(p);
    if (img.bitmap.width > t.size) {
      img.resize(t.size, Jimp.AUTO);
      await img.writeAsync(p);
    }
  }
  console.log(`${path.basename(t.dir)}: ${files.length} files -> ${t.size}px`);
}
console.log('done');
