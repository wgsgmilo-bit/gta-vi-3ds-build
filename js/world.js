// ── LEONIDA / WORLD MAP ──────────────────────────────────────────────────
// Baked top-down map: coast, highways, city blocks, palms, baked neon.

export const WORLD_SIZE = 3000;

const COAST = [
  [620, 300], [760, 215], [905, 175], [1060, 205], [1210, 160], [1370, 185],
  [1520, 145], [1680, 195], [1840, 180], [1980, 235], [2075, 330], [2110, 445],
  [2065, 545], [2130, 635], [2155, 745], [2100, 835], [2140, 930], [2175, 1020],
  [2130, 1105], [2190, 1200], [2150, 1290], [2195, 1385], [2125, 1470], [2060, 1555],
  [1955, 1630], [1850, 1690], [1730, 1725], [1610, 1785], [1490, 1755], [1370, 1810],
  [1250, 1770], [1130, 1830], [1010, 1790], [890, 1815], [775, 1760], [670, 1680],
  [600, 1585], [560, 1475], [595, 1360], [540, 1250], [585, 1140], [525, 1030],
  [565, 920], [505, 820], [545, 710], [490, 600], [530, 490], [495, 395], [560, 325]
];

const ISLANDS = [
  [[1120, 2010], [1235, 1993], [1305, 2036], [1292, 2098], [1178, 2112], [1108, 2068]],
  [[1340, 2112], [1452, 2098], [1522, 2140], [1502, 2205], [1390, 2218], [1328, 2176]],
  [[1560, 2192], [1692, 2180], [1762, 2230], [1732, 2292], [1600, 2302], [1538, 2250]],
  [[962, 1900], [1112, 1888], [1198, 1940], [1168, 2014], [1022, 2026], [942, 1968]]
];

export const BRIDGES = [
  { x: 1398, y: 1820, w: 74, h: 300 },
  { x: 1400, y: 2200, w: 70, h: 90 },
  { x: 1520, y: 2230, w: 60, h: 70 },
  { x: 1010, y: 1820, w: 66, h: 100 }
];

const VICE = { x0: 1720, y0: 1140, x1: 2120, y1: 1560, stepX: 100, stepY: 105 };
const PORT = { x0: 800, y0: 940, x1: 1100, y1: 1180, stepX: 100, stepY: 120 };

function inPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

export function isLand(x, y) {
  if (x < 0 || y < 0 || x > WORLD_SIZE || y > WORLD_SIZE) return false;
  if (inPoly(x, y, COAST)) return true;
  for (const isl of ISLANDS) if (inPoly(x, y, isl)) return true;
  for (const b of BRIDGES) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return true;
  return false;
}

export const SPAWN = {
  jason: { x: 2012, y: 1496 },
  viceCity: { x: 1880, y: 1300 },
  hospital: { x: 1800, y: 1250 },
  port: { x: 900, y: 1020 },
  keysMotel: { x: 1420, y: 2150 },
  airport: { x: 1600, y: 1680 },
  prison: { x: 900, y: 1520 }
};

export const ROUTES = [
  // cross state highway loop
  [[880, 1000], [1050, 1012], [1250, 1030], [1450, 1062], [1650, 1104], [1812, 1170],
   [1955, 1252], [1990, 1360], [1876, 1452], [1700, 1508], [1500, 1548], [1300, 1584],
   [1104, 1600], [982, 1498], [900, 1350], [858, 1200], [858, 1080]],
  // vice city blocks loop
  [[1770, 1245], [1920, 1245], [2020, 1245], [2020, 1350], [1920, 1350], [1770, 1350]],
  // port gellhorn loop
  [[850, 1000], [950, 1000], [1050, 1000], [1050, 1120], [950, 1120], [850, 1120]],
  // keys run
  [[1436, 1820], [1436, 2010], [1436, 2150], [1436, 2250]]
];

// ── helpers ──────────────────────────────────────────────────────────────
function polyPath(g, poly) {
  g.beginPath();
  g.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) g.lineTo(poly[i][0], poly[i][1]);
  g.closePath();
}
function centroid(poly) {
  let x = 0, y = 0;
  for (const p of poly) { x += p[0]; y += p[1]; }
  return [x / poly.length, y / poly.length];
}
function shrink(poly, k) {
  const [cx, cy] = centroid(poly);
  return poly.map(p => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]);
}
function rand(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
function strokePath(g, pts, w, color, cap = 'round') {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.lineWidth = w;
  g.strokeStyle = color;
  g.lineCap = cap;
  g.lineJoin = 'round';
  g.stroke();
}
function dashed(g, pts, w, color, dash = 22, gap = 18) {
  g.save();
  g.setLineDash([dash, gap]);
  strokePath(g, pts, w, color, 'butt');
  g.restore();
}

function palm(g, x, y, s, dark) {
  g.save();
  g.translate(x, y);
  g.fillStyle = dark ? 'rgba(18,42,26,.55)' : 'rgba(0,0,0,.22)';
  g.beginPath(); g.ellipse(4, 6, 12 * s, 7 * s, 0.5, 0, 7); g.fill();
  g.strokeStyle = dark ? '#20301f' : '#5a4630';
  g.lineWidth = 3 * s;
  g.beginPath(); g.moveTo(0, 4 * s); g.lineTo(0, -2 * s); g.stroke();
  const leaves = 7;
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * Math.PI * 2 + 0.3;
    g.save();
    g.rotate(a);
    const grad = g.createLinearGradient(0, 0, 16 * s, 0);
    grad.addColorStop(0, dark ? '#24401f' : '#3f7a37');
    grad.addColorStop(1, dark ? '#2f5227' : '#5da44a');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(9 * s, -5 * s, 17 * s, 0);
    g.quadraticCurveTo(9 * s, 4 * s, 0, 0);
    g.fill();
    g.restore();
  }
  g.restore();
}

function building(g, x, y, w, h, base, roof, height, neon) {
  g.fillStyle = 'rgba(0,0,0,.34)';
  g.fillRect(x + 5, y + 7, w, h);
  g.fillStyle = base;
  g.fillRect(x, y, w, h);
  const ox = -2, oy = -Math.min(9, height * 0.16);
  g.fillStyle = roof;
  g.fillRect(x + ox, y + oy, w, h);
  g.strokeStyle = 'rgba(0,0,0,.20)';
  g.lineWidth = 1;
  g.strokeRect(x + ox + .5, y + oy + .5, w - 1, h - 1);
  // rooftop units
  if (w > 30 && h > 30) {
    g.fillStyle = 'rgba(0,0,0,.13)';
    g.fillRect(x + ox + w * .22, y + oy + h * .24, w * .26, h * .2);
    g.fillRect(x + ox + w * .58, y + oy + h * .54, w * .18, h * .16);
  }
  if (neon) {
    g.save();
    g.strokeStyle = neon;
    g.shadowColor = neon;
    g.shadowBlur = 10;
    g.globalAlpha = .5;
    g.lineWidth = 2;
    g.strokeRect(x + ox + 1, y + oy + 1, w - 2, h - 2);
    g.restore();
  }
}

// ── world build ──────────────────────────────────────────────────────────
export function buildWorld() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = WORLD_SIZE;
  const g = canvas.getContext('2d');
  const buildings = [];
  const queryCells = new Map();
  const CELL = 120;

  const addB = (b) => {
    buildings.push(b);
    const cx = Math.floor((b.x + b.w / 2) / CELL);
    const cy = Math.floor((b.y + b.h / 2) / CELL);
    for (let i = cx - 1; i <= cx + 1; i++) {
      for (let j = cy - 1; j <= cy + 1; j++) {
        const k = i + ',' + j;
        if (!queryCells.has(k)) queryCells.set(k, []);
        queryCells.get(k).push(b);
      }
    }
  };

  // ocean
  const og = g.createLinearGradient(0, 0, 0, WORLD_SIZE);
  og.addColorStop(0, '#0b3459');
  og.addColorStop(.5, '#0f4f7d');
  og.addColorStop(1, '#14628f');
  g.fillStyle = og;
  g.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);

  const rnd = rand(7);
  g.strokeStyle = 'rgba(150,220,255,.10)';
  for (let i = 0; i < 900; i++) {
    const x = rnd() * WORLD_SIZE, y = rnd() * WORLD_SIZE;
    g.lineWidth = 1 + rnd() * 1.4;
    g.beginPath();
    g.arc(x, y, 8 + rnd() * 26, Math.PI * 1.05, Math.PI * 1.95);
    g.stroke();
  }

  // beach + land
  g.fillStyle = '#e8d8ad';
  polyPath(g, COAST); g.fill();
  for (const isl of ISLANDS) { polyPath(g, isl); g.fill(); }

  const grass = g.createLinearGradient(900, 200, 1500, 1800);
  grass.addColorStop(0, '#5c8a44');
  grass.addColorStop(.55, '#4e7f3c');
  grass.addColorStop(1, '#436f38');
  g.fillStyle = grass;
  polyPath(g, shrink(COAST, .988)); g.fill();
  g.fillStyle = '#4b7a3a';
  for (const isl of ISLANDS) { polyPath(g, shrink(isl, .93)); g.fill(); }

  // texture
  const tex = document.createElement('canvas');
  tex.width = tex.height = 80;
  const tg = tex.getContext('2d');
  for (let i = 0; i < 900; i++) {
    tg.fillStyle = `rgba(${20 + Math.random() * 60},${40 + Math.random() * 60},${20 + Math.random() * 40},${Math.random() * .5})`;
    tg.fillRect(Math.random() * 80, Math.random() * 80, 1.6, 1.6);
  }
  g.save();
  g.globalAlpha = .30;
  g.fillStyle = g.createPattern(tex, 'repeat');
  polyPath(g, shrink(COAST, .985)); g.fill();
  g.restore();

  // park + hills
  const hills = [[1150, 560, 420, 300], [1520, 470, 330, 230], [900, 690, 260, 190]];
  for (const [hx, hy, rx, ry] of hills) {
    const hg = g.createRadialGradient(hx, hy, 10, hx, hy, Math.max(rx, ry));
    hg.addColorStop(0, 'rgba(120,150,86,.55)');
    hg.addColorStop(1, 'rgba(120,150,86,0)');
    g.fillStyle = hg;
    g.beginPath(); g.ellipse(hx, hy, rx, ry, .2, 0, 7); g.fill();
  }
  g.fillStyle = 'rgba(40,84,40,.45)';
  for (let i = 0; i < 120; i++) {
    const a = rnd() * Math.PI * 2, r = rnd();
    const x = 1250 + Math.cos(a) * 520 * r;
    const y = 570 + Math.sin(a) * 350 * r;
    g.beginPath(); g.arc(x, y, 16 + rnd() * 34, 0, 7); g.fill();
  }

  // grassrivers wetlands
  g.fillStyle = 'rgba(52,110,96,.55)';
  for (let i = 0; i < 70; i++) {
    const x = 980 + rnd() * 620, y = 1540 + rnd() * 300;
    g.beginPath(); g.ellipse(x, y, 24 + rnd() * 70, 12 + rnd() * 34, rnd() * 3, 0, 7); g.fill();
  }
  g.fillStyle = 'rgba(60,150,175,.75)';
  for (let i = 0; i < 26; i++) {
    const x = 1000 + rnd() * 560, y = 1560 + rnd() * 290;
    g.beginPath(); g.ellipse(x, y, 10 + rnd() * 26, 6 + rnd() * 13, rnd() * 3, 0, 7); g.fill();
  }

  // ── roads ──
  const roads = [];
  const addRoad = (pts, w, major, line) => roads.push({ pts, w, major, line });

  addRoad([[790, 985], [980, 1000], [1200, 1020], [1420, 1052], [1640, 1096], [1800, 1160], [1945, 1240]], 30, true, true);
  addRoad([[790, 900], [772, 1000], [762, 1110], [800, 1230], [860, 1360], [898, 1480], [958, 1600], [1048, 1712], [1200, 1800], [1398, 1858]], 26, true, true);
  addRoad([[900, 1000], [820, 870], [780, 700], [840, 540], [980, 430], [1180, 372], [1400, 392], [1620, 432], [1770, 520], [1838, 668], [1812, 820], [1708, 918], [1548, 985], [1360, 1008], [1160, 1016], [980, 1004]], 22, false, false);
  addRoad([[1436, 1810], [1436, 2010], [1436, 2200], [1520, 2240], [1660, 2240]], 22, true, true);
  addRoad([[1040, 1820], [1040, 1930], [1120, 1990]], 18, false, false);
  addRoad([[1720, 1140], [2120, 1140]], 22, false, false);
  addRoad([[1720, 1560], [2100, 1560]], 22, false, false);
  addRoad([[1720, 1140], [1720, 1560]], 22, false, false);
  addRoad([[2120, 1140], [2120, 1490]], 22, false, false);
  addRoad([[1880, 1240], [2060, 1240]], 18, false, false);
  addRoad([[1500, 1600], [1500, 1790]], 26, true, true);
  addRoad([[1760, 1600], [1500, 1800]], 20, false, false);
  addRoad([[820, 940], [1100, 940]], 20, false, false);
  addRoad([[820, 1180], [1100, 1180]], 20, false, false);
  addRoad([[820, 940], [820, 1180]], 20, false, false);
  addRoad([[1100, 940], [1100, 1120]], 20, false, false);

  for (const r of roads) {
    strokePath(g, r.pts, r.w + 12, 'rgba(210,205,190,.55)');
  }
  for (const r of roads) {
    strokePath(g, r.pts, r.w, '#33343d');
  }
  for (const r of roads) {
    if (r.line) dashed(g, r.pts, 2.4, 'rgba(240,205,90,.75)', 20, 16);
  }

  // city grids
  const gridAreas = [];
  const buildGrid = (G, style, seed) => {
    const rad = rand(seed);
    const vx = [];
    for (let x = G.x0; x <= G.x1; x += G.stepX) vx.push(x);
    const vy = [];
    for (let y = G.y0; y <= G.y1; y += G.stepY) vy.push(y);

    for (const x of vx) strokePath(g, [[x, G.y0 - 30], [x, G.y1 + 30]], 18, '#33343d');
    for (const y of vy) strokePath(g, [[G.x0 - 30, y], [G.x1 + 30, y]], 18, '#33343d');

    const palettes = {
      vice: [['#c9b7a2', '#e6d6bd'], ['#d3a48f', '#efc2ab'], ['#93c9c0', '#b6e3da'], ['#e9e3dc', '#fffaf1'], ['#d9aec5', '#f4cade'], ['#a8b8d9', '#c7d5ee']],
      port: [['#a99d86', '#c9bda3'], ['#8f9a8a', '#b2bcab'], ['#b7a08c', '#d3bda7'], ['#9b9384', '#bab2a2']]
    }[style];
    const neon = ['#ff3d9a', '#3ef0d0', '#ffd23d', '#8b5cf6'];

    for (let i = 0; i < vx.length - 1; i++) {
      for (let j = 0; j < vy.length - 1; j++) {
        const bx = vx[i] + 11, by = vy[j] + 11;
        const bw = G.stepX - 22, bh = G.stepY - 22;
        if (!isLand(bx + bw / 2, by + bh / 2)) continue;
        gridAreas.push({ x: vx[i], y: vy[j], w: G.stepX, h: G.stepY });
        const split = rad();
        const parts = split > .78 ? [[0, 0, .31, 1], [.34, 0, .31, 1], [.68, 0, .32, 1]]
          : split > .58 ? [[0, 0, .48, 1], [.52, 0, .48, 1]]
            : split > .34 ? [[0, 0, 1, .46], [0, .5, 1, .5]]
              : [[0, 0, 1, 1]];
        for (const [px, py, pw, ph] of parts) {
          const pad = 9 + rad() * 6;
          const x = bx + px * bw + pad, y = by + py * bh + pad;
          const w = bw * pw - pad * 2, h = bh * ph - pad * 2;
          if (w < 12 || h < 12) continue;
          const p = palettes[(rad() * palettes.length) | 0];
          const tall = style === 'vice' && rad() > .55;
          addB({
            x, y, w, h,
            h: tall ? 40 + rad() * 70 : 14 + rad() * 26,
            color: p[0], roof: p[1],
            neon: rad() > .66 ? neon[(rad() * neon.length) | 0] : null
          });
        }
      }
    }
  };
  buildGrid(VICE, 'vice', 21);
  buildGrid(PORT, 'port', 55);

  // airport
  g.fillStyle = '#5b5f66';
  g.fillRect(1462, 1590, 300, 210);
  g.fillStyle = '#43474d';
  g.fillRect(1480, 1618, 264, 54);
  g.strokeStyle = 'rgba(255,255,255,.85)';
  g.lineWidth = 3;
  g.setLineDash([26, 20]);
  g.beginPath(); g.moveTo(1494, 1645); g.lineTo(1730, 1645); g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#8e9199';
  g.fillRect(1500, 1700, 120, 34);
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.fillRect(1500, 1734, 120, 6);

  // draw buildings
  for (const b of buildings) building(g, b.x, b.y, b.w, b.h, b.color, b.roof, b.h, b.neon);

  // downtown towers with neon crowns
  for (let i = 0; i < 14; i++) {
    const x = 1760 + rnd() * 280, y = 1180 + rnd() * 210;
    if (!isLand(x, y)) continue;
    addB({ x, y, w: 26 + rnd() * 20, h: 26 + rnd() * 22, h: 90 + rnd() * 90, color: '#8d90a3', roof: '#b6b9cc', neon: '#ff3d9a', tower: true });
  }
  // draw the towers last so they sit on top
  for (const b of buildings) if (b.tower) building(g, b.x, b.y, b.w, b.h, b.color, b.roof, b.h, b.neon);

  // palms
  const palmSpots = [];
  for (let i = 0; i < 300; i++) {
    const x = 460 + rnd() * 1760, y = 170 + rnd() * 1660;
    if (!isLand(x, y)) continue;
    if (x > 1452 && x < 1770 && y > 1580 && y < 1810) continue;
    let onBuilding = false;
    for (const b of buildings) {
      if (x > b.x - 10 && x < b.x + b.w + 10 && y > b.y - 10 && y < b.y + b.h + 10) { onBuilding = true; break; }
    }
    if (onBuilding) continue;
    palmSpots.push([x, y, .55 + rnd() * .5]);
  }
  for (const [x, y, s] of palmSpots) palm(g, x, y, s, false);

  // bridges
  for (const b of BRIDGES) {
    g.fillStyle = '#7b7a75';
    g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = 'rgba(255,255,255,.25)';
    g.lineWidth = 2;
    g.strokeRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6);
    dashed(g, [[b.x + b.w / 2, b.y + 6], [b.x + b.w / 2, b.y + b.h - 6]], 2, 'rgba(240,205,90,.6)', 14, 12);
  }

  // district labels
  const label = (text, x, y, size, color = 'rgba(255,255,255,.85)') => {
    g.save();
    g.font = `600 ${size}px "Helvetica Neue", Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fillText(text, x + 2, y + 2);
    g.fillStyle = color;
    g.fillText(text, x, y);
    g.restore();
  };
  label('M T .   K A L A G A   N A T I O N A L   P A R K', 1360, 640, 26, 'rgba(255,255,255,.78)');
  label('P O R T   G E L L H O R N', 930, 890, 20, 'rgba(255,255,255,.8)');
  label('V I C E   C I T Y', 1950, 1108, 24, 'rgba(255,255,255,.9)');
  label('G R A S S R I V E R S', 1330, 1720, 18, 'rgba(255,255,255,.7)');
  label('L E O N I D A   K E Y S', 1420, 2350, 18, 'rgba(255,255,255,.7)');
  label('AIRPORT', 1600, 1780, 13, 'rgba(255,255,255,.55)');

  // beach towels / umbrellas near Vice City
  for (let i = 0; i < 40; i++) {
    const x = 2050 + rnd() * 90, y = 1250 + rnd() * 250;
    if (!isLand(x, y)) continue;
    g.fillStyle = ['#ff5fa2', '#3ef0d0', '#ffd23d'][(rnd() * 3) | 0];
    g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
  }

  return {
    canvas,
    buildings,
    routes: ROUTES,
    queryNear(x, y, r = 60) {
      const out = [];
      const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL);
      const d0 = Math.floor((y - r) / CELL), d1 = Math.floor((y + r) / CELL);
      for (let i = c0; i <= c1; i++) {
        for (let j = d0; j <= d1; j++) {
          const arr = queryCells.get(i + ',' + j);
          if (arr) for (const b of arr) if (!out.includes(b)) out.push(b);
        }
      }
      return out;
    }
  };
}
