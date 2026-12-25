// Renders each part of the profile as its own hand-drawn looking SVG.
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT_DIR, 'README.md');
const FONTS = path.join(ROOT_DIR, 'node_modules/@fontsource');

const W = 1280;
const HALF = 624; // two of these sit side by side at 49% width
const PAD = 40;

// Light lilac and peach on a dark plum fill. Every part carries its own background,
// so the text stays readable whichever GitHub theme the visitor uses.
const C = {
  card: '#2A2439',
  bg: '#1D1928',
  text: '#FFFFFF',
  muted: '#D6CEE4',
  line: '#8F85A6',
  accent: '#FFD3B0',
  ramp: ['#5A5270', '#9384BD', '#B5A0E6', '#D2C1F8', '#F1E9FF'],
  langs: ['#D9C9FB', '#FFD3B0', '#A992E0', '#F7EAD8', '#D9A886', '#8F85A6'],
  portrait: ['#453C5E', '#5F5481', '#7E6FA8', '#A08ECC', '#C0AEE8', '#DDD0F8', '#F8F3FF']
};

// Public repos as listed on GitHub; only used for local previews before the first fetch
const PUBLIC_REPOS = [
  ['GENAI_lab', 'Jupyter Notebook', '2026-12-01', 4],
  ['Magazine_tasc', 'JavaScript', '2026-11-26', 2],
  ['RL_lab', 'Jupyter Notebook', '2026-11-18', 1],
  ['hack', null, '2026-11-16', 1],
  ['Scribble_to_Photo', 'Python', '2026-11-11'],
  ['DSA-Marathon-AIML-NMAMIT', null, '2026-09-01', 4],
  ['LSE', 'JavaScript', '2026-05-24', 10],
  ['Lip_reading_Demo_using_CV', 'Jupyter Notebook', '2026-04-26'],
  ['Generate_story_NLP', 'Python', '2026-04-25', 3],
  ['Document_management_reactjs', 'JavaScript', '2026-04-25', 2],
  ['Audio_enhancer_NNDL', 'HTML', '2026-04-25', 1],
  ['Hand_gesture_recognization_using_iot', 'C', '2026-04-25'],
  ['Handwritten_digit_recognization_using_CPP', 'Python', '2026-04-25'],
  ['Music_player_using_shell', 'Shell', '2026-04-25', 2],
  ['Multi_emotion_detector_app', 'Jupyter Notebook', '2026-04-25', 2],
  ['Game_dev_suing_java', 'Java', '2026-04-25', 2],
  ['NEW_CV', 'Jupyter Notebook', '2026-04-22', 2],
  ['SCR-SEE', 'JavaScript', '2025-12-23', 1],
  ['IPR-SEE', 'JavaScript', '2025-12-19', 1],
  ['drs', 'Dart', '2024-12-01', 10]
];

// Simple line icons (24x24 viewBox) for items not present in simple-icons
const CUSTOM_ICONS = {
  lightgbm: `
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="4.5" r="2"/>
      <circle cx="6" cy="12" r="2"/>
      <circle cx="18" cy="12" r="2"/>
      <circle cx="4" cy="19.5" r="1.8"/>
      <circle cx="10" cy="19.5" r="1.8"/>
      <circle cx="18" cy="19.5" r="1.8"/>
      <path d="M10.6 6.1L7.3 10.3M13.4 6.1L16.7 10.3M5.3 13.9L4.4 17.7M7.1 13.7L9.2 17.8M18 14v3.7"/>
    </g>`,
  xgboost: `
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 18l5-5 4 3 7-9"/>
      <path d="M15 7h5v5"/>
      <path d="M4 6l6 6M10 6L4 12"/>
    </g>`,
  pyeda: `
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 8h4M3 16h4"/>
      <path d="M7 5h5a7 7 0 0 1 0 14H7V5z"/>
      <path d="M19 12h2"/>
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>
    </g>`,
  cuda: `
    <g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <rect x="6" y="6" width="12" height="12" rx="2"/>
      <rect x="9.5" y="9.5" width="5" height="5" rx="0.8"/>
      <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>
    </g>`,
  java: `
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 10h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/>
      <path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16M8 3c-1 1.5 1 2.5 0 4M12 3c-1 1.5 1 2.5 0 4M4 22h13"/>
    </g>`,
  linkedin: `
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="3"/>
      <path d="M7.5 10.5v6"/>
      <circle cx="7.5" cy="7.5" r="0.9" fill="currentColor" stroke="none"/>
      <path d="M11.5 16.5v-6m0 2.2c0-1.4 1.1-2.2 2.4-2.2 1.4 0 2.6.9 2.6 2.5v3.5"/>
    </g>`
};

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapText(text, maxChars) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function formatDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00Z');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

function formatDateRange(start, end) {
  if (!start || !end) return 'No active streak';
  if (start === end) return formatDateShort(start);
  return `${formatDateShort(start)} – ${formatDateShort(end)}`;
}

const r1 = (n) => Number(n.toFixed(1));

function buildSampleData(username) {
  const rand = seededRandom(20261218);
  const weeks = [];
  const endDate = new Date('2026-12-17T00:00:00Z');
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - 52 * 7 - startDate.getUTCDay());

  const allDays = [];
  const cursor = new Date(startDate);
  for (let w = 0; w < 53; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const iso = cursor.toISOString().slice(0, 10);
      const dayIdx = w * 7 + d;
      let count = 0;
      if (dayIdx >= 195 && dayIdx <= 212) {
        // 18-day sample longest streak
        count = 2 + Math.floor(rand() * 7);
      } else if (dayIdx >= 361 && dayIdx <= 366) {
        // 6-day sample current streak
        count = 1 + Math.floor(rand() * 5);
      } else if (rand() > 0.56) {
        count = 1 + Math.floor(rand() * 6);
      }
      const level =
        count === 0
          ? 'NONE'
          : count <= 1
            ? 'FIRST_QUARTILE'
            : count <= 3
              ? 'SECOND_QUARTILE'
              : count <= 5
                ? 'THIRD_QUARTILE'
                : 'FOURTH_QUARTILE';
      const entry = { date: iso, weekday: d, contributionCount: count, contributionLevel: level };
      days.push(entry);
      allDays.push(entry);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push({ contributionDays: days });
  }

  const totalContributions = allDays.reduce((s, d) => s + d.contributionCount, 0);
  let longest = { count: 0, start: null, end: null };
  let run = { count: 0, start: null, end: null };
  for (const day of allDays) {
    if (day.contributionCount > 0) {
      if (run.count === 0) run.start = day.date;
      run.count += 1;
      run.end = day.date;
      if (run.count > longest.count) longest = { ...run };
    } else {
      run = { count: 0, start: null, end: null };
    }
  }
  let current = { count: 0, start: null, end: null };
  for (let i = allDays.length - 1; i >= 0; i--) {
    if (allDays[i].contributionCount > 0) {
      if (current.count === 0) current.end = allDays[i].date;
      current.start = allDays[i].date;
      current.count += 1;
    } else if (current.count > 0) {
      break;
    }
  }

  return {
    username,
    isSample: true,
    stats: {
      commits: 412,
      prs: 28,
      issues: 19,
      stars: 14,
      repos: 23,
      followers: 6
    },
    languages: [
      { name: 'Python', color: '#3572A5', size: 48000, percent: 48 },
      { name: 'C++', color: '#F34B7D', size: 22000, percent: 22 },
      { name: 'C', color: '#555555', size: 12000, percent: 12 },
      { name: 'JavaScript', color: '#F1E05A', size: 10000, percent: 10 },
      { name: 'Jupyter Notebook', color: '#DA5B0B', size: 8000, percent: 8 }
    ],
    repos: PUBLIC_REPOS.map(([name, language, pushedAt, commits]) => ({
      name,
      commits,
      pushedAt,
      stars: 0,
      languages: language ? [{ name: language, percent: 100 }] : []
    })),
    calendar: {
      totalContributions,
      weeks,
      currentStreak: current,
      longestStreak: longest
    }
  };
}

function getIconSvg(iconSpec, size, color) {
  if (iconSpec.startsWith('custom:')) {
    const key = iconSpec.slice('custom:'.length);
    const body = CUSTOM_ICONS[key] ?? CUSTOM_ICONS.cuda;
    return `<g color="${color}" transform="scale(${(size / 24).toFixed(4)})">${body}</g>`;
  }
  const icon = simpleIcons[iconSpec];
  if (!icon) {
    return `<g color="${color}" transform="scale(${(size / 24).toFixed(4)})">${CUSTOM_ICONS.cuda}</g>`;
  }
  return `<g fill="${color}" transform="scale(${(size / 24).toFixed(4)})"><path d="${icon.path}"/></g>`;
}

// Convert profile photo into a 40x40 grid of levels (0 = background/empty, 1..7 = 7 purple shades)
async function buildAvatarGrid(avatarRelPath) {
  const avatarPath = path.resolve(ROOT_DIR, avatarRelPath);
  const meta = await sharp(avatarPath).metadata();
  const w = meta.width || 706;
  const h = meta.height || 705;

  // Crop tightly around face, hair, glasses, hand, and collar
  const cropSize = Math.round(Math.min(w, h) * 0.62);
  const left = Math.max(0, Math.min(w - cropSize, Math.round(w * 0.21)));
  const top = Math.max(0, Math.min(h - cropSize, Math.round(h * 0.05)));

  const { data } = await sharp(avatarPath)
    .extract({ left, top, width: cropSize, height: cropSize })
    .resize(40, 40, { kernel: sharp.kernel.lanczos3 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rawGrid = [];
  const fgLums = [];

  for (let y = 0; y < 40; y++) {
    const row = [];
    for (let x = 0; x < 40; x++) {
      const idx = (y * 40 + x) * 3;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      // Detect green foliage background (ivy leaves & dark green shadows between leaves)
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const delta = maxC - minC;
      let hue = 0;
      if (delta > 0) {
        if (maxC === r) hue = 60 * (((g - b) / delta) % 6);
        else if (maxC === g) hue = 60 * ((b - r) / delta + 2);
        else hue = 60 * ((r - g) / delta + 4);
        if (hue < 0) hue += 360;
      }
      const sat = maxC === 0 ? 0 : delta / maxC;
      const isGreenFoliage =
        (hue >= 58 && hue <= 165 && sat >= 0.18 && g >= r * 0.98 && g > b * 1.12) ||
        (g > r * 1.07 && g > b * 1.18);

      // Keep center face oval protected from accidental green glare on glasses
      const nx = (x - 20.5) / 10.5;
      const ny = (y - 19.5) / 12.5;
      const insideFace = nx * nx + ny * ny < 0.72;

      const isBg = isGreenFoliage && !insideFace;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      row.push({ isBg, lum });
      if (!isBg) fgLums.push(lum);
    }
    rawGrid.push(row);
  }

  // Light morphological cleanup: remove isolated 1-pixel foliage specks inside bg
  const cleaned = rawGrid.map((row, y) =>
    row.map((cell, x) => {
      if (cell.isBg) return cell;
      let fgNeighbors = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const ny = y + dy;
          const nx = x + dx;
          if (ny >= 0 && ny < 40 && nx >= 0 && nx < 40 && !rawGrid[ny][nx].isBg) {
            fgNeighbors++;
          }
        }
      }
      if (fgNeighbors <= 1) return { ...cell, isBg: true };
      return cell;
    })
  );

  fgLums.sort((a, b) => a - b);
  const lo = fgLums[Math.floor(fgLums.length * 0.04)] ?? 15;
  const hi = fgLums[Math.floor(fgLums.length * 0.96)] ?? 230;
  const span = Math.max(1, hi - lo);

  // Return 0 for background, 1..7 for luminance bucket (1 = darkest, 7 = brightest)
  return cleaned.map((row) =>
    row.map((cell) => {
      if (cell.isBg) return 0;
      const norm = Math.max(0, Math.min(1, (cell.lum - lo) / span));
      return 1 + Math.min(6, Math.floor(norm * 7));
    })
  );
}

const fontCache = {};
async function fontFace(family, file, weight, chars) {
  fontCache[file] ??= await readFile(path.join(FONTS, file));
  const font = await subsetFont(fontCache[file], chars, { targetFormat: 'woff2' });
  return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2')}`;
}

const text = (x, y, size, fill, content, { bold = false, anchor = 'start' } = {}) =>
  `<text x="${r1(x)}" y="${r1(y)}" font-size="${size}" font-weight="${bold ? 700 : 400}" fill="${fill}" text-anchor="${anchor}">${escapeXml(content)}</text>`;

// --- Pen strokes. The wobble is seeded by position, so a redraw gives the same picture. ---
const wobble = (seed, by) => {
  const rand = seededRandom(Math.round(seed * 97) + 11);
  rand();
  return () => (rand() - 0.5) * 2 * by;
};

function penLine(x0, y0, x1, y1, by = 1.6) {
  const w = wobble(x0 + y0 * 3 + x1 * 7, by);
  const at = (t) => `${r1(x0 + (x1 - x0) * t + w())} ${r1(y0 + (y1 - y0) * t + w())}`;
  return `M${r1(x0)} ${r1(y0)}C${at(0.25)} ${at(0.4)} ${at(0.55)}S${at(0.85)} ${r1(x1)} ${r1(y1)}`;
}

// A box drawn in one go: corners are uneven and the pen overshoots where it meets the start
function penBox(x, y, w, h, r = 18, by = 2) {
  const j = wobble(x * 5 + y * 3 + w, by);
  const [a, b, c, d] = [r + j() * 2, r + j() * 2, r + j() * 2, r + j() * 2];
  return `M${r1(x + a)} ${r1(y + j())}Q${r1(x + w / 2)} ${r1(y + j() * 1.5)} ${r1(x + w - b)} ${r1(y + j())}Q${r1(x + w + j())} ${r1(y + j())} ${r1(x + w)} ${r1(y + b)}Q${r1(x + w + j() * 1.2)} ${r1(y + h / 2)} ${r1(x + w + j())} ${r1(y + h - c)}Q${r1(x + w)} ${r1(y + h + j())} ${r1(x + w - c)} ${r1(y + h)}Q${r1(x + w / 2)} ${r1(y + h + j() * 1.5)} ${r1(x + d)} ${r1(y + h + j())}Q${r1(x + j())} ${r1(y + h)} ${r1(x)} ${r1(y + h - d)}Q${r1(x + j() * 1.2)} ${r1(y + h / 2)} ${r1(x + j())} ${r1(y + a)}Q${r1(x)} ${r1(y - 1)} ${r1(x + a + 9)} ${r1(y - 1.5)}`;
}

const pen = (d, color, width = 2, extra = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

// Pencil shading used to fill bars and the language strip
const hatch = (id, color) =>
  `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="7" height="7" fill="${color}" fill-opacity=".28"/><path d="M0 2H7" stroke="${color}" stroke-width="3.2"/></pattern>`;

function heading(x, y, label, note = '', right = 0) {
  const w = label.length * 13;
  const underline = `M${x} ${y + 12}C${x + w * 0.3} ${y + 7} ${x + w * 0.6} ${y + 15} ${x + w} ${y + 9}`;
  return `${text(x, y, 26, C.text, label, { bold: true })}
${pen(underline, C.accent, 3)}
${note ? text(right, y, 16, C.muted, note, { anchor: 'end' }) : ''}`;
}

// Every animation starts and ends on the finished drawing, so nothing is missing if it is paused or slow to start.
async function part(width, height, title, body, { css = '', sample = false } = {}) {
  const outline = penBox(6, 6, width - 12, height - 12, 26, 2.4);
  body = `<path d="${outline}Z" fill="${C.bg}"/>${pen(outline, C.line, 2)}${body}`;
  if (sample) body += text(width - PAD, height - 20, 13.5, C.muted, '(sample numbers)', { anchor: 'end' });
  const chars = (bold) =>
    [...new Set([...body.matchAll(/<text([^>]*)>([^<]*)</g)]
      .filter((m) => !m[1].includes('class="sig') && m[1].includes('font-weight="700"') === bold)
      .map((m) => m[2]).join('') + ' &<>"\'')].sort().join('');
  const file = (w) => `shantell-sans/files/shantell-sans-latin-${w}-normal.woff2`;
  const faces = [await fontFace('Shantell Sans', file(400), 400, chars(false)), await fontFace('Shantell Sans', file(700), 700, chars(true))];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
<style>${faces.join('')}
text{font-family:'Shantell Sans','Comic Sans MS',cursive}
${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.motion{display:none}}
</style>
${body}
</svg>
`;
}

// Keep only the largest connected shape, which drops stray specks of the wall
function largestShape(grid) {
  const seen = grid.map((row) => row.map(() => false));
  let best = [];
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      if (seen[y][x] || !grid[y][x]) continue;
      const shape = [[x, y]];
      seen[y][x] = true;
      for (const [cx, cy] of shape) {
        for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
          if (grid[ny]?.[nx] && !seen[ny][nx]) {
            seen[ny][nx] = true;
            shape.push([nx, ny]);
          }
        }
      }
      if (shape.length > best.length) best = shape;
    }
  }
  const clean = grid.map((row) => row.map(() => 0));
  for (const [x, y] of best) clean[y][x] = grid[y][x];
  return clean;
}

// 1. Portrait in small squares, signature, and a hello
async function renderHeader(config, grid) {
  const H = 376;
  const step = 7;
  const size = 5.8;
  const ox = 58;
  const oy = 48;
  const pw = 40 * step - (step - size);
  const rand = seededRandom(77);
  const rows = grid.map((row, y) => {
    const cells = row.map((b, x) => {
      if (b === 0) return ''; // the wall behind stays empty
      const twinkle = rand() < 0.07 ? ` class="tw" style="animation-delay:${(rand() * 6).toFixed(1)}s"` : '';
      return `<rect${twinkle} x="${r1(ox + x * step)}" y="${r1(oy + y * step)}" width="${size}" height="${size}" rx="1.4" fill="${C.portrait[b - 1]}"/>`;
    });
    return `<g>${cells.join('')}</g>`;
  });
  const x = 410;
  const sigFont = await fontFace('Signature', 'mrs-saint-delafield/files/mrs-saint-delafield-latin-400-normal.woff2', 400, config.signature);
  const name = `<text class="sig" x="${x + 4}" y="170" font-size="204" fill="${C.accent}" stroke="${C.accent}" stroke-width="1.2">${escapeXml(config.signature)}</text>`;
  const body = `
<defs><clipPath id="pen"><path class="pen" d="M${x - 40} -20H${x + 800}L${x + 700} 240H${x - 140}Z"/></clipPath></defs>
${pen(penBox(ox - 16, oy - 16, pw + 32, pw + 32, 14, 2.6), C.line, 2)}
${rows.join('')}
<g opacity=".45">${name}</g>
<g clip-path="url(#pen)">${name}</g>
<path d="M${x + 60} 202C${x + 220} 182 ${x + 420} 184 ${x + 640} 190C${x + 700} 192 ${x + 690} 206 ${x + 610} 204" fill="none" stroke="${C.accent}" stroke-width="2.6" stroke-linecap="round"/>
<g>
${text(x, 250, 24, C.text, config.role, { bold: true })}
${wrapText(config.about, 80).map((l, i) => text(x, 284 + i * 28, 20, C.text, l)).join('\n')}
</g>`;
  return part(W, H, `${config.name}, ${config.role}`, body, {
    css: `${sigFont}
.sig{font-family:'Signature',cursive}
.tw{animation:tw 5s ease-in-out infinite}
@keyframes tw{0%,70%,100%{opacity:1}85%{opacity:.35}}
.pen{animation:pen 2.6s cubic-bezier(.45,.1,.4,1) .3s both}
@keyframes pen{from{transform:translateX(-660px)}to{transform:none}}
`
  });
}

// 2. Stack: loose tags that give a small wiggle one after another
async function renderStack(config) {
  const cols = 6;
  const gap = 16;
  const tw = (W - PAD * 2 - gap * (cols - 1)) / cols;
  const th = 46;
  const top = 86;
  const H = top + Math.ceil(config.stack.length / cols) * (th + gap) + 22;
  const tiles = config.stack.map((item, i) => {
    const x = PAD + (i % cols) * (tw + gap);
    const y = top + Math.floor(i / cols) * (th + gap);
    return `<g class="tag" style="animation-delay:${(i * 0.35).toFixed(2)}s;transform-origin:${r1(x + tw / 2)}px ${y + th / 2}px">
${pen(penBox(x, y, tw, th, 16, 1.8), i % 5 === 2 ? C.accent : C.ramp[2], 1.8)}
<g transform="translate(${r1(x + 17)} ${y + 13})">${getIconSvg(item.icon, 20, i % 5 === 2 ? C.accent : C.ramp[3])}</g>
${text(x + 48, y + 29, 17, C.text, item.name)}</g>`;
  });
  return part(W, H, `What I use: ${config.stack.map((s) => s.name).join(', ')}`, heading(PAD, 48, 'Things I work with') + tiles.join('\n'), {
    css: `.tag{animation:tag ${(config.stack.length * 0.35 + 1).toFixed(1)}s ease-in-out infinite}
@keyframes tag{0%,9%,100%{transform:none}3%{transform:rotate(-2.2deg) translateY(-2px)}6%{transform:rotate(1.6deg)}}`
  });
}

// 3a. Totals, as pencil-shaded bars on a log scale
async function renderStats(data) {
  const H = 312;
  const base = 238;
  const reach = 104;
  const items = [['commits', data.stats.commits], ['PRs', data.stats.prs], ['issues', data.stats.issues], ['stars', data.stats.stars], ['repos', data.stats.repos]];
  const max = Math.max(10, ...items.map(([, v]) => v));
  const col = (HALF - PAD * 2) / items.length;
  const bars = items.map(([label, value], i) => {
    const x = PAD + col * (i + 0.5);
    const h = value > 0 ? 12 + (reach - 12) * (Math.log10(value + 1) / Math.log10(max + 1)) : 3;
    const y = base - h;
    return `<g class="up" style="animation-delay:${(i * 0.25).toFixed(2)}s;transform-origin:0 ${base}px"><rect x="${r1(x - 22)}" y="${r1(y)}" width="44" height="${r1(h)}" rx="5" fill="url(#h${i === 0 ? 'b' : 'a'})"/>${pen(penBox(x - 22, y, 44, h, Math.min(6, h / 3), 1.2), i === 0 ? C.accent : C.ramp[3], 1.8)}</g>
${text(x, y - 13, 22, C.text, value.toLocaleString('en-US'), { bold: true, anchor: 'middle' })}
${text(x, base + 29, 17, C.muted, label, { anchor: 'middle' })}`;
  });
  return part(HALF, H, `GitHub so far: ${items.map(([l, v]) => `${v} ${l}`).join(', ')}`, `<defs>${hatch('ha', C.ramp[2])}${hatch('hb', C.accent)}</defs>${heading(PAD, 50, 'GitHub so far')}${bars.join('\n')}${pen(penLine(PAD, base + 2, HALF - PAD, base + 1), C.line)}`, {
    sample: data.isSample,
    css: UP
  });
}
const UP = `.up{animation:up 5s ease-in-out infinite}
@keyframes up{0%,30%,100%{transform:none}12%{transform:scaleY(.93)}20%{transform:scaleY(1.02)}}`;

// 3b. Languages ring
async function renderLanguages(data) {
  const H = 312;
  const top = data.languages.slice(0, 5);
  const rest = 100 - top.reduce((s, l) => s + l.percent, 0);
  const langs = top.map((l, i) => ({ ...l, color: C.langs[i] }));
  if (data.languages.length > 5 && rest > 0) langs.push({ name: 'Other', percent: rest, color: C.langs[5] });
  const cx = 138;
  const cy = 182;
  const r = 68;
  let at = 0;
  const arcs = langs.map((l, i) => {
    const len = Math.max(0.4, l.percent - (langs.length > 1 ? 1.4 : 0));
    const arc = `<g class="arc" style="animation-delay:${(i * 0.9).toFixed(1)}s;transform-origin:${cx}px ${cy}px"><circle cx="${cx}" cy="${cy}" r="${r + [0, 1.5, -1, 1, -1.5, 0][i]}" pathLength="100" fill="none" stroke="${l.color}" stroke-width="${[27, 24, 28, 25, 27, 24][i]}" stroke-dasharray="${r1(len)} 100" transform="rotate(${r1(at * 3.6 - 90)} ${cx} ${cy})"/></g>`;
    at += l.percent;
    return arc;
  });
  const lx = 268;
  const right = HALF - PAD;
  const y0 = cy - ((langs.length - 1) * 31) / 2 + 6;
  const legend = langs.map((l, i) => {
    const y = y0 + i * 31;
    const pct = l.percent < 1 ? 'under 1%' : `${Math.round(l.percent)}%`;
    return `${pen(penLine(lx - 6, y - 6, lx + 10, y - 7, 2), l.color, 8)}${text(lx + 26, y, 18, C.text, l.name)}${text(right, y, 18, C.muted, pct, { anchor: 'end' })}`;
  });
  return part(HALF, H, `Languages: ${langs.map((l) => `${l.name} ${Math.round(l.percent)}%`).join(', ')}`, heading(PAD, 50, 'What I write in') + arcs.join('') + legend.join('\n'), {
    sample: data.isSample,
    css: `.arc{animation:arc 6s ease-in-out infinite}
@keyframes arc{0%,22%,100%{transform:none}11%{transform:scale(1.07)}}`
  });
}

// 4. The year as dots, plus streaks. Nothing here moves.
async function renderStreak(data) {
  const H = 298;
  const { weeks, totalContributions, currentStreak: now, longestStreak: best } = data.calendar;
  const levels = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
  const step = 15.4;
  const oy = 100;
  const radius = [2.4, 4.2, 5.2, 6, 6.8];
  const rand = seededRandom(5);
  const cols = weeks.map((week, wi) => {
    const dots = week.contributionDays.map((day) => {
      const level = levels[day.contributionLevel] ?? 0;
      const inNow = now.start && day.date >= now.start && day.date <= now.end;
      const [dx, dy] = [(rand() - 0.5) * 1.8, (rand() - 0.5) * 1.8]; // dotted by hand, not by ruler
      return `<circle cx="${r1(PAD + 6 + wi * step + dx)}" cy="${r1(oy + day.weekday * step + dy)}" r="${radius[level]}" fill="${inNow ? C.accent : C.ramp[level]}"/>`;
    });
    return dots.join('');
  });
  const ly = oy + 7 * step + 24;
  const lx = PAD + 53 * step - 186;
  const legend =
    text(lx, ly, 16, C.muted, 'quiet') +
    C.ramp.map((c, i) => `<circle cx="${lx + 56 + i * 17}" cy="${ly - 5}" r="${radius[i]}" fill="${c}"/>`).join('') +
    text(lx + 142, ly, 16, C.muted, 'busy') +
    `<circle cx="${PAD + 6}" cy="${ly - 5}" r="6" fill="${C.accent}"/>${text(PAD + 20, ly, 16, C.muted, 'the streak I am on now')}`;
  const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
  const x = 912;
  const right = W - PAD;
  const rows = [
    ['Current streak', formatDateRange(now.start, now.end), days(now.count), C.accent],
    ['Longest streak', formatDateRange(best.start, best.end), days(best.count), C.text],
    ['All contributions', 'in the last 12 months', totalContributions.toLocaleString('en-US'), C.text]
  ].map(([label, sub, value, color], i) => {
    const y = 96 + i * 58;
    return `${text(x, y, 18, C.text, label, { bold: true })}${text(x, y + 21, 16, C.muted, sub)}${text(right, y + 12, 28, color, value, { bold: true, anchor: 'end' })}${i < 2 ? pen(penLine(x, y + 35, right, y + 34, 1.4), C.line, 1.2) : ''}`;
  });
  return part(W, H, `Current streak ${days(now.count)}, longest streak ${days(best.count)}, ${totalContributions} contributions in the last year`, heading(PAD, 50, 'Showing up') + cols.join('') + legend + rows.join('\n'), { sample: data.isSample });
}

const sumDays = (days) => days.reduce((s, d) => s + d.contributionCount, 0);

// 5a. Week by week in detail: a bar per week split into weekdays and weekend, with the key facts below
async function renderWeeks(data) {
  const H = 438;
  const weeks = data.calendar.weeks.map((w) => {
    const total = sumDays(w.contributionDays);
    const weekend = sumDays(w.contributionDays.filter((d) => d.weekday === 0 || d.weekday === 6));
    return { date: w.contributionDays[0].date, total, weekend };
  });
  const sum = weeks.reduce((n, w) => n + w.total, 0);
  const usual = sum / weeks.length;
  const best = weeks.reduce((b, w) => (w.total > b.total ? w : b), weeks[0]);
  const x0 = PAD + 34;
  const x1 = W - PAD;
  const base = 282;
  const topY = 116;
  // Round the axis top up to an even number so the middle line is a whole number
  const max = Math.max(4, Math.ceil(best.total / 2) * 2);
  const scale = (base - topY) / max;
  const step = (x1 - x0) / weeks.length;
  const bw = step - 7;

  const axis = [0.5, 1].map((t) => {
    const y = base - t * (base - topY);
    return `${pen(penLine(x0, y, x1, y, 1.4), C.ramp[0], 1.2, 'stroke-dasharray="3 9"')}${text(x0 - 12, y + 5, 15, C.muted, String(max * t), { anchor: 'end' })}`;
  });
  let lastMonth = -9;
  const numbers = []; // drawn last, over the average line
  const bars = weeks.map((w, i) => {
    const x = x0 + i * step + 3.5;
    const mid = x + bw / 2;
    const h = w.total * scale;
    const top = base - h;
    const late = w.weekend * scale;
    const isBest = best.total > 0 && w === best;
    const newMonth = i === 0 || w.date.slice(5, 7) !== weeks[i - 1].date.slice(5, 7);
    let label = '';
    if (newMonth && i - lastMonth >= 3) {
      lastMonth = i;
      label = pen(`M${r1(x - 3)} ${base + 5}v9`, C.line, 1.6) + text(x + 1, base + 25, 15, C.muted, formatDateShort(w.date).slice(0, 3));
    }
    const drawn = w.total
      ? `<g class="up" style="animation-delay:${((i % 13) * 0.2).toFixed(1)}s;transform-origin:0 ${base}px">
<rect x="${r1(x)}" y="${r1(top + late)}" width="${r1(bw)}" height="${r1(h - late)}" fill="url(#ha)"/>${late ? `<rect x="${r1(x)}" y="${r1(top)}" width="${r1(bw)}" height="${r1(late)}" fill="url(#hb)"/>` : ''}
${late && late < h ? pen(`M${r1(x)} ${r1(top + late)}h${r1(bw)}`, C.accent, 1.3) : ''}${pen(penBox(x, top, bw, h, Math.min(4, h / 3), 0.8), isBest ? C.text : C.ramp[3], isBest ? 2.2 : 1.4)}</g>`
      : '';
    numbers.push(text(mid, top - 8, isBest ? 16 : 13.5, C.text, String(w.total), { bold: isBest, anchor: 'middle' }));
    return drawn + label;
  });

  const now = weeks[weeks.length - 1];
  const before = weeks[weeks.length - 2] ?? { total: 0 };
  const plus = now.total - before.total;
  const facts = [
    [String(now.total), 'this week so far', plus === 0 ? 'same as last week' : `${Math.abs(plus)} ${plus > 0 ? 'more' : 'fewer'} than last week`],
    [String(before.total), 'last week', before.total >= usual ? 'busier than usual' : 'quieter than usual'],
    [usual.toFixed(1), 'a usual week', `average of ${weeks.length} weeks`],
    [String(best.total), 'best week', best.total ? `week of ${formatDateShort(best.date)}` : 'still to come'],
    [`${sum ? Math.round((weeks.reduce((n, w) => n + w.weekend, 0) / sum) * 100) : 0}%`, 'done on weekends', 'Saturday and Sunday'],
    [String(weeks.filter((w) => w.total).length), 'active weeks', `out of ${weeks.length}`]
  ];
  const fw = (W - PAD * 2) / facts.length;
  const row = facts.map(([value, label, note], i) => {
    const x = PAD + i * fw;
    return `${i ? pen(penLine(x - 16, 336, x - 17, 402, 1.2), C.line, 1.2) : ''}${text(x, 358, 27, i === 3 ? C.accent : C.text, value, { bold: true })}${text(x, 381, 16, C.text, label)}${text(x, 401, 14.5, C.muted, note)}`;
  });

  const key = (x, id, color, label) => `<rect x="${x}" y="35" width="17" height="17" rx="3" fill="url(#${id})"/>${pen(penBox(x, 35, 17, 17, 3, 0.8), color, 1.4)}${text(x + 26, 50, 16, C.muted, label)}`;
  const avgY = base - usual * scale;
  const body = `<defs>${hatch('ha', C.ramp[2])}${hatch('hb', C.accent)}</defs>
${heading(PAD, 50, 'Week by week')}
${key(794, 'ha', C.ramp[3], 'weekdays')}${key(914, 'hb', C.accent, 'weekend')}${pen('M1030 44q18 -3 36 0', C.text, 2, 'stroke-dasharray="7 6"')}${text(1076, 50, 16, C.muted, 'my average week')}
${axis.join('')}${pen(penLine(x0, base + 1, x1, base, 1.4), C.line, 2)}
${bars.join('\n')}
${sum ? pen(penLine(x0, avgY, x1, avgY, 1.2), C.text, 1.6, 'stroke-dasharray="7 6" opacity=".8"') : ''}
<g class="num">${numbers.join('')}</g>
${row.join('\n')}`;
  return part(W, H, `Contributions week by week: ${weeks.map((w) => w.total).join(', ')}. ${facts.map(([v, l]) => `${l} ${v}`).join(', ')}`, body, {
    sample: data.isSample,
    css: `${UP}
.num text{paint-order:stroke;stroke:${C.bg};stroke-width:5px;stroke-linejoin:round}`
  });
}

// 5b. The last twelve months as petals
async function renderPetals(data) {
  const H = 326;
  const byMonth = new Map();
  for (const d of data.calendar.weeks.flatMap((w) => w.contributionDays)) {
    const key = d.date.slice(0, 7);
    byMonth.set(key, (byMonth.get(key) ?? 0) + d.contributionCount);
  }
  const months = [...byMonth].sort(([a], [b]) => (a < b ? -1 : 1)).slice(-12).map(([key, total]) => ({ name: formatDateShort(`${key}-01`).slice(0, 3), total }));
  const max = Math.max(1, ...months.map((m) => m.total));
  const [cx, cy] = [178, 190];
  const petals = months.map((m, i) => {
    const angle = (i / months.length) * 360;
    const len = 22 + 72 * (m.total / max);
    const w = 9 + 10 * (m.total / max);
    const top = m.total === max;
    const shape = `M0 -13C${r1(-w)} ${r1(-13 - len * 0.4)} ${r1(-w)} ${r1(-13 - len * 0.8)} 0 ${r1(-13 - len)}C${r1(w * 1.1)} ${r1(-13 - len * 0.78)} ${r1(w * 0.9)} ${r1(-13 - len * 0.35)} 0 -13Z`;
    const a = ((angle - 90) * Math.PI) / 180;
    return `<g transform="translate(${cx} ${cy}) rotate(${r1(angle)})"><g class="petal" style="animation-delay:${(i * 0.2).toFixed(2)}s"><path d="${shape}" fill="url(#h${top ? 'b' : 'a'})"/>${pen(shape, top ? C.accent : C.ramp[3], 1.8)}</g></g>
${text(cx + Math.cos(a) * 122, cy + Math.sin(a) * 112 + 5, 14.5, top ? C.accent : C.muted, m.name, { anchor: 'middle' })}`;
  });
  const best = [...months].sort((a, b) => b.total - a.total).slice(0, 3).filter((m) => m.total);
  const list = best.map((m, i) => `${text(HALF - 200, 142 + i * 46, 19, i ? C.text : C.accent, m.name, { bold: true })}${text(HALF - PAD, 142 + i * 46, 24, i ? C.text : C.accent, String(m.total), { bold: true, anchor: 'end' })}${pen(penLine(HALF - 200, 154 + i * 46, HALF - PAD, 153 + i * 46, 1.4), C.line, 1.2)}`);
  return part(HALF, H, `Contributions by month: ${months.map((m) => `${m.name} ${m.total}`).join(', ')}`, `<defs>${hatch('ha', C.ramp[2])}${hatch('hb', C.accent)}</defs>${heading(PAD, 50, 'My year in petals')}
${petals.join('\n')}<circle cx="${cx}" cy="${cy}" r="10" fill="${C.accent}"/>
${text(HALF - 200, 104, 16, C.muted, 'best months')}${list.join('')}`, {
    sample: data.isSample,
    css: `.petal{animation:petal 5s ease-in-out infinite}
@keyframes petal{0%,50%,100%{transform:none}25%{transform:rotate(4deg)}75%{transform:rotate(-4deg)}}`
  });
}

// 5c. Contributions per weekday
async function renderWeekdays(data) {
  const H = 326;
  const base = 252;
  const topY = 112;
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const totals = names.map((_, k) => sumDays(data.calendar.weeks.flatMap((w) => w.contributionDays).filter((d) => d.weekday === k)));
  const most = Math.max(1, ...totals);
  const bw = (HALF - PAD * 2) / 7;
  const bars = totals.map((v, k) => {
    const h = v ? Math.max(5, (v / most) * (base - topY)) : 3;
    const x = PAD + k * bw + (bw - 40) / 2;
    const top = v === most;
    return `<g class="up" style="animation-delay:${(k * 0.25).toFixed(2)}s;transform-origin:0 ${base}px"><rect x="${r1(x)}" y="${r1(base - h)}" width="40" height="${r1(h)}" rx="4" fill="url(#h${top ? 'b' : 'a'})"/>${pen(penBox(x, base - h, 40, h, Math.min(5, h / 3), 1.2), top ? C.accent : C.ramp[3], 1.7)}</g>
${text(x + 20, base - h - 10, 17, C.text, String(v), { anchor: 'middle' })}${text(x + 20, base + 27, 17, C.muted, names[k], { anchor: 'middle' })}`;
  });
  return part(HALF, H, `Contributions by weekday: ${names.map((n, k) => `${n} ${totals[k]}`).join(', ')}`, `<defs>${hatch('ha', C.ramp[2])}${hatch('hb', C.accent)}</defs>${heading(PAD, 50, 'Busiest days')}${bars.join('\n')}`, {
    sample: data.isSample,
    css: UP
  });
}

// 5d. Which repos took the most commits
async function renderCommits(data) {
  const H = 326;
  const top = data.repos.filter((repo) => repo.commits).sort((a, b) => b.commits - a.commits).slice(0, 6);
  const max = Math.max(1, ...top.map((repo) => repo.commits));
  const x = 304;
  const reach = HALF - PAD - 46 - x;
  const rows = top.map((repo, i) => {
    const y = 88 + i * 34;
    const w = Math.max(6, (repo.commits / max) * reach);
    const name = repo.name.length > 25 ? `${repo.name.slice(0, 24)}…` : repo.name;
    const first = repo.commits === max;
    return `${text(PAD, y + 16, 16, C.text, name)}<g class="out" style="animation-delay:${(i * 0.25).toFixed(2)}s;transform-origin:${x}px 0"><rect x="${x}" y="${y}" width="${r1(w)}" height="21" rx="4" fill="url(#h${first ? 'b' : 'a'})"/>${pen(penBox(x, y, w, 21, 4, 1.1), first ? C.accent : C.ramp[3], 1.7)}</g>${text(x + w + 12, y + 17, 17, C.text, String(repo.commits), { bold: true })}`;
  });
  return part(HALF, H, `Commits by project: ${top.map((repo) => `${repo.name} ${repo.commits}`).join(', ')}`, `<defs>${hatch('ha', C.ramp[2])}${hatch('hb', C.accent)}</defs>${heading(PAD, 50, 'Where my commits went')}${rows.join('\n')}`, {
    css: `.out{animation:out 5s ease-in-out infinite}
@keyframes out{0%,30%,100%{transform:none}12%{transform:scaleX(.95)}20%{transform:scaleX(1.01)}}`
  });
}

// 5e. One little notebook for each repo, grouped by its main language
async function renderShelf(data) {
  const H = 326;
  const counts = new Map();
  for (const repo of data.repos) {
    const name = repo.languages[0]?.name ?? 'No code';
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  let groups = [...counts].sort((a, b) => b[1] - a[1]);
  if (groups.length > 7) groups = [...groups.slice(0, 6), ['Others', groups.slice(6).reduce((n, [, c]) => n + c, 0)]];
  const x = 216;
  const step = Math.min(34, (HALF - PAD - 40 - x) / Math.max(1, groups[0]?.[1] ?? 1));
  const rows = groups.map(([name, count], i) => {
    const y = 84 + i * 31;
    const color = i ? C.ramp[3] : C.accent;
    const books = Array.from({ length: count }, (_, k) => {
      const bx = x + k * step;
      return `<g class="pop" style="animation-delay:${(i * 0.3 + k * 0.2).toFixed(2)}s"><path d="${penBox(bx, y, 20, 23, 3, 0.9)}Z" fill="${color}" fill-opacity=".25"/>${pen(penBox(bx, y, 20, 23, 3, 0.9), color, 1.7)}${pen(`M${r1(bx + 5)} ${y + 1}V${y + 22}M${r1(bx + 9)} ${y + 8}H${r1(bx + 16)}`, color, 1.4)}</g>`;
    });
    return `${text(PAD, y + 17, 16, C.text, name)}${books.join('')}${text(HALF - PAD, y + 17, 17, C.text, String(count), { bold: true, anchor: 'end' })}`;
  });
  return part(HALF, H, `Repos by main language: ${groups.map(([n, c]) => `${n} ${c}`).join(', ')}`, heading(PAD, 50, 'My shelf of repos') + rows.join('\n'), {
    css: `.pop{animation:pop 6s ease-in-out infinite}
@keyframes pop{0%,12%,100%{transform:none}6%{transform:translateY(-5px)}}`
  });
}

// 6. Every public repo by name: a small robot projects them on the wall one at a time, newest push first.
const DOODLES = {
  pencil: 'M12 52l4-14L42 12q5-3 9 1t1 9L26 48ZM38 16l10 10M16 38l10 10M34 56q6-7 11 0t11-2',
  digit: 'M10 9q22-3 44 1 2 22 0 44-22 3-44 0-2-23 0-45M22 21q10-2 20 0-9 11-12 24M25 34h12',
  hand: 'M21 36V16q0-5 4-5t4 5v14V11q0-5 4-5t4 5v19V14q0-5 4-5t4 5v18V22q0-4 4-4t4 4v18q0 17-16 17-11 0-16-9l-9-14q-2-5 2-6t7 4ZM6 16q3-6 8-8M4 26q0-3 1-5',
  lips: 'M6 32q10-15 19-14 5 0 7 4 2-4 7-4 9-1 19 14-11 18-26 18T6 32ZM8 32q24 8 48 0M18 35v5M26 36v6M34 36v6M42 35v5',
  book: 'M32 16Q20 8 6 12v38q14-4 26 4 12-8 26-4V12Q44 8 32 16ZM32 16v38M13 21q7-1 13 2M13 30q7-1 13 2M38 23q6-3 13-2M38 32q6-3 13-2',
  wave: 'M4 32h5l4-12 5 26 5-36 5 42 4-20M36 32q4-12 8 0t8 0 8 0',
  files: 'M8 14q0-4 4-4h14l8 8v26q0 3-3 3H11q-3 0-3-3ZM26 10v9h8M14 27h13M14 34h13M42 20q10 2 10 14M47 30l5 5 5-6M40 54q8 1 12-6',
  face: 'M32 7q25 1 25 25T32 57 7 32 32 7M22 24v5M42 24v5M19 38q13 14 26 0M4 14V5h9M51 5h9v9M60 50v9h-9M13 59H4v-9',
  photo: 'M6 12q12-2 24 0 1 16 0 32-12 2-24 0-1-16 0-32M12 38q2-9 6-9t6 9M18 17q5 0 5 5t-5 5-5-5 5-5M36 28h8M41 24l4 4-4 5M50 14h9v32h-9M53 22h3M53 29h3M53 36h3',
  game: 'M18 20h28q12 0 13 18 1 13-7 13-5 0-10-10H22q-5 10-10 10-8 0-7-13 1-18 13-18ZM20 26v10M15 31h10M42 28v1M47 34v1M32 20q0-9 9-10',
  notebook: 'M14 7q19-2 38 0 2 25 0 50-19 2-38 0ZM23 8v49M9 16h9M9 27h9M9 38h9M9 49h9M31 20h14M31 28h14M31 36h9',
  quiz: 'M7 10q25-4 50 0 3 16 0 33-13 3-26 2L18 57l1-13-12-2Q4 26 7 10ZM26 21q1-6 7-5 6 2 4 7-1 3-5 5v4M32 37v1',
  phone: 'M19 6q13-2 26 0 3 0 3 4v44q0 4-3 4-13 1-26 0-3 0-3-4V10q0-4 3-4ZM17 14h30M17 48h30M31 53h2M25 24l7 7 7-7M25 34l7 7 7-7',
  terminal: 'M6 12q26-3 52 0 2 20 0 40-26 3-52 0-2-20 0-40M6 21h52M15 29l7 6-7 6M28 42h13',
  music: 'M22 46V15l28-6v31M22 23l28-6M22 46q0 7-7 8t-8-5 7-7 8 4M50 40q0 7-7 8t-8-5 7-7 8 4',
  tree: 'M32 8q5 0 5 5t-5 5-5-5 5-5M16 28q5 0 5 5t-5 5-5-5 5-5M48 28q5 0 5 5t-5 5-5-5 5-5M9 47q4 0 4 5t-4 4-5-4 5-5M25 47q4 0 4 5t-4 4-5-4 5-5M28 17l-8 12M36 17l8 12M14 38l-4 9M18 38l5 9',
  code: 'M21 18L7 32l14 14M43 18l14 14-14 14M37 10L27 54',
  robot: 'M14 20q18-3 36 0 2 14 0 28-18 3-36 0-2-14 0-28M32 18V9M32 9q3 0 3-3t-3-3-3 3 3 3M24 29v5M40 29v5M25 41q7 4 14 0M14 29H8v10h6M50 29h6v10h-6M24 49v9M40 49v9',
  eye: 'M4 34Q32 6 60 34 32 62 4 34M32 22q12 0 12 12T32 46 20 34 32 22M32 30q4 0 4 4t-4 4-4-4 4-4M32 11V4M14 16l-4-5M50 16l4-5',
  steps: 'M4 58h14V46h14V34h14V22h12M52 22V5l10 4-10 5M10 50q4 0 4-4t-4-4-4 4 4 4',
  sparkle: 'M26 8q3 21 21 24-18 4-21 24-3-20-21-24 18-3 21-24M50 5q1 8 8 10-7 2-8 10-1-8-8-10 7-2 8-10M51 43q1 6 6 8-5 2-6 8-1-6-6-8 5-2 6-8',
  browser: 'M6 12q26-3 52 0 2 20 0 40-26 3-52 0-2-20 0-40M6 22h52M12 17h1M18 17h1M24 17h1M14 31q8-1 16 0 1 7 0 14-8 1-16 0-1-7 0-14M38 32h12M38 38h12M38 44h8',
  chart: 'M8 8q-1 24 0 48 24 1 48 0M18 48V36M29 48V26M40 48V31M51 48V15M16 26l12-10 11 6 13-14',
  chat: 'M8 10q24-4 48 0 3 15 0 30-14 3-28 2L16 54l1-13-9-1Q5 25 8 10ZM20 25v1M32 25v1M44 25v1'
};

// The drawing comes from words in the repo name, then from its main language, so new repos get one too
const DOODLE_WORDS = [
  [/^(audio|sound|speech|voice|noise)/, 'wave'],
  [/^(lips?|mouth)$/, 'lips'],
  [/^(hands?|gestures?)$/, 'hand'],
  [/^(digits?|numbers?|mnist|calculator)$/, 'digit'],
  [/^(story|stories|books?|library|blog|notes?)$/, 'book'],
  [/^(scribble|sketch|draw|paint|art)/, 'pencil'],
  [/^(document|file|pdf|invoice|resume)/, 'files'],
  [/^(emotions?|face|faces|mood)$/, 'face'],
  [/^(photos?|images?|magazine|gallery|camera)$/, 'photo'],
  [/^(games?|chess|snake|puzzle)$/, 'game'],
  [/^(music|songs?|player)$/, 'music'],
  [/^(genai|llm|gpt|gemini)$/, 'sparkle'],
  [/^(rl|reinforcement)$/, 'steps'],
  [/^(robots?|ros|bot|agents?|iot|arduino)$/, 'robot'],
  [/^(cv|vision|detect\w*|yolo)$/, 'eye'],
  [/^(dsa|algorithms?|trees?|graphs?|leetcode)$/, 'tree'],
  [/^(see|lse|exams?|quiz|tests?)$/, 'quiz'],
  [/^(hack\w*|shell|linux|terminal|cli|bash)$/, 'terminal'],
  [/^(chat\w*|messag\w*)$/, 'chat'],
  [/^(data|dashboard|stock|predict\w*|analysis|price)$/, 'chart'],
  [/^(app|android|flutter|mobile)$/, 'phone'],
  [/^(web|website|portfolio|site|react\w*)$/, 'browser']
];
const DOODLE_LANGS = {
  'Jupyter Notebook': 'notebook', Dart: 'phone', Kotlin: 'phone', Swift: 'phone', Shell: 'terminal',
  HTML: 'browser', CSS: 'browser', JavaScript: 'browser', TypeScript: 'browser'
};
function pickDoodle(repo) {
  const words = repo.name.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase().split(/[^a-z]+/);
  const hit = DOODLE_WORDS.find(([pattern]) => words.some((word) => pattern.test(word)));
  return DOODLES[hit?.[1] ?? DOODLE_LANGS[repo.languages[0]?.name] ?? 'code'];
}

// Break a repo name after _ or - so it fits on two lines
function nameLines(name) {
  if (name.length <= 24) return [name];
  let first = '';
  const bits = name.match(/[^_-]*[_-]*/g).filter(Boolean);
  while (bits.length > 1 && (first + bits[0]).length <= Math.max(20, name.length / 2)) first += bits.shift();
  const rest = bits.join('');
  return [first, rest].filter(Boolean).map((l) => (l.length > 28 ? `${l.slice(0, 27)}…` : l));
}

async function renderProjects(data) {
  const H = 340;
  const turn = 4; // seconds per repo
  const repos = data.repos;
  const n = repos.length;
  const total = n * turn;
  const pct = (sec, of = total) => ((sec / of) * 100).toFixed(3);
  const start = 1.8; // open the page with the first repo already lit up and drawn
  const own = (k) => `animation-delay:${(k ? k * turn - total - start : -start).toFixed(2)}s`;
  const beat = `animation-delay:${-start}s`;
  const lens = [203, 156]; // the light comes out of here
  const spot = { x: 800, y: 194, rx: 428, ry: 112 };

  const shows = repos.map((repo, k) => {
    const color = k % 2 ? C.ramp[3] : C.accent;
    const lines = nameLines(repo.name);
    const ems = Math.max(...lines.map((l) => [...l].reduce((sum, ch) => sum + (/[A-Z]/.test(ch) ? 0.74 : 0.57), 0)));
    const size = Math.min(50, Math.floor(520 / ems));
    const width = ems * size;
    const left = spot.x - (128 + 36 + width) / 2;
    const tx = left + 128 + 36;
    const base = lines.length > 1 ? spot.y - 6 : spot.y + 14;
    const doodle = pickDoodle(repo);
    return `<g class="show" style="opacity:${k ? 0 : 1};${own(k)}">
<g transform="translate(${r1(left)} ${spot.y - 66}) scale(2)">${pen(doodle, C.ramp[1], 1.4)}${pen(doodle, color, 1.8, `class="draw" pathLength="1" style="${own(k)}"`)}</g>
${lines.map((l, i) => text(r1(tx), r1(base + i * size * 1.15), size, C.text, l, { bold: true })).join('')}
${pen(penLine(tx, base + (lines.length - 1) * size * 1.15 + 17, tx + width * 0.7, base + (lines.length - 1) * size * 1.15 + 15, 2), color, 3)}</g>`;
  });
  const numbers = repos.map((_, k) => `<g class="count" style="opacity:${k ? 0 : 1};${own(k)}">${text(122, 249, 23, C.accent, String(k + 1), { bold: true, anchor: 'middle' })}</g>`);

  // The cone of light touches the top and bottom of the spot on the wall
  const light = `<g class="beam" style="${beat}"><path d="M${lens[0]} ${lens[1] - 13}L${spot.x - 130} ${spot.y - spot.ry + 5}V${spot.y + spot.ry - 5}L${lens[0]} ${lens[1] + 13}Z" fill="url(#cone)"/>
<ellipse cx="${spot.x}" cy="${spot.y}" rx="${spot.rx}" ry="${spot.ry}" fill="${C.card}"/><ellipse cx="${spot.x}" cy="${spot.y}" rx="${spot.rx}" ry="${spot.ry}" fill="${C.accent}" fill-opacity=".07"/>
${pen(`M${spot.x - spot.rx} ${spot.y + 4}C${spot.x - spot.rx + 6} ${spot.y - 84} ${spot.x - 210} ${spot.y - spot.ry - 2} ${spot.x + 8} ${spot.y - spot.ry}S${spot.x + spot.rx + 3} ${spot.y - 74} ${spot.x + spot.rx} ${spot.y + 3}S${spot.x + 214} ${spot.y + spot.ry + 3} ${spot.x - 6} ${spot.y + spot.ry - 1}S${spot.x - spot.rx - 3} ${spot.y + 80} ${spot.x - spot.rx + 1} ${spot.y - 7}`, C.accent, 2.2, 'opacity=".75"')}</g>`;

  const fill = (d, color = C.card) => `<path d="${d}Z" fill="${color}"/>`;
  const head = penBox(62, 112, 118, 82, 20, 1.6);
  const barrel = penBox(180, 136, 21, 40, 6, 1);
  const torso = penBox(76, 206, 92, 70, 14, 1.4);
  const robot = `${pen(penLine(34, 311, 214, 310, 1.6), C.line, 2)}
<circle cx="98" cy="294" r="15" fill="${C.card}" stroke="${C.ramp[3]}" stroke-width="2.4"/><circle cx="146" cy="294" r="15" fill="${C.card}" stroke="${C.ramp[3]}" stroke-width="2.4"/>${pen('M98 293v2M146 293v2', C.ramp[3], 4)}
<g class="bob" style="${beat}">${pen('M112 194v12M132 194v12', C.ramp[3], 2.4)}
${fill(torso)}${pen(torso, C.ramp[3], 2.6)}${fill(penBox(94, 224, 56, 36, 7, 1), C.bg)}${pen(penBox(94, 224, 56, 36, 7, 1), C.accent, 2)}${numbers.join('')}
${pen('M76 222q-24 6 -24 30M46 262q-3 -10 6 -10t7 10', C.ramp[3], 2.6)}<g class="press" style="${beat}">${pen('M168 222q24 8 27 -18M188 196q0 9 7 8t6 -9', C.ramp[3], 2.6)}</g>
${pen('M108 112q-3 -10 0 -18', C.ramp[3], 2.4)}<circle class="bulb" style="${beat}" cx="108" cy="87" r="7" fill="${C.accent}"/>
${fill(head)}${pen(head, C.ramp[3], 2.6)}${pen('M62 142q-9 0 -9 11t9 11', C.ramp[3], 2.4)}
${fill(barrel)}${pen(barrel, C.accent, 2.4)}
<circle cx="132" cy="146" r="15" fill="${C.text}"/><g class="blink" style="${beat}"><circle cx="138" cy="146" r="6.5" fill="${C.bg}"/></g>
${pen('M96 176q18 9 38 1', C.ramp[3], 2.4)}<circle cx="91" cy="162" r="6" fill="${C.accent}" opacity=".45"/></g>`;

  const body = n
    ? `<defs><linearGradient id="cone" x1="0" x2="1"><stop stop-color="${C.accent}" stop-opacity=".5"/><stop offset="1" stop-color="${C.accent}" stop-opacity=".1"/></linearGradient></defs>
${light}${shows.join('\n')}${robot}`
    : `${robot}${text(300, 200, 24, C.muted, 'The first one is on its way.')}`;
  const at = `transform-origin:${lens[0]}px ${lens[1]}px`;
  const small = 'opacity:0;transform:scale(.04)';
  return part(W, H, `Things I've made: ${repos.map((repo) => repo.name).join(', ')}`, heading(PAD, 50, "Things I've made", `${n} public ${n === 1 ? 'repo' : 'repos'}`, W - PAD) + body, {
    css: `.bob{animation:bob ${turn}s ease-in-out infinite}
@keyframes bob{0%,50%,100%{transform:none}25%,75%{transform:translateY(-3px)}}
${
  n > 1
    ? `.beam{${at};animation:beam ${turn}s ease-in-out infinite}
@keyframes beam{0%{${small}}${pct(0.5, turn)}%,${pct(turn - 0.4, turn)}%{opacity:1;transform:none}100%{${small}}}
.show{${at};animation:show ${total}s ease-in-out infinite}
@keyframes show{0%{${small}}${pct(0.5)}%,${pct(turn - 0.4)}%{opacity:1;transform:none}${pct(turn)}%,100%{${small}}}
.draw{stroke-dasharray:1 1.1;animation:draw ${total}s linear infinite}
@keyframes draw{0%,${pct(0.3)}%{stroke-dashoffset:1.05}${pct(1.7)}%,100%{stroke-dashoffset:0}}
.count{animation:count ${total}s step-end infinite}
@keyframes count{0%{opacity:1}${pct(turn)}%,100%{opacity:0}}
.blink{transform-origin:138px 146px;animation:blink ${turn}s ease-in-out infinite}
@keyframes blink{0%,100%{transform:scaleY(.1)}8%,92%{transform:none}}
.press{transform-origin:168px 222px;animation:press ${turn}s ease-in-out infinite}
@keyframes press{0%,100%{transform:rotate(-14deg)}10%,88%{transform:none}}
.bulb{animation:bulb ${turn}s ease-in-out infinite}
@keyframes bulb{0%,100%{fill:${C.text}}12%,86%{fill:${C.accent}}}`
    : ''
}`
  });
}

// 7. Links
const renderLink = (link, i) =>
  part(
    HALF,
    96,
    `${link.label}: ${link.handle}`,
    `<g class="hi" style="animation-delay:${i * 2}s;transform-origin:${PAD + 14}px 48px"><g transform="translate(${PAD} 34)">${getIconSvg(link.icon, 28, i ? C.ramp[3] : C.accent)}</g></g>
${text(PAD + 48, 55, 20, C.text, link.label, { bold: true })}${text(HALF - PAD, 55, 17, C.muted, link.handle, { anchor: 'end' })}`,
    { css: '.hi{animation:hi 4s ease-in-out infinite}@keyframes hi{0%,24%,100%{transform:none}6%,18%{transform:rotate(-12deg)}12%{transform:rotate(12deg)}}' }
  );

function buildReadme(config, data) {
  const img = (name, alt, width) =>
    `<img src="profile/cards/${name}.svg" alt="${escapeXml(alt)}" width="${width}">`;
  const link = (url, inner) => `<a href="${escapeXml(url)}">${inner}</a>`;
  const reposUrl = `https://github.com/${config.username}?tab=repositories`;
  const rows = [
    [img('header', `${config.name}, ${config.role}. ${config.about}`, '100%')],
    [img('stack', `Things I work with: ${config.stack.map((s) => s.name).join(', ')}`, '100%')],
    [img('stats', 'GitHub so far', '49%'), img('languages', 'What I write in', '49%')],
    [img('streak', 'Contribution streak', '100%')],
    [img('weeks', 'Contributions week by week', '100%')],
    [img('petals', 'Contributions by month', '49%'), img('weekdays', 'Contributions by weekday', '49%')],
    [img('commits', 'Commits by project', '49%'), img('shelf', 'Repos by main language', '49%')],
    [link(reposUrl, img('projects', `Things I've made: ${data.repos.map((repo) => repo.name).join(', ')}`, '100%'))],
    config.links.map((l) => link(l.url, img(`link-${l.id}`, `${l.label} (${l.handle})`, '49%')))
  ];
  return `<!-- Generated by profile/render.mjs. Edit profile/config.json instead. -->\n\n${rows.map((r) => `<p align="center">\n${r.join('\n')}\n</p>`).join('\n\n')}\n`;
}

async function main() {
  const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
  const data = existsSync(DATA_PATH) ? JSON.parse(await readFile(DATA_PATH, 'utf8')) : buildSampleData(config.username);
  if (data.isSample) console.log('No profile/data/github.json found; rendering with sample data.');

  const grid = largestShape(await buildAvatarGrid(config.avatar));
  const files = {};
  const add = async (name, svg) => (files[name] = await svg);
  await add('header', renderHeader(config, grid));
  await add('stack', renderStack(config));
  await add('stats', renderStats(data));
  await add('languages', renderLanguages(data));
  await add('streak', renderStreak(data));
  await add('weeks', renderWeeks(data));
  await add('petals', renderPetals(data));
  await add('weekdays', renderWeekdays(data));
  await add('commits', renderCommits(data));
  await add('shelf', renderShelf(data));
  await add('projects', renderProjects(data));
  for (const [i, link] of config.links.entries()) await add(`link-${link.id}`, renderLink(link, i));

  await mkdir(CARDS_DIR, { recursive: true });
  for (const old of await readdir(CARDS_DIR)) {
    if (old.endsWith('.svg') && !files[old.slice(0, -4)]) await rm(path.join(CARDS_DIR, old));
  }
  await Promise.all(Object.entries(files).map(([name, svg]) => writeFile(path.join(CARDS_DIR, `${name}.svg`), svg)));
  await writeFile(README_PATH, buildReadme(config, data));
  console.log(`Rendered ${Object.keys(files).length} images and README.md`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
