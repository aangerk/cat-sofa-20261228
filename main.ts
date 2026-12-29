// One Image: The Cat Who Definitely Didn't Touch the Sofa
// Deterministic code-drawn 1024x1024 PNG. No text anywhere in the image.
// Run: MAKEFUN_OUTPUT_DIR=/output node main.ts
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const S = 2; // supersample factor for anti-aliasing
const W = 1024 * S, H = 1024 * S;
const buf = new Uint8Array(W * H * 3);

type Col = [number, number, number];
const C = (hex: string): Col => [
  parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16),
];

function px(x: number, y: number, c: Col, a = 1) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = Math.round(buf[i] * (1 - a) + c[0] * a);
  buf[i + 1] = Math.round(buf[i + 1] * (1 - a) + c[1] * a);
  buf[i + 2] = Math.round(buf[i + 2] * (1 - a) + c[2] * a);
}

function rect(x: number, y: number, w: number, h: number, c: Col, a = 1) {
  for (let j = Math.floor(y * S); j < (y + h) * S; j++)
    for (let i = Math.floor(x * S); i < (x + w) * S; i++) px(i, j, c, a);
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: Col, a = 1) {
  const x0 = Math.floor((cx - rx) * S), x1 = Math.ceil((cx + rx) * S);
  const y0 = Math.floor((cy - ry) * S), y1 = Math.ceil((cy + ry) * S);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    const dx = (i / S - cx) / rx, dy = (j / S - cy) / ry;
    if (dx * dx + dy * dy <= 1) px(i, j, c, a);
  }
}
const circle = (cx: number, cy: number, r: number, c: Col, a = 1) => ellipse(cx, cy, r, r, c, a);

function rrect(x: number, y: number, w: number, h: number, r: number, c: Col, a = 1) {
  rect(x + r, y, w - 2 * r, h, c, a);
  rect(x, y + r, w, h - 2 * r, c, a);
  for (const [cx, cy] of [[x + r, y + r], [x + w - r, y + r], [x + r, y + h - r], [x + w - r, y + h - r]] as const)
    circle(cx, cy, r, c, a);
}

function ring(cx: number, cy: number, rx: number, ry: number, t: number, c: Col, a = 1) {
  const x0 = Math.floor((cx - rx - t) * S), x1 = Math.ceil((cx + rx + t) * S);
  const y0 = Math.floor((cy - ry - t) * S), y1 = Math.ceil((cy + ry + t) * S);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    const dx = (i / S - cx) / rx, dy = (j / S - cy) / ry;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (Math.abs(d - 1) * Math.min(rx, ry) <= t / 2) px(i, j, c, a);
  }
}

function poly(pts: [number, number][], c: Col, a = 1) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs) * S), x1 = Math.ceil(Math.max(...xs) * S);
  const y0 = Math.floor(Math.min(...ys) * S), y1 = Math.ceil(Math.max(...ys) * S);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    const x = i / S, y = j / S;
    let inside = false;
    for (let k = 0, l = pts.length - 1; k < pts.length; l = k++) {
      const [xi, yi] = pts[k], [xj, yj] = pts[l];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    if (inside) px(i, j, c, a);
  }
}

function line(x1: number, y1: number, x2: number, y2: number, t: number, c: Col, a = 1) {
  const pad = t / 2 + 2;
  const x0 = Math.floor((Math.min(x1, x2) - pad) * S), x3 = Math.ceil((Math.max(x1, x2) + pad) * S);
  const y0 = Math.floor((Math.min(y1, y2) - pad) * S), y3 = Math.ceil((Math.max(y1, y2) + pad) * S);
  const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1;
  for (let j = y0; j <= y3; j++) for (let i = x0; i <= x3; i++) {
    const x = i / S, y = j / S;
    let u = ((x - x1) * dx + (y - y1) * dy) / len2;
    u = Math.max(0, Math.min(1, u));
    const d = Math.hypot(x - (x1 + u * dx), y - (y1 + u * dy));
    if (d <= t / 2) px(i, j, c, a);
  }
}

function arc(cx: number, cy: number, r: number, a0: number, a1: number, t: number, c: Col, a = 1) {
  const steps = Math.max(8, Math.floor(Math.abs(a1 - a0) * r / 4));
  let prev: [number, number] | null = null;
  for (let k = 0; k <= steps; k++) {
    const ang = a0 + ((a1 - a0) * k) / steps;
    const p: [number, number] = [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
    if (prev) line(prev[0], prev[1], p[0], p[1], t, c, a);
    prev = p;
  }
}

// quadratic curve through a control point, drawn as thick segments
function curve(p0: [number, number], pc: [number, number], p1: [number, number], t: number, c: Col, a = 1) {
  let prev = p0;
  for (let k = 1; k <= 24; k++) {
    const u = k / 24, v = 1 - u;
    const p: [number, number] = [
      v * v * p0[0] + 2 * v * u * pc[0] + u * u * p1[0],
      v * v * p0[1] + 2 * v * u * pc[1] + u * u * p1[1],
    ];
    line(prev[0], prev[1], p[0], p[1], t, c, a);
    prev = p;
  }
}

function star(cx: number, cy: number, r: number, c: Col, a = 1) {
  poly([[cx, cy - r], [cx + r * 0.22, cy - r * 0.22], [cx + r, cy], [cx + r * 0.22, cy + r * 0.22],
    [cx, cy + r], [cx - r * 0.22, cy + r * 0.22], [cx - r, cy], [cx - r * 0.22, cy - r * 0.22]], c, a);
}

// a puffy cloud of stuffing / fur, deterministic lobe layout
function puff(cx: number, cy: number, r: number, c: Col, shade: Col) {
  const lobes: [number, number, number][] = [
    [0, 0, 1], [-0.72, 0.18, 0.66], [0.72, 0.14, 0.7], [-0.38, -0.5, 0.62],
    [0.4, -0.48, 0.66], [0, 0.52, 0.72], [-0.85, -0.28, 0.45], [0.88, -0.3, 0.48],
  ];
  for (const [dx, dy, k] of lobes) circle(cx + dx * r, cy + dy * r, r * k, shade);
  for (const [dx, dy, k] of lobes) circle(cx + dx * r - r * 0.08, cy + dy * r - r * 0.12, r * k * 0.88, c);
}

// spiky tuft of shed fur
function tuft(cx: number, cy: number, r: number, c: Col) {
  const pts: [number, number][] = [];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    const rr = k % 2 === 0 ? r : r * 0.68;
    pts.push([cx + rr * Math.cos(a), cy + rr * 0.42 * Math.sin(a)]);
  }
  poly(pts, c);
}

// four parallel claw gouges sweeping down-right
function claws(x: number, y: number, len: number, c: Col, t = 9) {
  for (let k = 0; k < 4; k++)
    curve([x + k * 26, y], [x + k * 26 + len * 0.18, y + len * 0.55],
      [x + k * 26 + len * 0.42, y + len], t, c, 0.95);
}

function pawPrint(cx: number, cy: number, s: number, c: Col, a = 1) {
  ellipse(cx, cy + s * 0.32, s * 0.52, s * 0.4, c, a);
  for (const [dx, dy] of [[-0.62, -0.28], [-0.22, -0.52], [0.22, -0.52], [0.62, -0.28]] as const)
    ellipse(cx + dx * s, cy + dy * s, s * 0.2, s * 0.27, c, a);
}

// ---------- palette ----------
const wall = C("#f6e0ba"), wallDark = C("#e8c892"), floor = C("#b07a45"), plank = C("#8f5f33");
const ink = C("#2b2118"), shadow = C("#6b4423");
const teal = C("#1f8a8c"), tealLight = C("#35a8a6"), tealDark = C("#14666b"), tealDeep = C("#0d4a50");
const stuff = C("#ffffff"), stuffShade = C("#d9e4e6");
const cat = C("#f08c2e"), catDark = C("#c96a1b"), catLight = C("#ffb35c"), cream = C("#fff1dc");
const pink = C("#f28ba8"), red = C("#d93a2b"), mustard = C("#e9b83a");

// ---------- room ----------
rect(0, 0, 1024, 640, wall);
rect(0, 612, 1024, 28, wallDark);
rect(0, 640, 1024, 384, floor);
for (let i = 0; i < 6; i++) rect(0, 682 + i * 62, 1024, 4, plank, 0.5);
for (let i = 0; i < 8; i++) line(80 + i * 130, 640, 30 + i * 145, 1024, 3, plank, 0.32);
// rug
ellipse(500, 880, 490, 150, C("#a83c32"));
ellipse(500, 880, 448, 128, C("#eed9ae"));
ellipse(500, 880, 408, 108, C("#c9553f"));
for (let k = 0; k < 26; k++) {
  const a = (k / 26) * Math.PI * 2;
  const x = 500 + 428 * Math.cos(a), y = 880 + 118 * Math.sin(a);
  poly([[x, y - 10], [x + 10, y], [x, y + 10], [x - 10, y]], C("#eed9ae"), 0.9);
}

// crooked picture frame, knocked askew (a fish portrait, no text)
poly([[92, 92], [330, 140], [300, 330], [62, 282]], C("#7a4a26"));
poly([[112, 118], [308, 158], [284, 304], [88, 264]], C("#bfe0d8"));
ellipse(196, 212, 74, 34, C("#e8734a"));                       // fish body
poly([[258, 212], [300, 178], [300, 246]], C("#e8734a"));     // fish tail
circle(158, 202, 8, ink);
arc(196, 212, 40, -1.1, 1.1, 6, C("#c2542e"));
for (const [x, y, r] of [[140, 160, 9], [176, 146, 7], [238, 262, 8]] as const)
  ring(x, y, r, r, 4, C("#ffffff"), 0.85);

// window light from the right, falling on the suspect
poly([[1024, 60], [1024, 430], [700, 640], [820, 120]], C("#fff0bd"), 0.35);

// ---------- the sofa (left ~60%, armrest torn at centre) ----------
ellipse(330, 806, 330, 44, shadow, 0.35);                     // sofa shadow
// back
rrect(48, 300, 560, 300, 46, tealDark);
rrect(70, 322, 248, 238, 38, teal);
rrect(330, 322, 248, 238, 38, tealLight);
// button tufts on the untouched cushion
for (const [x, y] of [[140, 400], [194, 400], [248, 400], [140, 470], [194, 470], [248, 470]] as const) {
  circle(x, y, 9, tealDeep);
  ring(x, y, 17, 17, 4, tealDark, 0.55);
}
// mustard throw pillow, still smug and intact
poly([[158, 438], [272, 420], [292, 540], [178, 560]], mustard);
poly([[158, 438], [272, 420], [280, 472], [166, 490]], C("#f4cc5e"));
circle(226, 492, 10, C("#c9962a"));
// claw gouges raking the right back cushion
claws(392, 352, 150, C("#eaf6f4"), 10);
claws(404, 366, 132, tealDeep, 4);
// seat base + cushions
rrect(48, 548, 560, 196, 34, tealDark);
rrect(128, 540, 196, 104, 30, tealLight);
rrect(332, 540, 196, 104, 30, teal);
// cat-shaped fur imprint pressed into the right seat cushion:
// pale-orange sitting-cat silhouette, ears and all — the cushion remembers
ellipse(430, 612, 70, 38, tealDeep, 0.35); // the dent's shadow rim
ellipse(430, 606, 62, 34, C("#f7c489"));
circle(430, 566, 30, C("#f7c489"));
poly([[406, 548], [410, 522], [428, 540]], C("#f7c489"));
poly([[454, 548], [450, 522], [432, 540]], C("#f7c489"));
ellipse(430, 606, 62, 34, C("#f2a95c"), 0.35);
for (let k = 0; k < 9; k++) tuft(382 + k * 12, 588 + (k % 3) * 16, 13, C("#f7c489"));
// left armrest, pristine
rrect(28, 440, 118, 292, 44, teal);
rrect(44, 458, 86, 120, 36, tealLight);
// right armrest: front face shredded open
rrect(500, 440, 142, 292, 44, teal);
rrect(516, 458, 110, 120, 36, tealLight);
// the tear: jagged dark hole with stuffing bursting out toward the viewer
poly([[528, 560], [566, 528], [606, 552], [630, 600], [612, 662], [566, 690],
      [528, 664], [514, 608]], tealDeep);
puff(574, 606, 62, stuff, stuffShade);
puff(528, 556, 34, stuff, stuffShade);
puff(624, 646, 36, stuff, stuffShade);
// torn fabric flaps peeling back
poly([[528, 560], [492, 520], [540, 606]], tealLight);
poly([[630, 600], [668, 566], [622, 652]], tealDark);
poly([[566, 690], [548, 732], [604, 700]], tealLight);
// red cross-stitches that used to hold the seam, snapped apart
for (const [x, y] of [[522, 536], [556, 518], [596, 528], [626, 566], [632, 622], [606, 678], [556, 694]] as const) {
  line(x - 11, y - 11, x + 11, y + 11, 7, red);
  line(x + 11, y - 11, x - 11, y + 11, 7, red);
}
// claw marks down the armrest front, below the tear
claws(528, 684, 38, C("#eaf6f4"), 7);
// sofa legs
rect(84, 736, 26, 62, C("#5d3719"));
rect(548, 736, 26, 62, C("#5d3719"));

// toppled cushion on the floor, clawed, in front of the sofa
poly([[188, 886], [430, 848], [430, 876], [188, 914]], tealDark);
poly([[150, 788], [392, 756], [430, 848], [188, 886]], teal);
circle(292, 824, 10, tealDeep);
poly([[150, 788], [392, 756], [404, 792], [162, 824]], tealLight);
claws(226, 788, 62, C("#eaf6f4"), 8);
tuft(330, 820, 26, catLight);
tuft(268, 848, 20, cat);

// stuffing spill + evidence trail across the rug toward the cat
puff(586, 800, 42, stuff, stuffShade);
puff(512, 856, 38, stuff, stuffShade);
puff(606, 884, 34, stuff, stuffShade);
puff(452, 902, 30, stuff, stuffShade);
// three big paw prints in the spilled stuffing, heading for the suspect
pawPrint(578, 788, 32, tealDeep, 0.8);
pawPrint(514, 850, 34, tealDeep, 0.8);
pawPrint(600, 880, 32, tealDeep, 0.8);
// shed orange fur tufts, unmistakably his colour
tuft(520, 820, 30, cat);
tuft(672, 912, 28, catLight);
tuft(420, 700, 24, cat);
tuft(196, 676, 22, catLight);

// lint roller dropped mid-cleanup, already furred over
line(352, 934, 452, 976, 20, C("#37424e"));
rrect(430, 916, 150, 62, 28, C("#f4ead2"));
for (let k = 0; k < 9; k++) tuft(448 + k * 15, 932 + (k % 2) * 28, 12, cat);
circle(580, 947, 16, C("#37424e"));

// untouched toy mouse: the alibi nobody asked for
ellipse(492, 762, 40, 24, C("#9aa7b4"));
circle(456, 752, 18, C("#9aa7b4"));
circle(450, 734, 11, C("#9aa7b4")); circle(450, 734, 6, pink);
circle(448, 750, 4, ink);
curve([530, 762], [576, 736], [592, 776], 6, pink);

// ---------- the cat (right foreground, sitting very, very properly) ----------
ellipse(800, 928, 196, 40, shadow, 0.38);
// tail wrapped around the front, tip pointing back at the sofa
curve([936, 856], [1010, 930], [884, 962], 52, cat);
curve([884, 962], [760, 986], [668, 940], 48, cat);
for (const [x, y] of [[952, 902], [908, 940], [820, 962], [736, 958]] as const)
  line(x - 8, y - 22, x + 10, y + 22, 13, catDark);
puff(628, 952, 30, stuff, stuffShade);          // stuffing stuck on the tail tip
tuft(628, 952, 16, catLight);
// haunches + body: a prim pear
ellipse(800, 764, 168, 178, cat);
ellipse(682, 842, 76, 92, cat);                  // left haunch
ellipse(918, 842, 76, 92, cat);                  // right haunch
ellipse(800, 792, 104, 142, cream);              // chest bib
// tabby stripes on the haunches
for (const [x, y] of [[648, 792], [640, 842], [952, 792], [960, 842]] as const)
  arc(x, y, 34, -0.9, 0.9, 11, catDark, 0.85);
// front legs straight down, paws together and turned out, behaving
rrect(726, 742, 54, 168, 26, cat);
rrect(822, 742, 54, 168, 26, cat);
ellipse(742, 920, 52, 30, catLight);             // left paw (sofa side)
ellipse(862, 920, 52, 30, catLight);             // right paw
for (const x of [722, 744, 842, 864]) line(x, 902, x - 2, 932, 6, catDark);
// THE smoking gun: a foam tuft bigger than the paw, still threaded
// to the torn armrest by one thick red seam thread
curve([596, 618], [638, 800], [716, 884], 9, red);
puff(716, 894, 46, stuff, stuffShade);
tuft(716, 884, 20, cat);
puff(902, 884, 26, stuff, stuffShade);           // second tuft wedged by the far paw
// head: huge, round, devastatingly innocent
poly([[688, 442], [672, 318], [776, 384]], cat);  // left ear
poly([[912, 442], [928, 318], [824, 384]], cat);  // right ear
poly([[700, 420], [692, 348], [756, 392]], pink);
poly([[900, 420], [908, 348], [844, 392]], pink);
circle(800, 520, 158, cat);
ellipse(800, 586, 104, 76, cream);               // muzzle
// forehead tabby stripes
for (const [x, y] of [[762, 386], [800, 378], [838, 386]] as const)
  line(x, y, x + (x - 800) * 0.1, y + 30, 12, catDark);
for (const [x, y] of [[664, 520], [670, 566], [936, 520], [930, 566]] as const)
  line(x, y, x + (x < 800 ? 38 : -38), y + 8, 11, catDark);
// enormous eyes, tiny pupils glancing sideways at the sofa
ellipse(738, 508, 46, 54, C("#ffffff"));
ellipse(862, 508, 46, 54, C("#ffffff"));
circle(722, 492, 17, ink);                       // pupils drift toward the evidence
circle(846, 492, 17, ink);
circle(716, 484, 6, C("#ffffff"));
circle(840, 484, 6, C("#ffffff"));
// brows: one raised higher — who, me?
curve([700, 448], [738, 424], [776, 446], 11, catDark);
curve([824, 434], [862, 408], [900, 432], 11, catDark);
// nose + tiny closed smile, not a hint of guilt
poly([[784, 566], [816, 566], [800, 586]], pink);
arc(782, 588, 20, 0.25, Math.PI * 0.72, 7, ink);
arc(818, 588, 20, Math.PI * 0.28, Math.PI - 0.25, 7, ink);
// whiskers, all present and correct
for (const [x1, y1, x2, y2] of [
  [716, 566, 612, 540], [714, 588, 614, 592], [720, 608, 632, 640],
  [884, 566, 988, 540], [886, 588, 986, 592], [880, 608, 968, 640],
] as const) line(x1, y1, x2, y2, 6, C("#ffffff"), 0.95);
// innocence sparkles
star(640, 392, 26, C("#ffd94d"));
star(966, 420, 20, C("#ffd94d"));
star(918, 306, 16, C("#ffe98a"));

// vignette corners
for (const [x, y] of [[0, 0], [1024, 0], [0, 1024], [1024, 1024]] as const)
  ellipse(x, y, 240, 240, C("#3a2410"), 0.045);

// ---------- downsample + PNG encode ----------
const out = new Uint8Array(1024 * 1024 * 3);
for (let j = 0; j < 1024; j++) for (let i = 0; i < 1024; i++) {
  const o = (j * 1024 + i) * 3;
  for (let ch = 0; ch < 3; ch++) {
    let sum = 0;
    for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++)
      sum += buf[((j * S + dy) * W + i * S + dx) * 3 + ch];
    out[o + ch] = Math.round(sum / (S * S));
  }
}
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of data) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, data.length);
  const body = new Uint8Array(4 + data.length);
  body.set([...type].map((ch) => ch.charCodeAt(0)), 0);
  body.set(data, 4);
  const crc = new Uint8Array(4);
  new DataView(crc.buffer).setUint32(0, crc32(body));
  const all = new Uint8Array(4 + body.length + 4);
  all.set(len, 0); all.set(body, 4); all.set(crc, 4 + body.length);
  return all;
}
const ihdr = new Uint8Array(13);
const dv = new DataView(ihdr.buffer);
dv.setUint32(0, 1024); dv.setUint32(4, 1024);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const raw = new Uint8Array(1024 * (1 + 1024 * 3));
for (let j = 0; j < 1024; j++) {
  raw[j * (1 + 3072)] = 0;
  raw.set(out.subarray(j * 3072, (j + 1) * 3072), j * (1 + 3072) + 1);
}
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", new Uint8Array(0)),
]);
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log(`wrote ${join(outDir, "entry.png")} (${png.length} bytes)`);
