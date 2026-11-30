/* ==========================================================================
   2次元平面図エディタ — SVG レンダリングエンジン
   2026.11.30【電気造作図面】.pdf 準拠の建築・電気・空調記号表現
   1m = 100 SVG ユーザー単位（1単位 = 10mm）
   ========================================================================== */
(function (global) {
  'use strict';

  const SCALE = 100;
  const ML = 96;
  const MR = 96;
  const MT = 86;
  const MB = 82;

  const DIR_VEC = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
  const ROOM_FILL = {
    focus:  '#ffffff',
    hall:   '#faf9f5',
    wet:    '#f3f7f9',
    store:  '#f6f5f0',
    stairs: '#f7f6f1',
    out:    '#efede7',
  };

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const sx = x => +(ML + x * SCALE).toFixed(1);
  const sz = z => +(MT + z * SCALE).toFixed(1);
  const polyPts = poly => poly.map(([x, z]) => `${sx(x)},${sz(z)}`).join(' ');

  function getBaseViewBox() {
    const W = global.FPData.BUILDING.width;
    const H = global.FPData.BUILDING.depth;
    return {
      x: 0,
      y: 0,
      w: Math.ceil(ML + W * SCALE + MR),
      h: Math.ceil(MT + H * SCALE + MB),
    };
  }

  function svgToWorld(px, py) {
    return [(px - ML) / SCALE, (py - MT) / SCALE];
  }

  function rectEl([x0, z0, x1, z1], attrs) {
    return `<rect x="${sx(x0)}" y="${sz(z0)}" width="${+((x1 - x0) * SCALE).toFixed(1)}" height="${+((z1 - z0) * SCALE).toFixed(1)}" ${attrs || ''}/>`;
  }

  function textEl(x, z, str, opts) {
    if (!str) return '';
    opts = opts || {};
    const size = opts.size || 11;
    const color = opts.color || '#252a2f';
    const weight = opts.weight || 500;
    const anchor = opts.anchor || 'middle';
    const clsList = [];
    if (opts.halo !== false) clsList.push('fp-lbl');
    if (opts.cls) clsList.push(opts.cls);
    const clsAttr = clsList.length ? ` class="${clsList.join(' ')}"` : '';
    const vert = opts.vert ? ' writing-mode="vertical-rl" glyph-orientation-vertical="0"' : '';
    return `<text x="${sx(x)}" y="${sz(z)}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}" dominant-baseline="central"${clsAttr}${vert}>${esc(str)}</text>`;
  }

  function doorArc(dr) {
    const { c, from, to } = dr;
    const a1 = Math.atan2(from[1] - c[1], from[0] - c[0]);
    const a2 = Math.atan2(to[1] - c[1], to[0] - c[0]);
    let d = a2 - a1;
    while (d <= -Math.PI) d += 2 * Math.PI;
    while (d > Math.PI) d -= 2 * Math.PI;
    const r = Math.hypot(from[0] - c[0], from[1] - c[1]) * SCALE;
    // 図面準拠：扉本体（実線）＋開閉軌跡（細実線円弧）
    return `<line x1="${sx(c[0])}" y1="${sz(c[1])}" x2="${sx(from[0])}" y2="${sz(from[1])}" stroke="#374151" stroke-width="1.4"/>` +
      `<path d="M${sx(from[0])},${sz(from[1])} A${r.toFixed(1)},${r.toFixed(1)} 0 0 ${d > 0 ? 1 : 0} ${sx(to[0])},${sz(to[1])}" fill="none" stroke="#6b7280" stroke-width="0.9"/>`;
  }

  /* ------------------------------------------------------------------------
     共通 CAD シンボル部品（図面一式 P.6 電気図面記号凡例準拠）
     ------------------------------------------------------------------------ */
  // 半塗り円＋2点（JIS/泉北ホーム コンセント記号）
  // ローカル座標 (0,0) 中心：上側(-y)が壁側（塗りつぶし半円）、下側(+y)が室内側（白＋2点）
  function outletHalfCircle(col, r, isGhost) {
    r = r || 6.2;
    const dr = +(r * 0.21).toFixed(2);
    const dx = +(r * 0.36).toFixed(2);
    const dy = +(r * 0.37).toFixed(2);
    if (isGhost) {
      return `<circle cx="0" cy="0" r="${r}" fill="none" stroke="${col}" stroke-width="1.2" stroke-dasharray="2.5 2"/>`;
    }
    return `<circle cx="0" cy="0" r="${r}" fill="#ffffff" stroke="${col}" stroke-width="1.25"/>` +
      `<path d="M${-r},0 A${r},${r} 0 0 1 ${r},0 Z" fill="${col}"/>` +
      `<circle cx="${-dx}" cy="${dy}" r="${dr}" fill="${col}"/>` +
      `<circle cx="${dx}" cy="${dy}" r="${dr}" fill="${col}"/>`;
  }

  // ガスBOX 記号（P.6 ガス・水道図面記号凡例：枠内に円＋十字/T）
  function gasBoxSymbol(col, isGhost) {
    const fill = isGhost ? 'none' : '#ffffff';
    const dash = isGhost ? ' stroke-dasharray="2.5 2"' : '';
    return `<rect x="-6.2" y="-7.5" width="12.4" height="15" fill="${fill}" stroke="${col}" stroke-width="1.2"${dash}/>` +
      `<circle cx="0" cy="-2.5" r="3" fill="none" stroke="${col}" stroke-width="1.1"/>` +
      `<line x1="0" y1="0.5" x2="0" y2="5.6" stroke="${col}" stroke-width="1.1"/>` +
      `<line x1="-3.2" y1="3.4" x2="3.2" y2="3.4" stroke="${col}" stroke-width="1.1"/>`;
  }

  // エアコン室外機 CAD 外形パス（P.6 / P.7 準拠：取付足ノッチ＋側面配管カバー突起）
  function outdoorUnitPath(hw, hd) {
    const t1 = Math.min(10, hw * 0.32);
    const t2 = Math.min(19, hw * 0.56);
    const lug = 2.4;
    const pTab = 3.5;
    const pH = Math.min(4.5, hd * 0.36);
    return `M${-hw},${-hd} ` +
      `L${-hw + t1},${-hd} L${-hw + t1},${-hd - lug} L${-hw + t2},${-hd - lug} L${-hw + t2},${-hd} ` +
      `L${hw - t2},${-hd} L${hw - t2},${-hd - lug} L${hw - t1},${-hd - lug} L${hw - t1},${-hd} L${hw},${-hd} ` +
      `L${hw},${-pH} L${hw + pTab},${-pH} L${hw + pTab},${pH} L${hw},${pH} L${hw},${hd} ` +
      `L${hw - t1},${hd} L${hw - t1},${hd + lug} L${hw - t2},${hd + lug} L${hw - t2},${hd} ` +
      `L${-hw + t2},${hd} L${-hw + t2},${hd + lug} L${-hw + t1},${hd + lug} L${-hw + t1},${hd} L${-hw},${hd} Z`;
  }

  // パレット・凡例用のミニ SVG アイコン生成
  function renderPaletteSymbol(kind, color) {
    const col = color || '#dc2626';
    let inner = '';
    switch (kind) {
      case 'ac':
        inner = `<rect x="2" y="5" width="32" height="14" fill="#fff" stroke="${col}" stroke-width="1.3"/>` +
          `<text x="18" y="12.5" font-size="7.5" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">持込RC</text>`;
        break;
      case 'o':
        inner = `<g transform="translate(18,12) rotate(180)">${outletHalfCircle(col, 6.2, false)}</g>`;
        break;
      case 'o4':
        inner = `<g transform="translate(11.5,12) rotate(180)">${outletHalfCircle(col, 5.2, false)}</g>` +
          `<g transform="translate(24.5,12) rotate(180)">${outletHalfCircle(col, 5.2, false)}</g>`;
        break;
      case 'e':
        inner = `<g transform="translate(13,12) rotate(180)">${outletHalfCircle(col, 6.0, false)}</g>` +
          `<text x="23" y="12.5" font-size="9.5" font-weight="700" fill="${col}" dominant-baseline="central">E</text>`;
        break;
      case 'sp':
        inner = `<g transform="translate(13,12) rotate(180)">${outletHalfCircle(col, 6.0, false)}</g>` +
          `<text x="22" y="12.5" font-size="8.5" font-weight="700" fill="${col}" dominant-baseline="central">専</text>`;
        break;
      case 'wp':
        inner = `<g transform="translate(10.5,12) rotate(180)">${outletHalfCircle(col, 5.8, false)}</g>` +
          `<text x="18.5" y="12.5" font-size="8" font-weight="700" fill="${col}" dominant-baseline="central">WP</text>`;
        break;
      case 'tv':
        inner = `<rect x="2" y="6" width="18" height="12" fill="#fff" stroke="${col}" stroke-width="1.2"/>` +
          `<text x="11" y="12.5" font-size="7.5" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">TV</text>` +
          `<g transform="translate(28,12) rotate(180)">${outletHalfCircle(col, 5.4, false)}</g>`;
        break;
      case 'lan':
        inner = `<rect x="4" y="5.5" width="28" height="13" fill="#fff" stroke="${col}" stroke-width="1.2"/>` +
          `<text x="18" y="12.5" font-size="7.5" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">LAN</text>`;
        break;
      case 'floor':
        inner = `<rect x="10" y="4" width="16" height="16" fill="#fff" stroke="${col}" stroke-width="1.2"/>` +
          `<g transform="translate(18,12) rotate(180)">${outletHalfCircle(col, 5.0, false)}</g>`;
        break;
      case 'pipe36':
        inner = `<rect x="5" y="5.5" width="26" height="13" fill="#fff" stroke="${col}" stroke-width="1.2"/>` +
          `<text x="18" y="12.5" font-size="7.5" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">φ36</text>`;
        break;
      case 'sw':
        inner = `<circle cx="18" cy="12" r="4.5" fill="${col}"/>`;
        break;
      case 'rc':
        inner = `<rect x="4" y="5.5" width="28" height="13" fill="#fff" stroke="${col}" stroke-width="1.2"/>` +
          `<text x="18" y="12.5" font-size="7.5" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">IP親</text>`;
        break;
      case 'gas':
        inner = `<g transform="translate(18,12)">${gasBoxSymbol(col, false)}</g>`;
        break;
      default:
        inner = `<g transform="translate(18,12) rotate(180)">${outletHalfCircle(col, 6.0, false)}</g>`;
        break;
    }
    return `<svg viewBox="0 0 36 24" width="36" height="24" aria-hidden="true">${inner}</svg>`;
  }

  /* ------------------------------------------------------------------------
     寸法線（外周 4辺）
     ------------------------------------------------------------------------ */
  function renderDimensions(def) {
    const W = global.FPData.BUILDING.width;
    const H = global.FPData.BUILDING.depth;
    const dims = def.dims;
    if (!dims) return '';
    let out = '<g class="fp-dims" pointer-events="none">';

    const dimLineH = (x0, x1, yPx, label, bold) => {
      const mx = (sx(x0) + sx(x1)) / 2;
      const stroke = bold ? '#475569' : '#94a3b8';
      return `<line x1="${sx(x0)}" y1="${yPx}" x2="${sx(x1)}" y2="${yPx}" stroke="${stroke}" stroke-width="${bold ? 1.1 : 0.8}"/>` +
        `<line x1="${sx(x0)}" y1="${yPx - 4}" x2="${sx(x0)}" y2="${yPx + 4}" stroke="${stroke}" stroke-width="0.9"/>` +
        `<line x1="${sx(x1)}" y1="${yPx - 4}" x2="${sx(x1)}" y2="${yPx + 4}" stroke="${stroke}" stroke-width="0.9"/>` +
        `<text x="${mx}" y="${yPx - 5}" font-size="${bold ? 10 : 8.5}" font-family="IBM Plex Mono, monospace" font-weight="${bold ? 600 : 500}" fill="${bold ? '#334155' : '#64748b'}" text-anchor="middle">${label}</text>`;
    };

    const dimLineV = (z0, z1, xPx, label, bold, side) => {
      const my = (sz(z0) + sz(z1)) / 2;
      const stroke = bold ? '#475569' : '#94a3b8';
      const tx = side === 'left' ? xPx - 6 : xPx + 6;
      const rot = side === 'left' ? -90 : 90;
      return `<line x1="${xPx}" y1="${sz(z0)}" x2="${xPx}" y2="${sz(z1)}" stroke="${stroke}" stroke-width="${bold ? 1.1 : 0.8}"/>` +
        `<line x1="${xPx - 4}" y1="${sz(z0)}" x2="${xPx + 4}" y2="${sz(z0)}" stroke="${stroke}" stroke-width="0.9"/>` +
        `<line x1="${xPx - 4}" y1="${sz(z1)}" x2="${xPx + 4}" y2="${sz(z1)}" stroke="${stroke}" stroke-width="0.9"/>` +
        `<text x="${tx}" y="${my}" font-size="${bold ? 10 : 8.5}" font-family="IBM Plex Mono, monospace" font-weight="${bold ? 600 : 500}" fill="${bold ? '#334155' : '#64748b'}" text-anchor="middle" transform="rotate(${rot},${tx},${my})">${label}</text>`;
    };

    // 北側（上）
    out += dimLineH(0, W, MT - 66, '10,010', true);
    let cur = 0;
    for (const seg of dims.top || []) {
      out += dimLineH(cur, cur + seg, MT - 48, Math.round(seg * 1000).toLocaleString(), false);
      cur += seg;
    }

    // 南側（下）
    cur = 0;
    for (const seg of dims.bottom || []) {
      out += dimLineH(cur, cur + seg, sz(H) + 34, Math.round(seg * 1000).toLocaleString(), false);
      cur += seg;
    }
    out += dimLineH(0, W, sz(H) + 52, '10,010', true);

    // 西側（左）
    out += dimLineV(0, H, ML - 68, '4,400', true, 'left');
    cur = 0;
    for (const seg of dims.left || []) {
      out += dimLineV(cur, cur + seg, ML - 50, Math.round(seg * 1000).toLocaleString(), false, 'left');
      cur += seg;
    }

    // 東側（右）
    cur = 0;
    for (const seg of dims.right || []) {
      out += dimLineV(cur, cur + seg, sx(W) + 50, Math.round(seg * 1000).toLocaleString(), false, 'right');
      cur += seg;
    }
    out += dimLineV(0, H, sx(W) + 68, '4,400', true, 'right');

    out += '</g>';
    return out;
  }

  /* ------------------------------------------------------------------------
     固定設備（キッチン・浴室・便器・洗濯パン・洗面など）の建築図面シンボル
     ------------------------------------------------------------------------ */
  function renderFixedItem(f) {
    const [x0, z0, x1, z1] = f.r;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    if (f.kind === 'wall') {
      return rectEl(f.r, 'fill="#374151" stroke="#1f2937" stroke-width="1"');
    }
    if (f.kind === 'fridge') {
      return `<g pointer-events="none">` +
        rectEl(f.r, 'fill="none" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4 3"') +
        `<line x1="${sx(x0)}" y1="${sz(z0)}" x2="${sx(x1)}" y2="${sz(z1)}" stroke="#cbd5e1" stroke-width="0.8" stroke-dasharray="3 3"/>` +
        `<line x1="${sx(x1)}" y1="${sz(z0)}" x2="${sx(x0)}" y2="${sz(z1)}" stroke="#cbd5e1" stroke-width="0.8" stroke-dasharray="3 3"/>` +
        textEl(cx, cz, f.label || 'R', { size: 11, color: '#475569', weight: 600 }) +
        `</g>`;
    }
    if (f.kind === 'kitchen') {
      const sinkX0 = x0 + 0.14, sinkX1 = x0 + 0.94, sinkZ0 = z0 + 0.14, sinkZ1 = z1 - 0.14;
      const stoveCx = x1 - 0.45, stoveCz = cz;
      return `<g pointer-events="none">` +
        rectEl(f.r, 'fill="#f8fafc" stroke="#64748b" stroke-width="1.1"') +
        rectEl([sinkX0, sinkZ0, sinkX1, sinkZ1], 'rx="5" fill="#ffffff" stroke="#94a3b8" stroke-width="1"') +
        `<circle cx="${sx((sinkX0 + sinkX1) / 2)}" cy="${sz(sinkZ0 + 0.16)}" r="3.5" fill="none" stroke="#94a3b8" stroke-width="1"/>` +
        `<rect x="${sx(x1 - 0.78)}" y="${sz(z0 + 0.14)}" width="${(0.66 * SCALE).toFixed(1)}" height="${((z1 - z0 - 0.28) * SCALE).toFixed(1)}" rx="2" fill="#f1f5f9" stroke="#64748b" stroke-width="0.9"/>` +
        `<circle cx="${sx(stoveCx - 0.16)}" cy="${sz(stoveCz + 0.12)}" r="9.5" fill="none" stroke="#64748b" stroke-width="1"/>` +
        `<circle cx="${sx(stoveCx + 0.16)}" cy="${sz(stoveCz + 0.12)}" r="9.5" fill="none" stroke="#64748b" stroke-width="1"/>` +
        `<circle cx="${sx(stoveCx)}" cy="${sz(stoveCz - 0.14)}" r="7" fill="none" stroke="#64748b" stroke-width="0.9"/>` +
        textEl(cx - 0.05, cz, f.label, { size: 9, color: '#475569', weight: 600 }) +
        `</g>`;
    }
    if (f.kind === 'tub') {
      return `<g pointer-events="none">` +
        rectEl(f.r, 'rx="3" fill="#ffffff" stroke="#64748b" stroke-width="1.1"') +
        rectEl([x0 + 0.09, z0 + 0.09, x1 - 0.09, z1 - 0.09], 'rx="12" fill="#f8fafc" stroke="#94a3b8" stroke-width="1"') +
        textEl(cx, cz, f.label, { size: 9, color: '#64748b' }) +
        `</g>`;
    }
    if (f.kind === 'toilet') {
      // 図面 P.1 凡例準拠：タンク一体型トイレ
      const w = (x1 - x0) * SCALE, h = (z1 - z0) * SCALE;
      const rot = f.dir === 's' ? 0 : 180;
      const tankH = h * 0.28;
      const bowlCy = -h / 2 + tankH + (h - tankH) * 0.48;
      return `<g pointer-events="none" transform="translate(${sx(cx)},${sz(cz)}) rotate(${rot})">` +
        `<rect x="${(-w * 0.38).toFixed(1)}" y="${(-h / 2).toFixed(1)}" width="${(w * 0.76).toFixed(1)}" height="${tankH.toFixed(1)}" rx="2.5" fill="#ffffff" stroke="#64748b" stroke-width="1"/>` +
        `<ellipse cx="0" cy="${bowlCy.toFixed(1)}" rx="${(w * 0.34).toFixed(1)}" ry="${((h - tankH) * 0.48).toFixed(1)}" fill="#ffffff" stroke="#64748b" stroke-width="1"/>` +
        `<ellipse cx="0" cy="${(bowlCy + 1.5).toFixed(1)}" rx="${(w * 0.22).toFixed(1)}" ry="${((h - tankH) * 0.32).toFixed(1)}" fill="none" stroke="#94a3b8" stroke-width="0.8"/>` +
        `</g>`;
    }
    if (f.kind === 'washer') {
      // 図面 P.1 凡例準拠：洗濯パン（4隅切り欠き内枠）
      const x = sx(x0), y = sz(z0), w = (x1 - x0) * SCALE, h = (z1 - z0) * SCALE;
      const m = 6, k = 12;
      const innerPath = `M${x + m + k},${y + m} L${x + w - m - k},${y + m} L${x + w - m - k},${y + m + k} L${x + w - m},${y + m + k} ` +
        `L${x + w - m},${y + h - m - k} L${x + w - m - k},${y + h - m - k} L${x + w - m - k},${y + h - m} ` +
        `L${x + m + k},${y + h - m} L${x + m + k},${y + h - m - k} L${x + m},${y + h - m - k} ` +
        `L${x + m},${y + m + k} L${x + m + k},${y + m + k} Z`;
      return `<g pointer-events="none">` +
        rectEl(f.r, 'fill="#ffffff" stroke="#64748b" stroke-width="1"') +
        `<path d="${innerPath}" fill="none" stroke="#94a3b8" stroke-width="0.9"/>` +
        textEl(cx, cz, f.label, { size: 8, color: '#475569', vert: f.vert }) +
        `</g>`;
    }
    if (f.kind === 'vanity') {
      return `<g pointer-events="none">` +
        rectEl(f.r, 'fill="#f8fafc" stroke="#64748b" stroke-width="1"') +
        rectEl([x0 + 0.10, z0 + 0.08, x1 - 0.10, z1 - 0.10], 'rx="5" fill="#ffffff" stroke="#94a3b8" stroke-width="0.85"') +
        textEl(cx, cz, f.label, { size: 8, color: '#475569' }) +
        `</g>`;
    }
    return `<g pointer-events="none">` +
      rectEl(f.r, 'fill="#f3f4f6" stroke="#94a3b8" stroke-width="0.9"') +
      textEl(cx, cz, f.label, { size: 8.2, color: '#475569', vert: f.vert }) +
      `</g>`;
  }

  /* ------------------------------------------------------------------------
     設備・床暖・換気・煙感知器など（図面一式 P.6〜P.9 準拠）
     ------------------------------------------------------------------------ */
  function renderEquipment(def, prefix) {
    let s = '<g class="fp-equip" pointer-events="none">';
    const red = '#dc2626';

    // ガス床暖房エリア（P.8 準拠：赤実線枠＋対角一点鎖線＋角ハッチ）
    for (const fh of def.floorHeating || []) {
      const [x0, z0, x1, z1] = fh.r;
      const rx0 = sx(x0), rz0 = sz(z0), rx1 = sx(x1), rz1 = sz(z1);
      s += rectEl(fh.r, `fill="rgba(220,38,38,0.025)" stroke="${red}" stroke-width="1"`);
      s += `<line x1="${rx0}" y1="${rz1}" x2="${rx1}" y2="${rz0}" stroke="${red}" stroke-width="0.7" stroke-dasharray="10 3 2 3" opacity="0.75"/>`;
      // 右上角の床暖パネル識別バー（P.8 準拠）
      for (let i = 0; i < 4; i++) {
        const y = rz0 + 4 + i * 3.5;
        const len = 14 - i * 2.5;
        s += `<line x1="${rx1 - len}" y1="${y}" x2="${rx1 - 2}" y2="${y}" stroke="${red}" stroke-width="0.85"/>`;
      }
      s += textEl((x0 + x1) / 2, z1 - 0.12, fh.label, { size: 8.2, color: red, weight: 600 });
    }

    for (const eq of def.equipment || []) {
      if (eq.kind === 'vent') {
        // 全熱交換（P.6/P.7/P.8/P.9 準拠：壁付本体矩形＋外壁貫通の両矢印）
        const [x, z] = eq.p;
        const cx = sx(x), cz = sz(z);
        const d = DIR_VEC[eq.side] || [0, -1];
        const isVert = eq.side === 'e' || eq.side === 'w';
        const bw = isVert ? 10 : 18;
        const bh = isVert ? 18 : 10;
        const bx = cx - d[0] * (bw / 2);
        const bz = cz - d[1] * (bh / 2);
        const ax1 = cx - d[0] * 14, az1 = cz - d[1] * 14;
        const ax2 = cx + d[0] * 24, az2 = cz + d[1] * 24;
        const lx = cx + d[0] * 30, lz = cz + d[1] * 30;
        s += `<rect x="${(bx - bw / 2).toFixed(1)}" y="${(bz - bh / 2).toFixed(1)}" width="${bw}" height="${bh}" fill="#ffffff" stroke="${red}" stroke-width="1"/>` +
          `<line x1="${ax1.toFixed(1)}" y1="${az1.toFixed(1)}" x2="${ax2.toFixed(1)}" y2="${az2.toFixed(1)}" stroke="${red}" stroke-width="1" marker-start="url(#fp-thin-${prefix}-r)" marker-end="url(#fp-thin-${prefix}-r)"/>` +
          `<text x="${lx.toFixed(1)}" y="${lz.toFixed(1)}" font-size="7.5" fill="${red}" font-weight="600" text-anchor="${eq.side === 'e' ? 'start' : eq.side === 'w' ? 'end' : 'middle'}" dominant-baseline="central" class="fp-lbl">${esc(eq.label)}</text>`;
      } else if (eq.kind === 'exhaust') {
        // 局所換気・換気扇（P.1/P.6/P.7/P.8 準拠：ファン丸記号＋外向き矢印）
        const [x, z] = eq.p;
        const cx = sx(x), cz = sz(z);
        const d = DIR_VEC[eq.side] || [0, -1];
        const fx = cx + d[0] * 12, fz = cz + d[1] * 12;
        const tx = cx + d[0] * 26, tz = cz + d[1] * 26;
        s += `<line x1="${cx}" y1="${cz}" x2="${tx}" y2="${tz}" stroke="#475569" stroke-width="1" marker-end="url(#fp-thin-${prefix}-g)"/>` +
          `<circle cx="${fx}" cy="${fz}" r="5.5" fill="#ffffff" stroke="#475569" stroke-width="1"/>` +
          `<circle cx="${(fx - 2.1).toFixed(1)}" cy="${fz.toFixed(1)}" r="2" fill="none" stroke="#475569" stroke-width="0.8"/>` +
          `<circle cx="${(fx + 2.1).toFixed(1)}" cy="${fz.toFixed(1)}" r="2" fill="none" stroke="#475569" stroke-width="0.8"/>` +
          `<text x="${(cx + d[0] * 34).toFixed(1)}" y="${(cz + d[1] * 34).toFixed(1)}" font-size="7.2" fill="${red}" font-weight="600" text-anchor="middle" dominant-baseline="central" class="fp-lbl">${esc(eq.label)}</text>`;
      } else if (eq.kind === 'smoke') {
        // 火災報知器煙感知型（P.6 準拠：二重丸の中に S）
        const [x, z] = eq.p;
        const cx = sx(x), cz = sz(z);
        s += `<circle cx="${cx}" cy="${cz}" r="7.5" fill="#ffffff" stroke="${red}" stroke-width="1"/>` +
          `<circle cx="${cx}" cy="${cz}" r="5.4" fill="none" stroke="${red}" stroke-width="0.85"/>` +
          `<text x="${cx}" y="${cz + 0.3}" font-size="7.8" font-weight="700" fill="${red}" text-anchor="middle" dominant-baseline="central">S</text>`;
        if (eq.sub) {
          s += `<text x="${cx}" y="${cz + 13}" font-size="6.8" font-weight="600" fill="${red}" text-anchor="middle" class="fp-lbl">${esc(eq.sub)}</text>`;
        }
      } else if (eq.kind === 'panel') {
        // 分電盤（P.6/P.8 準拠：赤枠矩形＋対角線＋片側赤斜線ハッチ）
        const [x, z] = eq.p;
        const cx = sx(x), cz = sz(z);
        const x0 = cx - 5.5, y0 = cz - 11, w = 11, h = 22;
        s += `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#ffffff" stroke="${red}" stroke-width="1.1"/>` +
          `<polygon points="${x0},${y0} ${x0 + w},${y0} ${x0},${y0 + h}" fill="url(#fp-panel-hatch-${prefix})" stroke="${red}" stroke-width="0.8"/>` +
          textEl(x + 0.32, z, eq.label, { size: 7.5, color: red, weight: 600 });
      } else if (eq.kind === 'hatch') {
        // 点検口（P.1/P.7 準拠：細線の対角線クロス枠）
        const [x0, z0, x1, z1] = eq.r;
        s += rectEl(eq.r, 'fill="none" stroke="#64748b" stroke-width="0.9" stroke-dasharray="4 2.5"') +
          `<line x1="${sx(x0)}" y1="${sz(z0)}" x2="${sx(x1)}" y2="${sz(z1)}" stroke="#94a3b8" stroke-width="0.7" stroke-dasharray="3 2"/>` +
          `<line x1="${sx(x1)}" y1="${sz(z0)}" x2="${sx(x0)}" y2="${sz(z1)}" stroke="#94a3b8" stroke-width="0.7" stroke-dasharray="3 2"/>` +
          textEl((x0 + x1) / 2, (z0 + z1) / 2, eq.label, { size: 7.2, color: '#64748b' });
      } else if (eq.kind === 'waterheater') {
        const [x0, z0, x1, z1] = eq.r;
        s += rectEl(eq.r, 'fill="#ffffff" stroke="#64748b" stroke-width="1"') +
          textEl((x0 + x1) / 2, (z0 + z1) / 2, eq.label, { size: 7.8, color: '#475569', weight: 500 });
      } else if (eq.kind === 'meter' || eq.kind === 'faucet') {
        // P.6 凡例準拠：赤枠角矩形 [電気M] [ガスM] [散水]
        const [x, z] = eq.p;
        const cx = sx(x), cz = sz(z);
        const isWallTap = eq.label && eq.label.includes('壁出');
        const col = isWallTap ? '#15803d' : red;
        const txt = isWallTap ? '壁出' : eq.label;
        const tw = Math.max(28, txt.length * 8.5 + 8);
        s += `<rect x="${(cx - tw / 2).toFixed(1)}" y="${(cz - 6.5).toFixed(1)}" width="${tw.toFixed(1)}" height="13" fill="#ffffff" stroke="${col}" stroke-width="1.1"/>` +
          `<text x="${cx}" y="${cz + 0.3}" font-size="7.5" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">${esc(txt)}</text>`;
      } else if (eq.kind === 'note') {
        s += textEl(eq.p[0], eq.p[1], eq.text, { size: 8, color: '#2563eb' });
      }
    }
    s += '</g>';
    return s;
  }

  /* ------------------------------------------------------------------------
     家具の精密 2D シンボル描画（不透明度 furnOpacity で極薄表示に対応）
     ------------------------------------------------------------------------ */
  function renderFurnitureItem(f, isSelected, isGhost, furnOpacity) {
    const W = +(f.w * SCALE).toFixed(1);
    const D = +(f.d * SCALE).toFixed(1);
    const hw = W / 2;
    const hd = D / 2;
    const fill = isGhost ? 'none' : (f.fill || '#e2e8f0');
    const stroke = isGhost ? '#94a3b8' : (f.stroke || '#64748b');
    const dash = isGhost ? ' stroke-dasharray="4 3"' : '';
    const cx = sx(f.x);
    const cz = sz(f.z);
    const rot = f.rot || 0;
    const bodyOp = isGhost ? 0.45 : (furnOpacity !== undefined ? furnOpacity : 1);

    let inner = '';
    switch (f.type) {
      case 'bed': {
        const pad = Math.min(8, W * 0.08);
        const pilH = Math.min(28, D * 0.16);
        const foldY = -hd + pilH + 14;
        inner = `<rect x="${-hw}" y="${-hd}" width="${W}" height="${D}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.2"${dash}/>`;
        if (!isGhost) {
          inner += `<line x1="${-hw + 2}" y1="${foldY}" x2="${hw - 2}" y2="${foldY}" stroke="${stroke}" stroke-width="0.9" opacity="0.55"/>`;
          if (f.w >= 1.35) {
            const pw = (W - pad * 3) / 2;
            inner += `<rect x="${-hw + pad}" y="${-hd + pad}" width="${pw.toFixed(1)}" height="${pilH.toFixed(1)}" rx="4" fill="#ffffff" stroke="${stroke}" stroke-width="1"/>`;
            inner += `<rect x="${pad / 2}" y="${-hd + pad}" width="${pw.toFixed(1)}" height="${pilH.toFixed(1)}" rx="4" fill="#ffffff" stroke="${stroke}" stroke-width="1"/>`;
          } else {
            inner += `<rect x="${-hw + pad}" y="${-hd + pad}" width="${(W - pad * 2).toFixed(1)}" height="${pilH.toFixed(1)}" rx="4" fill="#ffffff" stroke="${stroke}" stroke-width="1"/>`;
          }
        }
        break;
      }
      case 'sofa': {
        const backD = Math.min(22, D * 0.26);
        const armW = Math.min(14, W * 0.10);
        inner = `<rect x="${-hw}" y="${-hd}" width="${W}" height="${D}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="1.2"${dash}/>`;
        if (!isGhost) {
          inner += `<rect x="${-hw + 2}" y="${-hd + 2}" width="${W - 4}" height="${backD.toFixed(1)}" rx="5" fill="#b4ada0" stroke="${stroke}" stroke-width="0.9"/>`;
          inner += `<rect x="${-hw + 2}" y="${-hd + backD * 0.5}" width="${armW.toFixed(1)}" height="${(D - backD * 0.5 - 2).toFixed(1)}" rx="4" fill="#beb8ac" stroke="${stroke}" stroke-width="0.8"/>`;
          inner += `<rect x="${hw - armW - 2}" y="${-hd + backD * 0.5}" width="${armW.toFixed(1)}" height="${(D - backD * 0.5 - 2).toFixed(1)}" rx="4" fill="#beb8ac" stroke="${stroke}" stroke-width="0.8"/>`;
          const seats = f.w >= 1.7 ? 3 : 2;
          for (let i = 1; i < seats; i++) {
            const lx = -hw + armW + (W - armW * 2) * (i / seats);
            inner += `<line x1="${lx.toFixed(1)}" y1="${(-hd + backD).toFixed(1)}" x2="${lx.toFixed(1)}" y2="${hd - 2}" stroke="${stroke}" stroke-width="0.8" opacity="0.5"/>`;
          }
        }
        break;
      }
      case 'desk':
      case 'dining': {
        inner = `<rect x="${-hw}" y="${-hd}" width="${W}" height="${D}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.2"${dash}/>`;
        if (!isGhost && f.type === 'desk') {
          inner += `<line x1="${-hw + 4}" y1="${-hd + 4}" x2="${hw - 4}" y2="${-hd + 4}" stroke="${stroke}" stroke-width="0.8" opacity="0.45"/>`;
        }
        break;
      }
      case 'chair': {
        inner = `<rect x="${-hw}" y="${-hd}" width="${W}" height="${D}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="1.1"${dash}/>`;
        if (!isGhost) {
          inner += `<rect x="${-hw + 3}" y="${-hd + 2}" width="${W - 6}" height="8" rx="3" fill="#a8906a" stroke="${stroke}" stroke-width="0.8"/>`;
        }
        break;
      }
      case 'piano': {
        const keyD = Math.min(16, D * 0.3);
        inner = `<rect x="${-hw}" y="${-hd}" width="${W}" height="${D}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.2"${dash}/>`;
        if (!isGhost) {
          inner += `<rect x="${-hw + 2}" y="${hd - keyD}" width="${W - 4}" height="${keyD - 1}" fill="#f7f5f0" stroke="${stroke}" stroke-width="0.9"/>`;
          const step = (W - 12) / 14;
          for (let i = 0; i < 14; i++) {
            if (i % 7 === 2 || i % 7 === 6) continue;
            inner += `<rect x="${(-hw + 6 + i * step).toFixed(1)}" y="${(hd - keyD + 1).toFixed(1)}" width="${Math.max(2, step * 0.45).toFixed(1)}" height="${(keyD * 0.56).toFixed(1)}" fill="#26211e"/>`;
          }
        }
        break;
      }
      case 'bench': {
        inner = `<rect x="${-hw}" y="${-hd}" width="${W}" height="${D}" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="1.1"${dash}/>`;
        break;
      }
      case 'bike': {
        inner = `<rect x="${-hw}" y="${-hd}" width="${W}" height="${D}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="1.2" stroke-dasharray="5 3"/>`;
        if (!isGhost) {
          const rX = hw * 0.65;
          inner += `<ellipse cx="${-rX + 18}" cy="0" rx="28" ry="4" fill="#374151"/>` +
            `<ellipse cx="${rX - 18}" cy="0" rx="28" ry="4" fill="#374151"/>` +
            `<line x1="${-rX + 18}" y1="0" x2="${rX - 18}" y2="0" stroke="#e8590c" stroke-width="5.5" stroke-linecap="round"/>` +
            `<line x1="${rX - 24}" y1="${-hd * 0.48}" x2="${rX - 24}" y2="${hd * 0.48}" stroke="#1f2937" stroke-width="3.5" stroke-linecap="round"/>` +
            `<ellipse cx="${-rX + 38}" cy="0" rx="11" ry="6" fill="#1f2937"/>`;
        }
        break;
      }
      case 'monitor': {
        inner = `<rect x="${-hw}" y="${-hd}" width="${W}" height="${D}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.2"${dash}/>`;
        break;
      }
      case 'tvboard': {
        inner = `<rect x="${-hw}" y="${-hd}" width="${W}" height="${D}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.2"${dash}/>`;
        if (!isGhost) {
          const tvW = W * 0.68;
          inner += `<rect x="${-tvW / 2}" y="${-hd + 6}" width="${tvW}" height="6" rx="2" fill="#1e293b"/>`;
        }
        break;
      }
      case 'wardrobe': {
        inner = `<rect x="${-hw}" y="${-hd}" width="${W}" height="${D}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.2"${dash}/>`;
        if (!isGhost) {
          inner += `<line x1="0" y1="${-hd}" x2="0" y2="${hd}" stroke="${stroke}" stroke-width="0.9"/>`;
          inner += `<line x1="${-hw + 6}" y1="0" x2="${hw - 6}" y2="0" stroke="${stroke}" stroke-width="0.8" stroke-dasharray="3 3" opacity="0.6"/>`;
        }
        break;
      }
      case 'lowtable': {
        inner = `<rect x="${-hw}" y="${-hd}" width="${W}" height="${D}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.2"${dash}/>`;
        break;
      }
      case 'rug': {
        inner = `<rect x="${-hw}" y="${-hd}" width="${W}" height="${D}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="1.1" stroke-dasharray="4 3" opacity="0.68"/>`;
        break;
      }
      case 'plant': {
        const r = Math.min(hw, hd);
        inner = `<circle cx="0" cy="0" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.2"${dash}/>`;
        if (!isGhost) {
          inner += `<circle cx="0" cy="0" r="${(r * 0.48).toFixed(1)}" fill="#6ea568" opacity="0.7"/>`;
        }
        break;
      }
      case 'fan': {
        const r = Math.min(hw, hd);
        inner = `<circle cx="0" cy="0" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.2"${dash}/>`;
        if (!isGhost) {
          inner += `<path d="M0,${-r + 4} L0,${r - 4} M${-r + 4},0 L${r - 4},0" stroke="${stroke}" stroke-width="1"/>`;
        }
        break;
      }
      default: {
        inner = `<rect x="${-hw}" y="${-hd}" width="${W}" height="${D}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.2"${dash}/>`;
      }
    }

    let labelEl = '';
    if (!isGhost && f.label && f.type !== 'chair' && f.type !== 'bench' && f.type !== 'plant') {
      const darkBg = f.type === 'piano' || f.type === 'tvboard' || f.type === 'monitor';
      const lCol = darkBg ? '#ffffff' : (f.type === 'bike' ? '#9a3a06' : '#252a2f');
      const normRot = ((rot % 360) + 360) % 360;
      const flipText = normRot > 90 && normRot < 270;
      const ly = f.type === 'bed' ? 10 : (f.type === 'bike' ? -hd + 14 : (f.type === 'monitor' ? -12 : 0));
      const fsize = Math.min(11, Math.max(8, Math.min(W, D) * 0.22));
      const textTransform = flipText ? ` transform="rotate(180,0,${ly})"` : '';
      labelEl = `<text x="0" y="${ly}" font-size="${fsize.toFixed(1)}" fill="${lCol}" font-weight="${f.type === 'bike' ? 700 : 600}" text-anchor="middle" dominant-baseline="central"${darkBg ? '' : ' class="fp-lbl"'}${textTransform} pointer-events="none">${esc(f.label)}</text>`;
    }

    // 選択時の枠・ハンドル類は家具が極薄でもはっきり操作できるよう不透明度 1.0 で描画
    let handles = '';
    if (isSelected && !isGhost) {
      handles += `<rect x="${-hw - 3}" y="${-hd - 3}" width="${W + 6}" height="${D + 6}" rx="3" fill="none" stroke="#2563eb" stroke-width="1.8" stroke-dasharray="5 3" pointer-events="none"/>`;
      handles += `<line x1="0" y1="${-hd - 3}" x2="0" y2="${-hd - 22}" stroke="#2563eb" stroke-width="1.5" pointer-events="none"/>`;
      handles += `<circle cx="0" cy="${-hd - 24}" r="6.5" fill="#fff" stroke="#2563eb" stroke-width="2" class="fp-handle fp-rot-handle" data-handle="rot" data-id="${esc(f.id)}" style="cursor:grab"/>`;
      const corners = [
        ['nw', -hw, -hd], ['ne', hw, -hd],
        ['se',  hw,  hd], ['sw', -hw,  hd],
      ];
      for (const [k, hx, hy] of corners) {
        const cur = (k === 'nw' || k === 'se') ? 'nwse-resize' : 'nesw-resize';
        handles += `<rect x="${hx - 4.5}" y="${hy - 4.5}" width="9" height="9" rx="2" fill="#fff" stroke="#2563eb" stroke-width="1.8" class="fp-handle fp-res-handle" data-handle="resize-${k}" data-id="${esc(f.id)}" style="cursor:${cur}"/>`;
      }
      const dimTxt = `${Math.round(f.w * 1000)}×${Math.round(f.d * 1000)}`;
      const flipDim = (((rot % 360) + 360) % 360) > 90 && (((rot % 360) + 360) % 360) < 270;
      const dy = hd + 14;
      handles += `<g transform="translate(0,${dy})${flipDim ? ' rotate(180)' : ''}" pointer-events="none">` +
        `<rect x="-34" y="-8" width="68" height="16" rx="8" fill="#1e293b" opacity="0.88"/>` +
        `<text x="0" y="0" font-size="8.5" font-family="IBM Plex Mono, monospace" fill="#fff" text-anchor="middle" dominant-baseline="central">${dimTxt}</text></g>`;
    }

    const bodyGroup = bodyOp < 0.999 ? `<g opacity="${bodyOp.toFixed(2)}">${inner}${labelEl}</g>` : `${inner}${labelEl}`;
    const dataAttr = isGhost ? 'pointer-events="none"' : `data-type="furniture" data-id="${esc(f.id)}" class="fp-item fp-furn${isSelected ? ' is-sel' : ''}"`;
    return `<g ${dataAttr} transform="translate(${cx},${cz}) rotate(${rot})">${bodyGroup}${handles}</g>`;
  }

  /* ------------------------------------------------------------------------
     エアコン（室内機・室外機・任意で気流/配管）描画 — 図面一式 P.6〜P.9 準拠
     ------------------------------------------------------------------------ */
  function getAcColor(ac, isGhost) {
    if (isGhost) return '#94a3b8';
    const STATUS = global.FPData.OUTLET_STATUS;
    return (STATUS[ac.status] && STATUS[ac.status].color) || '#dc2626';
  }

  function renderOutdoorUnit(ox, oz, color, lines, isSel, acId) {
    const W = global.FPData.BUILDING.width;
    const isSide = ox < 0 || ox > W;
    const cx = sx(ox), cz = sz(oz);
    const hw = 34, hd = 13;
    const pathD = outdoorUnitPath(hw, hd);
    const body = `<g transform="translate(${cx},${cz})${isSide ? ' rotate(-90)' : ''}">` +
      `<path d="${pathD}" fill="#ffffff" stroke="${color}" stroke-width="${isSel ? 2.0 : 1.15}" stroke-linejoin="miter"/>` +
      (lines.length === 2
        ? `<text x="0" y="-4.5" font-size="7.2" font-weight="600" fill="${color}" text-anchor="middle" dominant-baseline="central">${esc(lines[0])}</text>` +
          `<text x="0" y="5" font-size="7.5" font-weight="700" fill="${color}" text-anchor="middle" dominant-baseline="central">${esc(lines[1])}</text>`
        : `<text x="0" y="0.5" font-size="8" font-weight="700" fill="${color}" text-anchor="middle" dominant-baseline="central">${esc(lines[0] || '室外機')}</text>`
      ) +
      `</g>`;
    if (acId) {
      return `<g data-type="outdoor" data-id="${esc(acId)}" class="fp-item fp-outdoor${isSel ? ' is-sel' : ''}" style="cursor:move">${body}</g>`;
    }
    return `<g class="fp-other-outdoor">${body}</g>`;
  }

  function buildAirconParts(ac, def, fid, idx, opts) {
    const d = DIR_VEC[ac.dir] || [0, 1];
    const p = [-d[1], d[0]];
    const hw = (ac.w || 0.8) / 2;
    const dep = ac.d || 0.25;
    const L = ac.len || 2.8;
    const ang = ((ac.spread || 27) * Math.PI) / 180;

    // 室内機の矩形（壁面 ac.x, ac.z から室内側へ dep 張り出す）
    const c = [ac.x + d[0] * (dep / 2), ac.z + d[1] * (dep / 2)];
    const x0 = Math.min(c[0] - p[0] * hw - d[0] * dep / 2, c[0] + p[0] * hw + d[0] * dep / 2);
    const z0 = Math.min(c[1] - p[1] * hw - d[1] * dep / 2, c[1] + p[1] * hw + d[1] * dep / 2);
    const x1 = Math.max(c[0] - p[0] * hw - d[0] * dep / 2, c[0] + p[0] * hw + d[0] * dep / 2);
    const z1 = Math.max(c[1] - p[1] * hw - d[1] * dep / 2, c[1] + p[1] * hw + d[1] * dep / 2);

    const p0 = [ac.x + d[0] * dep, ac.z + d[1] * dep];
    const rotV = (v, t) => [v[0] * Math.cos(t) - v[1] * Math.sin(t), v[0] * Math.sin(t) + v[1] * Math.cos(t)];
    const e1 = rotV(d, ang);
    const e2 = rotV(d, -ang);
    const q1 = [p0[0] + e1[0] * L, p0[1] + e1[1] * L];
    const q2 = [p0[0] + e2[0] * L, p0[1] + e2[1] * L];
    const tip = [p0[0] + d[0] * L * 0.90, p0[1] + d[1] * L * 0.90];

    const showAirflow = !!opts.showAirflow;
    const showPipes = !!opts.showPipes;
    const isWarn = showAirflow && opts.isWarn;
    const isSel = opts.isSelected;
    const isGhost = opts.isGhost;

    const color = getAcColor(ac, isGhost);
    const jetColor = isWarn ? '#dc2626' : '#2563eb';
    const jetFill = isWarn ? 'rgba(220,38,38,0.14)' : 'rgba(37,99,235,0.10)';
    const clipId = `fp-clip-${fid}-${opts.prefix || 'm'}-${idx}`;
    const arrPrefix = opts.prefix || fid;

    // 気流（デフォルト非表示。レイヤー「気流」ON時のみ描画）
    let clipDef = '';
    let jet = '';
    if (showAirflow && !isGhost) {
      const clipRoomIds = new Set([ac.roomId]);
      for (const pair of def.openPairs || []) {
        if (pair.includes(ac.roomId)) pair.forEach(id => clipRoomIds.add(id));
      }
      const clipPolys = def.rooms.filter(r => clipRoomIds.has(r.id)).map(r => r.poly);
      if (clipPolys.length) {
        clipDef = `<clipPath id="${clipId}">${clipPolys.map(pl => `<polygon points="${polyPts(pl)}"/>`).join('')}</clipPath>`;
      }
      jet = `<g clip-path="${clipPolys.length ? `url(#${clipId})` : ''}" pointer-events="none">` +
        `<path d="M${sx(p0[0])},${sz(p0[1])} L${sx(q1[0])},${sz(q1[1])} A${(L * SCALE).toFixed(1)},${(L * SCALE).toFixed(1)} 0 0 0 ${sx(q2[0])},${sz(q2[1])} Z" fill="${jetFill}" stroke="${jetColor}" stroke-width="1.1" stroke-dasharray="5 3"/>` +
        `<line x1="${sx(p0[0])}" y1="${sz(p0[1])}" x2="${sx(tip[0])}" y2="${sz(tip[1])}" stroke="${jetColor}" stroke-width="1.7" marker-end="url(#fp-arr-${arrPrefix}-${isWarn ? 'r' : 'b'})"/>` +
        `</g>`;
    }

    // 室内機本体（図面一式 P.6〜P.9 準拠：白抜き細枠矩形＋枠内に 持込RC / (取付工事)RC 表記）
    const isVert = ac.dir === 'e' || ac.dir === 'w';
    const lblInfo = global.FPData.getAcDrawingLabel(ac);
    const unitCx = sx(c[0]);
    const unitCz = sz(c[1]);
    const selBox = isSel && !isGhost
      ? `<rect x="${sx(x0) - 4}" y="${sz(z0) - 4}" width="${((x1 - x0) * SCALE + 8).toFixed(1)}" height="${((z1 - z0) * SCALE + 8).toFixed(1)}" rx="2" fill="none" stroke="#1d4ed8" stroke-width="1.8" stroke-dasharray="4 2"/>`
      : '';

    let textInside = '';
    if (!isGhost) {
      const rotAttr = isVert ? ` transform="rotate(-90,${unitCx},${unitCz})"` : '';
      if (lblInfo.lines.length >= 2) {
        textInside = `<g${rotAttr} pointer-events="none">` +
          `<text x="${unitCx}" y="${unitCz - 5}" font-size="6.8" fill="${color}" font-weight="600" text-anchor="middle" dominant-baseline="central">${esc(lblInfo.lines[0])}</text>` +
          `<text x="${unitCx}" y="${unitCz + 5.2}" font-size="8.6" fill="${color}" font-weight="700" text-anchor="middle" dominant-baseline="central">${esc(lblInfo.lines[1])}${isWarn ? ' ⚠' : ''}</text>` +
          `</g>`;
      } else {
        const fs = lblInfo.text.length > 6 ? 7.4 : 8.8;
        textInside = `<g${rotAttr} pointer-events="none">` +
          `<text x="${unitCx}" y="${unitCz + 0.3}" font-size="${fs}" fill="${color}" font-weight="700" text-anchor="middle" dominant-baseline="central">${esc(lblInfo.text)}${isWarn ? ' ⚠' : ''}</text>` +
          `</g>`;
      }
    }

    // 壁貫通スリーブ方向の小さな矢印（P.7/P.8/P.9 の RC 枠端の細い赤矢印を再現）
    let stubArrow = '';
    if (!isGhost) {
      const sx0 = sx(ac.x - p[0] * hw * 0.72);
      const sz0 = sz(ac.z - p[1] * hw * 0.72);
      const sx1 = sx0 - d[0] * 13;
      const sz1 = sz0 - d[1] * 13;
      const mkColor = ac.status === 'move' ? 'b' : (ac.status === 'new' ? 'gr' : 'r');
      stubArrow = `<line x1="${sx0.toFixed(1)}" y1="${sz0.toFixed(1)}" x2="${sx1.toFixed(1)}" y2="${sz1.toFixed(1)}" stroke="${color}" stroke-width="0.9" marker-end="url(#fp-thin-${arrPrefix}-${mkColor})" pointer-events="none"/>`;
    }

    const unit = `<g ${isGhost ? 'pointer-events="none" opacity="0.45"' : `data-type="ac" data-id="${esc(ac.id)}" class="fp-item fp-ac${isSel ? ' is-sel' : ''}"`}>` +
      selBox +
      stubArrow +
      rectEl([x0, z0, x1, z1], `fill="${isGhost ? 'none' : 'rgba(255,255,255,0.92)'}" stroke="${color}" stroke-width="${isSel ? 1.8 : 1.25}"${isGhost ? ' stroke-dasharray="3 2"' : ''}`) +
      textInside +
      `</g>`;

    // 配管ライン（デフォルト非表示。レイヤー「配管線」ON時のみ描画）＆ 室外機（ノッチ付CAD記号）
    let piping = '';
    if (!isGhost && ac.outdoor) {
      const [ox, oz] = ac.outdoor;
      let inner = '';
      if (showPipes) {
        const pts = [[ac.x, ac.z], ...(ac.pipePts || []), ac.outdoor];
        const polyStr = pts.map(([px, pz]) => `${sx(px)},${sz(pz)}`).join(' ');
        const isHorizPipe = ac.piping && ac.piping.includes('横貫');
        inner += `<polyline points="${polyStr}" fill="none" stroke="${color}" stroke-width="${isSel ? 2.2 : 1.6}" stroke-dasharray="${isHorizPipe ? '6 3' : '3 3'}" opacity="0.82" pointer-events="none"/>`;
        if (isHorizPipe && pts.length >= 2) {
          const mid = pts[1];
          inner += textEl(mid[0] - 0.12, mid[1] - 0.16, '横貫配管', { size: 8, color, weight: 700 });
        }
        if (isSel) {
          (ac.pipePts || []).forEach(([bx, bz], bi) => {
            inner += `<circle cx="${sx(bx)}" cy="${sz(bz)}" r="5.5" fill="#fff" stroke="${color}" stroke-width="2" class="fp-handle" data-handle="pipe" data-id="${esc(ac.id)}" data-idx="${bi}" style="cursor:move"/>`;
          });
        }
      }
      if (opts.showOutdoor) {
        inner += renderOutdoorUnit(ox, oz, color, ['室外機'], isSel, ac.id);
      }
      if (inner) piping = `<g class="fp-piping">${inner}</g>`;
    }

    return { clipDef, jet, unit, piping };
  }

  /* ------------------------------------------------------------------------
     コンセント・電気記号描画（図面一式 P.6〜P.9 準拠）
     ------------------------------------------------------------------------ */
  function getLanBoxText(o) {
    const lbl = o.label || '';
    if (lbl.includes('LAN親') || lbl.includes('親')) return 'LAN親';
    if (lbl.includes('LAN子') || lbl.includes('子')) return 'LAN子';
    return 'LAN';
  }

  function renderRcSymbol(o, col, wallDir, isGhost) {
    const lbl = o.label || '';
    const fill = isGhost ? 'none' : '#ffffff';
    const dash = isGhost ? ' stroke-dasharray="2.5 2"' : '';
    const isVert = wallDir === 'e' || wallDir === 'w';
    const rot = isVert ? ' transform="rotate(-90)"' : '';

    // 1F IFU / JEMA（P.7 準拠）
    if (lbl.includes('IFU')) {
      return `<g${rot}>` +
        `<rect x="-12" y="-6" width="24" height="12" fill="${fill}" stroke="${col}" stroke-width="1.15"${dash}/>` +
        (isGhost ? '' : `<text x="0" y="0.4" font-size="7.2" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">IFU</text>` +
          `<text x="0" y="11" font-size="6.2" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central" class="fp-lbl">JEMA</text>`) +
        `</g>`;
    }
    // 2F IP親・床暖（P.8 準拠：縦2段の赤枠ボックス。給湯併記時は3枠）
    if (lbl.includes('IP親')) {
      if (lbl.includes('給湯')) {
        return `<g${rot}>` +
          `<rect x="-22" y="-13" width="20" height="11" fill="${fill}" stroke="${col}" stroke-width="1.05"${dash}/>` +
          `<rect x="-22" y="0" width="22" height="11" fill="${fill}" stroke="${col}" stroke-width="1.05"${dash}/>` +
          `<rect x="1" y="0" width="20" height="11" fill="${fill}" stroke="${col}" stroke-width="1.05"${dash}/>` +
          (isGhost ? '' :
            `<text x="-12" y="-7.2" font-size="6.8" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">床暖</text>` +
            `<text x="-11" y="5.8" font-size="6.8" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">IP親</text>` +
            `<text x="11" y="5.8" font-size="6.8" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">給湯</text>`) +
          `</g>`;
      }
      return `<g${rot}>` +
        `<rect x="-12" y="-12" width="24" height="11" fill="${fill}" stroke="${col}" stroke-width="1.05"${dash}/>` +
        `<rect x="-12" y="0" width="24" height="11" fill="${fill}" stroke="${col}" stroke-width="1.05"${dash}/>` +
        (isGhost ? '' :
          `<text x="0" y="-6.2" font-size="6.8" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">床暖</text>` +
          `<text x="0" y="5.8" font-size="6.8" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">IP親</text>`) +
        `</g>`;
    }
    // 2F 浴室乾燥（ガス浴）
    if (lbl.includes('浴室') || lbl.includes('ガス浴')) {
      return `<g${rot}>` +
        `<rect x="-15" y="-6" width="30" height="12" fill="${fill}" stroke="${col}" stroke-width="1.1"${dash}/>` +
        (isGhost ? '' : `<text x="0" y="0.4" font-size="7" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">ガス浴</text>`) +
        `</g>`;
    }
    // 2F 給湯リモコン単体
    if (lbl.includes('給湯')) {
      return `<g${rot}>` +
        `<rect x="-12" y="-6" width="24" height="12" fill="${fill}" stroke="${col}" stroke-width="1.1"${dash}/>` +
        (isGhost ? '' : `<text x="0" y="0.4" font-size="7" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">給湯</text>`) +
        `</g>`;
    }
    const shortTxt = lbl.length > 0 && lbl.length <= 4 ? lbl : 'RC';
    const w = Math.max(22, shortTxt.length * 7.5 + 8);
    return `<g${rot}>` +
      `<rect x="${(-w / 2).toFixed(1)}" y="-6" width="${w.toFixed(1)}" height="12" fill="${fill}" stroke="${col}" stroke-width="1.1"${dash}/>` +
      (isGhost ? '' : `<text x="0" y="0.4" font-size="7" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">${esc(shortTxt)}</text>`) +
      `</g>`;
  }

  function renderOutlets(outlets, opts) {
    const STATUS = global.FPData.OUTLET_STATUS;
    const TYPES = global.FPData.OUTLET_TYPES;
    const isGhost = !!opts.isGhost;
    const showHeights = !!opts.showHeights;
    const selId = opts.selectedOutletId;

    // 壁面から室内側へ 8px 寄せて半円が壁内面にピタッと沿うようにする
    const inwardVec = { n: [0, 1], s: [0, -1], e: [-1, 0], w: [1, 0], free: [0, 0] };
    const wallRot = { n: 0, e: 90, s: 180, w: 270, free: 180 };

    const inwardPos = (o) => {
      const v = inwardVec[o.wallDir] || [0, 0];
      return [o.x + v[0] * 0.08, o.z + v[1] * 0.08];
    };

    // 変更・新設・撤去アイテムの通し番号とバッジ位置計算
    let seq = 1;
    const badges = [];
    const badgeMap = new Map();
    if (!isGhost) {
      for (const o of outlets) {
        if (o.status === 'keep') continue;
        const n = seq++;
        const [ix, iz] = inwardPos(o);
        const outOff = { n: [0, -0.26], s: [0, 0.26], e: [0.26, 0], w: [-0.26, 0], free: [0.24, -0.22] }[o.wallDir || 'n'] || [0, -0.26];
        const b = { id: o.id, n, ax: sx(ix), ay: sz(iz), bx: sx(o.x + outOff[0]), by: sz(o.z + outOff[1]), o };
        badges.push(b);
        badgeMap.set(o.id, b);
      }
      for (let iter = 0; iter < 8; iter++) {
        for (let i = 0; i < badges.length; i++) {
          for (let j = i + 1; j < badges.length; j++) {
            const a = badges[i], b = badges[j];
            const dx = b.bx - a.bx, dy = b.by - a.by;
            const dist = Math.hypot(dx, dy);
            const minD = 19;
            if (dist < minD) {
              const push = (minD - dist) / 2 + 0.5;
              const ux = dist > 0.1 ? dx / dist : 1;
              const uy = dist > 0.1 ? dy / dist : 0;
              a.bx -= ux * push; a.by -= uy * push;
              b.bx += ux * push; b.by += uy * push;
            }
          }
        }
      }
    }

    // 添字（E / 専 / WP）の読みやすい位置（壁外にはみ出さず室内/右側へ）
    const suffixOffset = (wallDir) => {
      if (wallDir === 'e') return { dx: -9, dy: 0.5, anchor: 'end' };
      if (wallDir === 'w') return { dx: 9, dy: 0.5, anchor: 'start' };
      return { dx: 8.5, dy: 0.5, anchor: 'start' };
    };

    let svg = '<g class="fp-outlets">';
    for (const o of outlets) {
      const info = TYPES[o.kind] || TYPES.o;
      const stInfo = STATUS[o.status] || STATUS.keep;
      const col = isGhost ? '#94a3b8' : stInfo.color;
      const [ix, iz] = inwardPos(o);
      const cx = sx(ix);
      const cz = sz(iz);
      const wd = o.wallDir || 'n';
      const rot = wallRot[wd] !== undefined ? wallRot[wd] : 0;
      const vIn = inwardVec[wd] || [0, 1];
      const isSel = !isGhost && selId === o.id;
      const isRem = o.status === 'remove';

      let shape = '';
      switch (info.shape) {
        case 'square': {
          // LAN（P.6/P.7/P.8/P.9 準拠：赤枠矩形 [LAN] / [LAN親] / [LAN子]）
          const txt = getLanBoxText(o);
          const bw = txt.length >= 4 ? 30 : 23;
          const isVert = wd === 'e' || wd === 'w';
          const fill = isGhost ? 'none' : '#ffffff';
          const dash = isGhost ? ' stroke-dasharray="2.5 2"' : '';
          shape = `<g transform="translate(${cx},${cz})${isVert ? ' rotate(-90)' : ''}">` +
            `<rect x="${(-bw / 2).toFixed(1)}" y="-6" width="${bw}" height="12" fill="${fill}" stroke="${col}" stroke-width="1.15"${dash}/>` +
            (isGhost ? '' : `<text x="0" y="0.4" font-size="7.2" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">${esc(txt)}</text>`) +
            `</g>`;
          break;
        }
        case 'diamond': {
          // TV端子＋2口/4口（P.7/P.8/P.9 準拠：半塗りコンセント＋室内側に [TV] 枠）
          const isVert = wd === 'e' || wd === 'w';
          const tx = cx + vIn[0] * 13.5;
          const tz = cz + vIn[1] * 13.5;
          const fill = isGhost ? 'none' : '#ffffff';
          const dash = isGhost ? ' stroke-dasharray="2.5 2"' : '';
          const is4 = !isGhost && (o.label || '').includes('4口');
          const so4 = suffixOffset(wd);
          shape = `<g transform="translate(${cx},${cz}) rotate(${rot})">${outletHalfCircle(col, 5.8, isGhost)}</g>` +
            (is4 ? `<text x="${(cx + so4.dx).toFixed(1)}" y="${(cz + so4.dy).toFixed(1)}" font-size="8.2" font-weight="700" fill="${col}" text-anchor="${so4.anchor}" dominant-baseline="central" class="fp-lbl">4</text>` : '') +
            `<g transform="translate(${tx.toFixed(1)},${tz.toFixed(1)})${isVert ? ' rotate(-90)' : ''}">` +
            `<rect x="-10.5" y="-5.5" width="21" height="11" fill="${fill}" stroke="${col}" stroke-width="1.1"${dash}/>` +
            (isGhost ? '' : `<text x="0" y="0.4" font-size="7.5" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">TV</text>`) +
            `</g>`;
          break;
        }
        case 'special': {
          // 専用配線コンセント（P.6 準拠：半塗りコンセント＋「専」）
          const so = suffixOffset(wd);
          shape = `<g transform="translate(${cx},${cz}) rotate(${rot})">${outletHalfCircle(col, 6.2, isGhost)}</g>` +
            (isGhost ? '' : `<text x="${(cx + so.dx).toFixed(1)}" y="${(cz + so.dy).toFixed(1)}" font-size="8.2" font-weight="700" fill="${col}" text-anchor="${so.anchor}" dominant-baseline="central" class="fp-lbl">専</text>`);
          break;
        }
        case 'earth': {
          // アース付コンセント（P.6 準拠：半塗りコンセント＋「E」）
          const so = suffixOffset(wd);
          shape = `<g transform="translate(${cx},${cz}) rotate(${rot})">${outletHalfCircle(col, 6.2, isGhost)}</g>` +
            (isGhost ? '' : `<text x="${(cx + so.dx).toFixed(1)}" y="${(cz + so.dy).toFixed(1)}" font-size="8.6" font-weight="700" fill="${col}" text-anchor="${so.anchor}" dominant-baseline="central" class="fp-lbl">E</text>`);
          break;
        }
        case 'double': {
          // 4口コンセント（2口×2 連用：壁沿いに2つ並べた半塗りコンセント）
          const isVert = wd === 'e' || wd === 'w';
          const ox = isVert ? 0 : 6;
          const oz = isVert ? 6 : 0;
          shape = `<g transform="translate(${(cx - ox).toFixed(1)},${(cz - oz).toFixed(1)}) rotate(${rot})">${outletHalfCircle(col, 5.2, isGhost)}</g>` +
            `<g transform="translate(${(cx + ox).toFixed(1)},${(cz + oz).toFixed(1)}) rotate(${rot})">${outletHalfCircle(col, 5.2, isGhost)}</g>`;
          break;
        }
        case 'wp': {
          // 防水コンセント（P.6/P.7 準拠：半塗りコンセント＋「WP」）
          const so = suffixOffset(wd);
          shape = `<g transform="translate(${cx},${cz}) rotate(${rot})">${outletHalfCircle(col, 6.0, isGhost)}</g>` +
            (isGhost ? '' : `<text x="${(cx + so.dx).toFixed(1)}" y="${(cz + so.dy).toFixed(1)}" font-size="7.6" font-weight="700" fill="${col}" text-anchor="${so.anchor}" dominant-baseline="central" class="fp-lbl">WP</text>`);
          break;
        }
        case 'floor': {
          // 床アップコンセント（角枠内に半塗りコンセント）
          const fill = isGhost ? 'none' : '#ffffff';
          const dash = isGhost ? ' stroke-dasharray="2.5 2"' : '';
          shape = `<rect x="${cx - 7.5}" y="${cz - 7.5}" width="15" height="15" fill="${fill}" stroke="${col}" stroke-width="1.2"${dash}/>` +
            `<g transform="translate(${cx},${cz}) rotate(180)">${outletHalfCircle(col, 4.8, isGhost)}</g>`;
          break;
        }
        case 'switch': {
          // スイッチ（P.7/P.8/P.9 準拠：黒または記号色の塗りつぶし小丸 ●）
          shape = `<circle cx="${cx}" cy="${cz}" r="4.2" fill="${isGhost ? 'none' : col}" stroke="${isGhost ? col : '#ffffff'}" stroke-width="1"/>`;
          break;
        }
        case 'remote': {
          // リモコン / インターホン（P.6/P.7/P.8 準拠：赤枠矩形）
          shape = `<g transform="translate(${cx},${cz})">${renderRcSymbol(o, col, wd, isGhost)}</g>`;
          break;
        }
        case 'pipe': {
          // 空配管 φ36（P.6 [16親]/[16子] 準拠の枠表記）
          const fill = isGhost ? 'none' : '#ffffff';
          const dash = isGhost ? ' stroke-dasharray="2.5 2"' : '';
          shape = `<g transform="translate(${cx},${cz})">` +
            `<rect x="-11" y="-5.5" width="22" height="11" fill="${fill}" stroke="${col}" stroke-width="1.15"${dash}/>` +
            (isGhost ? '' : `<text x="0" y="0.4" font-size="7" font-weight="700" fill="${col}" text-anchor="middle" dominant-baseline="central">φ36</text>`) +
            `</g>`;
          break;
        }
        case 'gas': {
          // ガスBOX（P.6/P.8 準拠）
          shape = `<g transform="translate(${cx},${cz})">${gasBoxSymbol(col, isGhost)}</g>`;
          break;
        }
        default: {
          // 2口コンセント（P.6 準拠：半塗り円＋2点）
          shape = `<g transform="translate(${cx},${cz}) rotate(${rot})">${outletHalfCircle(col, 6.2, isGhost)}</g>`;
          break;
        }
      }

      // 撤去マーク（×線）
      let remMark = '';
      if (isRem && !isGhost) {
        remMark = `<line x1="${cx - 8}" y1="${cz - 8}" x2="${cx + 8}" y2="${cz + 8}" stroke="#dc2626" stroke-width="2"/>` +
          `<line x1="${cx + 8}" y1="${cz - 8}" x2="${cx - 8}" y2="${cz + 8}" stroke="#dc2626" stroke-width="2"/>`;
      }

      // 選択ハイライト
      const selRing = isSel
        ? `<circle cx="${cx}" cy="${cz}" r="12" fill="none" stroke="#1d4ed8" stroke-width="1.8" stroke-dasharray="3 2"/>`
        : '';

      // 変更・新設・撤去の通し番号バッジ
      let badgeEl = '';
      const b = badgeMap.get(o.id);
      if (b) {
        badgeEl = `<line x1="${cx}" y1="${cz}" x2="${b.bx.toFixed(1)}" y2="${b.by.toFixed(1)}" stroke="${col}" stroke-width="1" pointer-events="none"/>` +
          `<circle cx="${b.bx.toFixed(1)}" cy="${b.by.toFixed(1)}" r="7.8" fill="${col}" stroke="#fff" stroke-width="1.2"/>` +
          `<text x="${b.bx.toFixed(1)}" y="${b.by.toFixed(1)}" font-size="8.8" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="central" pointer-events="none">${b.n}</text>`;
      }

      // 高さ表記（H=900 等）
      let hEl = '';
      if (!isGhost && showHeights && o.height > 0 && o.status !== 'remove') {
        const hasSuffix = info.shape === 'earth' || info.shape === 'special' || info.shape === 'wp';
        const extra = info.shape === 'diamond' ? 24 : (hasSuffix && (wd === 'e' || wd === 'w') ? 22 : 14);
        const hx = wd === 'e' ? cx - extra - 4 : (wd === 'w' ? cx + extra + 4 : cx);
        const hy = wd === 's' ? cz - extra : (wd === 'n' ? cz + extra : cz + 11);
        const ha = wd === 'e' ? 'end' : (wd === 'w' ? 'start' : 'middle');
        hEl = `<text x="${hx.toFixed(1)}" y="${hy.toFixed(1)}" font-size="7" font-family="IBM Plex Mono, monospace" font-weight="600" fill="${o.status === 'keep' ? '#64748b' : col}" text-anchor="${ha}" dominant-baseline="central" class="fp-lbl" pointer-events="none">H${o.height}</text>`;
      }

      const attr = isGhost
        ? 'pointer-events="none" opacity="0.35"'
        : `data-type="outlet" data-id="${esc(o.id)}" class="fp-item fp-outlet${isSel ? ' is-sel' : ''}${isRem ? ' is-rem' : ''}"`;
      svg += `<g ${attr}>${selRing}${badgeEl}${shape}${remMark}${hEl}</g>`;
    }
    svg += '</g>';
    return svg;
  }

  /* ------------------------------------------------------------------------
     単一フロアの SVG コンテンツ生成（<g> 内部 + defs）
     ------------------------------------------------------------------------ */
  function renderFloorInner(fid, floorState, options) {
    options = options || {};
    const Data = global.FPData;
    const def = Data.FLOOR_DEFS[fid];
    const W = Data.BUILDING.width;
    const H = Data.BUILDING.depth;
    const layers = Object.assign({
      grid: true, dims: true, equipment: true, furniture: true,
      aircon: true, airflow: false, outdoor: true, pipes: false,
      outlets: true, heights: false, ghost: false,
    }, options.layers || {});
    const furnOpacity = options.furnOpacity !== undefined ? options.furnOpacity : 1;
    const sel = options.selection || null;
    const checks = options.checks || Data.runDesignChecks(fid, floorState);
    const ghostState = options.ghostState || null;
    const prefix = options.prefix || fid;

    const acParts = layers.aircon
      ? floorState.aircons.map((ac, i) => buildAirconParts(ac, def, fid, i, {
          prefix,
          isWarn: checks.pillowHitAcIds.has(ac.id),
          isSelected: sel && sel.type === 'ac' && sel.id === ac.id,
          showAirflow: !!layers.airflow,
          showOutdoor: layers.outdoor !== false,
          showPipes: !!layers.pipes,
          isGhost: false,
        }))
      : [];

    const ghostAcParts = (layers.ghost && ghostState && layers.aircon)
      ? ghostState.aircons.map((ac, i) => buildAirconParts(ac, def, fid, i, {
          prefix: prefix + 'g', isWarn: false, isSelected: false,
          showAirflow: false, showOutdoor: false, showPipes: false, isGhost: true,
        }))
      : [];

    const defs = `
      <pattern id="fp-hatch-${prefix}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="8" height="8" fill="${ROOM_FILL.out}"/>
        <line x1="0" y1="0" x2="0" y2="8" stroke="#dedcd4" stroke-width="1.5"/>
      </pattern>
      <pattern id="fp-panel-hatch-${prefix}" width="3.5" height="3.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="3.5" height="3.5" fill="#ffffff"/>
        <line x1="0" y1="0" x2="0" y2="3.5" stroke="#dc2626" stroke-width="1"/>
      </pattern>
      <marker id="fp-arr-${prefix}-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill="#2563eb"/></marker>
      <marker id="fp-arr-${prefix}-r" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill="#dc2626"/></marker>
      <marker id="fp-thin-${prefix}-r" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 1 L7 4 L0 7" fill="none" stroke="#dc2626" stroke-width="1.3"/></marker>
      <marker id="fp-thin-${prefix}-b" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 1 L7 4 L0 7" fill="none" stroke="#2563eb" stroke-width="1.3"/></marker>
      <marker id="fp-thin-${prefix}-gr" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 1 L7 4 L0 7" fill="none" stroke="#16a34a" stroke-width="1.3"/></marker>
      <marker id="fp-thin-${prefix}-g" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 1 L7 4 L0 7" fill="none" stroke="#475569" stroke-width="1.3"/></marker>
      ${acParts.map(a => a.clipDef).join('')}
    `;

    let body = '';

    // 1. グリッド（910mm 尺モジュール or 1m）
    if (layers.grid) {
      body += '<g class="fp-grid" pointer-events="none">';
      const step = options.gridMode === '1m' ? 1.0 : 0.91;
      for (let x = 0; x <= W + 0.01; x += step) {
        body += `<line x1="${sx(x)}" y1="${sz(0) - 8}" x2="${sx(x)}" y2="${sz(H) + 8}" stroke="#ece9e1" stroke-width="0.8"/>`;
      }
      for (let z = 0; z <= H + 0.01; z += step) {
        body += `<line x1="${sx(0) - 8}" y1="${sz(z)}" x2="${sx(W) + 8}" y2="${sz(z)}" stroke="#ece9e1" stroke-width="0.8"/>`;
      }
      body += '</g>';
    }

    // 2. 外周寸法線
    if (layers.dims) {
      body += renderDimensions(def);
    }

    // 3. 部屋ポリゴン
    body += '<g class="fp-rooms">';
    for (const r of def.rooms) {
      const fill = r.kind === 'out' ? `url(#fp-hatch-${prefix})` : (ROOM_FILL[r.kind] || '#ffffff');
      const sw = r.kind === 'focus' ? 2.4 : 1.5;
      body += `<polygon points="${polyPts(r.poly)}" fill="${fill}" stroke="#374151" stroke-width="${sw}" stroke-linejoin="miter"/>`;
    }
    // 玄関土間タイル表現
    for (const dm of def.doma || []) {
      body += rectEl(dm, 'fill="#f1efe9" stroke="#8b8579" stroke-width="1" stroke-dasharray="3 2" pointer-events="none"');
    }
    // 階段踏板
    for (const r of def.rooms.filter(rm => rm.steps)) {
      const xs = r.poly.map(p => p[0]), zs = r.poly.map(p => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      for (let x = x0 + 0.24; x < x1 - 0.05; x += 0.24) {
        body += `<line x1="${sx(x)}" y1="${sz(z0)}" x2="${sx(x)}" y2="${sz(z1)}" stroke="#cbd5e1" stroke-width="0.9" pointer-events="none"/>`;
      }
      const my = (z0 + z1) / 2;
      body += `<line x1="${sx(x1 - 0.35)}" y1="${sz(my)}" x2="${sx(x0 + 0.35)}" y2="${sz(my)}" stroke="#64748b" stroke-width="1" pointer-events="none"/>`;
    }
    // 外壁太線
    body += `<rect x="${sx(0)}" y="${sz(0)}" width="${(W * SCALE).toFixed(1)}" height="${(H * SCALE).toFixed(1)}" fill="none" stroke="#1f2937" stroke-width="3.6" pointer-events="none"/>`;
    body += '</g>';

    // 4. 開口・窓・ドア軌跡・折れ戸クリアランス・トップライト・固定設備
    body += '<g class="fp-arch" pointer-events="none">';
    for (const g of def.gaps || []) {
      body += `<line x1="${sx(g.a[0])}" y1="${sz(g.a[1])}" x2="${sx(g.b[0])}" y2="${sz(g.b[1])}" stroke="#ffffff" stroke-width="${g.dash ? 3.2 : 5.4}"${g.dash ? ' stroke-dasharray="5 4"' : ''}/>`;
    }
    for (const w of def.windows || []) {
      // 建築平面図の窓記号（白抜き枠＋サッシ2重線）
      const x1 = sx(w.a[0]), y1 = sz(w.a[1]), x2 = sx(w.b[0]), y2 = sz(w.b[1]);
      body += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ffffff" stroke-width="5.6"/>`;
      body += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#374151" stroke-width="3.6"/>`;
      body += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ffffff" stroke-width="2.0"/>`;
      body += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#475569" stroke-width="0.7"/>`;
      if (layers.dims && w.code) {
        const mx = (w.a[0] + w.b[0]) / 2, mz = (w.a[1] + w.b[1]) / 2;
        const off = { n: [0, -0.18], s: [0, 0.18], e: [0.18, 0], w: [-0.18, 0] }[w.side] || [0, -0.18];
        body += textEl(mx + off[0], mz + off[1], w.code, {
          size: 7.5, color: '#334155', weight: 600,
          anchor: w.side === 'e' ? 'start' : w.side === 'w' ? 'end' : 'middle',
        });
      }
    }
    for (const dr of def.doors || []) body += doorArc(dr);
    for (const cl of def.clearances || []) {
      body += rectEl(cl.r, 'fill="rgba(148,163,184,0.06)" stroke="#94a3b8" stroke-width="0.9" stroke-dasharray="3 3"');
    }
    if (def.skylight) {
      const [x0, z0, x1, z1] = def.skylight.r;
      body += rectEl(def.skylight.r, 'fill="rgba(148,163,184,0.08)" stroke="#64748b" stroke-width="1" stroke-dasharray="4 3"');
      body += textEl((x0 + x1) / 2, z1 + 0.14, def.skylight.label, { size: 7.5, color: '#475569' });
    }
    for (const fx of def.fixed || []) body += renderFixedItem(fx);
    body += '</g>';

    // 5. 設備・床暖・換気・感知器
    if (layers.equipment) {
      body += renderEquipment(def, prefix);
    }

    // 6. 部屋名ラベル（家具の下に配置）
    body += '<g class="fp-room-labels" pointer-events="none">';
    for (const r of def.rooms) {
      const mainSize = r.kind === 'focus' ? 13 : 10;
      const col = r.kind === 'focus' ? '#1e293b' : '#64748b';
      body += textEl(r.lp[0], r.lp[1], r.label, { size: mainSize, weight: r.kind === 'focus' ? 700 : 500, color: col, vert: r.vert });
      if (r.sub && !r.vert) {
        body += textEl(r.lp[0], r.lp[1] + 0.18, r.sub, { size: 9.5, weight: 500, color: '#64748b' });
      }
    }
    body += '</g>';

    // 7. 現状図面ゴースト比較（任意ON）
    if (layers.ghost && ghostState) {
      body += '<g class="fp-ghost">';
      if (layers.furniture) {
        for (const f of ghostState.furniture) body += renderFurnitureItem(f, false, true, 0.35);
      }
      for (const a of ghostAcParts) body += a.unit;
      if (layers.outlets) body += renderOutlets(ghostState.outlets, { isGhost: true });
      body += '</g>';
    }

    // 8. 家具レイヤー（ラグを最背面に、その他を上に。furnOpacity で極薄表示可能）
    if (layers.furniture) {
      const sortedFurn = [...floorState.furniture].sort((a, b) => {
        if (a.type === 'rug' && b.type !== 'rug') return -1;
        if (a.type !== 'rug' && b.type === 'rug') return 1;
        return 0;
      });
      body += '<g class="fp-furn-layer">';
      for (const f of sortedFurn) {
        const isSel = sel && sel.type === 'furniture' && sel.id === f.id;
        body += renderFurnitureItem(f, isSel, false, furnOpacity);
      }
      body += '</g>';
    }

    // 9. エアコン（任意気流・配管・室外機・室内機本体）
    if (layers.aircon) {
      if (layers.airflow) {
        body += '<g class="fp-ac-jets">' + acParts.map(a => a.jet).join('') + '</g>';
      }
      body += '<g class="fp-ac-pipes">' + acParts.map(a => a.piping).join('') + '</g>';
      // 1階表示時は他階（2F/3F）の地上室外機を P.7 同様に表示
      if (fid === 'f1' && layers.outdoor !== false && options.otherOutdoors && options.otherOutdoors.length) {
        body += '<g class="fp-other-outdoors" pointer-events="none">';
        for (const ref of options.otherOutdoors) {
          const [ox, oz] = ref.pos;
          const refCol = (Data.OUTLET_STATUS[ref.status] && Data.OUTLET_STATUS[ref.status].color) || '#dc2626';
          body += renderOutdoorUnit(ox, oz, refCol, [ref.label, '室外機'], false, null);
        }
        body += '</g>';
      }
      body += '<g class="fp-ac-units">' + acParts.map(a => a.unit).join('') + '</g>';
    }

    // 10. コンセント・電気記号
    if (layers.outlets) {
      body += renderOutlets(floorState.outlets, {
        isGhost: false,
        showHeights: layers.heights,
        selectedOutletId: sel && sel.type === 'outlet' ? sel.id : null,
      });
    }

    // 11. スナップガイド・ドラッグ中距離コールアウト・ものさし計測線
    if (options.snapGuides && options.snapGuides.length) {
      body += '<g class="fp-guides" pointer-events="none">';
      for (const g of options.snapGuides) {
        body += `<line x1="${sx(g[0])}" y1="${sz(g[1])}" x2="${sx(g[2])}" y2="${sz(g[3])}" stroke="#06b6d4" stroke-width="1.2" stroke-dasharray="4 3"/>`;
      }
      body += '</g>';
    }
    if (options.dragToast) {
      const dt = options.dragToast;
      const tx = sx(dt.x), ty = sz(dt.z) - 24;
      const tw = Math.max(110, dt.text.length * 7.8 + 18);
      body += `<g pointer-events="none">` +
        `<rect x="${(tx - tw / 2).toFixed(1)}" y="${(ty - 11).toFixed(1)}" width="${tw.toFixed(1)}" height="22" rx="11" fill="#0f172a" opacity="0.9"/>` +
        `<text x="${tx}" y="${ty}" font-size="10" font-weight="600" fill="#fff" text-anchor="middle" dominant-baseline="central">${esc(dt.text)}</text>` +
        `</g>`;
    }
    if (options.measure && options.measure.a && options.measure.b) {
      const { a, b } = options.measure;
      const dx = Math.abs(b[0] - a[0]) * 1000;
      const dz = Math.abs(b[1] - a[1]) * 1000;
      const dist = Math.hypot(dx, dz);
      const mx = (sx(a[0]) + sx(b[0])) / 2;
      const mz = (sz(a[1]) + sz(b[1])) / 2;
      const label = `${Math.round(dist).toLocaleString()} mm` + (dx > 5 && dz > 5 ? ` (X:${Math.round(dx)} / Y:${Math.round(dz)})` : '');
      const tw = label.length * 6.8 + 20;
      body += `<g class="fp-measure" pointer-events="none">` +
        `<line x1="${sx(a[0])}" y1="${sz(a[1])}" x2="${sx(b[0])}" y2="${sz(b[1])}" stroke="#e11d48" stroke-width="2" stroke-dasharray="5 3"/>` +
        `<circle cx="${sx(a[0])}" cy="${sz(a[1])}" r="4.5" fill="#e11d48" stroke="#fff" stroke-width="1.5"/>` +
        `<circle cx="${sx(b[0])}" cy="${sz(b[1])}" r="4.5" fill="#e11d48" stroke="#fff" stroke-width="1.5"/>` +
        `<rect x="${(mx - tw / 2).toFixed(1)}" y="${(mz - 26).toFixed(1)}" width="${tw.toFixed(1)}" height="20" rx="10" fill="#be123c"/>` +
        `<text x="${mx}" y="${mz - 16}" font-size="10" font-family="IBM Plex Mono, monospace" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="central">${esc(label)}</text>` +
        `</g>`;
    }

    // 12. 方位記号・スケールバー・隣地離れ注記
    body += `<g class="fp-chrome" pointer-events="none">`;
    body += `<g transform="translate(${ML - 56}, ${MT - 42})">` +
      `<circle cx="0" cy="0" r="14" fill="#fff" stroke="#cbd5e1" stroke-width="1"/>` +
      `<path d="M0 -10 L5 5 L0 2 L-5 5 Z" fill="#1e293b"/>` +
      `<text x="0" y="-19" font-size="10" font-weight="700" text-anchor="middle" fill="#1e293b">N</text></g>`;
    body += `<g transform="translate(${ML}, ${sz(H) + 64})">` +
      `<line x1="0" y1="0" x2="${SCALE}" y2="0" stroke="#334155" stroke-width="2"/>` +
      `<line x1="0" y1="-4" x2="0" y2="4" stroke="#334155" stroke-width="1.8"/>` +
      `<line x1="${SCALE}" y1="-4" x2="${SCALE}" y2="4" stroke="#334155" stroke-width="1.8"/>` +
      `<text x="${SCALE + 8}" y="0" font-size="10" font-family="IBM Plex Mono, monospace" dominant-baseline="central" fill="#334155">1,000 mm (1m)</text></g>`;
    if (def.siteClearance && layers.dims) {
      body += `<text x="${sx(1.7)}" y="${MT - 74}" font-size="8" fill="#64748b" text-anchor="middle">${esc(def.siteClearance.north)}</text>`;
      body += `<text x="${sx(W) + 82}" y="${sz(0.85)}" font-size="8" fill="#64748b" text-anchor="middle" transform="rotate(90,${sx(W) + 82},${sz(0.85)})">${esc(def.siteClearance.east)}</text>`;
    }
    body += '</g>';

    return { defs, body };
  }

  /* ------------------------------------------------------------------------
     単一フロア完全 SVG 文字列
     ------------------------------------------------------------------------ */
  function renderFloorSVG(fid, floorState, options) {
    const vb = (options && options.viewBox) || getBaseViewBox();
    const { defs, body } = renderFloorInner(fid, floorState, options);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" font-family="'Zen Kaku Gothic New','Hiragino Sans','Yu Gothic UI','Meiryo',sans-serif">` +
      `<defs><style>.fp-lbl{paint-order:stroke;stroke:#ffffff;stroke-width:3px;stroke-linejoin:round}</style>${defs}</defs>` +
      body + `</svg>`;
  }

  /* ------------------------------------------------------------------------
     全3階まとめ書き出し用 SVG（PNG/SVG出力・印刷用）
     ------------------------------------------------------------------------ */
  function renderAllFloorsSVG(planData, options) {
    options = options || {};
    const Data = global.FPData;
    const base = getBaseViewBox();
    const padX = 24;
    const headH = 54;
    const floorTitleH = 26;
    const gapY = 24;
    const legH = 44;
    const totalW = base.w + padX * 2;
    const floorIds = options.floorIds || ['f1', 'f2', 'f3'];
    const totalH = headH + floorIds.length * (floorTitleH + base.h + gapY) + legH + 16;

    let allDefs = '<style>.fp-lbl{paint-order:stroke;stroke:#ffffff;stroke-width:3px;stroke-linejoin:round}</style>';
    let body = `<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="#ffffff"/>`;

    const title = options.title || `${Data.BUILDING.planName} — 家具・エアコン・コンセント配置図`;
    const sub = options.subtitle || `${Data.BUILDING.spec} ／ 出力日時: ${new Date().toLocaleString('ja-JP')}`;
    body += `<text x="${padX}" y="24" font-size="17" font-weight="700" fill="#0f172a">${esc(title)}</text>`;
    body += `<text x="${padX}" y="42" font-size="11" fill="#64748b">${esc(sub)}</text>`;
    body += `<line x1="${padX}" y1="${headH - 2}" x2="${totalW - padX}" y2="${headH - 2}" stroke="#cbd5e1" stroke-width="1.2"/>`;

    function collectOtherOutdoors(planData) {
      const refs = [];
      for (const oid of ['f2', 'f3']) {
        const oDef = Data.FLOOR_DEFS[oid];
        const oFs = planData[oid];
        if (!oFs) continue;
        for (const ac of oFs.aircons || []) {
          if (!ac.outdoor) continue;
          const rm = oDef.rooms.find(r => r.id === ac.roomId);
          refs.push({ pos: ac.outdoor, label: `${oDef.name}${rm ? rm.label : ''}`, status: ac.status });
        }
      }
      return refs;
    }

    const f1OtherOutdoors = collectOtherOutdoors(planData);
    let curY = headH + 12;
    for (const fid of floorIds) {
      const def = Data.FLOOR_DEFS[fid];
      const fs = planData[fid];
      const inner = renderFloorInner(fid, fs, {
        layers: options.layers,
        furnOpacity: options.furnOpacity,
        gridMode: options.gridMode,
        ghostState: options.ghostPlan ? options.ghostPlan[fid] : null,
        otherOutdoors: fid === 'f1' ? f1OtherOutdoors : null,
        prefix: 'exp_' + fid,
      });
      allDefs += inner.defs;
      body += `<text x="${padX}" y="${curY + 15}" font-size="14" font-weight="700" fill="#1e293b">${esc(def.title)}</text>`;
      curY += floorTitleH;
      body += `<rect x="${padX}" y="${curY}" width="${base.w}" height="${base.h}" rx="6" fill="#ffffff" stroke="#e2e8f0" stroke-width="1"/>`;
      body += `<g transform="translate(${padX},${curY})">${inner.body}</g>`;
      curY += base.h + gapY;
    }

    // 凡例バー（図面一式 P.6 記号準拠）
    const ly = curY + 8;
    body += `<g transform="translate(${padX},${ly})" font-size="10.5" fill="#334155">` +
      `<circle cx="8" cy="10" r="5.5" fill="#dc2626"/><text x="19" y="14">図面どおり</text>` +
      `<circle cx="96" cy="10" r="5.5" fill="#2563eb"/><text x="107" y="14">移設・高さ変更</text>` +
      `<circle cx="206" cy="10" r="5.5" fill="#16a34a"/><text x="217" y="14">新設</text>` +
      `<circle cx="262" cy="10" r="5.5" fill="#64748b"/><text x="273" y="14">撤去</text>` +
      `<g transform="translate(324,10) rotate(180)">${outletHalfCircle('#dc2626', 5.5, false)}</g><text x="335" y="14">2口（E:アース / 専:専用）</text>` +
      `<rect x="492" y="4" width="22" height="12" fill="#fff" stroke="#dc2626" stroke-width="1.1"/><text x="503" y="13.5" font-size="7.5" font-weight="700" fill="#dc2626" text-anchor="middle">TV</text><text x="520" y="14">TV配線</text>` +
      `<rect x="572" y="4" width="26" height="12" fill="#fff" stroke="#dc2626" stroke-width="1.1"/><text x="585" y="13.5" font-size="7.5" font-weight="700" fill="#dc2626" text-anchor="middle">LAN</text><text x="604" y="14">LAN(CAT6A)</text>` +
      `<rect x="688" y="3" width="38" height="14" fill="#fff" stroke="#dc2626" stroke-width="1.1"/><text x="707" y="13" font-size="7.5" font-weight="700" fill="#dc2626" text-anchor="middle">持込RC</text><text x="732" y="14">エアコン（RC:標準 / 持込RC:施主持込）</text>` +
      `</g>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}" font-family="'Zen Kaku Gothic New','Hiragino Sans','Yu Gothic UI','Meiryo',sans-serif">` +
      `<defs>${allDefs}</defs>${body}</svg>`;
  }

  global.FPRender = {
    SCALE, ML, MR, MT, MB,
    sx, sz,
    getBaseViewBox,
    svgToWorld,
    renderPaletteSymbol,
    renderFloorInner,
    renderFloorSVG,
    renderAllFloorsSVG,
  };
})(window);
