/**
 * 生成 16×16 favicon.ico（朱砂底 + 白色「日」字格）
 * 浏览器默认会探测 /favicon.ico，缺了会在控制台留一条 404。
 * 运行：node tools/make-favicon.mjs
 */
import { writeFileSync } from 'node:fs';

const W = 16, H = 16;
const px = (x, y) => {
  // 背景：朱砂 #C2410C
  let r = 0xC2, g = 0x41, b = 0x0C, a = 0xFF;
  // 「日」字：外框 + 中间一横
  const inBox = x >= 4 && x <= 11 && y >= 3 && y <= 12;
  const onBorder =
    inBox && (x === 4 || x === 11 || y === 3 || y === 12);
  const onBar = x >= 4 && x <= 11 && (y === 7 || y === 8);
  if (onBorder || onBar) { r = 0xFF; g = 0xFF; b = 0xFF; }
  return [b, g, r, a]; // ICO 内存顺序为 BGRA
};

const xor = Buffer.alloc(W * H * 4);
const and = Buffer.alloc(W * H / 8);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const [b, g, r, a] = px(x, y);
    const i = (y * W + x) * 4;
    xor[i] = b; xor[i + 1] = g; xor[i + 2] = r; xor[i + 3] = a;
  }
}
const dib = Buffer.alloc(40);
dib.writeUInt32LE(40, 0);
dib.writeInt32LE(W, 4);
dib.writeInt32LE(H * 2, 8);   // 高度含 AND 掩码
dib.writeUInt16LE(1, 12);
dib.writeUInt16LE(32, 14);
dib.writeUInt32LE(0, 16);
dib.writeUInt32LE(xor.length + and.length, 20);

const image = Buffer.concat([dib, xor, and]);
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
const entry = Buffer.alloc(16);
entry[0] = W; entry[1] = H; entry[2] = 0; entry[3] = 0;
entry.writeUInt16LE(1, 4);
entry.writeUInt16LE(32, 6);
entry.writeUInt32LE(image.length, 8);
entry.writeUInt32LE(6 + 16, 12);

writeFileSync(new URL('../favicon.ico', import.meta.url), Buffer.concat([header, entry, image]));
console.log('favicon.ico 已生成');
