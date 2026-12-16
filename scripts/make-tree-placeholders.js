// 產生樹形佔位圖（1080×1440，透明背景、樹幹置中），檔名照素材清單
// 已存在的檔案不覆蓋，避免蓋掉手繪圖。執行：node scripts/make-tree-placeholders.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const W = 1080;
const H = 1440;
const OUT_DIR = path.join(__dirname, '..', 'assets', 'trees');
const TRUNK = [150, 116, 84];

const ellipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const triangle = (topY, bottomY, halfW) => (x, y) =>
  y >= topY && y <= bottomY && Math.abs(x - 540) <= halfW * (y - topY) / (bottomY - topY);

// 樹冠：形狀與顏色（色塊即可，方便分辨目前用的是哪一張）
const CROWNS = {
  broadleaf: { color: [140, 192, 132], shapes: [ellipse(540, 470, 390, 380)] },
  banyan: { color: [96, 150, 100], shapes: [ellipse(540, 500, 500, 320), ellipse(330, 640, 170, 140), ellipse(750, 640, 170, 140)] },
  conifer: { color: [88, 140, 112], shapes: [triangle(80, 1000, 380)] },
  palm: { color: [150, 180, 90], shapes: [ellipse(540, 300, 460, 90), ellipse(540, 300, 90, 240), ellipse(370, 390, 230, 70), ellipse(710, 390, 230, 70)] },
};
const TRUNK_WIDTH = { thin: 90, thick: 260 };

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function draw(crown, trunkWidth) {
  const raw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let color = null;
      if (y >= 420 && y <= 1340 && Math.abs(x - 540) <= trunkWidth / 2) color = TRUNK;
      if (crown.shapes.some((s) => s(x, y))) color = crown.color;
      if (color) raw.set([...color, 255], y * (W * 4 + 1) + 1 + x * 4);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(W, 0);
  header.writeUInt32BE(H, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8 位元 RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const files = [
  ...['broadleaf', 'banyan', 'conifer'].flatMap((kind) =>
    ['thin', 'thick'].map((size) => [`tree-${kind}-${size}.png`, kind, size])),
  ['tree-palm.png', 'palm', 'thin'],
];

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const [name, kind, size] of files) {
  const file = path.join(OUT_DIR, name);
  if (fs.existsSync(file)) {
    console.log('已存在，略過：', name);
    continue;
  }
  fs.writeFileSync(file, draw(CROWNS[kind], TRUNK_WIDTH[size]));
  console.log('已產生：', name);
}
