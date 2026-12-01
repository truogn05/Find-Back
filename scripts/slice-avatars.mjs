import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const SOURCE_PATH = process.argv[2] || 'E:/Download/avatar.svg';
const START_INDEX = Number(process.argv[3] || 1);
if (!Number.isInteger(START_INDEX) || START_INDEX < 1) {
    throw new Error(`Invalid startIndex: ${process.argv[3]}`);
}
const OUT_DIRS = [
    resolve('frontend/public/avatars'),
    resolve('temp/avatars'),
];

const COLS = 4;
const ROWS = 5;

function parsePathBBox(d) {
    const tokens = d.match(/[A-Za-z]|[-+]?\d*\.?\d+/g) || [];
    let idx = 0;
    let cmd = '';
    let x = 0;
    let y = 0;
    let startX = 0;
    let startY = 0;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    const record = (px, py) => {
        if (px < minX) minX = px;
        if (py < minY) minY = py;
        if (px > maxX) maxX = px;
        if (py > maxY) maxY = py;
    };

    const nextNum = () => Number(tokens[idx++]);

    while (idx < tokens.length) {
        if (/^[A-Za-z]$/.test(tokens[idx])) {
            cmd = tokens[idx++];
            if (cmd === 'Z' || cmd === 'z') {
                x = startX;
                y = startY;
                record(x, y);
                continue;
            }
        }
        if (cmd === 'M') {
            x = nextNum();
            y = nextNum();
            startX = x;
            startY = y;
            record(x, y);
            cmd = 'L';
        } else if (cmd === 'm') {
            x += nextNum();
            y += nextNum();
            startX = x;
            startY = y;
            record(x, y);
            cmd = 'l';
        } else if (cmd === 'L') {
            x = nextNum();
            y = nextNum();
            record(x, y);
        } else if (cmd === 'l') {
            x += nextNum();
            y += nextNum();
            record(x, y);
        } else if (cmd === 'H') {
            x = nextNum();
            record(x, y);
        } else if (cmd === 'h') {
            x += nextNum();
            record(x, y);
        } else if (cmd === 'V') {
            y = nextNum();
            record(x, y);
        } else if (cmd === 'v') {
            y += nextNum();
            record(x, y);
        } else {
            throw new Error(`Unsupported SVG path command "${cmd}" in source SVG`);
        }
    }

    return { minX, minY, maxX, maxY };
}

function intersects(a, b) {
    return a.maxX >= b.minX && a.minX <= b.maxX && a.maxY >= b.minY && a.minY <= b.maxY;
}

const raw = await readFile(SOURCE_PATH, 'utf8');
const widthMatch = raw.match(/\bwidth="(\d+(?:\.\d+)?)"/);
const heightMatch = raw.match(/\bheight="(\d+(?:\.\d+)?)"/);
const totalW = widthMatch ? Number(widthMatch[1]) : 1817;
const totalH = heightMatch ? Number(heightMatch[1]) : 2272;

if (/transform=/i.test(raw)) {
    throw new Error('Unexpected transform attribute in source SVG');
}

const pathElements = [];
const pathRe = /<path\b[^>]*>/g;
for (const m of raw.matchAll(pathRe)) {
    const tag = m[0];
    const dMatch = tag.match(/\bd="([^"]+)"/);
    if (!dMatch) continue;
    const bbox = parsePathBBox(dMatch[1]);
    pathElements.push({ tag, bbox });
}

if (pathElements.length === 0) {
    throw new Error('No <path> elements found in source SVG');
}

for (const dir of OUT_DIRS) {
    await mkdir(dir, { recursive: true });
}

let generated = 0;
for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
        const idx = START_INDEX + row * COLS + col;
        const x0 = Math.round((col * totalW) / COLS);
        const x1 = Math.round(((col + 1) * totalW) / COLS);
        const y0 = Math.round((row * totalH) / ROWS);
        const y1 = Math.round(((row + 1) * totalH) / ROWS);

        const vx = x0 + 1;
        const vy = y0 + 1;
        const vw = x1 - x0 - 2;
        const vh = y1 - y0 - 2;

        const box = { minX: vx, minY: vy, maxX: vx + vw, maxY: vy + vh };
        const matched = pathElements.filter((p) => intersects(p.bbox, box));
        if (matched.length === 0) {
            throw new Error(`Tile ${idx} (${vx},${vy},${vw}x${vh}) matched 0 paths`);
        }

        const svg =
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw}" height="${vh}">` +
            `<defs><clipPath id="c"><rect x="${vx}" y="${vy}" width="${vw}" height="${vh}"/></clipPath></defs>` +
            `<g clip-path="url(#c)">${matched.map((p) => p.tag).join('')}</g>` +
            `</svg>\n`;

        const fileName = `avatar-${String(idx).padStart(2, '0')}.svg`;
        for (const dir of OUT_DIRS) {
            await writeFile(resolve(dir, fileName), svg, 'utf8');
        }
        generated++;
    }
}

console.log(
    `Sliced ${pathElements.length} paths (${totalW}x${totalH}) into ${generated} avatar files per folder.`
);
