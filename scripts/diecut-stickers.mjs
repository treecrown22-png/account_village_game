// 스티커를 다이컷 스티커처럼: 흰 배경 제거(투명) + 캐릭터 외곽에 얇은 흰 테두리
import { readdir } from 'fs/promises';
import path from 'path';
import Jimp from 'jimp';

const dir = path.join(process.cwd(), 'public', 'sticker-cache');
const LIGHT = 700;   // R+G+B 합 초과면 흰 배경
const BORDER_PX = 34; // 흰 테두리 두께(원본 1024px 기준)

const files = (await readdir(dir)).filter((f) => f.endsWith('.png'));

for (const f of files) {
  const img = await Jimp.read(path.join(dir, f));
  const { width: W, height: H, data } = img.bitmap;
  const N = W * H;

  // 1) 가장자리에서 연결된 흰 배경을 투명화
  const visited = new Uint8Array(N);
  const stack = [];
  for (let x = 0; x < W; x++) { stack.push(x); stack.push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { stack.push(y * W); stack.push(y * W + W - 1); }
  while (stack.length) {
    const p = stack.pop();
    if (p < 0 || p >= N || visited[p]) continue;
    const i = p * 4;
    if (data[i] + data[i + 1] + data[i + 2] <= LIGHT) continue;
    visited[p] = 1;
    data[i + 3] = 0;
    const x = p % W, y = (p - x) / W;
    if (x + 1 < W) stack.push(p + 1);
    if (x - 1 >= 0) stack.push(p - 1);
    if (y + 1 < H) stack.push(p + W);
    if (y - 1 >= 0) stack.push(p - W);
  }

  // 2) 캐릭터(불투명) 영역으로부터 거리변환(체임퍼 3-4)
  const INF = 1e9;
  const dist = new Float64Array(N);
  for (let p = 0; p < N; p++) dist[p] = data[p * 4 + 3] > 0 ? 0 : INF;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x; let d = dist[p];
    if (x > 0) d = Math.min(d, dist[p - 1] + 3);
    if (y > 0) d = Math.min(d, dist[p - W] + 3);
    if (x > 0 && y > 0) d = Math.min(d, dist[p - W - 1] + 4);
    if (x < W - 1 && y > 0) d = Math.min(d, dist[p - W + 1] + 4);
    dist[p] = d;
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const p = y * W + x; let d = dist[p];
    if (x < W - 1) d = Math.min(d, dist[p + 1] + 3);
    if (y < H - 1) d = Math.min(d, dist[p + W] + 3);
    if (x < W - 1 && y < H - 1) d = Math.min(d, dist[p + W + 1] + 4);
    if (x > 0 && y < H - 1) d = Math.min(d, dist[p + W - 1] + 4);
    dist[p] = d;
  }

  // 3) 투명 픽셀 중 캐릭터에서 BORDER_PX 이내면 흰색 테두리로 채움 (다이컷 스티커 외곽)
  const R = BORDER_PX * 3;
  let border = 0;
  for (let p = 0; p < N; p++) {
    const i = p * 4;
    if (data[i + 3] === 0 && dist[p] <= R) {
      data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; data[i + 3] = 255;
      border++;
    }
  }
  await img.writeAsync(path.join(dir, f));
  console.log(`${f}: border ${border} px`);
}
console.log('done');
