// 건물 일러스트의 흰색 배경을 투명하게 제거 (가장자리에서 연결된 배경만 제거 → 내부 흰색 보존)
import { readdir } from 'fs/promises';
import path from 'path';
import Jimp from 'jimp';

const dir = path.join(process.cwd(), 'public', 'building-cache');
// 가장자리에서 연결된 '아주 밝은(흰 배경)' 또는 '아주 어두운(밤 배경)' 영역을 제거
const LIGHT = 700; // R+G+B 합이 이 값 초과면 흰 배경
const DARK = -1;   // 어두운 배경 제거 비활성(건물 어두운 부분 보존)

const files = (await readdir(dir)).filter((f) => f.endsWith('.png') && f !== '_bg.png');

for (const f of files) {
  const img = await Jimp.read(path.join(dir, f));
  const { width, height, data } = img.bitmap;
  const visited = new Uint8Array(width * height);
  const stack = [];
  for (let x = 0; x < width; x++) { stack.push(x); stack.push((height - 1) * width + x); }
  for (let y = 0; y < height; y++) { stack.push(y * width); stack.push(y * width + width - 1); }

  let removed = 0;
  while (stack.length) {
    const p = stack.pop();
    if (p < 0 || p >= width * height || visited[p]) continue;
    const i = p * 4;
    const sum = data[i] + data[i + 1] + data[i + 2];
    if (sum <= LIGHT && sum >= DARK) continue; // 배경 아님(건물)
    visited[p] = 1;
    data[i + 3] = 0; // 투명
    removed++;
    const x = p % width, y = (p - x) / width;
    if (x + 1 < width) stack.push(p + 1);
    if (x - 1 >= 0) stack.push(p - 1);
    if (y + 1 < height) stack.push(p + width);
    if (y - 1 >= 0) stack.push(p - width);
  }
  await img.writeAsync(path.join(dir, f));
  console.log(`${f}: removed ${removed} px (${((removed / (width * height)) * 100).toFixed(1)}%)`);
}
console.log('done');
