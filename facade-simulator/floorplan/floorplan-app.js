/* ==========================================================================
   2次元平面図エディタ — インタラクティブ制御・状態管理・エクスポート
   ========================================================================== */
(function (global) {
  'use strict';

  const Data = global.FPData;
  const Render = global.FPRender;

  const STORAGE_KEY = 'home-tone-floorplan-v1';
  const MAX_HISTORY = 60;

  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  const clone = obj => JSON.parse(JSON.stringify(obj));

  /* ------------------------------------------------------------------------
     アプリ状態
     ------------------------------------------------------------------------ */
  const DRAWING_BASELINE = Data.createDrawingPreset();

  const defaultAppState = () => ({
    activePlan: 'A',
    activeFloor: 'f1', // 'f1' | 'f2' | 'f3' | 'all'
    plans: {
      A: { name: '案A（図面ベース）', data: Data.createDrawingPreset() },
      B: { name: '案B（配置案）',     data: Data.createProposalPreset() },
      C: { name: '案C（検討用）',     data: Data.createDrawingPreset() },
    },
    layers: {
      grid: true,
      dims: true,
      equipment: true,
      furniture: true,
      aircon: true,
      airflow: false,
      outdoor: true,
      pipes: false,
      outlets: true,
      heights: false,
      ghost: false,
    },
    furnOpacity: 25,  // 5〜100 (%) 家具の濃さ（極薄対応）
    snapMm: 50,       // 0 | 10 | 50 | 100
    gridMode: '910',  // '910' | '1m'
    leftTab: 'furn',  // 'furn' | 'ac' | 'outlet'
    continuousPlace: false,
  });

  let state = loadState();
  let selection = null;        // { type: 'furniture'|'ac'|'outlet', id }
  let tool = { mode: 'select' }; // { mode: 'select' } | { mode: 'measure' } | { mode: 'place-outlet', kind } | { mode: 'place-ac', capIdx }
  let measure = null;          // { a: [x,z], b: [x,z], active: bool }
  let snapGuides = [];
  let dragToast = null;

  // ズーム＆パン（SVG viewBox）
  const baseVB = Render.getBaseViewBox();
  let vb = { ...baseVB };

  // Undo / Redo スタック（プランごと）
  const history = { A: { undo: [], redo: [] }, B: { undo: [], redo: [] }, C: { undo: [], redo: [] } };

  // ポインタ操作状態
  let drag = null;
  let spaceDown = false;

  /* ------------------------------------------------------------------------
     永続化 & 履歴
     ------------------------------------------------------------------------ */
  function loadState() {
    const def = defaultAppState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const saved = JSON.parse(raw);
      if (!saved || !saved.plans || !saved.plans.A) return def;
      return {
        ...def,
        ...saved,
        layers: { ...def.layers, ...(saved.layers || {}) },
      };
    } catch (e) {
      return def;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* ignore quota / private mode */ }
  }

  function curPlan() {
    return state.plans[state.activePlan];
  }

  function curFloorData(fid) {
    const id = fid || (state.activeFloor === 'all' ? 'f1' : state.activeFloor);
    return curPlan().data[id];
  }

  function pushUndo() {
    const h = history[state.activePlan];
    h.undo.push(clone(curPlan().data));
    if (h.undo.length > MAX_HISTORY) h.undo.shift();
    h.redo = [];
    updateHistoryButtons();
  }

  function doUndo() {
    const h = history[state.activePlan];
    if (!h.undo.length) return;
    h.redo.push(clone(curPlan().data));
    curPlan().data = h.undo.pop();
    selection = null;
    saveState();
    renderAll();
  }

  function doRedo() {
    const h = history[state.activePlan];
    if (!h.redo.length) return;
    h.undo.push(clone(curPlan().data));
    curPlan().data = h.redo.pop();
    selection = null;
    saveState();
    renderAll();
  }

  function updateHistoryButtons() {
    const h = history[state.activePlan];
    const u = $('#undoBtn'), r = $('#redoBtn');
    if (u) u.disabled = !h.undo.length;
    if (r) r.disabled = !h.redo.length;
  }

  /* ------------------------------------------------------------------------
     座標・選択ヘルパ
     ------------------------------------------------------------------------ */
  function clientToWorld(svgEl, clientX, clientY) {
    const pt = svgEl.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svgEl.getScreenCTM();
    if (!ctm) return [0, 0];
    const svgPt = pt.matrixTransform(ctm.inverse());
    return Render.svgToWorld(svgPt.x, svgPt.y);
  }

  function snapVal(v) {
    if (!state.snapMm) return +v.toFixed(3);
    const step = state.snapMm / 1000;
    return +(Math.round(v / step) * step).toFixed(3);
  }

  function getSelectedItem() {
    if (!selection || state.activeFloor === 'all') return null;
    const fs = curFloorData();
    if (selection.type === 'furniture') return fs.furniture.find(i => i.id === selection.id) || null;
    if (selection.type === 'ac') return fs.aircons.find(i => i.id === selection.id) || null;
    if (selection.type === 'outlet') return fs.outlets.find(i => i.id === selection.id) || null;
    return null;
  }

  function setSelection(sel) {
    selection = sel;
    renderCanvas();
    renderInspector();
  }

  function setTool(nextTool) {
    tool = nextTool;
    if (tool.mode !== 'measure') measure = null;
    updateToolBanner();
    renderPalette();
    renderCanvas();
  }

  /* ------------------------------------------------------------------------
     家具の壁面スナップ
     ------------------------------------------------------------------------ */
  function snapFurnitureToWalls(fid, item) {
    snapGuides = [];
    const rotNorm = ((Math.round(item.rot || 0) % 90) + 90) % 90;
    if (!state.snapMm || rotNorm !== 0) return;

    const [x0, z0, x1, z1] = Data.getFurnitureBBox(item);
    const hw = (x1 - x0) / 2;
    const hd = (z1 - z0) / 2;
    const room = Data.findRoomAt(fid, item.x, item.z);
    const walls = room
      ? Data.FLOOR_WALLS[fid].filter(w => w.roomId === room.id && !w.outletOnly)
      : Data.FLOOR_WALLS[fid].filter(w => !w.outletOnly);

    const thresh = 0.09; // 90mm 以内で壁にピタッと吸着
    const gap = 0.02;    // 巾木クリアランス 20mm
    let bestDx = null, bestGuideX = null;
    let bestDz = null, bestGuideZ = null;

    for (const w of walls) {
      const isVert = Math.abs(w.a[0] - w.b[0]) < 0.02;
      const isHoriz = Math.abs(w.a[1] - w.b[1]) < 0.02;
      if (isVert) {
        const wx = w.a[0];
        const minZ = Math.min(w.a[1], w.b[1]), maxZ = Math.max(w.a[1], w.b[1]);
        if (z1 < minZ - 0.1 || z0 > maxZ + 0.1) continue;
        // 家具の左端が壁(西壁)に近い
        if (w.nx > 0 && Math.abs(x0 - (wx + gap)) < thresh) {
          const d = (wx + gap + hw) - item.x;
          if (bestDx === null || Math.abs(d) < Math.abs(bestDx)) {
            bestDx = d; bestGuideX = [wx, minZ, wx, maxZ];
          }
        }
        // 家具の右端が壁(東壁)に近い
        if (w.nx < 0 && Math.abs(x1 - (wx - gap)) < thresh) {
          const d = (wx - gap - hw) - item.x;
          if (bestDx === null || Math.abs(d) < Math.abs(bestDx)) {
            bestDx = d; bestGuideX = [wx, minZ, wx, maxZ];
          }
        }
      } else if (isHoriz) {
        const wz = w.a[1];
        const minX = Math.min(w.a[0], w.b[0]), maxX = Math.max(w.a[0], w.b[0]);
        if (x1 < minX - 0.1 || x0 > maxX + 0.1) continue;
        // 家具の上端が北壁に近い
        if (w.nz > 0 && Math.abs(z0 - (wz + gap)) < thresh) {
          const d = (wz + gap + hd) - item.z;
          if (bestDz === null || Math.abs(d) < Math.abs(bestDz)) {
            bestDz = d; bestGuideZ = [minX, wz, maxX, wz];
          }
        }
        // 家具の下端が南壁に近い
        if (w.nz < 0 && Math.abs(z1 - (wz - gap)) < thresh) {
          const d = (wz - gap - hd) - item.z;
          if (bestDz === null || Math.abs(d) < Math.abs(bestDz)) {
            bestDz = d; bestGuideZ = [minX, wz, maxX, wz];
          }
        }
      }
    }

    if (bestDx !== null) {
      item.x = +(item.x + bestDx).toFixed(3);
      snapGuides.push(bestGuideX);
    }
    if (bestDz !== null) {
      item.z = +(item.z + bestDz).toFixed(3);
      snapGuides.push(bestGuideZ);
    }
  }

  /* ------------------------------------------------------------------------
     アイテム追加・削除・複製
     ------------------------------------------------------------------------ */
  function defaultDropPoint(fid) {
    if (fid === 'f1') return [8.64, 2.20];
    if (fid === 'f2') return [2.50, 2.00];
    return [2.25, 2.20];
  }

  function addFurniture(catItem) {
    if (state.activeFloor === 'all') {
      state.activeFloor = 'f2';
      renderFloorTabs();
    }
    const fid = state.activeFloor;
    const [dx, dz] = defaultDropPoint(fid);
    // 既存と完全に重ならないよう少しずらす
    const fs = curFloorData(fid);
    const jitter = (fs.furniture.length % 5) * 0.12 - 0.24;
    pushUndo();
    const f = Data.mkFurn(catItem.type, +(dx + jitter).toFixed(2), +(dz + jitter).toFixed(2), 0, {
      w: catItem.w,
      d: catItem.d,
      label: catItem.label,
      fill: catItem.fill,
      stroke: catItem.stroke,
    });
    fs.furniture.push(f);
    state.layers.furniture = true;
    saveState();
    setTool({ mode: 'select' });
    setSelection({ type: 'furniture', id: f.id });
    renderLayerChecks();
    renderSummaryBadge();
  }

  function placeOutletAt(fid, wx, wz, kind) {
    const info = Data.OUTLET_TYPES[kind] || Data.OUTLET_TYPES.o;
    pushUndo();
    const fs = curFloorData(fid);
    let o;
    if (info.freePos) {
      const room = Data.findRoomAt(fid, wx, wz);
      o = Data.mkOut(kind, snapVal(wx), snapVal(wz), 'free', room ? room.id : '', {
        status: 'new',
        label: info.name,
      });
    } else {
      const sn = Data.snapPointToWall(fid, wx, wz, { snapStep: state.snapMm ? state.snapMm / 1000 : 0.01 });
      o = Data.mkOut(kind, sn ? sn.x : snapVal(wx), sn ? sn.z : snapVal(wz), sn ? sn.wallDir : 'n', sn ? sn.roomId : '', {
        status: 'new',
        label: info.name,
      });
    }
    fs.outlets.push(o);
    state.layers.outlets = true;
    saveState();
    if (!state.continuousPlace) {
      setTool({ mode: 'select' });
    }
    setSelection({ type: 'outlet', id: o.id });
    renderLayerChecks();
    renderSummaryBadge();
  }

  function placeAcAt(fid, wx, wz, capIdx) {
    const capObj = Data.AC_CAPACITIES[capIdx] || Data.AC_CAPACITIES[0];
    const sn = Data.snapPointToWall(fid, wx, wz, { forAc: true, snapStep: 0.05, margin: 0.42 });
    if (!sn) return;
    pushUndo();
    const fs = curFloorData(fid);
    const outPt = Data.snapToExteriorPerimeter(sn.x, sn.z, 0.36);
    const ac = Data.mkAc(sn.x, sn.z, sn.blowDir, sn.roomId, {
      cap: capObj.cap,
      voltage: capObj.voltage,
      len: capObj.len,
      source: '新規購入',
      piping: sn.exterior ? '標準（外壁貫通）' : '横貫（内壁経由）',
      status: 'new',
      outdoor: outPt,
      pipePts: sn.exterior ? [] : [[+(sn.x + (outPt[0] - sn.x) * 0.45).toFixed(2), +(sn.z + (outPt[1] - sn.z) * 0.45).toFixed(2)]],
    });
    fs.aircons.push(ac);
    state.layers.aircon = true;
    saveState();
    setTool({ mode: 'select' });
    setSelection({ type: 'ac', id: ac.id });
    renderLayerChecks();
    renderSummaryBadge();
  }

  function deleteSelected() {
    if (!selection || state.activeFloor === 'all') return;
    const fs = curFloorData();
    pushUndo();
    if (selection.type === 'furniture') fs.furniture = fs.furniture.filter(i => i.id !== selection.id);
    else if (selection.type === 'ac') fs.aircons = fs.aircons.filter(i => i.id !== selection.id);
    else if (selection.type === 'outlet') fs.outlets = fs.outlets.filter(i => i.id !== selection.id);
    selection = null;
    saveState();
    renderAll();
  }

  function duplicateSelected() {
    const item = getSelectedItem();
    if (!item || state.activeFloor === 'all') return;
    const fs = curFloorData();
    pushUndo();
    const copy = clone(item);
    copy.id = Data.uid(selection.type === 'furniture' ? 'f' : selection.type === 'ac' ? 'ac' : 'el');
    if (selection.type === 'furniture') {
      copy.x = +(copy.x + 0.25).toFixed(3);
      copy.z = +(copy.z + 0.25).toFixed(3);
      fs.furniture.push(copy);
    } else if (selection.type === 'outlet') {
      copy.x = +(copy.x + (copy.wallDir === 'n' || copy.wallDir === 's' ? 0.28 : 0)).toFixed(3);
      copy.z = +(copy.z + (copy.wallDir === 'e' || copy.wallDir === 'w' ? 0.28 : 0)).toFixed(3);
      copy.status = 'new';
      fs.outlets.push(copy);
    } else if (selection.type === 'ac') {
      copy.status = 'new';
      fs.aircons.push(copy);
    }
    saveState();
    setSelection({ type: selection.type, id: copy.id });
    renderSummaryBadge();
  }

  /* ------------------------------------------------------------------------
     SVG キャンバス描画 & ビューポートズーム
     ------------------------------------------------------------------------ */
  function applyViewBox() {
    const svg = $('#fpSvg');
    if (svg) svg.setAttribute('viewBox', `${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}`);
    const zPct = Math.round((baseVB.w / vb.w) * 100);
    const lbl = $('#zoomLabel');
    if (lbl) lbl.textContent = `${zPct}%`;
  }

  function zoomBy(factor, anchorSvgX, anchorSvgY) {
    const minW = baseVB.w / 4.2;
    const maxW = baseVB.w * 1.4;
    const newW = Math.max(minW, Math.min(maxW, vb.w * factor));
    const ratio = newW / vb.w;
    const newH = vb.h * ratio;
    const ax = anchorSvgX !== undefined ? anchorSvgX : vb.x + vb.w / 2;
    const ay = anchorSvgY !== undefined ? anchorSvgY : vb.y + vb.h / 2;
    vb.x = ax - (ax - vb.x) * ratio;
    vb.y = ay - (ay - vb.y) * ratio;
    vb.w = newW;
    vb.h = newH;
    applyViewBox();
  }

  function resetView() {
    vb = { ...baseVB };
    applyViewBox();
  }

  function getOtherOutdoorsForF1() {
    const plan = curPlan().data;
    const refs = [];
    for (const oid of ['f2', 'f3']) {
      const oDef = Data.FLOOR_DEFS[oid];
      const oFs = plan[oid];
      if (!oFs) continue;
      for (const ac of oFs.aircons || []) {
        if (!ac.outdoor) continue;
        const rm = oDef.rooms.find(r => r.id === ac.roomId);
        refs.push({ pos: ac.outdoor, label: `${oDef.name}${rm ? rm.label : ''}`, status: ac.status });
      }
    }
    return refs;
  }

  function renderCanvas() {
    const singleWrap = $('#singleCanvasWrap');
    const allWrap = $('#allFloorsWrap');

    if (state.activeFloor === 'all') {
      singleWrap.hidden = true;
      allWrap.hidden = false;
      renderAllFloorsView();
      return;
    }

    singleWrap.hidden = false;
    allWrap.hidden = true;

    const fid = state.activeFloor;
    const fs = curFloorData(fid);
    const checks = Data.runDesignChecks(fid, fs);
    const { defs, body } = Render.renderFloorInner(fid, fs, {
      layers: state.layers,
      furnOpacity: (state.furnOpacity != null ? state.furnOpacity : 25) / 100,
      gridMode: state.gridMode,
      selection,
      checks,
      ghostState: state.layers.ghost ? DRAWING_BASELINE[fid] : null,
      otherOutdoors: fid === 'f1' ? getOtherOutdoorsForF1() : null,
      snapGuides,
      dragToast,
      measure,
      prefix: 'main_' + fid,
    });

    const svg = $('#fpSvg');
    svg.innerHTML = `<defs><style>.fp-lbl{paint-order:stroke;stroke:#ffffff;stroke-width:3px;stroke-linejoin:round}</style>${defs}</defs>${body}`;
    svg.classList.toggle('is-placing', tool.mode === 'place-outlet' || tool.mode === 'place-ac');
    svg.classList.toggle('is-measuring', tool.mode === 'measure');
    applyViewBox();
    const barWarnings = state.layers.airflow
      ? checks.warnings
      : checks.warnings.filter(w => w.kind !== 'ac-pillow');
    renderWarningsBar(barWarnings);
  }

  function renderAllFloorsView() {
    const wrap = $('#allFloorsWrap');
    const cards = ['f1', 'f2', 'f3'].map(fid => {
      const def = Data.FLOOR_DEFS[fid];
      const fs = curFloorData(fid);
      const checks = Data.runDesignChecks(fid, fs);
      const svgStr = Render.renderFloorSVG(fid, fs, {
        layers: state.layers,
        furnOpacity: (state.furnOpacity != null ? state.furnOpacity : 25) / 100,
        gridMode: state.gridMode,
        checks,
        ghostState: state.layers.ghost ? DRAWING_BASELINE[fid] : null,
        otherOutdoors: fid === 'f1' ? getOtherOutdoorsForF1() : null,
        prefix: 'all_' + fid,
      });
      const warnCount = checks.warnings.filter(w => w.level === 'warn').length;
      return `<section class="all-floor-card">
        <header class="all-floor-head">
          <div>
            <strong>${def.title}</strong>
            <span class="pill-muted">家具 ${fs.furniture.length}・AC ${fs.aircons.length}・電気 ${fs.outlets.filter(o => o.status !== 'remove').length}</span>
            ${warnCount ? `<span class="pill-warn">⚠ 要確認 ${warnCount}件</span>` : ''}
          </div>
          <button type="button" class="btn small primary" data-jump-floor="${fid}">この階を編集</button>
        </header>
        <div class="all-floor-svg" data-jump-floor="${fid}">${svgStr}</div>
      </section>`;
    }).join('');
    wrap.innerHTML = cards;
  }

  function renderWarningsBar(warnings) {
    const bar = $('#warningsBar');
    if (!bar) return;
    if (!warnings || !warnings.length) {
      bar.hidden = true;
      bar.innerHTML = '';
      return;
    }
    bar.hidden = false;
    bar.innerHTML = warnings.map((w, i) => `
      <button type="button" class="warn-chip ${w.level}" data-warn-idx="${i}" data-wtype="${w.targetType}" data-wid="${w.targetId}">
        <span>${w.level === 'warn' ? '⚠' : 'ℹ'}</span>
        <span>${escapeHtml(w.text)}</span>
      </button>
    `).join('');
  }

  /* ------------------------------------------------------------------------
     左パネル（パレット）描画
     ------------------------------------------------------------------------ */
  function renderPalette() {
    $$('#leftTabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ltab === state.leftTab)));
    const body = $('#leftBody');

    if (state.leftTab === 'furn') {
      const groups = Data.FURNITURE_GROUPS.map(g => {
        const items = Data.FURNITURE_CATALOG.filter(c => c.group === g.id);
        return `<div class="pal-group">
          <h3>${g.label}</h3>
          <div class="pal-grid">
            ${items.map((c, idx) => {
              const gIdx = Data.FURNITURE_CATALOG.indexOf(c);
              return `<button type="button" class="pal-btn" data-add-furn="${gIdx}">
                <span class="pal-sw" style="background:${c.fill};border-color:${c.stroke}"></span>
                <span class="pal-name">${escapeHtml(c.name)}</span>
                <span class="pal-dim">${Math.round(c.w * 1000)}×${Math.round(c.d * 1000)}</span>
              </button>`;
            }).join('')}
          </div>
        </div>`;
      }).join('');
      body.innerHTML = `<p class="pal-hint">クリックすると現在の階へ追加されます。平面図上でドラッグ移動・四隅リサイズ・上部ハンドルで回転できます。</p>${groups}`;
    } else if (state.leftTab === 'ac') {
      body.innerHTML = `
        <p class="pal-hint">追加したい能力を選び、平面図の壁をクリックして配置します。配置後は壁沿いにドラッグ移動・室外機や横貫配管ルートも編集できます。</p>
        <div class="pal-group">
          <h3>エアコンを追加（壁をクリック）</h3>
          <div class="pal-list">
            ${Data.AC_CAPACITIES.map((c, i) => {
              const active = tool.mode === 'place-ac' && tool.capIdx === i;
              return `<button type="button" class="pal-row${active ? ' active' : ''}" data-place-ac="${i}">
                <span class="pal-sym">${Render.renderPaletteSymbol('ac', '#dc2626')}</span>
                <span class="pal-row-main">
                  <b>${escapeHtml(c.cap)}</b>
                  <small>${c.voltage}・気流目安 ${c.len}m</small>
                </span>
              </button>`;
            }).join('')}
          </div>
        </div>
        <div class="pal-group">
          <h3>配置チェックの目安（図面P.6より）</h3>
          <ul class="pal-notes">
            <li>室内機サイズ目安：W730〜800 × H250〜295 × D250〜380mm</li>
            <li>寝室は<b>枕を気流の正面から外す</b>（真下 or 別の壁）</li>
            <li>内壁設置時は<b>横貫配管</b>または<b>先行配管（¥15,000）</b>を確認</li>
            <li>北側隣地離れは約590mm（2段積架台 ¥26,250 も可）</li>
          </ul>
        </div>
      `;
    } else if (state.leftTab === 'outlet') {
      body.innerHTML = `
        <p class="pal-hint">記号を選んで平面図の壁（または床）をクリックして配置します。ドラッグで壁に沿って移動し、角からの mm 寸法を確認できます。</p>
        <label class="pal-chk"><input type="checkbox" id="contPlaceChk" ${state.continuousPlace ? 'checked' : ''}> 連続配置モード（クリックするたびに追加）</label>
        <div class="pal-group">
          <h3>コンセント・配線・スイッチを追加</h3>
          <div class="pal-list">
            ${Object.entries(Data.OUTLET_TYPES).map(([k, info]) => {
              const active = tool.mode === 'place-outlet' && tool.kind === k;
              const costTxt = info.cost ? `新設 ¥${info.cost.toLocaleString()}` : '標準/調整';
              return `<button type="button" class="pal-row${active ? ' active' : ''}" data-place-outlet="${k}">
                <span class="pal-sym">${Render.renderPaletteSymbol(k, '#dc2626')}</span>
                <span class="pal-row-main">
                  <b>${escapeHtml(info.name)}</b>
                  <small>標準 FL+${info.defH}mm・${costTxt}</small>
                </span>
              </button>`;
            }).join('')}
          </div>
        </div>
      `;
    }
  }

  /* ------------------------------------------------------------------------
     右パネル（プロパティインスペクタ / 階サマリー）描画
     ------------------------------------------------------------------------ */
  function renderInspector() {
    const el = $('#inspectorBody');
    if (state.activeFloor === 'all') {
      const sum = Data.summarizePlan(curPlan().data);
      el.innerHTML = `
        <div class="insp-sec">
          <h3>全階サマリー（${escapeHtml(curPlan().name)}）</h3>
          <div class="stat-grid">
            <div class="stat-box"><span>エアコン</span><b>${sum.acList.length} 台</b></div>
            <div class="stat-box"><span>コンセント新設</span><b>${sum.outletCounts.new || 0} 箇所</b></div>
            <div class="stat-box"><span>移設・高さ変更</span><b>${sum.outletCounts.move || 0} 箇所</b></div>
            <div class="stat-box accent"><span>新設概算</span><b>¥${sum.totalCost.toLocaleString()}</b></div>
          </div>
          <p class="note">各階の図をクリックすると、その階の編集モードに入ります。</p>
          <button type="button" class="btn primary full" id="inspOpenTable">変更一覧・概算表を開く</button>
        </div>
      `;
      return;
    }

    const fid = state.activeFloor;
    const def = Data.FLOOR_DEFS[fid];
    const fs = curFloorData(fid);
    const item = getSelectedItem();

    if (!item) {
      // 未選択時：この階のアイテム一覧＆クイック選択
      const checks = Data.runDesignChecks(fid, fs);
      const sum = Data.summarizePlan(curPlan().data);
      el.innerHTML = `
        <div class="insp-sec">
          <h3>${def.name}の配置概要</h3>
          <div class="stat-grid">
            <div class="stat-box"><span>家具</span><b>${fs.furniture.length}</b></div>
            <div class="stat-box"><span>エアコン</span><b>${fs.aircons.length}</b></div>
            <div class="stat-box"><span>電気・配線</span><b>${fs.outlets.filter(o => o.status !== 'remove').length}</b></div>
            <div class="stat-box accent"><span>全階新設概算</span><b>¥${sum.totalCost.toLocaleString()}</b></div>
          </div>
          <p class="note">図上の家具・エアコン・コンセントをクリックすると、ここで寸法・高さ・ステータスを詳細編集できます。</p>
        </div>

        <div class="insp-sec">
          <h3>配置チェック（${checks.warnings.length}件）</h3>
          ${checks.warnings.length
            ? `<ul class="check-list">${checks.warnings.map(w => `
                <li><button type="button" class="check-item ${w.level}" data-sel-type="${w.targetType}" data-sel-id="${w.targetId}">
                  <span>${w.level === 'warn' ? '⚠' : 'ℹ'}</span><span>${escapeHtml(w.text)}</span>
                </button></li>`).join('')}</ul>`
            : '<p class="ok-msg">✓ 枕への気流直撃やドア開閉の干渉は見つかりませんでした。</p>'
          }
        </div>

        <div class="insp-sec">
          <h3>${def.name}のエアコン（${fs.aircons.length}台）</h3>
          <ul class="obj-list">
            ${fs.aircons.map(ac => {
              const rm = def.rooms.find(r => r.id === ac.roomId);
              return `<li><button type="button" data-sel-type="ac" data-sel-id="${ac.id}">
                <b>${escapeHtml(rm ? rm.label : '—')}</b>
                <small>${escapeHtml(ac.cap)} / ${escapeHtml(ac.source)}</small>
              </button></li>`;
            }).join('') || '<li class="note">なし</li>'}
          </ul>
        </div>

        <div class="insp-sec">
          <h3>${def.name}の変更・新設コンセント</h3>
          <ul class="obj-list">
            ${fs.outlets.filter(o => o.status !== 'keep').map(o => {
              const st = Data.OUTLET_STATUS[o.status];
              return `<li><button type="button" data-sel-type="outlet" data-sel-id="${o.id}">
                <span><i class="dot" style="background:${st.color}"></i>${escapeHtml(o.label)}</span>
                <small>FL+${o.height}mm・${st.short}</small>
              </button></li>`;
            }).join('') || '<li class="note">図面からの変更はありません</li>'}
          </ul>
        </div>
      `;
      return;
    }

    if (selection.type === 'furniture') {
      const rm = Data.findRoomAt(fid, item.x, item.z);
      el.innerHTML = `
        <div class="insp-head">
          <div><span class="kind-pill furn">家具</span><h3>${escapeHtml(item.label || item.type)}</h3></div>
          <div class="insp-acts">
            <button type="button" class="btn small" id="btnDup" title="複製 (Ctrl+D)">複製</button>
            <button type="button" class="btn small danger" id="btnDel" title="削除 (Del)">削除</button>
          </div>
        </div>
        <div class="insp-sec">
          <div class="field">
            <label>表示名</label>
            <input type="text" id="fLabel" value="${escapeAttr(item.label || '')}">
          </div>
          <div class="field-row">
            <div class="field">
              <label>幅 W (mm)</label>
              <input type="number" id="fW" min="150" max="5000" step="10" value="${Math.round(item.w * 1000)}">
            </div>
            <div class="field">
              <label>奥行 D (mm)</label>
              <input type="number" id="fD" min="60" max="4000" step="10" value="${Math.round(item.d * 1000)}">
            </div>
          </div>
          <div class="field">
            <label>向き（角度）</label>
            <div class="rot-bar">
              <button type="button" class="btn small" data-rot-delta="-90">-90°</button>
              <button type="button" class="btn small" data-rot-delta="90">+90° (R)</button>
              <input type="number" id="fRot" step="15" value="${Math.round(item.rot || 0)}" style="width:74px">°
            </div>
          </div>
          <div class="field-row">
            <div class="field">
              <label>中心 X (mm)</label>
              <input type="number" id="fX" step="10" value="${Math.round(item.x * 1000)}">
            </div>
            <div class="field">
              <label>中心 Y (mm)</label>
              <input type="number" id="fZ" step="10" value="${Math.round(item.z * 1000)}">
            </div>
          </div>
          <div class="field">
            <label>塗り色</label>
            <div class="color-row">
              <input type="color" id="fFill" value="${item.fill || '#e2e8f0'}">
              <span class="note">配置先：${rm ? rm.label : '建物外'}</span>
            </div>
          </div>
          <div class="field">
            <label>メモ</label>
            <textarea id="fNote" rows="2" placeholder="配置上の検討メモ">${escapeHtml(item.note || '')}</textarea>
          </div>
        </div>
      `;
    } else if (selection.type === 'ac') {
      const sn = Data.snapPointToWall(fid, item.x, item.z, { forAc: true, preferRoomId: item.roomId, snapStep: 0, margin: 0 });
      const dirNames = { n: '北へ', s: '南へ', e: '東へ', w: '西へ' };
      el.innerHTML = `
        <div class="insp-head">
          <div><span class="kind-pill ac">エアコン</span><h3>${escapeHtml(sn ? sn.roomLabel : '室内機')}</h3></div>
          <div class="insp-acts">
            <button type="button" class="btn small danger" id="btnDel">削除</button>
          </div>
        </div>
        <div class="insp-sec">
          <div class="pos-box">
            <b>取付位置</b>
            <span>${escapeHtml(sn ? sn.posDesc : `${Math.round(item.x * 1000)}, ${Math.round(item.z * 1000)}`)}</span>
            <span>図面表記：<b>${escapeHtml(Data.getAcDrawingLabel(item).text)}</b></span>
            <span class="tag ${sn && sn.exterior ? 'ext' : 'int'}">${sn && sn.exterior ? '外壁' : '内壁（要ルート確認）'}</span>
          </div>
          <div class="field">
            <label>ステータス</label>
            <div class="seg full">
              ${[['keep', '図面どおり'], ['move', '移設'], ['new', '新設']].map(([k, l]) =>
                `<button type="button" data-ac-status="${k}" aria-pressed="${item.status === k}">${l}</button>`
              ).join('')}
            </div>
          </div>
          <div class="field">
            <label>能力・畳数目安</label>
            <select id="acCap">
              ${Data.AC_CAPACITIES.map(c => `<option value="${escapeAttr(c.cap)}" ${item.cap === c.cap ? 'selected' : ''}>${escapeHtml(c.cap)}</option>`).join('')}
            </select>
          </div>
          <div class="field-row">
            <div class="field">
              <label>手配区分</label>
              <select id="acSource">
                ${Data.AC_SOURCES.map(s => `<option value="${escapeAttr(s)}" ${item.source === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label>電圧</label>
              <select id="acVolt">
                <option value="100V" ${item.voltage === '100V' ? 'selected' : ''}>100V</option>
                <option value="200V" ${item.voltage === '200V' ? 'selected' : ''}>200V</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label>配管方式</label>
            <select id="acPiping">
              ${Data.AC_PIPINGS.map(p => `<option value="${escapeAttr(p)}" ${item.piping === p ? 'selected' : ''}>${escapeHtml(p)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>気流の到達表示（現在：${dirNames[item.dir]}・${(item.len || 2.8).toFixed(1)}m）</label>
            <input type="range" id="acLen" min="1.4" max="5.0" step="0.1" value="${item.len || 2.8}">
            <label class="pal-chk"><input type="checkbox" id="acShowAirflowChk" ${state.layers.airflow ? 'checked' : ''}> 平面図に気流（風）を表示する</label>
          </div>
          <div class="btn-row">
            <button type="button" class="btn small" id="acFlip">吹出方向を反転</button>
            <button type="button" class="btn small" id="acAddPipe">配管折れ点を追加</button>
            ${(item.pipePts && item.pipePts.length) ? '<button type="button" class="btn small" id="acClearPipe">折れ点クリア</button>' : ''}
          </div>
          <div class="btn-row">
            <button type="button" class="btn small" id="acToggleOut">${item.outdoor ? '室外機を非表示' : '室外機を表示'}</button>
            <button type="button" class="btn small primary" id="acAddPower">近くにAC電源を追加</button>
          </div>
          <div class="field">
            <label>メモ</label>
            <textarea id="acNote" rows="2" placeholder="横貫ルートや干渉確認メモ">${escapeHtml(item.note || '')}</textarea>
          </div>
        </div>
      `;
    } else if (selection.type === 'outlet') {
      const info = Data.OUTLET_TYPES[item.kind] || Data.OUTLET_TYPES.o;
      const sn = item.wallDir !== 'free' ? Data.snapPointToWall(fid, item.x, item.z, { preferRoomId: item.roomId, snapStep: 0, margin: 0 }) : null;
      const cost = item.status === 'new' ? info.cost : 0;
      el.innerHTML = `
        <div class="insp-head">
          <div><span class="kind-pill out">電気・配線</span><h3>${escapeHtml(info.name)}</h3></div>
          <div class="insp-acts">
            <button type="button" class="btn small" id="btnDup">複製</button>
            <button type="button" class="btn small danger" id="btnDel">削除</button>
          </div>
        </div>
        <div class="insp-sec">
          <div class="pos-box">
            <b>取付位置</b>
            <span>${escapeHtml(sn ? sn.posDesc : `自由配置 (${Math.round(item.x * 1000)}, ${Math.round(item.z * 1000)} mm)`)}</span>
            ${sn ? `<div class="nudge-row"><button type="button" class="btn xs" data-slide="-0.05">-50mm</button><button type="button" class="btn xs" data-slide="0.05">+50mm</button></div>` : ''}
          </div>
          <div class="field">
            <label>変更区分（図面比較）</label>
            <div class="seg full">
              ${Object.entries(Data.OUTLET_STATUS).map(([k, st]) =>
                `<button type="button" data-out-status="${k}" aria-pressed="${item.status === k}">${st.short}</button>`
              ).join('')}
            </div>
            <span class="note">費用目安：<b>${item.status === 'new' ? `¥${cost.toLocaleString()}` : (item.status === 'move' ? '¥0（配線前変更前提）' : '¥0')}</b></span>
          </div>
          <div class="field">
            <label>種類</label>
            <select id="oKind">
              ${Object.entries(Data.OUTLET_TYPES).map(([k, t]) =>
                `<option value="${k}" ${item.kind === k ? 'selected' : ''}>${escapeHtml(t.name)}${t.cost ? ` (¥${t.cost.toLocaleString()})` : ''}</option>`
              ).join('')}
            </select>
          </div>
          <div class="field">
            <label>取付高さ FL+ (mm)</label>
            <input type="number" id="oHeight" min="0" max="2400" step="50" value="${item.height || 0}">
            <div class="preset-chips">
              ${Data.HEIGHT_PRESETS.map(p => `<button type="button" class="chip-btn${item.height === p.h ? ' active' : ''}" data-set-h="${p.h}">${p.label}</button>`).join('')}
            </div>
          </div>
          <div class="field">
            <label>用途ラベル</label>
            <input type="text" id="oLabel" value="${escapeAttr(item.label || '')}">
          </div>
          <label class="pal-chk"><input type="checkbox" id="oFree" ${item.wallDir === 'free' ? 'checked' : ''}> 自由配置（壁スナップを解除して床・什器上へ）</label>
          <label class="pal-chk"><input type="checkbox" id="oOpt" ${item.optional ? 'checked' : ''}> 任意オプション（概算の任意内訳に含める）</label>
          <div class="field">
            <label>メモ</label>
            <textarea id="oNote" rows="2" placeholder="接続予定の家電や配線メモ">${escapeHtml(item.note || '')}</textarea>
          </div>
        </div>
      `;
    }
  }

  /* ------------------------------------------------------------------------
     ツールバー・タブ・バッジ更新
     ------------------------------------------------------------------------ */
  function renderFloorTabs() {
    $$('#floorSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.floor === state.activeFloor)));
  }

  function renderPlanTabs() {
    $$('#planSeg button').forEach(b => {
      const k = b.dataset.plan;
      b.setAttribute('aria-pressed', String(k === state.activePlan));
      b.textContent = `案${k}`;
      b.title = state.plans[k].name;
    });
    const pn = $('#planNameLabel');
    if (pn) pn.textContent = curPlan().name;
  }

  function renderLayerChecks() {
    $$('[data-layer]').forEach(cb => {
      cb.checked = !!state.layers[cb.dataset.layer];
    });
    const op = state.furnOpacity != null ? state.furnOpacity : 25;
    const opRange = $('#furnOpacityRange');
    const opVal = $('#furnOpacityVal');
    const opWrap = $('#furnOpacityWrap');
    if (opRange) {
      opRange.value = String(op);
      opRange.disabled = !state.layers.furniture;
    }
    if (opVal) opVal.textContent = `${op}%`;
    if (opWrap) opWrap.classList.toggle('is-disabled', !state.layers.furniture);
    const snapSel = $('#snapSelect');
    if (snapSel) snapSel.value = String(state.snapMm);
    const gridSel = $('#gridSelect');
    if (gridSel) gridSel.value = state.gridMode;
  }

  function renderSummaryBadge() {
    const sum = Data.summarizePlan(curPlan().data);
    const b = $('#costSummaryBadge');
    if (b) b.textContent = `変更 ${sum.changes.length}件・新設 ¥${sum.totalCost.toLocaleString()}`;
  }

  function updateToolBanner() {
    const banner = $('#toolBanner');
    const measureBtn = $('#measureBtn');
    if (measureBtn) measureBtn.setAttribute('aria-pressed', String(tool.mode === 'measure'));
    if (!banner) return;
    if (tool.mode === 'place-outlet') {
      const info = Data.OUTLET_TYPES[tool.kind];
      banner.hidden = false;
      banner.innerHTML = `<span><b>配置モード：</b>「${escapeHtml(info.name)}」を配置する壁（または位置）をクリックしてください</span><button type="button" class="btn xs" id="cancelToolBtn">終了 (Esc)</button>`;
    } else if (tool.mode === 'place-ac') {
      const c = Data.AC_CAPACITIES[tool.capIdx];
      banner.hidden = false;
      banner.innerHTML = `<span><b>配置モード：</b>エアコン「${escapeHtml(c.cap)}」を取り付ける壁をクリックしてください</span><button type="button" class="btn xs" id="cancelToolBtn">終了 (Esc)</button>`;
    } else if (tool.mode === 'measure') {
      banner.hidden = false;
      banner.innerHTML = `<span><b>距離計測ツール：</b>平面図上の2点をドラッグまたはクリックして実寸（mm）を計測します</span><button type="button" class="btn xs" id="cancelToolBtn">終了 (Esc)</button>`;
    } else {
      banner.hidden = true;
      banner.innerHTML = '';
    }
  }

  function renderAll() {
    renderFloorTabs();
    renderPlanTabs();
    renderLayerChecks();
    renderPalette();
    renderCanvas();
    renderInspector();
    renderSummaryBadge();
    updateHistoryButtons();
    updateToolBanner();
  }

  /* ------------------------------------------------------------------------
     一覧表・概算モーダル（＆印刷用シート＆CSV出力）
     ------------------------------------------------------------------------ */
  function openScheduleModal() {
    const sum = Data.summarizePlan(curPlan().data);
    const body = $('#scheduleBody');
    const acRows = sum.acList.map(a => `
      <tr>
        <td>${escapeHtml(a.floorName)}</td>
        <td>${escapeHtml(a.roomName)}</td>
        <td>${escapeHtml(a.posText)}</td>
        <td>${escapeHtml(a.blowDir)}</td>
        <td>${escapeHtml(a.cap)}</td>
        <td>${escapeHtml(a.source)}</td>
        <td>${escapeHtml(a.piping)}</td>
        <td><span class="st-pill st-${a.status}">${a.status === 'keep' ? '図面どおり' : (a.status === 'move' ? '移設' : '新設')}</span></td>
        <td>${escapeHtml(a.note)}</td>
      </tr>
    `).join('') || '<tr><td colspan="9" class="note">エアコンが配置されていません</td></tr>';

    const outRows = sum.changes.map(c => {
      const st = Data.OUTLET_STATUS[c.status];
      return `<tr>
        <td><span class="num-badge" style="background:${st.color}">${c.num}</span> ${escapeHtml(c.floorName)}</td>
        <td>${escapeHtml(c.roomName)}</td>
        <td>${escapeHtml(c.posText)}</td>
        <td>${escapeHtml(c.label)}${c.optional ? ' <span class="opt-tag">任意</span>' : ''}</td>
        <td>${escapeHtml(c.kindName)}</td>
        <td class="num">${c.height ? `FL+${c.height}` : '床'}</td>
        <td><span class="st-pill st-${c.status}">${st.short}</span></td>
        <td class="num">${c.cost ? '¥' + c.cost.toLocaleString() : (c.status === 'move' ? '¥0*' : '—')}</td>
      </tr>`;
    }).join('') || '<tr><td colspan="8" class="note">図面からの変更・新設はありません</td></tr>';

    body.innerHTML = `
      <div class="sched-summary">
        <div class="stat-box"><span>エアコン合計</span><b>${sum.acList.length} 台</b></div>
        <div class="stat-box"><span>新設コンセント等</span><b>${sum.outletCounts.new || 0} 箇所</b></div>
        <div class="stat-box"><span>移設・高さ変更</span><b>${sum.outletCounts.move || 0} 箇所</b></div>
        <div class="stat-box accent"><span>新設オプション概算</span><b>¥${sum.totalCost.toLocaleString()}</b></div>
      </div>
      ${sum.optionalCost > 0 ? `<p class="note">うち任意項目 ¥${sum.optionalCost.toLocaleString()}（省いた場合：<b>¥${(sum.totalCost - sum.optionalCost).toLocaleString()}</b>）</p>` : ''}
      <h4>エアコン配置一覧</h4>
      <div class="tblwrap"><table class="sched-tbl">
        <thead><tr><th>階</th><th>部屋</th><th>取付壁・位置</th><th>吹出</th><th>能力</th><th>手配</th><th>配管</th><th>区分</th><th>メモ</th></tr></thead>
        <tbody>${acRows}</tbody>
      </table></div>
      <h4>コンセント・配線 変更・新設一覧</h4>
      <div class="tblwrap"><table class="sched-tbl">
        <thead><tr><th>番号</th><th>部屋</th><th>取付壁・位置</th><th>用途</th><th>種類</th><th>高さ(mm)</th><th>区分</th><th>目安</th></tr></thead>
        <tbody>${outRows}</tbody>
      </table></div>
      <p class="note" style="margin-top:10px">※ 単価は 2026.11.10 図面一式 P.6「設備オプションリスト」より（2口 ¥6,000 / LAN CAT6A ¥27,000 / TV ¥15,000 / 専用回路 ¥40,000 / 防水 ¥9,000 / 壁掛TV空配管 ¥12,000 / アップコンセント ¥23,000 / ガスBOX ¥18,000）。*移設・高さ変更は配線工事前決定で ¥0 前提（工事後変更は別途出張費 ¥12,000）。</p>
    `;
    $('#scheduleModal').hidden = false;
  }

  function exportCSV() {
    const sum = Data.summarizePlan(curPlan().data);
    const escCsv = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const lines = [];
    lines.push(['種別', '階', '番号', '部屋', '取付位置', '用途・能力', '仕様・手配', '高さ/配管', '区分', '概算(円)', 'メモ'].map(escCsv).join(','));
    for (const a of sum.acList) {
      lines.push(['エアコン', a.floorName, '', a.roomName, a.posText, a.cap, `${a.source} / ${a.voltage}`, `${a.blowDir}・${a.piping}`, a.status, '', a.note].map(escCsv).join(','));
    }
    for (const c of sum.changes) {
      lines.push(['電気・配線', c.floorName, c.num, c.roomName, c.posText, c.label + (c.optional ? '（任意）' : ''), c.kindName, c.height ? `FL+${c.height}mm` : '床', Data.OUTLET_STATUS[c.status].label, c.cost, c.note].map(escCsv).join(','));
    }
    const bom = '\uFEFF';
    downloadBlob(new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), `floorplan-schedule-${state.activePlan}.csv`);
  }

  /* ------------------------------------------------------------------------
     PNG / SVG / JSON 書き出し・読み込み・印刷
     ------------------------------------------------------------------------ */
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function exportSVG(scope) {
    const floorIds = scope === 'all' ? ['f1', 'f2', 'f3'] : [state.activeFloor === 'all' ? 'f1' : state.activeFloor];
    const svgStr = Render.renderAllFloorsSVG(curPlan().data, {
      floorIds,
      layers: state.layers,
      furnOpacity: (state.furnOpacity != null ? state.furnOpacity : 25) / 100,
      gridMode: state.gridMode,
      ghostPlan: state.layers.ghost ? DRAWING_BASELINE : null,
      title: `${Data.BUILDING.planName} — ${curPlan().name}`,
    });
    downloadBlob(new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' }), `floorplan-${state.activePlan}-${scope}.svg`);
  }

  function exportPNG(scope) {
    const floorIds = scope === 'all' ? ['f1', 'f2', 'f3'] : [state.activeFloor === 'all' ? 'f1' : state.activeFloor];
    const svgStr = Render.renderAllFloorsSVG(curPlan().data, {
      floorIds,
      layers: state.layers,
      furnOpacity: (state.furnOpacity != null ? state.furnOpacity : 25) / 100,
      gridMode: state.gridMode,
      ghostPlan: state.layers.ghost ? DRAWING_BASELINE : null,
      title: `${Data.BUILDING.planName} — ${curPlan().name}`,
    });
    const img = new Image();
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      canvas.toBlob(pngBlob => {
        if (pngBlob) downloadBlob(pngBlob, `floorplan-${state.activePlan}-${scope}.png`);
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      alert('PNG画像の書き出しに失敗しました。SVG書き出しまたは印刷をお試しください。');
    };
    img.src = url;
  }

  function exportJSON() {
    const payload = {
      app: 'home-tone-floorplan',
      version: 1,
      savedAt: new Date().toISOString(),
      state,
    };
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const fname = `floorplan-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
    downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), fname);
  }

  async function importJSONFile(file) {
    let parsed;
    try { parsed = JSON.parse(await file.text()); } catch (e) { alert('JSONファイルとして読み込めませんでした。'); return; }
    if (!parsed || !parsed.state || !parsed.state.plans) {
      alert('この2D平面図エディタで書き出したファイルではありません。');
      return;
    }
    if (!confirm(`「${file.name}」を読み込みます。現在の編集内容は置き換わります。よろしいですか？`)) return;
    const def = defaultAppState();
    state = {
      ...def,
      ...parsed.state,
      layers: { ...def.layers, ...(parsed.state.layers || {}) },
    };
    selection = null;
    saveState();
    renderAll();
  }

  function printSheet() {
    const printEl = $('#printSheet');
    const sum = Data.summarizePlan(curPlan().data);
    const svgStr = Render.renderAllFloorsSVG(curPlan().data, {
      floorIds: ['f1', 'f2', 'f3'],
      layers: state.layers,
      furnOpacity: (state.furnOpacity != null ? state.furnOpacity : 25) / 100,
      gridMode: state.gridMode,
      ghostPlan: state.layers.ghost ? DRAWING_BASELINE : null,
      title: `${Data.BUILDING.planName} — ${curPlan().name}`,
    });
    const outRows = sum.changes.map(c => {
      const st = Data.OUTLET_STATUS[c.status];
      return `<tr><td>${c.num} (${c.floorName})</td><td>${escapeHtml(c.roomName)}</td><td>${escapeHtml(c.posText)}</td><td>${escapeHtml(c.label)}</td><td>${escapeHtml(c.kindName)}</td><td>${c.height ? 'FL+' + c.height : '床'}</td><td>${st.short}</td><td style="text-align:right">${c.cost ? '¥' + c.cost.toLocaleString() : '—'}</td></tr>`;
    }).join('');
    printEl.innerHTML = `
      <div class="print-svg">${svgStr}</div>
      <div class="print-tables">
        <h3>コンセント・配線 変更・新設一覧（合計目安：¥${sum.totalCost.toLocaleString()}）</h3>
        <table><thead><tr><th>番号</th><th>部屋</th><th>位置</th><th>用途</th><th>種類</th><th>高さ</th><th>区分</th><th>目安</th></tr></thead>
        <tbody>${outRows || '<tr><td colspan="8">変更なし</td></tr>'}</tbody></table>
      </div>
    `;
    window.print();
  }

  /* ------------------------------------------------------------------------
     ポインタインタラクション（SVG ドラッグ・リサイズ・回転・計測・パン＆ズーム）
     ------------------------------------------------------------------------ */
  function bindCanvasEvents() {
    const svg = $('#fpSvg');

    svg.addEventListener('wheel', e => {
      e.preventDefault();
      const pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      const svgPt = pt.matrixTransform(svg.getScreenCTM().inverse());
      const factor = e.deltaY > 0 ? 1.12 : 0.89;
      zoomBy(factor, svgPt.x, svgPt.y);
    }, { passive: false });

    svg.addEventListener('pointerdown', e => {
      if (state.activeFloor === 'all') return;
      const fid = state.activeFloor;
      const [wx, wz] = clientToWorld(svg, e.clientX, e.clientY);

      // 中ボタン or Space押下：パン
      if (e.button === 1 || spaceDown) {
        drag = { kind: 'pan', startX: e.clientX, startY: e.clientY, startVB: { ...vb } };
        svg.setPointerCapture(e.pointerId);
        return;
      }
      if (e.button !== 0) return;

      // 配置モード
      if (tool.mode === 'place-outlet') {
        placeOutletAt(fid, wx, wz, tool.kind);
        return;
      }
      if (tool.mode === 'place-ac') {
        placeAcAt(fid, wx, wz, tool.capIdx);
        return;
      }
      // 距離計測ツール
      if (tool.mode === 'measure') {
        const pt = [snapVal(wx), snapVal(wz)];
        measure = { a: pt, b: pt, active: true };
        drag = { kind: 'measure' };
        svg.setPointerCapture(e.pointerId);
        renderCanvas();
        return;
      }

      // ハンドル（回転・リサイズ・配管折れ点）
      const handleEl = e.target.closest('[data-handle]');
      if (handleEl) {
        const hType = handleEl.dataset.handle;
        const id = handleEl.dataset.id;
        const fs = curFloorData(fid);
        if (hType === 'rot') {
          const item = fs.furniture.find(i => i.id === id);
          if (item) {
            pushUndo();
            drag = { kind: 'rotate', item };
            svg.setPointerCapture(e.pointerId);
          }
          return;
        }
        if (hType.startsWith('resize-')) {
          const item = fs.furniture.find(i => i.id === id);
          if (item) {
            pushUndo();
            drag = {
              kind: 'resize',
              corner: hType.slice(7),
              item,
              orig: { x: item.x, z: item.z, w: item.w, d: item.d, rot: item.rot || 0 },
              startW: [wx, wz],
            };
            svg.setPointerCapture(e.pointerId);
          }
          return;
        }
        if (hType === 'pipe') {
          const ac = fs.aircons.find(i => i.id === id);
          const idx = +handleEl.dataset.idx;
          if (ac && ac.pipePts && ac.pipePts[idx]) {
            pushUndo();
            drag = { kind: 'pipe', ac, idx };
            svg.setPointerCapture(e.pointerId);
          }
          return;
        }
      }

      // アイテム（家具・エアコン・室外機・コンセント）
      const itemEl = e.target.closest('[data-type][data-id]');
      if (itemEl) {
        const type = itemEl.dataset.type;
        const id = itemEl.dataset.id;
        const fs = curFloorData(fid);
        if (type === 'furniture') {
          const item = fs.furniture.find(i => i.id === id);
          if (item) {
            selection = { type: 'furniture', id };
            drag = { kind: 'furniture', item, offX: item.x - wx, offZ: item.z - wz, moved: false };
            svg.setPointerCapture(e.pointerId);
            renderCanvas();
            renderInspector();
          }
          return;
        }
        if (type === 'ac') {
          const ac = fs.aircons.find(i => i.id === id);
          if (ac) {
            selection = { type: 'ac', id };
            drag = { kind: 'ac', ac, moved: false };
            svg.setPointerCapture(e.pointerId);
            renderCanvas();
            renderInspector();
          }
          return;
        }
        if (type === 'outdoor') {
          const ac = fs.aircons.find(i => i.id === id);
          if (ac) {
            selection = { type: 'ac', id };
            drag = { kind: 'outdoor', ac, moved: false };
            svg.setPointerCapture(e.pointerId);
            renderCanvas();
            renderInspector();
          }
          return;
        }
        if (type === 'outlet') {
          const o = fs.outlets.find(i => i.id === id);
          if (o) {
            selection = { type: 'outlet', id };
            drag = { kind: 'outlet', o, moved: false };
            svg.setPointerCapture(e.pointerId);
            renderCanvas();
            renderInspector();
          }
          return;
        }
      }

      // 背景クリック：選択解除＋ドラッグでパン
      if (selection) setSelection(null);
      drag = { kind: 'pan', startX: e.clientX, startY: e.clientY, startVB: { ...vb } };
      svg.setPointerCapture(e.pointerId);
    });

    svg.addEventListener('pointermove', e => {
      if (!drag) return;
      const fid = state.activeFloor;

      if (drag.kind === 'pan') {
        const rect = svg.getBoundingClientRect();
        const dx = (e.clientX - drag.startX) * (drag.startVB.w / rect.width);
        const dy = (e.clientY - drag.startY) * (drag.startVB.h / rect.height);
        vb.x = drag.startVB.x - dx;
        vb.y = drag.startVB.y - dy;
        applyViewBox();
        return;
      }

      const [wx, wz] = clientToWorld(svg, e.clientX, e.clientY);

      if (drag.kind === 'measure') {
        let bx = snapVal(wx), bz = snapVal(wz);
        if (e.shiftKey) {
          // 水平・垂直ロック
          if (Math.abs(bx - measure.a[0]) > Math.abs(bz - measure.a[1])) bz = measure.a[1];
          else bx = measure.a[0];
        }
        measure.b = [bx, bz];
        renderCanvas();
        return;
      }

      if (drag.kind === 'furniture') {
        if (!drag.moved) { pushUndo(); drag.moved = true; }
        drag.item.x = snapVal(wx + drag.offX);
        drag.item.z = snapVal(wz + drag.offZ);
        snapFurnitureToWalls(fid, drag.item);
        const rm = Data.findRoomAt(fid, drag.item.x, drag.item.z);
        dragToast = {
          x: drag.item.x,
          z: drag.item.z - drag.item.d / 2,
          text: `${rm ? rm.label + ' ' : ''}${Math.round(drag.item.w * 1000)}×${Math.round(drag.item.d * 1000)}`,
        };
        renderCanvas();
        return;
      }

      if (drag.kind === 'rotate') {
        const ang = Math.atan2(wz - drag.item.z, wx - drag.item.x) * 180 / Math.PI + 90;
        const step = e.shiftKey ? 1 : 15;
        drag.item.rot = ((Math.round(ang / step) * step) % 360 + 360) % 360;
        dragToast = { x: drag.item.x, z: drag.item.z - drag.item.d / 2, text: `角度 ${drag.item.rot}°` };
        renderCanvas();
        return;
      }

      if (drag.kind === 'resize') {
        const rad = -(drag.orig.rot) * Math.PI / 180;
        const cos = Math.cos(rad), sin = Math.sin(rad);
        const dgx = wx - drag.orig.x;
        const dgz = wz - drag.orig.z;
        const lx = dgx * cos - dgz * sin;
        const lz = dgx * sin + dgz * cos;
        const sW = drag.corner.includes('e') ? 1 : -1;
        const sD = drag.corner.includes('s') ? 1 : -1;
        const newW = Math.max(0.15, +(Math.round((Math.max(0.075, sW * lx) * 2) / 0.01) * 0.01).toFixed(2));
        const newD = Math.max(0.08, +(Math.round((Math.max(0.04, sD * lz) * 2) / 0.01) * 0.01).toFixed(2));
        drag.item.w = newW;
        drag.item.d = newD;
        dragToast = { x: drag.item.x, z: drag.item.z - drag.item.d / 2, text: `${Math.round(drag.item.w * 1000)} × ${Math.round(drag.item.d * 1000)} mm` };
        renderCanvas();
        return;
      }

      if (drag.kind === 'ac') {
        if (!drag.moved) { pushUndo(); drag.moved = true; }
        const sn = Data.snapPointToWall(fid, wx, wz, { forAc: true, snapStep: state.snapMm ? state.snapMm / 1000 : 0.01, margin: 0.35 });
        if (sn) {
          drag.ac.x = sn.x;
          drag.ac.z = sn.z;
          drag.ac.dir = sn.blowDir;
          drag.ac.roomId = sn.roomId;
          if (drag.ac.status === 'keep') drag.ac.status = 'move';
          if (sn.exterior && drag.ac.outdoor && (!drag.ac.pipePts || !drag.ac.pipePts.length)) {
            drag.ac.outdoor = Data.snapToExteriorPerimeter(sn.x, sn.z, 0.36);
          }
          dragToast = { x: sn.x, z: sn.z, text: sn.posDesc + (sn.exterior ? '' : ' [内壁]') };
        }
        renderCanvas();
        return;
      }

      if (drag.kind === 'outdoor') {
        if (!drag.moved) { pushUndo(); drag.moved = true; }
        drag.ac.outdoor = Data.snapToExteriorPerimeter(wx, wz, 0.36);
        dragToast = { x: drag.ac.outdoor[0], z: drag.ac.outdoor[1], text: '室外機 移動' };
        renderCanvas();
        return;
      }

      if (drag.kind === 'pipe') {
        drag.ac.pipePts[drag.idx] = [snapVal(wx), snapVal(wz)];
        renderCanvas();
        return;
      }

      if (drag.kind === 'outlet') {
        if (!drag.moved) { pushUndo(); drag.moved = true; }
        const o = drag.o;
        if (o.wallDir === 'free') {
          o.x = snapVal(wx);
          o.z = snapVal(wz);
          const rm = Data.findRoomAt(fid, o.x, o.z);
          o.roomId = rm ? rm.id : '';
          dragToast = { x: o.x, z: o.z, text: `自由配置 (${Math.round(o.x * 1000)}, ${Math.round(o.z * 1000)})` };
        } else {
          const sn = Data.snapPointToWall(fid, wx, wz, { snapStep: state.snapMm ? state.snapMm / 1000 : 0.01, margin: 0.06 });
          if (sn) {
            o.x = sn.x;
            o.z = sn.z;
            o.wallDir = sn.wallDir;
            o.roomId = sn.roomId;
            if (o.status === 'keep') o.status = 'move';
            dragToast = { x: sn.x, z: sn.z, text: sn.posDesc };
          }
        }
        renderCanvas();
        return;
      }
    });

    const finishDrag = () => {
      if (!drag) return;
      const wasEdit = drag.kind !== 'pan' && drag.kind !== 'measure';
      drag = null;
      snapGuides = [];
      dragToast = null;
      if (wasEdit) {
        saveState();
        renderInspector();
        renderSummaryBadge();
      }
      renderCanvas();
    };

    svg.addEventListener('pointerup', finishDrag);
    svg.addEventListener('pointercancel', finishDrag);
  }

  /* ------------------------------------------------------------------------
     UI イベントバインド
     ------------------------------------------------------------------------ */
  function bindUIEvents() {
    // 階タブ
    $('#floorSeg').addEventListener('click', e => {
      const b = e.target.closest('[data-floor]');
      if (!b) return;
      state.activeFloor = b.dataset.floor;
      selection = null;
      measure = null;
      saveState();
      renderAll();
    });

    // 全階ビューから各階編集へジャンプ
    $('#allFloorsWrap').addEventListener('click', e => {
      const el = e.target.closest('[data-jump-floor]');
      if (!el) return;
      state.activeFloor = el.dataset.jumpFloor;
      selection = null;
      saveState();
      renderAll();
    });

    // プラン切替（案A/B/C）
    $('#planSeg').addEventListener('click', e => {
      const b = e.target.closest('[data-plan]');
      if (!b) return;
      state.activePlan = b.dataset.plan;
      selection = null;
      saveState();
      renderAll();
    });

    // プリセット・プラン管理メニュー
    $('#presetDrawingBtn').addEventListener('click', () => {
      if (!confirm(`${curPlan().name} を「2026.11.10 図面どおり（現状）」で初期化しますか？`)) return;
      pushUndo();
      curPlan().data = Data.createDrawingPreset();
      selection = null;
      saveState();
      $('#planMenu').open = false;
      renderAll();
    });
    $('#presetProposalBtn').addEventListener('click', () => {
      if (!confirm(`${curPlan().name} を「配置案ベース（提案）」で上書きしますか？`)) return;
      pushUndo();
      curPlan().data = Data.createProposalPreset();
      selection = null;
      saveState();
      $('#planMenu').open = false;
      renderAll();
    });
    $('#copyPlanBtn').addEventListener('click', () => {
      const others = ['A', 'B', 'C'].filter(k => k !== state.activePlan);
      const target = prompt(`現在の案${state.activePlan}をどの案にコピーしますか？（${others.join(' または ')} を入力）`, others[0]);
      if (!target) return;
      const k = target.trim().toUpperCase();
      if (!state.plans[k] || k === state.activePlan) { alert('A・B・C の別プランを指定してください。'); return; }
      state.plans[k].data = clone(curPlan().data);
      saveState();
      $('#planMenu').open = false;
      alert(`案${state.activePlan} の内容を 案${k} にコピーしました。`);
    });
    $('#renamePlanBtn').addEventListener('click', () => {
      const next = prompt('このプランの名前を入力してください', curPlan().name);
      if (next && next.trim()) {
        curPlan().name = next.trim();
        saveState();
        renderPlanTabs();
      }
      $('#planMenu').open = false;
    });

    // Undo / Redo / Zoom / Ruler
    $('#undoBtn').addEventListener('click', doUndo);
    $('#redoBtn').addEventListener('click', doRedo);
    $('#zoomInBtn').addEventListener('click', () => zoomBy(0.82));
    $('#zoomOutBtn').addEventListener('click', () => zoomBy(1.22));
    $('#zoomFitBtn').addEventListener('click', resetView);
    $('#measureBtn').addEventListener('click', () => {
      setTool(tool.mode === 'measure' ? { mode: 'select' } : { mode: 'measure' });
    });

    // ツールバナー解除
    $('#toolBanner').addEventListener('click', e => {
      if (e.target.closest('#cancelToolBtn')) setTool({ mode: 'select' });
    });

    // 警告チップクリックで対象選択
    $('#warningsBar').addEventListener('click', e => {
      const b = e.target.closest('[data-wtype][data-wid]');
      if (!b) return;
      setSelection({ type: b.dataset.wtype, id: b.dataset.wid });
    });

    // レイヤー表示トグル & 家具濃さ & スナップ & グリッド
    $('#layerBar').addEventListener('input', e => {
      const el = e.target;
      if (el.id === 'furnOpacityRange') {
        state.furnOpacity = Math.max(5, Math.min(100, +el.value || 25));
        const opVal = $('#furnOpacityVal');
        if (opVal) opVal.textContent = `${state.furnOpacity}%`;
        renderCanvas();
      }
    });
    $('#layerBar').addEventListener('change', e => {
      const el = e.target;
      if (el.dataset.layer) {
        state.layers[el.dataset.layer] = el.checked;
        saveState();
        renderLayerChecks();
        renderCanvas();
        if (selection && selection.type === 'ac') renderInspector();
      } else if (el.id === 'furnOpacityRange') {
        state.furnOpacity = Math.max(5, Math.min(100, +el.value || 25));
        saveState();
        renderCanvas();
      } else if (el.id === 'snapSelect') {
        state.snapMm = +el.value;
        saveState();
      } else if (el.id === 'gridSelect') {
        state.gridMode = el.value;
        saveState();
        renderCanvas();
      }
    });

    // 左パレットタブ
    $('#leftTabs').addEventListener('click', e => {
      const b = e.target.closest('[data-ltab]');
      if (!b) return;
      state.leftTab = b.dataset.ltab;
      saveState();
      renderPalette();
    });

    // 左パレット操作
    $('#leftBody').addEventListener('click', e => {
      const fBtn = e.target.closest('[data-add-furn]');
      if (fBtn) {
        addFurniture(Data.FURNITURE_CATALOG[+fBtn.dataset.addFurn]);
        return;
      }
      const acBtn = e.target.closest('[data-place-ac]');
      if (acBtn) {
        const idx = +acBtn.dataset.placeAc;
        if (state.activeFloor === 'all') { state.activeFloor = 'f2'; renderFloorTabs(); }
        setTool(tool.mode === 'place-ac' && tool.capIdx === idx ? { mode: 'select' } : { mode: 'place-ac', capIdx: idx });
        return;
      }
      const oBtn = e.target.closest('[data-place-outlet]');
      if (oBtn) {
        const kind = oBtn.dataset.placeOutlet;
        if (state.activeFloor === 'all') { state.activeFloor = 'f2'; renderFloorTabs(); }
        setTool(tool.mode === 'place-outlet' && tool.kind === kind ? { mode: 'select' } : { mode: 'place-outlet', kind });
        return;
      }
    });

    $('#leftBody').addEventListener('change', e => {
      if (e.target.id === 'contPlaceChk') {
        state.continuousPlace = e.target.checked;
        saveState();
      }
    });

    // 右インスペクタ操作
    $('#inspectorBody').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'inspOpenTable') { openScheduleModal(); return; }
      if (b.dataset.selType && b.dataset.selId) {
        setSelection({ type: b.dataset.selType, id: b.dataset.selId });
        return;
      }
      if (b.id === 'btnDel') { deleteSelected(); return; }
      if (b.id === 'btnDup') { duplicateSelected(); return; }

      const item = getSelectedItem();
      if (!item) return;

      if (b.dataset.rotDelta) {
        pushUndo();
        item.rot = (((item.rot || 0) + +b.dataset.rotDelta) % 360 + 360) % 360;
        saveState(); renderCanvas(); renderInspector();
        return;
      }
      if (b.dataset.acStatus) {
        pushUndo();
        item.status = b.dataset.acStatus;
        saveState(); renderCanvas(); renderInspector(); renderSummaryBadge();
        return;
      }
      if (b.id === 'acFlip') {
        pushUndo();
        item.dir = Data.OPP_DIR[item.dir] || 's';
        saveState(); renderCanvas(); renderInspector();
        return;
      }
      if (b.id === 'acAddPipe') {
        pushUndo();
        item.pipePts = item.pipePts || [];
        const out = item.outdoor || Data.snapToExteriorPerimeter(item.x, item.z, 0.36);
        item.outdoor = out;
        const last = item.pipePts.length ? item.pipePts[item.pipePts.length - 1] : [item.x, item.z];
        item.pipePts.push([+((last[0] + out[0]) / 2).toFixed(2), +((last[1] + out[1]) / 2).toFixed(2)]);
        state.layers.pipes = true;
        saveState(); renderLayerChecks(); renderCanvas(); renderInspector();
        return;
      }
      if (b.id === 'acClearPipe') {
        pushUndo();
        item.pipePts = [];
        saveState(); renderCanvas(); renderInspector();
        return;
      }
      if (b.id === 'acToggleOut') {
        pushUndo();
        item.outdoor = item.outdoor ? null : Data.snapToExteriorPerimeter(item.x, item.z, 0.36);
        saveState(); renderCanvas(); renderInspector();
        return;
      }
      if (b.id === 'acAddPower') {
        const fid = state.activeFloor;
        const d = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[item.dir] || [0, 1];
        const side = [-d[1], d[0]];
        const px = item.x + side[0] * 0.45, pz = item.z + side[1] * 0.45;
        const sn = Data.snapPointToWall(fid, px, pz, { snapStep: 0.05 });
        pushUndo();
        const fs = curFloorData(fid);
        const o = Data.mkOut('ac_out', sn ? sn.x : item.x, sn ? sn.z : item.z, sn ? sn.wallDir : Data.OPP_DIR[item.dir], item.roomId, {
          height: 2000,
          status: 'new',
          label: `AC専用電源 (${item.voltage})`,
        });
        fs.outlets.push(o);
        saveState();
        setSelection({ type: 'outlet', id: o.id });
        renderSummaryBadge();
        return;
      }
      if (b.dataset.outStatus) {
        pushUndo();
        item.status = b.dataset.outStatus;
        saveState(); renderCanvas(); renderInspector(); renderSummaryBadge();
        return;
      }
      if (b.dataset.setH !== undefined) {
        pushUndo();
        item.height = +b.dataset.setH;
        if (item.status === 'keep') item.status = 'move';
        saveState(); renderCanvas(); renderInspector(); renderSummaryBadge();
        return;
      }
      if (b.dataset.slide) {
        const delta = +b.dataset.slide;
        const isH = item.wallDir === 'n' || item.wallDir === 's';
        const nx = item.x + (isH ? delta : 0);
        const nz = item.z + (isH ? 0 : delta);
        const sn = Data.snapPointToWall(state.activeFloor, nx, nz, { preferRoomId: item.roomId, snapStep: 0.01, margin: 0.05 });
        if (sn) {
          pushUndo();
          item.x = sn.x; item.z = sn.z;
          if (item.status === 'keep') item.status = 'move';
          saveState(); renderCanvas(); renderInspector(); renderSummaryBadge();
        }
        return;
      }
    });

    $('#inspectorBody').addEventListener('input', e => {
      const item = getSelectedItem();
      if (!item) return;
      const el = e.target;
      if (el.id === 'fLabel') { item.label = el.value; renderCanvas(); }
      else if (el.id === 'fW') { const v = +el.value / 1000; if (v >= 0.1) { item.w = +v.toFixed(3); renderCanvas(); } }
      else if (el.id === 'fD') { const v = +el.value / 1000; if (v >= 0.05) { item.d = +v.toFixed(3); renderCanvas(); } }
      else if (el.id === 'fRot') { item.rot = +el.value || 0; renderCanvas(); }
      else if (el.id === 'fX') { item.x = +(+el.value / 1000).toFixed(3); renderCanvas(); }
      else if (el.id === 'fZ') { item.z = +(+el.value / 1000).toFixed(3); renderCanvas(); }
      else if (el.id === 'fFill') { item.fill = el.value; renderCanvas(); }
      else if (el.id === 'fNote') { item.note = el.value; }
      else if (el.id === 'acLen') { item.len = +el.value; renderCanvas(); }
      else if (el.id === 'acNote') { item.note = el.value; }
      else if (el.id === 'oHeight') { item.height = Math.max(0, +el.value || 0); renderCanvas(); }
      else if (el.id === 'oLabel') { item.label = el.value; renderCanvas(); }
      else if (el.id === 'oNote') { item.note = el.value; }
      saveState();
    });

    $('#inspectorBody').addEventListener('change', e => {
      const item = getSelectedItem();
      if (!item) return;
      const el = e.target;
      if (el.id === 'acCap') {
        pushUndo();
        const capObj = Data.AC_CAPACITIES.find(c => c.cap === el.value);
        item.cap = el.value;
        if (capObj) { item.voltage = capObj.voltage; item.len = capObj.len; }
        saveState(); renderCanvas(); renderInspector(); renderSummaryBadge();
      } else if (el.id === 'acSource') {
        pushUndo(); item.source = el.value; saveState(); renderCanvas(); renderInspector(); renderSummaryBadge();
      } else if (el.id === 'acVolt') {
        pushUndo(); item.voltage = el.value; saveState(); renderCanvas(); renderInspector();
      } else if (el.id === 'acShowAirflowChk') {
        state.layers.airflow = el.checked; saveState(); renderLayerChecks(); renderCanvas();
      } else if (el.id === 'acPiping') {
        pushUndo(); item.piping = el.value; saveState(); renderCanvas(); renderSummaryBadge();
      } else if (el.id === 'oKind') {
        pushUndo();
        item.kind = el.value;
        const info = Data.OUTLET_TYPES[el.value];
        if (info) {
          item.label = info.name;
          if (info.freePos) item.wallDir = 'free';
        }
        saveState(); renderCanvas(); renderInspector(); renderSummaryBadge();
      } else if (el.id === 'oFree') {
        pushUndo();
        if (el.checked) {
          item.wallDir = 'free';
        } else {
          const sn = Data.snapPointToWall(state.activeFloor, item.x, item.z, { snapStep: 0.05 });
          if (sn) { item.x = sn.x; item.z = sn.z; item.wallDir = sn.wallDir; item.roomId = sn.roomId; }
        }
        saveState(); renderCanvas(); renderInspector();
      } else if (el.id === 'oOpt') {
        pushUndo(); item.optional = el.checked; saveState(); renderSummaryBadge();
      } else if (el.id === 'oHeight') {
        if (item.status === 'keep') { item.status = 'move'; saveState(); renderCanvas(); renderInspector(); renderSummaryBadge(); }
      }
    });

    // モーダル・出力・保存読込
    $('#scheduleBtn').addEventListener('click', openScheduleModal);
    $('#costSummaryBadge').addEventListener('click', openScheduleModal);
    $('#closeSchedule').addEventListener('click', () => { $('#scheduleModal').hidden = true; });
    $('#scheduleModal').addEventListener('click', e => { if (e.target.id === 'scheduleModal') $('#scheduleModal').hidden = true; });
    $('#csvBtn').addEventListener('click', exportCSV);
    $('#modalPrintBtn').addEventListener('click', () => { $('#scheduleModal').hidden = true; printSheet(); });

    $('#expPngCur').addEventListener('click', () => { $('#exportMenu').open = false; exportPNG('cur'); });
    $('#expPngAll').addEventListener('click', () => { $('#exportMenu').open = false; exportPNG('all'); });
    $('#expSvgAll').addEventListener('click', () => { $('#exportMenu').open = false; exportSVG('all'); });
    $('#expPrint').addEventListener('click', () => { $('#exportMenu').open = false; printSheet(); });
    $('#expJson').addEventListener('click', () => { $('#exportMenu').open = false; exportJSON(); });
    $('#impJson').addEventListener('click', () => { $('#exportMenu').open = false; $('#importInput').value = ''; $('#importInput').click(); });
    $('#importInput').addEventListener('change', e => { if (e.target.files[0]) importJSONFile(e.target.files[0]); });

    $('#helpBtn').addEventListener('click', () => { $('#helpModal').hidden = false; });
    $('#closeHelp').addEventListener('click', () => { $('#helpModal').hidden = true; });
    $('#helpModal').addEventListener('click', e => { if (e.target.id === 'helpModal') $('#helpModal').hidden = true; });

    // メニュー外クリックで閉じる
    document.addEventListener('click', e => {
      for (const id of ['planMenu', 'exportMenu']) {
        const m = $('#' + id);
        if (m && m.open && !m.contains(e.target)) m.open = false;
      }
    });

    // キーボードショートカット
    document.addEventListener('keydown', e => {
      if (e.code === 'Space' && !isTyping(e.target)) { spaceDown = true; }
      if (isTyping(e.target)) return;

      if (e.key === 'Escape') {
        $('#scheduleModal').hidden = true;
        $('#helpModal').hidden = true;
        if (tool.mode !== 'select') setTool({ mode: 'select' });
        else if (selection) setSelection(null);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) doRedo(); else doUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault(); doRedo(); return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault(); duplicateSelected(); return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selection) { e.preventDefault(); deleteSelected(); }
        return;
      }
      if (e.key.toLowerCase() === 'r' && selection) {
        const item = getSelectedItem();
        if (!item) return;
        e.preventDefault();
        pushUndo();
        if (selection.type === 'furniture') item.rot = (((item.rot || 0) + 90) % 360 + 360) % 360;
        else if (selection.type === 'ac') item.dir = Data.OPP_DIR[item.dir] || 's';
        saveState(); renderCanvas(); renderInspector();
        return;
      }
      if (['1', '2', '3'].includes(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        state.activeFloor = 'f' + e.key;
        selection = null;
        saveState(); renderAll();
        return;
      }
      // 矢印キーで微調整
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && selection && state.activeFloor !== 'all') {
        const item = getSelectedItem();
        if (!item) return;
        e.preventDefault();
        const step = e.shiftKey ? 0.01 : 0.05;
        const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const dz = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
        pushUndo();
        if (selection.type === 'furniture' || (selection.type === 'outlet' && item.wallDir === 'free')) {
          item.x = +(item.x + dx).toFixed(3);
          item.z = +(item.z + dz).toFixed(3);
        } else if (selection.type === 'outlet') {
          const sn = Data.snapPointToWall(state.activeFloor, item.x + dx, item.z + dz, { preferRoomId: item.roomId, snapStep: 0.01, margin: 0.05 });
          if (sn) { item.x = sn.x; item.z = sn.z; item.wallDir = sn.wallDir; item.roomId = sn.roomId; if (item.status === 'keep') item.status = 'move'; }
        } else if (selection.type === 'ac') {
          const sn = Data.snapPointToWall(state.activeFloor, item.x + dx, item.z + dz, { forAc: true, preferRoomId: item.roomId, snapStep: 0.01, margin: 0.35 });
          if (sn) { item.x = sn.x; item.z = sn.z; item.dir = sn.blowDir; item.roomId = sn.roomId; if (item.status === 'keep') item.status = 'move'; }
        }
        saveState(); renderCanvas(); renderInspector(); renderSummaryBadge();
      }
    });

    document.addEventListener('keyup', e => {
      if (e.code === 'Space') spaceDown = false;
    });
  }

  function isTyping(target) {
    if (!target) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function escapeAttr(s) {
    return escapeHtml(s).replace(/"/g, '&quot;');
  }

  /* ------------------------------------------------------------------------
     初期化
     ------------------------------------------------------------------------ */
  function init() {
    // URL ハッシュ (#f1 / #f2 / #f3 / #all / #proposal) 対応
    const hash = location.hash.replace('#', '');
    if (['f1', 'f2', 'f3', 'all'].includes(hash)) state.activeFloor = hash;
    if (hash === 'proposal') state.activePlan = 'B';

    bindCanvasEvents();
    bindUIEvents();
    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
