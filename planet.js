// Ray-casts a ringed planet into ASCII frames and bakes them into animated SVGs.
// No dependencies. Run: node planet.js
const fs = require('fs');

const COLS = 78, ROWS = 36, FRAMES = 60, SECONDS = 6;
const CW = 5.4, LH = 9.6, UNIT = 97;            // cell size and pixels per planet radius
const W = 860, H = 370, ART_X = 425, ART_Y = 12;
const RAMP = '.:-=+*#%@';
const TAU = Math.PI * 2;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => a.map(v => v / Math.hypot(...a));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const axis = norm([0.34, 0.9, 0.24]);          // spin axis, also the ring's normal
const east = norm(cross(axis, [0, 0, 1]));
const north = cross(axis, east);
const light = norm([-0.75, 0.45, 0.65]);
const glyph = v => RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.floor(v * RAMP.length)))];

function planet(p, spin) {
  const lat = Math.asin(dot(p, axis));
  const lon = Math.atan2(dot(p, north), dot(p, east)) + spin;
  const bands = Math.sin(lat * 11 + 0.7 * Math.sin(lon * 3) + 0.4 * Math.sin(lon * 5 + 1));
  const dLon = Math.atan2(Math.sin(lon - 1), Math.cos(lon - 1));
  const storm = Math.exp(-((dLon / 0.42) ** 2 + ((lat + 0.3) / 0.17) ** 2));
  const lit = Math.max(0, dot(p, light));
  return 0.08 + lit * (0.72 + 0.3 * bands) + storm * lit * 0.5;
}

function ring(p, spin) {
  const r = Math.hypot(...p);
  if (r < 1.36 || r > 2.12 || (r > 1.72 && r < 1.8)) return null;
  const a = Math.atan2(dot(p, north), dot(p, east)) + spin;
  const along = dot(p, light);
  const shadowed = along < 0 && r * r - along * along < 1;
  const grain = 0.6 + 0.2 * Math.sin(r * 34) + 0.16 * Math.sin(a * 6 + r * 9);
  return shadowed ? 0.02 : grain;
}

function frame(spin) {
  const out = { planet: [], ring: [] };
  for (let j = 0; j < ROWS; j++) {
    let a = '', b = '';
    for (let i = 0; i < COLS; i++) {
      const x = (i + 0.5 - COLS / 2) * CW / UNIT, y = (ROWS / 2 - j - 0.5) * LH / UNIT;
      const d = 1 - x * x - y * y, zs = d > 0 ? Math.sqrt(d) : -Infinity;
      const zr = -(axis[0] * x + axis[1] * y) / axis[2];
      const v = zr > zs ? ring([x, y, zr], spin) : null;
      b += v === null ? ' ' : glyph(v);
      a += v === null && d > 0 ? glyph(planet([x, y, zs], spin)) : ' ';
    }
    out.planet.push(a); out.ring.push(b);
  }
  return out;
}

const n = v => +v.toFixed(1);
const row = (s, y) => {
  const t = s.trim();
  if (!t) return '';
  const len = t.length > 1 ? ` textLength="${n(t.length * CW)}"` : '';
  return `<text x="${n(s.search(/\S/) * CW)}" y="${n(y)}"${len}>${t}</text>`;
};

const frames = Array.from({ length: FRAMES }, (_, f) => frame(f / FRAMES * TAU));
const artH = ROWS * LH;
const layer = k => frames.map((fr, f) => fr[k].map((s, j) => row(s, f * artH + (j + 0.8) * LH)).join('')).join('\n');
const planetText = layer('planet'), ringText = layer('ring');

function svg(c) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t">
<title id="t">Xavion Dean. I build things from scratch to find out how they work. Beside it, a ringed planet made of ASCII characters spins.</title>
<style>
text{white-space:pre}
.art{font:700 9.4px ui-monospace,SFMono-Regular,Consolas,Menlo,monospace}
.strip{animation:spin ${SECONDS}s steps(${FRAMES}) infinite}
@keyframes spin{to{transform:translateY(-${n(artH * FRAMES)}px)}}
@media (prefers-reduced-motion:reduce){.strip{animation:none}}
.name{font:700 50px ui-monospace,SFMono-Regular,Consolas,Menlo,monospace;letter-spacing:-2px}
.line{font:19px ui-monospace,SFMono-Regular,Consolas,Menlo,monospace}
</style>
<text class="name" x="8" y="164" fill="${c.text}">Xavion Dean</text>
<text class="line" x="10" y="208" fill="${c.dim}">I build things from scratch</text>
<text class="line" x="10" y="236" fill="${c.dim}">to find out how they work.</text>
<svg x="${ART_X}" y="${ART_Y}" width="${n(COLS * CW)}" height="${n(artH)}" overflow="hidden">
<g class="art strip"><g fill="${c.planet}">${planetText}</g><g fill="${c.ring}">${ringText}</g></g>
</svg>
</svg>`;
}

fs.writeFileSync('planet-dark.svg', svg({ text: '#f0f6fc', dim: '#9198a1', planet: '#42a5f5', ring: '#f2b872' }));
fs.writeFileSync('planet-light.svg', svg({ text: '#1f2328', dim: '#59636e', planet: '#0d47a1', ring: '#a85b00' }));
