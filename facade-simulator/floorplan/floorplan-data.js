/* ==========================================================================
   2次元平面図エディタ — 建築データ・カタログ・プリセット
   基準図面: プランNo.5（2026.11.30 電気造作図面・10,010 × 4,400 mm）
   座標系: x = 西(0) → 東(10.01 m), z = 北(0) → 南(4.40 m)
   ========================================================================== */
(function (global) {
  'use strict';

  const BUILDING = {
    width: 10.01,   // m (10,010 mm)
    depth: 4.40,    // m (4,400 mm)
    ceilingH: 2.40, // m (2,400 mm)
    module: 0.91,   // m (910 mm 尺モジュール)
    planName: 'プランNo.5（2026.11.30 電気造作図面）',
    spec: '木造2×4 3階建・耐震等級3・天井高 2,400 mm',
  };

  /* ------------------------------------------------------------------------
     各階の建築平面データ（壁・部屋・開口・窓・建具・固定設備・床暖・換気）
     ------------------------------------------------------------------------ */
  const FLOOR_DEFS = {
    f1: {
      id: 'f1',
      name: '1階',
      shortName: '1F',
      title: '1階 平面・設備図（CH=2,400）',
      rooms: [
        {
          id: 'garage', kind: 'out', label: 'インナーガレージ', sub: '16.01㎡', lp: [1.65, 3.05],
          poly: [[0, 0], [1.82, 0], [1.82, 1.78], [3.64, 1.78], [3.64, 4.4], [0, 4.4]],
        },
        {
          id: 'porch', kind: 'out', label: '玄関ポーチ', lp: [2.73, 0.90],
          poly: [[1.82, 0], [3.64, 0], [3.64, 1.78], [1.82, 1.78]],
        },
        {
          id: 'h1', kind: 'hall', label: '玄関・ホール', lp: [4.32, 2.38],
          poly: [
            [3.64, 0], [5.005, 0], [5.005, 1.78], [7.28, 1.78],
            [7.28, 3.46], [6.40, 3.46], [6.40, 2.67], [5.46, 2.67],
            [5.46, 3.46], [4.55, 3.46], [4.55, 3.04], [3.64, 3.04],
          ],
        },
        {
          id: 'scl', kind: 'store', label: 'S.C.L', lp: [5.46, 0.90],
          poly: [[5.005, 0], [5.915, 0], [5.915, 1.78], [5.005, 1.78]],
        },
        {
          id: 's1', kind: 'store', label: '収納(小)', lp: [5.93, 3.07],
          poly: [[5.46, 2.67], [6.40, 2.67], [6.40, 3.46], [5.46, 3.46]],
        },
        {
          id: 'wc1', kind: 'wet', label: 'トイレ', lp: [4.10, 3.65],
          poly: [[3.64, 3.04], [4.55, 3.04], [4.55, 4.4], [3.64, 4.4]],
        },
        {
          id: 'st1', kind: 'stairs', label: '階段 UP', lp: [5.92, 3.94], steps: 'x', dir: 'up-west',
          poly: [[4.55, 3.46], [7.28, 3.46], [7.28, 4.4], [4.55, 4.4]],
        },
        {
          id: 'storeS', kind: 'focus', label: '収納(S)', lp: [6.60, 1.48],
          poly: [[5.915, 0], [7.28, 0], [7.28, 1.78], [5.915, 1.78]],
        },
        {
          id: 'r1', kind: 'focus', label: '洋室', sub: '7.25帖', lp: [8.64, 2.20],
          poly: [[7.28, 0], [10.01, 0], [10.01, 4.4], [7.28, 4.4]],
        },
      ],
      // 部屋同士で気流が抜けるペア（垂れ壁開口など）
      openPairs: [['r1', 'storeS']],
      doma: [[3.64, 0, 5.005, 1.78]],
      windows: [
        { a: [10.01, 1.84], b: [10.01, 3.42], code: '15011 型', shutter: true, side: 'e' },
      ],
      gaps: [
        { a: [0, 1.42], b: [0, 4.4], dash: true, label: 'ガレージ開口' },
        { a: [2.76, 0], b: [3.64, 0], dash: true },
        { a: [1.82, 1.78], b: [3.64, 1.78], dash: true },
        { a: [3.64, 0.68], b: [3.64, 1.63] },
        { a: [5.005, 0.51], b: [5.005, 1.32], dash: true },
        { a: [3.69, 3.04], b: [4.44, 3.04] },
        { a: [5.46, 2.67], b: [6.40, 2.67], dash: true },
        { a: [6.40, 3.46], b: [7.28, 3.46] },
        { a: [7.28, 1.90], b: [7.28, 2.65] },
        { a: [7.28, 0.96], b: [7.28, 1.76], dash: true },
      ],
      doors: [
        { c: [3.64, 0.68], from: [2.69, 0.68], to: [3.64, 1.63], room: 'porch', label: '玄関ドア' },
        { c: [3.69, 3.04], from: [3.69, 2.29], to: [4.44, 3.04], room: 'h1', label: 'トイレ扉' },
        { c: [7.28, 1.90], from: [6.53, 1.90], to: [7.28, 2.65], room: 'h1', label: '洋室扉' },
      ],
      clearances: [],
      fixed: [
        { r: [3.68, 0.03, 4.88, 0.41], label: '下駄箱 W1200' },
        { r: [5.04, 0.03, 5.88, 0.33], label: '棚4段' },
        { r: [5.04, 1.45, 5.88, 1.75], label: '棚4段' },
        { r: [4.62, 2.98, 5.37, 3.43], label: '洗面 W750', kind: 'vanity' },
        { r: [3.84, 3.74, 4.34, 4.35], label: '便器', kind: 'toilet', dir: 'n' },
      ],
      equipment: [
        { kind: 'vent', p: [10.01, 1.50], side: 'e', label: '全熱交換20(W) ①' },
        { kind: 'exhaust', p: [4.10, 4.40], side: 's', label: '局所換気(壁) H1900' },
        { kind: 'smoke', p: [7.95, 2.15], label: 'S' },
        { kind: 'smoke', p: [7.18, 3.70], label: 'S', sub: 'H2200' },
        { kind: 'hatch', r: [6.36, 0.44, 6.82, 0.90], label: '床下点検口' },
        { kind: 'waterheater', r: [5.95, -0.44, 7.15, -0.06], label: '暖ライフ200 / エコジョーズ' },
        { kind: 'meter', p: [0.22, -0.42], label: 'ガスM' },
        { kind: 'meter', p: [0.22, -0.22], label: '電気M' },
        { kind: 'faucet', p: [0.18, 4.58], label: '散水' },
        { kind: 'note', p: [6.60, 1.94], text: '垂れ壁 H2000' },
      ],
      dims: {
        top: [3.64, 1.365, 0.91, 1.365, 2.73],
        bottom: [1.82, 0.91, 0.91, 0.91, 2.73, 2.73],
        left: [1.365, 3.035],
        right: [1.82, 1.67, 0.91],
      },
      siteClearance: { north: '隣地約590', east: '隣地約605', south: '隣地約450', west: '道路側（約1.7m）' },
    },

    f2: {
      id: 'f2',
      name: '2階',
      shortName: '2F',
      title: '2階 平面・設備図（CH=2,400）',
      rooms: [
        {
          id: 'ldk', kind: 'focus', label: 'LDK', sub: '16.26帖', lp: [5.68, 2.98],
          poly: [
            [0, 0], [6.39, 0], [6.39, 0.5], [7.28, 0.5], [7.28, 3.49],
            [3.64, 3.49], [3.64, 4.4], [1.82, 4.4], [1.82, 3.8], [0, 3.8],
          ],
        },
        {
          id: 'cl2', kind: 'store', label: '収納(大)', sub: '7尺', lp: [0.91, 4.10],
          poly: [[0, 3.8], [1.82, 3.8], [1.82, 4.4], [0, 4.4]],
        },
        {
          id: 'st2', kind: 'stairs', label: '階段 DN / UP', lp: [5.46, 3.95], steps: 'x', dir: 'both',
          poly: [[3.64, 3.49], [7.28, 3.49], [7.28, 4.4], [3.64, 4.4]],
        },
        {
          id: 'wc2', kind: 'wet', label: 'トイレ', lp: [7.74, 1.05],
          poly: [[7.28, 0], [8.19, 0], [8.19, 1.62], [7.28, 1.62]],
        },
        {
          id: 'hall2', kind: 'wet', label: '洗面', lp: [7.80, 3.20],
          poly: [[7.28, 1.62], [8.19, 1.62], [8.19, 2.62], [8.33, 2.62], [8.33, 4.4], [7.28, 4.4]],
        },
        {
          id: 'wash', kind: 'wet', label: '洗面所', sub: '脱衣', lp: [9.02, 3.25],
          poly: [[8.19, 1.82], [10.01, 1.82], [10.01, 4.4], [8.33, 4.4], [8.33, 2.62], [8.19, 2.62]],
        },
        {
          id: 'ub', kind: 'wet', label: '浴室 U.B', lp: [9.10, 1.25],
          poly: [[8.19, 0], [10.01, 0], [10.01, 1.82], [8.19, 1.82]],
        },
      ],
      openPairs: [],
      windows: [
        { a: [0, 1.44], b: [0, 3.12], code: '16011 ト', shutter: true, side: 'w' },
        { a: [0.74, 0], b: [1.40, 0], code: '06003 (H2160)', side: 'n' },
        { a: [1.78, 0], b: [2.44, 0], code: '06003 (H2160)', side: 'n' },
        { a: [5.61, 0], b: [6.27, 0], code: '06003 (H1600)', side: 'n' },
        { a: [2.42, 4.4], b: [3.03, 4.4], code: '06003 FIX', side: 's' },
      ],
      gaps: [
        { a: [7.28, 1.77], b: [7.28, 3.41] },
        { a: [7.37, 1.62], b: [8.12, 1.62] },
        { a: [8.33, 2.75], b: [8.33, 3.64] },
        { a: [8.52, 1.82], b: [9.27, 1.82] },
        { a: [3.64, 3.49], b: [4.50, 3.49] },
        { a: [6.41, 3.49], b: [7.28, 3.49] },
        { a: [0.08, 3.80], b: [1.74, 3.80] },
      ],
      doors: [
        { c: [7.37, 1.62], from: [7.37, 2.37], to: [8.12, 1.62], room: 'hall2', label: 'トイレ扉' },
        { c: [8.52, 1.82], from: [8.52, 2.57], to: [9.27, 1.82], room: 'wash', label: '浴室開き戸' },
      ],
      clearances: [
        { r: [0.08, 3.40, 1.74, 3.80], label: '折れ戸開閉域' },
      ],
      fixed: [
        { r: [3.265, 0.03, 3.59, 0.65], label: '収納小', vert: true },
        { r: [3.59, 0.00, 3.68, 0.70], label: '', kind: 'wall' },
        { r: [3.90, 0.03, 4.50, 0.67], label: 'R', kind: 'fridge' },
        { r: [4.58, 0.03, 6.36, 0.45], label: 'カップボード W1800' },
        { r: [6.44, 0.52, 7.23, 0.95], label: '収納小' },
        { r: [4.645, 1.59, 7.225, 2.49], label: 'キッチン W2580', kind: 'kitchen' },
        { r: [7.48, 0.08, 7.98, 0.68], label: '便器', kind: 'toilet', dir: 's' },
        { r: [7.30, 0.85, 7.50, 1.32], label: '' },
        { r: [7.32, 3.88, 8.22, 4.38], label: '洗面 W900', kind: 'vanity' },
        { r: [9.32, 1.88, 9.98, 2.62], label: '洗濯/乾太', kind: 'washer', vert: true },
        { r: [9.56, 2.82, 9.98, 4.37], label: '棚C', vert: true },
        { r: [8.36, 3.96, 9.54, 4.37], label: '棚C' },
        { r: [8.26, 0.08, 9.94, 0.86], label: '浴槽', kind: 'tub' },
      ],
      // キッチンの側面など、部屋ポリゴン以外でコンセントをスナップできる補助壁
      extraWalls: [
        { id: 'kit_w', a: [4.645, 1.59], b: [4.645, 2.49], dir: 'w', blowDir: 'w', exterior: false, roomId: 'ldk', label: 'キッチン西側板', outletOnly: true },
        { id: 'shelf_s', a: [3.265, 0.65], b: [3.59, 0.65], dir: 's', blowDir: 's', exterior: false, roomId: 'ldk', label: 'TV横棚内', outletOnly: true },
        { id: 'shelf_e', a: [3.59, 0.00], b: [3.59, 0.65], dir: 'e', blowDir: 'w', exterior: false, roomId: 'ldk', label: 'TV横棚 東壁', outletOnly: true },
      ],
      floorHeating: [
        { r: [0.38, 0.50, 2.76, 3.53], label: 'ガス床暖 242-B106 (3030×2379)' },
        { r: [2.92, 0.85, 4.39, 3.27], label: 'ガス床暖 242-B124 (2424×1470)' },
      ],
      equipment: [
        { kind: 'vent', p: [1.92, 4.40], side: 's', label: '全熱交換30 ①' },
        { kind: 'vent', p: [2.95, 0.00], side: 'n', label: '全熱交換30 ②' },
        { kind: 'exhaust', p: [8.00, 0.00], side: 'n', label: '局所換気' },
        { kind: 'panel', p: [8.26, 2.22], label: '分電盤' },
        { kind: 'smoke', p: [6.62, 1.24], label: 'S' },
      ],
      dims: {
        top: [3.185, 0.455, 2.755, 0.885, 0.91, 1.82],
        bottom: [1.82, 1.82, 3.64, 1.05, 1.21, 0.47],
        left: [0.655, 2.835, 0.31, 0.60],
        right: [1.82, 0.80, 0.89, 0.89],
      },
    },

    f3: {
      id: 'f3',
      name: '3階',
      shortName: '3F',
      title: '3階 平面・設備図（CH=2,400）',
      rooms: [
        {
          id: 'bal', kind: 'out', label: 'インナーB', lp: [0.46, 1.04], vert: true,
          poly: [[0, 0], [0.91, 0], [0.91, 2.075], [0, 2.075]],
        },
        {
          id: 'r3a', kind: 'focus', label: '洋室A', sub: '7.7帖', lp: [2.25, 2.95],
          poly: [[0.91, 0], [3.64, 0], [3.64, 3.64], [1.82, 3.64], [1.82, 4.4], [0, 4.4], [0, 2.075], [0.91, 2.075]],
        },
        {
          id: 'clA', kind: 'store', label: '収納(大)', sub: '扉なし', lp: [2.73, 4.02],
          poly: [[1.82, 3.64], [3.64, 3.64], [3.64, 4.4], [1.82, 4.4]],
        },
        {
          id: 'clB', kind: 'store', label: '収納', lp: [4.02, 0.86], vert: true,
          poly: [[3.64, 0], [4.40, 0], [4.40, 1.665], [3.64, 1.665]],
        },
        {
          id: 'r3b', kind: 'focus', label: '洋室B', sub: '4.9帖', lp: [5.48, 1.56],
          poly: [[4.40, 0], [7.28, 0], [7.28, 2.58], [3.64, 2.58], [3.64, 1.665], [4.40, 1.665]],
        },
        {
          id: 'h3', kind: 'hall', label: '廊下', lp: [5.65, 3.03],
          poly: [[3.64, 2.58], [7.28, 2.58], [7.28, 3.48], [3.64, 3.48]],
        },
        {
          id: 'st3', kind: 'stairs', label: '階段 DN', lp: [5.46, 3.94], steps: 'x', dir: 'down-west',
          poly: [[3.64, 3.48], [7.28, 3.48], [7.28, 4.4], [3.64, 4.4]],
        },
        {
          id: 'r3c', kind: 'focus', label: '洋室C', sub: '6帖', lp: [8.48, 2.58],
          poly: [[7.28, 0], [10.01, 0], [10.01, 3.64], [7.28, 3.64]],
        },
        {
          id: 'clC', kind: 'store', label: '収納(大)', sub: '7尺', lp: [9.10, 4.02],
          poly: [[8.19, 3.64], [10.01, 3.64], [10.01, 4.4], [8.19, 4.4]],
        },
        {
          id: 'shC', kind: 'store', label: '収納(小)', lp: [7.73, 4.02],
          poly: [[7.28, 3.64], [8.19, 3.64], [8.19, 4.4], [7.28, 4.4]],
        },
      ],
      openPairs: [],
      windows: [
        { a: [0.91, 0.21], b: [0.91, 1.86], code: '16017 トワ', side: 'w' },
        { a: [4.47, 0], b: [5.88, 0], code: '13309 型', shutter: true, side: 'n' },
        { a: [10.01, 1.84], b: [10.01, 3.42], code: '15009 型', shutter: true, side: 'e' },
      ],
      skylight: { r: [4.63, 0.29, 5.39, 1.05], label: 'トップライト VELUX' },
      gaps: [
        { a: [0, 0.10], b: [0, 1.98], dash: true },
        { a: [3.64, 2.66], b: [3.64, 3.41] },
        { a: [3.72, 2.58], b: [4.47, 2.58] },
        { a: [7.28, 2.66], b: [7.28, 3.41] },
        { a: [1.88, 3.64], b: [3.58, 3.64], dash: true },
        { a: [4.40, 0.08], b: [4.40, 1.59] },
        { a: [8.27, 3.64], b: [9.93, 3.64] },
        { a: [7.34, 3.64], b: [8.13, 3.64], dash: true },
        { a: [3.64, 3.48], b: [4.45, 3.48] },
        { a: [4.45, 3.48], b: [7.28, 3.48], dash: true },
      ],
      doors: [
        { c: [3.64, 3.41], from: [2.89, 3.41], to: [3.64, 2.66], room: 'r3a', label: '洋室A扉' },
        { c: [3.72, 2.58], from: [3.72, 1.83], to: [4.47, 2.58], room: 'r3b', label: '洋室B扉' },
        { c: [7.28, 3.41], from: [8.03, 3.41], to: [7.28, 2.66], room: 'r3c', label: '洋室C扉' },
      ],
      clearances: [
        { r: [4.40, 0.08, 4.80, 1.59], label: '折れ戸開閉域' },
        { r: [8.27, 3.24, 9.93, 3.64], label: '折れ戸開閉域' },
      ],
      fixed: [
        { r: [0.06, 0.45, 0.16, 1.82], label: '物干', vert: true },
      ],
      equipment: [
        { kind: 'vent', p: [1.30, 4.40], side: 's', label: '全熱交換20 ②' },
        { kind: 'vent', p: [6.10, 0.00], side: 'n', label: '全熱交換20 ③' },
        { kind: 'vent', p: [8.40, 0.00], side: 'n', label: '全熱交換20 ④' },
        { kind: 'smoke', p: [2.85, 2.85], label: 'S' },
        { kind: 'smoke', p: [5.10, 1.72], label: 'S' },
        { kind: 'smoke', p: [3.85, 3.60], label: 'S', sub: 'H2200' },
        { kind: 'smoke', p: [7.90, 3.05], label: 'S' },
        { kind: 'note', p: [5.85, 3.56], text: '腰壁 H1100' },
      ],
      dims: {
        top: [0.91, 2.73, 0.76, 2.88, 2.73],
        bottom: [1.82, 1.82, 3.64, 0.91, 1.82],
        left: [2.075, 1.565, 0.76],
        right: [1.82, 1.67, 0.91],
      },
    },
  };

  /* ------------------------------------------------------------------------
     家具カタログ（実寸 m、ローカル座標は -z が背/頭/壁側、+z が正面/足元）
     ------------------------------------------------------------------------ */
  const FURNITURE_CATALOG = [
    // 寝室・個室
    { type: 'bed',      group: 'bedroom', name: 'シングルベッド',   w: 0.97, d: 1.95, label: 'ベッド',       fill: '#ebdfc9', stroke: '#8a795f' },
    { type: 'bed',      group: 'bedroom', name: 'セミダブルベッド', w: 1.20, d: 1.95, label: 'SDベッド',     fill: '#ebdfc9', stroke: '#8a795f' },
    { type: 'bed',      group: 'bedroom', name: 'ダブルベッド',     w: 1.40, d: 1.95, label: 'Dベッド',      fill: '#ebdfc9', stroke: '#8a795f' },
    { type: 'desk',     group: 'bedroom', name: 'デスク W1200',     w: 1.20, d: 0.60, label: '机 W1.2',      fill: '#d9c39b', stroke: '#8c744e' },
    { type: 'desk',     group: 'bedroom', name: 'カウンター W1800', w: 1.80, d: 0.60, label: 'カウンター',   fill: '#d9c39b', stroke: '#8c744e' },
    { type: 'chair',    group: 'bedroom', name: 'チェア',           w: 0.44, d: 0.44, label: '',             fill: '#c2ac86', stroke: '#7a6544' },
    { type: 'shelf',    group: 'bedroom', name: '本棚 / 可動棚',    w: 0.90, d: 0.30, label: '本棚',         fill: '#e4ded3', stroke: '#8b8375' },
    { type: 'wardrobe', group: 'bedroom', name: 'ワードローブ',     w: 1.20, d: 0.60, label: 'ワードローブ', fill: '#e4ded3', stroke: '#8b8375' },
    { type: 'chest',    group: 'bedroom', name: 'チェスト',         w: 0.80, d: 0.45, label: 'チェスト',     fill: '#ded3bf', stroke: '#8b7e68' },
    // 趣味・特記
    { type: 'piano',    group: 'hobby',   name: '電子ピアノ',       w: 1.45, d: 0.55, label: '電子ピアノ',   fill: '#4c423c', stroke: '#28221e' },
    { type: 'bench',    group: 'hobby',   name: 'ピアノ椅子',       w: 0.55, d: 0.35, label: '',             fill: '#6c6058', stroke: '#28221e' },
    { type: 'bike',     group: 'hobby',   name: 'Zwiftバイク＋マット', w: 1.95, d: 1.00, label: 'Zwiftバイク', fill: '#fde7d4', stroke: '#e8590c' },
    { type: 'monitor',  group: 'hobby',   name: '壁掛けモニター',   w: 0.72, d: 0.08, label: 'モニター',     fill: '#23272b', stroke: '#111315' },
    // LDK
    { type: 'sofa',     group: 'living',  name: 'ソファ 3人 W1800', w: 1.80, d: 0.90, label: 'ソファ W1.8',  fill: '#cfc9bd', stroke: '#7c7569' },
    { type: 'sofa',     group: 'living',  name: 'ソファ 2人 W1500', w: 1.50, d: 0.85, label: 'ソファ W1.5',  fill: '#cfc9bd', stroke: '#7c7569' },
    { type: 'lowtable', group: 'living',  name: 'ローテーブル',     w: 1.00, d: 0.50, label: 'ローテーブル', fill: '#efe6d6', stroke: '#a3947c' },
    { type: 'tvboard',  group: 'living',  name: 'TVボード＋TV',     w: 1.80, d: 0.42, label: 'TVボード',     fill: '#9a846e', stroke: '#5d4c3b' },
    { type: 'dining',   group: 'living',  name: 'ダイニングテーブル', w: 1.40, d: 0.80, label: 'ダイニング', fill: '#dcc7a2', stroke: '#8c744e' },
    { type: 'rug',      group: 'living',  name: 'ラグ',             w: 2.00, d: 1.40, label: 'ラグ',         fill: '#ece6da', stroke: '#b8ae9c' },
    { type: 'plant',    group: 'living',  name: '観葉植物',         w: 0.45, d: 0.45, label: '',             fill: '#9ec49b', stroke: '#4d7a4a' },
    { type: 'fan',      group: 'living',  name: '扇風機/サーキュレータ', w: 0.35, d: 0.35, label: '扇',     fill: '#dbeafe', stroke: '#2563eb' },
    { type: 'custom',   group: 'living',  name: '自由サイズ家具',   w: 1.00, d: 0.50, label: '家具',         fill: '#e2e8f0', stroke: '#64748b' },
  ];

  const FURNITURE_GROUPS = [
    { id: 'bedroom', label: '個室・書斎' },
    { id: 'living',  label: 'LDK・その他' },
    { id: 'hobby',   label: '趣味・特記' },
  ];

  /* ------------------------------------------------------------------------
     コンセント・電気記号カタログ（P.6 電気図面記号・設備オプションリスト準拠）
     ------------------------------------------------------------------------ */
  const OUTLET_TYPES = {
    o:      { name: '2口コンセント',          short: '2口',    defH: 250,  cost: 6000,  shape: 'circle',  desc: '標準 2口（スクエアプレート）' },
    o4:     { name: '4口コンセント',          short: '4口',    defH: 250,  cost: 9000,  shape: 'double',  desc: '2口×2 連用コンセント（目安）' },
    e:      { name: 'アース付コンセント',     short: 'E',      defH: 400,  cost: 8000,  shape: 'earth',   desc: 'アースターミナル付（冷蔵庫・洗濯機・トイレ）' },
    sp:     { name: '専用回路コンセント',     short: '専',     defH: 1100, cost: 40000, shape: 'special', desc: '分電盤から単独回路（レンジ・食洗機・ホットプレート）' },
    tv:     { name: 'TV端子＋2口コンセント',  short: 'TV',     defH: 250,  cost: 15000, shape: 'diamond', desc: 'テレビ配線＋2口コンセント' },
    lan:    { name: 'LAN配線（CAT6A）',       short: 'LAN',    defH: 250,  cost: 27000, shape: 'square',  desc: 'CAT6A 配管＋モジュラージャック' },
    wp:     { name: '防水コンセント（外部）', short: 'WP',     defH: 500,  cost: 9000,  shape: 'wp',      desc: '外部防水コンセント（スマートシリーズ）' },
    floor:  { name: 'アップコンセント（床）', short: '床',     defH: 0,    cost: 23000, shape: 'floor',   desc: '床埋込アップコンセント（床暖エリア外に配置）', freePos: true },
    pipe36: { name: '壁掛TV用空配管 φ36',     short: '空36',   defH: 1200, cost: 12000, shape: 'pipe',    desc: '壁内CD管 φ36mm（HDMI等の隠蔽用）' },
    sw:     { name: 'スイッチ（照明/換気）',  short: 'SW',     defH: 1200, cost: 0,     shape: 'switch',  desc: '壁付スイッチ（照明・24h換気）' },
    rc:     { name: 'リモコン / インターホン', short: 'RC',    defH: 1300, cost: 0,     shape: 'remote',  desc: 'インターホン親機・床暖・給湯・浴室乾燥' },
    gas:    { name: 'ガスBOX',                short: 'ガス',   defH: 1380, cost: 18000, shape: 'gas',     desc: 'ガスコンセント（乾太くん・ファンヒーター）' },
  };

  const OUTLET_STATUS = {
    keep:   { label: '図面どおり',     short: '維持', color: '#dc2626' },
    move:   { label: '移設・高さ変更', short: '変更', color: '#2563eb' },
    new:    { label: '新設（追加）',   short: '新設', color: '#16a34a' },
    remove: { label: '撤去・不要',     short: '撤去', color: '#64748b' },
  };

  // 2026.11.30 電気造作図面準拠のエアコン図面表記（[持込RC], [持込RC(200V)], [(取付工事) RC], [新規RC]）
  function getAcDrawingLabel(ac) {
    const src = ac.source || '';
    const vSuffix = ac.voltage === '200V' ? '(200V)' : '';
    if (src.includes('持込')) {
      return { lines: [`持込RC${vSuffix}`], text: `持込RC${vSuffix}` };
    }
    if (src.includes('標準')) {
      return { lines: ['(取付工事)', `RC${vSuffix}`], text: `(取付工事) RC${vSuffix}` };
    }
    return { lines: [`新規RC${vSuffix}`], text: `新規RC${vSuffix}` };
  }

  const HEIGHT_PRESETS = [
    { h: 250,  label: '250 標準' },
    { h: 600,  label: '600 枕元' },
    { h: 900,  label: '900 机上' },
    { h: 1100, label: '1100 家電棚' },
    { h: 1200, label: '1200 壁掛/SW' },
    { h: 1550, label: '1550 乾太' },
    { h: 1900, label: '1900 冷蔵庫' },
  ];

  const AC_CAPACITIES = [
    { cap: '2.2kW (6畳)',       voltage: '100V', len: 2.5 },
    { cap: '2.5kW (8畳)',       voltage: '100V', len: 2.9 },
    { cap: '2.8kW (10畳)',      voltage: '100V', len: 3.1 },
    { cap: '3.6kW (12畳)',      voltage: '100V', len: 3.3 },
    { cap: '4.0kW (14畳・200V)', voltage: '200V', len: 3.6 },
    { cap: '5.6kW (18畳・200V)', voltage: '200V', len: 4.0 },
  ];

  const AC_SOURCES = ['標準品（三菱 6帖）', '施主持込', '新規購入'];
  const AC_PIPINGS = ['標準（外壁貫通）', '横貫（内壁経由）', '先行配管'];

  /* ------------------------------------------------------------------------
     プリセット生成ヘルパ
     ------------------------------------------------------------------------ */
  let _seq = 1;
  const uid = (p) => `${p}_${Date.now().toString(36)}_${(_seq++).toString(36)}`;

  function mkFurn(type, x, z, rot, overrides) {
    const base = FURNITURE_CATALOG.find(c => c.type === type) || FURNITURE_CATALOG[FURNITURE_CATALOG.length - 1];
    return Object.assign({
      id: uid('f'),
      type: base.type,
      x, z,
      w: base.w,
      d: base.d,
      rot: rot || 0,
      label: base.label,
      fill: base.fill,
      stroke: base.stroke,
      note: '',
    }, overrides || {});
  }

  function mkAc(x, z, dir, roomId, overrides) {
    return Object.assign({
      id: uid('ac'),
      x, z, dir, roomId,
      w: 0.80, d: 0.25,
      cap: '2.2kW (6畳)',
      voltage: '100V',
      source: '標準品（三菱 6帖）',
      piping: '標準（外壁貫通）',
      status: 'keep',
      len: 2.6,
      spread: 27,
      outdoor: null,
      pipePts: [],
      note: '',
    }, overrides || {});
  }

  function mkOut(kind, x, z, wallDir, roomId, overrides) {
    const info = OUTLET_TYPES[kind] || OUTLET_TYPES.o;
    return Object.assign({
      id: uid('el'),
      kind, x, z, wallDir, roomId,
      height: info.defH,
      status: 'keep',
      label: info.name,
      optional: false,
      note: '',
    }, overrides || {});
  }

  /* ------------------------------------------------------------------------
     プリセット1: 2026.11.30 電気造作図面どおり（現状）
     ------------------------------------------------------------------------ */
  function createDrawingPreset() {
    _seq = 100;
    return {
      f1: {
        furniture: [
          mkFurn('piano', 8.38, 0.30, 0,   { w: 1.45, d: 0.55, label: '電子ピアノ' }),
          mkFurn('bench', 8.38, 0.85, 0),
          mkFurn('bed',   8.28, 3.89, 270, { label: 'ベッド' }),
        ],
        aircons: [
          mkAc(9.45, 0.0, 's', 'r1', {
            cap: '2.5kW (8畳)', source: '施主持込', status: 'keep', len: 2.8,
            outdoor: [9.45, -0.35],
            note: '図面位置（北壁）。室外機は北側',
          }),
        ],
        outlets: [
          mkOut('o',      6.38, 0.00, 'n', 'storeS', { height: 250,  label: '収納(S) 2口' }),
          mkOut('lan',    6.64, 0.00, 'n', 'storeS', { height: 250,  label: 'LAN子' }),
          mkOut('o',      6.98, 0.00, 'n', 'storeS', { height: 250,  label: '収納(S) 2口' }),
          mkOut('tv',     7.56, 0.00, 'n', 'r1',     { height: 250,  label: 'TV端子＋2口' }),
          mkOut('o',     10.01, 0.42, 'e', 'r1',     { height: 250,  label: '東壁 2口' }),
          mkOut('o',      7.28, 4.05, 'w', 'r1',     { height: 250,  label: '西壁 2口（枕元）' }),
          mkOut('o',      9.62, 4.40, 's', 'r1',     { height: 250,  label: '南壁 2口' }),
          mkOut('o',      4.28, 0.00, 'n', 'h1',     { height: 1150, label: '玄関カウンター+150' }),
          mkOut('o',      5.52, 1.78, 's', 'scl',    { height: 550,  label: 'SCL 2口 (FL+550)' }),
          mkOut('rc',     5.20, 1.78, 's', 'scl',    { height: 1200, label: 'IFU / JEMA' }),
          mkOut('e',      4.55, 3.92, 'e', 'wc1',    { height: 400,  label: 'トイレ 電源・E' }),
          mkOut('o',      5.00, 3.46, 's', 'h1',     { height: 700,  label: 'セカンド洗面電源' }),
          mkOut('wp',     0.26, 4.40, 's', 'garage', { height: 500,  label: 'ガレージ防水 WP' }),
        ],
      },
      f2: {
        furniture: [
          mkFurn('tvboard',  1.52, 0.24, 0,   { label: 'TVボード' }),
          mkFurn('lowtable', 1.50, 1.50, 0,   { label: 'ローテーブル' }),
          mkFurn('sofa',     1.51, 2.58, 180, { w: 2.00, label: 'ソファ W2.0' }),
          mkFurn('dining',   3.72, 2.15, 0,   { label: 'ダイニング' }),
          mkFurn('chair',    3.37, 1.53, 0),
          mkFurn('chair',    4.07, 1.53, 0),
          mkFurn('chair',    3.37, 2.77, 180),
          mkFurn('chair',    4.07, 2.77, 180),
        ],
        aircons: [
          mkAc(0.0, 0.62, 'e', 'ldk', {
            cap: '5.6kW (18畳・200V)', voltage: '200V', source: '施主持込', status: 'keep', len: 3.6,
            outdoor: [1.25, -0.35],
            note: '西壁北寄り（200V）。室外機は1Fガレージ北側',
          }),
        ],
        outlets: [
          mkOut('o',      0.00, 0.88, 'w', 'ldk',   { height: 250,  label: '西壁 2口' }),
          mkOut('tv',     1.52, 0.00, 'n', 'ldk',   { height: 250,  label: 'TV端子＋4口' }),
          mkOut('o',      3.38, 0.00, 'n', 'ldk',   { height: 250,  label: '収納小 北壁 2口' }),
          mkOut('lan',    3.59, 0.30, 'e', 'ldk',   { height: 1100, label: 'LAN親・外16・分16 (H1100)' }),
          mkOut('o',      3.59, 0.54, 'e', 'ldk',   { height: 1100, label: '収納小 東壁 2口 (H1100)' }),
          mkOut('e',      4.28, 0.00, 'n', 'ldk',   { height: 1900, label: '冷蔵庫 E' }),
          mkOut('sp',     4.79, 0.00, 'n', 'ldk',   { height: 1100, label: '家電収納 専' }),
          mkOut('sp',     5.30, 0.00, 'n', 'ldk',   { height: 1100, label: 'レンジ 専・E' }),
          mkOut('e',      5.85, 0.00, 'n', 'ldk',   { height: 1100, label: 'カップボード E（レンジ合わせ）' }),
          mkOut('floor',  4.52, 2.04, 'free', 'ldk', { height: 0,   label: 'アップコンセント（防気カバー）', note: '階段壁から1,450mm' }),
          mkOut('o',      0.55, 4.40, 's', 'cl2',   { height: 250,  label: '収納(大) 2口' }),
          mkOut('o',      1.94, 4.40, 's', 'ldk',   { height: 250,  label: '南壁 2口' }),
          mkOut('gas',    3.64, 4.00, 'e', 'ldk',   { height: 900,  label: '階段横 ガスBOX (H900)' }),
          mkOut('o',      3.64, 4.22, 'e', 'ldk',   { height: 900,  label: '階段横 2口 (H900)' }),
          mkOut('rc',     5.15, 3.49, 's', 'ldk',   { height: 1300, label: 'IP親・床暖' }),
          mkOut('rc',     7.28, 0.85, 'e', 'ldk',   { height: 1300, label: '給湯' }),
          mkOut('e',      7.45, 0.00, 'n', 'wc2',   { height: 400,  label: '2Fトイレ E' }),
          mkOut('o',      7.75, 4.40, 's', 'hall2', { height: 700,  label: '洗面台電源' }),
          mkOut('rc',     8.19, 2.02, 'w', 'wash',  { height: 1300, label: '浴室乾燥（ガス浴）' }),
          mkOut('sp',     9.48, 1.82, 'n', 'wash',  { height: 1100, label: '洗濯機 専・E' }),
          mkOut('gas',   10.01, 2.45, 'e', 'wash',  { height: 1550, label: '乾太くん用 ガスBOX (H1550)' }),
          mkOut('e',      8.95, 4.40, 's', 'wash',  { height: 1000, label: '洗面所 E (H1000)' }),
        ],
      },
      f3: {
        furniture: [
          mkFurn('bed',   0.53, 3.35, 0,   { label: 'ベッド' }),
          mkFurn('desk',  3.32, 1.75, 90,  { label: '机' }),
          mkFurn('chair', 2.74, 1.75, 90),
          mkFurn('bed',   6.74, 1.48, 180, { label: 'ベッド' }),
          mkFurn('desk',  5.45, 2.24, 180, { label: '机' }),
          mkFurn('chair', 5.45, 1.72, 0),
          mkFurn('bed',   9.47, 1.10, 0,   { label: 'ベッド' }),
          mkFurn('desk',  7.90, 0.33, 0,   { label: '机' }),
          mkFurn('chair', 7.90, 0.95, 180),
        ],
        aircons: [
          mkAc(3.13, 0.0, 's', 'r3a', {
            cap: '2.5kW (8畳)', source: '施主持込', status: 'keep', len: 2.9,
            outdoor: [2.65, -0.35],
            note: '図面位置（北壁・持込RC）。室外機は1F北側',
          }),
          mkAc(7.28, 0.50, 'w', 'r3b', {
            cap: '2.2kW (6畳)', source: '標準品（三菱 6帖）', piping: '横貫（内壁経由）', status: 'keep', len: 2.4,
            outdoor: [4.30, -0.35],
            pipePts: [[7.28, 0.00]],
            note: '図面位置（東壁・標準品）。北外壁経由で1F北側室外機へ',
          }),
          mkAc(7.80, 0.0, 's', 'r3c', {
            cap: '2.2kW (6畳)', source: '標準品（三菱 6帖）', status: 'keep', len: 2.6,
            outdoor: [10.42, 0.72],
            note: '図面位置（北壁・標準品）。室外機は1F東側（二段置架台OP対応可）',
          }),
        ],
        outlets: [
          mkOut('o',      1.40, 0.00, 'n', 'r3a', { height: 250,  label: '北壁 2口（3階廊下分）' }),
          mkOut('tv',     2.31, 0.00, 'n', 'r3a', { height: 250,  label: 'TV端子＋2口', note: '西壁から1,400mm' }),
          mkOut('lan',    2.56, 0.00, 'n', 'r3a', { height: 250,  label: 'LAN子' }),
          mkOut('o',      0.00, 2.42, 'w', 'r3a', { height: 250,  label: '西壁 2口（枕元）' }),
          mkOut('o',      0.42, 4.40, 's', 'r3a', { height: 250,  label: '南壁 2口' }),
          mkOut('o',      3.64, 2.38, 'e', 'r3a', { height: 250,  label: '東壁 2口' }),
          mkOut('o',      1.82, 3.92, 'w', 'clA', { height: 250,  label: '収納(大) 2口' }),
          mkOut('tv',     6.72, 0.00, 'n', 'r3b', { height: 250,  label: 'TV端子＋2口' }),
          mkOut('o',      7.28, 2.18, 'e', 'r3b', { height: 250,  label: '東壁 2口' }),
          mkOut('o',      4.62, 2.58, 's', 'r3b', { height: 250,  label: '南壁 2口' }),
          mkOut('tv',     7.42, 0.00, 'n', 'r3c', { height: 250,  label: 'TV端子＋2口' }),
          mkOut('o',     10.01, 0.65, 'e', 'r3c', { height: 250,  label: '東壁 2口（枕元）' }),
          mkOut('o',      7.28, 2.38, 'w', 'r3c', { height: 250,  label: '西壁 2口' }),
        ],
      },
    };
  }

  /* ------------------------------------------------------------------------
     プリセット2: 配置案ベース（layout-proposal.html 準拠）
     ------------------------------------------------------------------------ */
  function createProposalPreset() {
    _seq = 500;
    return {
      f1: {
        furniture: [
          mkFurn('desk',     6.58, 0.33, 0,   { w: 1.24, d: 0.60, label: '机 W1.2' }),
          mkFurn('chair',    6.62, 0.98, 180),
          mkFurn('shelf',    6.09, 1.24, 270, { w: 1.04, d: 0.30, label: '可動棚' }),
          mkFurn('piano',    7.58, 3.58, 270, { label: '電子ピアノ' }),
          mkFurn('bench',    8.12, 3.58, 270),
          mkFurn('bed',      9.50, 3.38, 180, { label: 'ベッド' }),
          mkFurn('wardrobe', 8.95, 0.33, 0,   { label: 'ワードローブ' }),
        ],
        aircons: [
          mkAc(10.01, 1.25, 'w', 'r1', {
            cap: '2.5kW (8畳)', source: '施主持込', status: 'move', len: 3.1,
            outdoor: [10.42, 1.25],
            note: '北壁→東壁へ移設。収納(S)ブース開口へ送風。全熱交換①との干渉要確認',
          }),
        ],
        outlets: [
          mkOut('o',      6.34, 0.00, 'n', 'storeS', { height: 900,  status: 'move', label: '机上 2口 (250→900)' }),
          mkOut('lan',    6.66, 0.00, 'n', 'storeS', { height: 900,  status: 'move', label: '机上 LAN (250→900)' }),
          mkOut('o',      6.98, 0.00, 'n', 'storeS', { height: 900,  status: 'move', label: '机上 2口 (250→900)' }),
          mkOut('o',      6.78, 1.78, 's', 'storeS', { height: 250,  status: 'new',  label: 'ブース足元 2口（扇風機等）' }),
          mkOut('o',      7.28, 4.05, 'w', 'r1',     { height: 250,  status: 'move', label: 'ピアノ裏 2口' }),
          mkOut('o',      8.75, 4.40, 's', 'r1',     { height: 600,  status: 'new',  label: '枕元 2口 (FL+600)' }),
          mkOut('o',      4.28, 0.00, 'n', 'h1',     { height: 1150, status: 'keep', label: '玄関カウンター+150' }),
          mkOut('o',      5.52, 1.78, 's', 'scl',    { height: 550,  status: 'keep', label: 'SCL 2口' }),
          mkOut('rc',     5.20, 1.78, 's', 'scl',    { height: 1200, status: 'keep', label: 'IFU / JEMA' }),
          mkOut('e',      4.55, 3.92, 'e', 'wc1',    { height: 400,  status: 'keep', label: 'トイレ E' }),
          mkOut('o',      5.00, 3.46, 's', 'h1',     { height: 700,  status: 'keep', label: 'セカンド洗面電源' }),
          mkOut('wp',     0.26, 4.40, 's', 'garage', { height: 500,  status: 'keep', label: 'ガレージ防水 WP' }),
        ],
      },
      f2: {
        furniture: [
          mkFurn('tvboard',  1.52, 0.24, 0,   { label: 'TVボード' }),
          mkFurn('lowtable', 1.50, 1.50, 0,   { label: 'ローテーブル' }),
          mkFurn('sofa',     1.50, 2.58, 180, { w: 1.80, label: 'ソファ W1.8' }),
          mkFurn('dining',   3.72, 2.15, 0,   { label: 'ダイニング' }),
          mkFurn('chair',    3.37, 1.53, 0),
          mkFurn('chair',    4.07, 1.53, 0),
          mkFurn('chair',    3.37, 2.77, 180),
          mkFurn('chair',    4.07, 2.77, 180),
          mkFurn('desk',     2.73, 4.09, 180, { w: 1.78, d: 0.58, label: 'カウンター W1.8×D0.6' }),
          mkFurn('chair',    2.30, 3.52, 0),
          mkFurn('chair',    3.16, 3.52, 0),
        ],
        aircons: [
          mkAc(0.0, 0.62, 'e', 'ldk', {
            cap: '5.6kW (18畳・200V)', voltage: '200V', source: '施主持込', status: 'keep', len: 3.6,
            outdoor: [1.25, -0.35],
            note: '現状維持。西→東の長手方向に送風',
          }),
        ],
        outlets: [
          mkOut('o',      0.00, 0.88, 'w', 'ldk',   { height: 250,  status: 'keep', label: '西壁 2口' }),
          mkOut('o',      0.00, 3.40, 'w', 'ldk',   { height: 250,  status: 'new',  label: 'ソファ横 2口' }),
          mkOut('tv',     1.52, 0.00, 'n', 'ldk',   { height: 250,  status: 'keep', label: 'TV端子＋4口' }),
          mkOut('lan',    2.24, 0.00, 'n', 'ldk',   { height: 250,  status: 'new',  label: 'TV横 LAN' }),
          mkOut('o',      3.38, 0.00, 'n', 'ldk',   { height: 250,  status: 'keep', label: '収納小 北壁 2口' }),
          mkOut('lan',    3.59, 0.30, 'e', 'ldk',   { height: 1100, status: 'keep', label: 'LAN親・外16・分16 (H1100)' }),
          mkOut('o',      3.59, 0.54, 'e', 'ldk',   { height: 1100, status: 'keep', label: '収納小 東壁 2口 (H1100)' }),
          mkOut('e',      4.28, 0.00, 'n', 'ldk',   { height: 1900, status: 'keep', label: '冷蔵庫 E' }),
          mkOut('sp',     4.79, 0.00, 'n', 'ldk',   { height: 1100, status: 'keep', label: '家電収納 専' }),
          mkOut('sp',     5.30, 0.00, 'n', 'ldk',   { height: 1100, status: 'keep', label: 'レンジ 専・E' }),
          mkOut('e',      5.85, 0.00, 'n', 'ldk',   { height: 1100, status: 'keep', label: 'カップボード E（レンジ合わせ）' }),
          mkOut('floor',  4.52, 2.04, 'free', 'ldk', { height: 0,   status: 'keep', label: 'アップコンセント（防気カバー）' }),
          mkOut('o',      0.55, 4.40, 's', 'cl2',   { height: 250,  status: 'keep', label: '収納(大) 2口' }),
          mkOut('o',      2.25, 4.40, 's', 'ldk',   { height: 900,  status: 'move', label: 'カウンター上 2口 (250→900)' }),
          mkOut('lan',    2.73, 4.40, 's', 'ldk',   { height: 900,  status: 'new',  label: 'カウンター LAN' }),
          mkOut('o',      3.20, 4.40, 's', 'ldk',   { height: 900,  status: 'new',  label: 'カウンター上 2口' }),
          mkOut('gas',    3.64, 4.00, 'e', 'ldk',   { height: 900,  status: 'keep', label: '階段横 ガスBOX (H900)' }),
          mkOut('o',      3.64, 4.22, 'e', 'ldk',   { height: 900,  status: 'keep', label: '階段横 2口 (H900)' }),
          mkOut('rc',     5.15, 3.49, 's', 'ldk',   { height: 1300, status: 'keep', label: 'IP親・床暖' }),
          mkOut('rc',     7.28, 0.85, 'e', 'ldk',   { height: 1300, status: 'keep', label: '給湯' }),
          mkOut('e',      7.45, 0.00, 'n', 'wc2',   { height: 400,  status: 'keep', label: '2Fトイレ E' }),
          mkOut('o',      7.75, 4.40, 's', 'hall2', { height: 700,  status: 'keep', label: '洗面台電源' }),
          mkOut('rc',     8.19, 2.02, 'w', 'wash',  { height: 1300, status: 'keep', label: '浴室乾燥（ガス浴）' }),
          mkOut('sp',     9.48, 1.82, 'n', 'wash',  { height: 1100, status: 'keep', label: '洗濯機 専・E' }),
          mkOut('gas',   10.01, 2.45, 'e', 'wash',  { height: 1550, status: 'keep', label: '乾太くん用 ガスBOX (H1550)' }),
          mkOut('e',      8.95, 4.40, 's', 'wash',  { height: 1000, status: 'keep', label: '洗面所 E (H1000)' }),
        ],
      },
      f3: {
        furniture: [
          mkFurn('bike',    2.62, 0.55, 0,   { w: 1.95, d: 1.00, label: 'Zwiftバイク' }),
          mkFurn('monitor', 3.59, 0.55, 90,  { label: 'モニター' }),
          mkFurn('desk',    3.33, 1.90, 90,  { label: '机' }),
          mkFurn('chair',   2.74, 1.90, 90),
          mkFurn('bed',     0.52, 3.38, 180, { label: 'ベッド' }),
          mkFurn('bed',     6.79, 1.02, 0,   { label: 'ベッド' }),
          mkFurn('desk',    5.55, 0.33, 0,   { label: '机' }),
          mkFurn('chair',   5.55, 0.95, 180),
          mkFurn('shelf',   5.25, 2.38, 180, { w: 1.20, d: 0.35, label: '本棚' }),
          mkFurn('bed',     9.52, 1.02, 0,   { label: 'ベッド' }),
          mkFurn('desk',    7.91, 0.33, 0,   { label: '机' }),
          mkFurn('chair',   7.91, 0.95, 180),
          mkFurn('shelf',   7.50, 1.85, 270, { w: 1.00, d: 0.38, label: '本棚' }),
        ],
        aircons: [
          mkAc(3.64, 0.52, 'w', 'r3a', {
            cap: '2.8kW (10畳)', source: '施主持込', piping: '横貫（内壁経由）', status: 'move', len: 2.9,
            outdoor: [3.98, -0.35],
            pipePts: [[3.98, 0.22]],
            note: '東壁へ移設。洋室B収納を横貫して北外壁へ',
          }),
          mkAc(6.79, 0.0, 's', 'r3b', {
            cap: '2.2kW (6畳)', source: '標準品（三菱 6帖）', status: 'move', len: 2.4,
            outdoor: [6.79, -0.35],
            note: 'ベッド頭真上（北壁へ移設）',
          }),
          mkAc(9.52, 0.0, 's', 'r3c', {
            cap: '2.2kW (6畳)', source: '標準品（三菱 6帖）', status: 'move', len: 2.8,
            outdoor: [9.52, -0.35],
            note: '北壁（枕真上）へ調整',
          }),
        ],
        outlets: [
          mkOut('o',      1.40, 0.00, 'n', 'r3a', { height: 250,  status: 'keep', label: '北壁 2口（3階廊下分）' }),
          mkOut('o',      3.64, 0.42, 'e', 'r3a', { height: 1200, status: 'new',  label: 'モニター裏 2口' }),
          mkOut('lan',    3.64, 0.68, 'e', 'r3a', { height: 1200, status: 'new',  label: 'モニター裏 LAN' }),
          mkOut('o',      3.64, 1.12, 'e', 'r3a', { height: 250,  status: 'new',  label: '扇風機・トレーナー 2口' }),
          mkOut('o',      3.64, 1.55, 'e', 'r3a', { height: 900,  status: 'move', label: '机上 2口 (250→900)' }),
          mkOut('tv',     3.64, 1.90, 'e', 'r3a', { height: 900,  status: 'move', label: '机上 TV＋2口 (250→900)' }),
          mkOut('lan',    3.64, 2.22, 'e', 'r3a', { height: 900,  status: 'move', label: '机上 LAN (250→900)' }),
          mkOut('o',      0.42, 4.40, 's', 'r3a', { height: 600,  status: 'move', label: '枕元 2口 (250→600)' }),
          mkOut('o',      1.82, 3.92, 'w', 'clA', { height: 250,  status: 'keep', label: '収納(大) 2口' }),
          mkOut('o',      5.15, 0.00, 'n', 'r3b', { height: 900,  status: 'new',  label: '窓下机上 2口' }),
          mkOut('lan',    5.45, 0.00, 'n', 'r3b', { height: 900,  status: 'new',  label: '机上 LAN（任意）', optional: true }),
          mkOut('o',      7.28, 0.45, 'e', 'r3b', { height: 600,  status: 'move', label: '枕元 2口 (250→600)' }),
          mkOut('tv',     6.96, 2.58, 's', 'r3b', { height: 250,  status: 'move', label: 'TV端子＋2口' }),
          mkOut('lan',    7.82, 0.00, 'n', 'r3c', { height: 900,  status: 'new',  label: '机上 LAN（任意）', optional: true }),
          mkOut('tv',     8.16, 0.00, 'n', 'r3c', { height: 900,  status: 'move', label: '机上 TV＋2口 (250→900)' }),
          mkOut('o',      8.78, 0.00, 'n', 'r3c', { height: 600,  status: 'new',  label: '枕元 2口 (FL+600)' }),
          mkOut('o',      7.28, 2.38, 'w', 'r3c', { height: 250,  status: 'keep', label: '西壁 2口' }),
        ],
      },
    };
  }

  /* ------------------------------------------------------------------------
     幾何ユーティリティ（部屋判定・壁スナップ・座標変換）
     ------------------------------------------------------------------------ */
  function signedArea(poly) {
    let a = 0;
    for (let i = 0; i < poly.length; i++) {
      const [x1, z1] = poly[i];
      const [x2, z2] = poly[(i + 1) % poly.length];
      a += x1 * z2 - x2 * z1;
    }
    return a / 2;
  }

  function pointInPoly(px, pz, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, zi] = poly[i];
      const [xj, zj] = poly[j];
      const intersect = ((zi > pz) !== (zj > pz)) &&
        (px < (xj - xi) * (pz - zi) / ((zj - zi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function findRoomAt(fid, x, z) {
    const def = FLOOR_DEFS[fid];
    for (const r of def.rooms) {
      if (pointInPoly(x, z, r.poly)) return r;
    }
    return null;
  }

  // 各階の部屋ポリゴンからスナップ用の壁一覧を自動構築
  const FLOOR_WALLS = {};
  const WALL_LABEL = { n: '北壁', s: '南壁', e: '東壁', w: '西壁' };
  const OPP_DIR = { n: 's', s: 'n', e: 'w', w: 'e' };

  function buildFloorWalls(fid) {
    const def = FLOOR_DEFS[fid];
    const walls = [];
    for (const r of def.rooms) {
      const p = r.poly;
      const sign = signedArea(p) > 0 ? 1 : -1;
      for (let i = 0; i < p.length; i++) {
        const a = p[i];
        const b = p[(i + 1) % p.length];
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        // 室内向き法線（画面座標 +x東, +z南）
        const nx = sign > 0 ? -dz / len : dz / len;
        const nz = sign > 0 ? dx / len : -dx / len;
        let blowDir, wallDir;
        if (Math.abs(nx) > Math.abs(nz)) {
          blowDir = nx > 0 ? 'e' : 'w';
          wallDir = nx > 0 ? 'w' : 'e'; // 室内向きが東なら、それは部屋の西壁
        } else {
          blowDir = nz > 0 ? 's' : 'n';
          wallDir = nz > 0 ? 'n' : 's'; // 室内向きが南なら、それは部屋の北壁
        }
        const eps = 0.02;
        const exterior =
          (Math.abs(a[0]) < eps && Math.abs(b[0]) < eps) ||
          (Math.abs(a[0] - BUILDING.width) < eps && Math.abs(b[0] - BUILDING.width) < eps) ||
          (Math.abs(a[1]) < eps && Math.abs(b[1]) < eps) ||
          (Math.abs(a[1] - BUILDING.depth) < eps && Math.abs(b[1] - BUILDING.depth) < eps) ||
          (fid === 'f3' && Math.abs(a[0] - 0.91) < eps && Math.abs(b[0] - 0.91) < eps && Math.max(a[1], b[1]) <= 2.1);

        walls.push({
          id: `${fid}_${r.id}_w${i}`,
          roomId: r.id,
          roomKind: r.kind,
          roomLabel: r.label,
          a, b, len,
          nx, nz,
          wallDir,   // 部屋から見た壁の方位 ('n'|'s'|'e'|'w')
          blowDir,   // 室内向き方位 ('s'|'n'|'w'|'e')
          exterior,
          outletOnly: false,
          label: `${r.label} ${WALL_LABEL[wallDir]}`,
        });
      }
    }
    for (const ew of def.extraWalls || []) {
      const len = Math.hypot(ew.b[0] - ew.a[0], ew.b[1] - ew.a[1]);
      const nMap = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
      const [nx, nz] = nMap[ew.blowDir || ew.dir];
      walls.push({
        id: `${fid}_${ew.id}`,
        roomId: ew.roomId,
        roomKind: 'focus',
        roomLabel: (def.rooms.find(r => r.id === ew.roomId) || {}).label || '',
        a: ew.a, b: ew.b, len,
        nx, nz,
        wallDir: ew.dir,
        blowDir: ew.blowDir || ew.dir,
        exterior: !!ew.exterior,
        outletOnly: !!ew.outletOnly,
        label: ew.label,
      });
    }
    return walls;
  }

  for (const fid of Object.keys(FLOOR_DEFS)) {
    FLOOR_WALLS[fid] = buildFloorWalls(fid);
  }

  function projectToSegment(px, pz, a, b) {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-9) return { x: a[0], z: a[1], t: 0, dist: Math.hypot(px - a[0], pz - a[1]) };
    let t = ((px - a[0]) * dx + (pz - a[1]) * dz) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const x = a[0] + dx * t;
    const z = a[1] + dz * t;
    return { x, z, t, dist: Math.hypot(px - x, pz - z) };
  }

  function snapPointToWall(fid, px, pz, opts) {
    opts = opts || {};
    const forAc = !!opts.forAc;
    const snapStep = opts.snapStep !== undefined ? opts.snapStep : 0.05;
    const margin = opts.margin !== undefined ? opts.margin : 0.08;
    const allWalls = FLOOR_WALLS[fid].filter(w => !forAc || !w.outletOnly);
    let candidates = [];
    if (opts.preferRoomId) {
      candidates = allWalls.filter(w => w.roomId === opts.preferRoomId);
    }
    if (!candidates.length) {
      const room = findRoomAt(fid, px, pz);
      if (room) candidates = allWalls.filter(w => w.roomId === room.id);
    }
    if (!candidates.length) candidates = allWalls;

    let best = null;
    for (const w of candidates) {
      const pr = projectToSegment(px, pz, w.a, w.b);
      if (!best || pr.dist < best.dist) {
        best = { wall: w, ...pr };
      }
    }
    if (!best) return null;

    const w = best.wall;
    // 端からの余白を保ってスナップ
    const effMargin = Math.min(margin, w.len * 0.45);
    let distAlong = best.t * w.len;
    if (snapStep > 0) {
      distAlong = Math.round(distAlong / snapStep) * snapStep;
    }
    distAlong = Math.max(effMargin, Math.min(w.len - effMargin, distAlong));
    const t = distAlong / w.len;
    const sx = +(w.a[0] + (w.b[0] - w.a[0]) * t).toFixed(3);
    const sz = +(w.a[1] + (w.b[1] - w.a[1]) * t).toFixed(3);

    // 北端または西端からの距離（建築打合せで使いやすい表記）
    const isHoriz = Math.abs(w.a[1] - w.b[1]) < 0.02;
    const startRef = isHoriz ? Math.min(w.a[0], w.b[0]) : Math.min(w.a[1], w.b[1]);
    const fromRef = Math.round(((isHoriz ? sx : sz) - startRef) * 1000);
    const refText = isHoriz ? `西端から ${fromRef.toLocaleString()}mm` : `北端から ${fromRef.toLocaleString()}mm`;

    return {
      x: sx,
      z: sz,
      wall: w,
      wallDir: w.wallDir,
      blowDir: w.blowDir,
      roomId: w.roomId,
      roomLabel: w.roomLabel,
      exterior: w.exterior,
      dist: best.dist,
      fromRef,
      refText,
      posDesc: `${w.label}（${refText}）`,
    };
  }

  // 外周（室外機用）にスナップ
  function snapToExteriorPerimeter(px, pz, offset) {
    offset = offset || 0.36;
    const W = BUILDING.width;
    const H = BUILDING.depth;
    const sides = [
      { side: 'n', a: [0.3, -offset], b: [W - 0.3, -offset] },
      { side: 's', a: [0.3, H + offset], b: [W - 0.3, H + offset] },
      { side: 'w', a: [-offset, 0.3], b: [-offset, H - 0.3] },
      { side: 'e', a: [W + offset, 0.3], b: [W + offset, H - 0.3] },
    ];
    let best = null;
    for (const s of sides) {
      const pr = projectToSegment(px, pz, s.a, s.b);
      if (!best || pr.dist < best.dist) best = { ...pr, side: s.side };
    }
    return [+(Math.round(best.x / 0.05) * 0.05).toFixed(2), +(Math.round(best.z / 0.05) * 0.05).toFixed(2)];
  }

  function localToWorld(item, lx, lz) {
    const rad = (item.rot || 0) * Math.PI / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    return [
      item.x + lx * cos - lz * sin,
      item.z + lx * sin + lz * cos,
    ];
  }

  function getFurnitureCorners(item) {
    const hw = item.w / 2;
    const hd = item.d / 2;
    return [
      localToWorld(item, -hw, -hd),
      localToWorld(item,  hw, -hd),
      localToWorld(item,  hw,  hd),
      localToWorld(item, -hw,  hd),
    ];
  }

  function getFurnitureBBox(item) {
    const pts = getFurnitureCorners(item);
    const xs = pts.map(p => p[0]);
    const zs = pts.map(p => p[1]);
    return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
  }

  // 枕位置とエアコン気流の干渉チェック・ドア開閉干渉チェック
  function runDesignChecks(fid, floorState) {
    const def = FLOOR_DEFS[fid];
    const warnings = [];
    const pillowHitAcIds = new Set();

    const dirVec = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

    // 1. エアコン気流とベッド枕チェック + 内壁チェック
    for (const ac of floorState.aircons) {
      const d = dirVec[ac.dir] || [0, 1];
      const p0 = [ac.x + d[0] * ac.d, ac.z + d[1] * ac.d];
      const allowedRooms = new Set([ac.roomId]);
      for (const pair of def.openPairs || []) {
        if (pair.includes(ac.roomId)) pair.forEach(id => allowedRooms.add(id));
      }

      // ベッド枕チェック（枕の中央・左右端のいずれかが気流内に入るか）
      for (const f of floorState.furniture) {
        if (f.type !== 'bed') continue;
        const samplePts = [
          localToWorld(f, 0, -f.d / 2 + 0.20),
          localToWorld(f, -f.w * 0.28, -f.d / 2 + 0.20),
          localToWorld(f,  f.w * 0.28, -f.d / 2 + 0.20),
        ];
        const centerPillow = samplePts[0];
        const bedRoom = findRoomAt(fid, centerPillow[0], centerPillow[1]);
        if (!bedRoom || !allowedRooms.has(bedRoom.id)) continue;

        let hitForward = null;
        for (const pt of samplePts) {
          const vx = pt[0] - p0[0];
          const vz = pt[1] - p0[1];
          const forward = vx * d[0] + vz * d[1];
          const lateral = Math.abs(vx * (-d[1]) + vz * d[0]);
          const dist = Math.hypot(vx, vz);
          const angle = Math.atan2(lateral, Math.max(forward, 0.001)) * 180 / Math.PI;
          // 吹出口前方 18cm 以上（真下を外れた前方）かつ到達距離・扇形内
          if (forward > 0.18 && dist < (ac.len || 2.8) + 0.15 && angle <= (ac.spread || 27) + 6) {
            hitForward = forward;
            break;
          }
        }

        if (hitForward !== null) {
          pillowHitAcIds.add(ac.id);
          const roomObj = def.rooms.find(r => r.id === bedRoom.id);
          warnings.push({
            level: 'warn',
            kind: 'ac-pillow',
            targetType: 'ac',
            targetId: ac.id,
            text: `${roomObj ? roomObj.label : ''}：エアコンの風が「${f.label || 'ベッド'}」の枕に当たりやすい配置です（吹出口前方 ${Math.round(hitForward * 100)}cm）`,
          });
        }
      }

      // 内壁設置チェック
      const snap = snapPointToWall(fid, ac.x, ac.z, { forAc: true, preferRoomId: ac.roomId, snapStep: 0, margin: 0 });
      if (snap && !snap.exterior && ac.piping === '標準（外壁貫通）') {
        warnings.push({
          level: 'info',
          kind: 'ac-interior-wall',
          targetType: 'ac',
          targetId: ac.id,
          text: `${snap.roomLabel}：エアコンが内壁に付いています。配管方式を「横貫」または「先行配管」に変更してルートを確認してください`,
        });
      }
    }

    // 2. 家具とドア開閉・折れ戸クリアランスの干渉チェック
    for (const f of floorState.furniture) {
      if (f.type === 'rug' || f.type === 'monitor') continue;
      const [fx0, fz0, fx1, fz1] = getFurnitureBBox(f);

      for (const dr of def.doors || []) {
        const r = Math.hypot(dr.from[0] - dr.c[0], dr.from[1] - dr.c[1]);
        // ドア軌跡の簡易AABB
        const dx0 = Math.min(dr.c[0], dr.from[0], dr.to[0]);
        const dx1 = Math.max(dr.c[0], dr.from[0], dr.to[0]);
        const dz0 = Math.min(dr.c[1], dr.from[1], dr.to[1]);
        const dz1 = Math.max(dr.c[1], dr.from[1], dr.to[1]);
        const ovX = Math.min(fx1, dx1) - Math.max(fx0, dx0);
        const ovZ = Math.min(fz1, dz1) - Math.max(fz0, dz0);
        if (ovX > 0.08 && ovZ > 0.08) {
          // 中心からドア蝶番までの最短距離が r 未満か
          const cx = Math.max(fx0, Math.min(dr.c[0], fx1));
          const cz = Math.max(fz0, Math.min(dr.c[1], fz1));
          if (Math.hypot(cx - dr.c[0], cz - dr.c[1]) < r - 0.05) {
            warnings.push({
              level: 'warn',
              kind: 'door-clash',
              targetType: 'furniture',
              targetId: f.id,
              text: `「${f.label || f.type}」が${dr.label || 'ドア'}の開閉軌跡と重なっています`,
            });
          }
        }
      }

      for (const cl of def.clearances || []) {
        const [cx0, cz0, cx1, cz1] = cl.r;
        const ovX = Math.min(fx1, cx1) - Math.max(fx0, cx0);
        const ovZ = Math.min(fz1, cz1) - Math.max(fz0, cz0);
        if (ovX > 0.08 && ovZ > 0.08) {
          warnings.push({
            level: 'info',
            kind: 'closet-clash',
            targetType: 'furniture',
            targetId: f.id,
            text: `「${f.label || f.type}」が収納の${cl.label}にかかっています`,
          });
        }
      }
    }

    // 3. 床暖房エリア上のアップコンセントチェック（2F）
    for (const o of floorState.outlets) {
      if (o.kind !== 'floor' || o.status === 'remove') continue;
      for (const fh of def.floorHeating || []) {
        const [x0, z0, x1, z1] = fh.r;
        if (o.x >= x0 && o.x <= x1 && o.z >= z0 && o.z <= z1) {
          warnings.push({
            level: 'warn',
            kind: 'floor-heating-outlet',
            targetType: 'outlet',
            targetId: o.id,
            text: `床コンセント「${o.label}」がガス床暖房エリア（${fh.label}）と重なっています`,
          });
        }
      }
    }

    return { warnings, pillowHitAcIds };
  }

  // 全階を通した変更一覧・概算費用の算出
  function summarizePlan(planData) {
    const changes = [];
    const acList = [];
    let totalCost = 0;
    let optionalCost = 0;
    let outletCounts = { keep: 0, move: 0, new: 0, remove: 0 };

    for (const fid of ['f1', 'f2', 'f3']) {
      const def = FLOOR_DEFS[fid];
      const fs = planData[fid];
      if (!fs) continue;

      let floorNum = 1;
      for (const o of fs.outlets) {
        outletCounts[o.status] = (outletCounts[o.status] || 0) + 1;
        if (o.status === 'keep') continue;
        const info = OUTLET_TYPES[o.kind] || OUTLET_TYPES.o;
        const cost = o.status === 'new' ? info.cost : 0;
        totalCost += cost;
        if (o.optional) optionalCost += cost;
        const room = def.rooms.find(r => r.id === o.roomId);
        const snap = o.wallDir !== 'free' ? snapPointToWall(fid, o.x, o.z, { preferRoomId: o.roomId, snapStep: 0, margin: 0 }) : null;
        changes.push({
          floorId: fid,
          floorName: def.shortName,
          num: floorNum++,
          id: o.id,
          roomName: room ? room.label : '—',
          posText: snap ? snap.posDesc : `床 (${Math.round(o.x * 1000)}, ${Math.round(o.z * 1000)})`,
          kind: o.kind,
          kindName: info.name,
          label: o.label || info.name,
          height: o.height,
          status: o.status,
          optional: !!o.optional,
          cost,
          note: o.note || '',
        });
      }

      for (const ac of fs.aircons) {
        const room = def.rooms.find(r => r.id === ac.roomId);
        const snap = snapPointToWall(fid, ac.x, ac.z, { forAc: true, preferRoomId: ac.roomId, snapStep: 0, margin: 0 });
        acList.push({
          floorId: fid,
          floorName: def.shortName,
          id: ac.id,
          roomName: room ? room.label : '—',
          posText: snap ? snap.posDesc : WALL_LABEL[OPP_DIR[ac.dir]] || '—',
          blowDir: { n: '北へ', s: '南へ', e: '東へ', w: '西へ' }[ac.dir] || '—',
          cap: ac.cap,
          voltage: ac.voltage,
          source: ac.source,
          piping: ac.piping,
          status: ac.status,
          note: ac.note || '',
        });
      }
    }

    return { changes, acList, totalCost, optionalCost, outletCounts };
  }

  global.FPData = {
    BUILDING,
    FLOOR_DEFS,
    FLOOR_WALLS,
    FURNITURE_CATALOG,
    FURNITURE_GROUPS,
    OUTLET_TYPES,
    OUTLET_STATUS,
    getAcDrawingLabel,
    HEIGHT_PRESETS,
    AC_CAPACITIES,
    AC_SOURCES,
    AC_PIPINGS,
    WALL_LABEL,
    OPP_DIR,
    createDrawingPreset,
    createProposalPreset,
    mkFurn,
    mkAc,
    mkOut,
    uid,
    pointInPoly,
    findRoomAt,
    snapPointToWall,
    snapToExteriorPerimeter,
    localToWorld,
    getFurnitureCorners,
    getFurnitureBBox,
    runDesignChecks,
    summarizePlan,
  };
})(window);
