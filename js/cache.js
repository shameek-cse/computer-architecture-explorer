const CACHE_PRESETS = {
  spatial: 'R 0x040, R 0x042, R 0x044, R 0x046, R 0x048, R 0x04A, R 0x04C, R 0x04E',
  temporal: 'R 0x080, R 0x084, R 0x080, R 0x084, R 0x080, R 0x084, R 0x080, R 0x084',
  conflict: 'R 0x000, R 0x040, R 0x080, R 0x000, R 0x040, R 0x080, R 0x000, R 0x040',
  rw: 'R 0x020, W 0x024, R 0x060, W 0x0A0, R 0x020, W 0x0E0, R 0x120, R 0x020'
};

export function initCacheSimulator() {
  const ADDR_BITS = 12;
  const linesSel = document.getElementById('cache-lines-select');
  const blockSel = document.getElementById('cache-block-select');
  const assocSel = document.getElementById('cache-assoc-select');
  const replSel = document.getElementById('cache-repl-select');
  const writeSel = document.getElementById('cache-write-select');
  const geoBar = document.getElementById('cache-geometry-bar');
  const traceInput = document.getElementById('cache-trace-input');
  const stepBtn = document.getElementById('cache-step-btn');
  const runBtn = document.getElementById('cache-run-btn');
  const resetBtn = document.getElementById('cache-reset-btn');
  const breakdownEl = document.getElementById('cache-last-breakdown');
  const statsEl = document.getElementById('cache-stats-row');
  const tableBody = document.querySelector('#cache-table tbody');
  const logEl = document.getElementById('cache-log');

  let state = null;

  function getConfig() {
    const numLines = Number(linesSel.value);
    const blockSize = Number(blockSel.value);
    const assoc = assocSel.value === 'full' ? numLines : Math.min(Number(assocSel.value), numLines);
    const numSets = numLines / assoc;
    const offsetBits = Math.log2(blockSize);
    const indexBits = Math.log2(numSets);
    const tagBits = ADDR_BITS - offsetBits - indexBits;
    return {
      numLines,
      blockSize,
      assoc,
      numSets,
      offsetBits,
      indexBits,
      tagBits,
      repl: replSel.value,
      writePolicy: writeSel.value
    };
  }

  function resetState() {
    const cfg = getConfig();
    const sets = Array.from({ length: cfg.numSets }, () =>
      Array.from({ length: cfg.assoc }, () => ({
        valid: false,
        dirty: false,
        tag: 0,
        blockNum: 0,
        loadedAt: 0,
        lastUsedAt: 0
      }))
    );
    state = {
      cfg,
      sets,
      stepCount: 0,
      traceIndex: 0,
      hits: 0,
      misses: 0,
      writeBacks: 0,
      memWrites: 0,
      seenBlocks: new Set(),
      lastSet: -1,
      lastWay: -1,
      lastOutcome: ''
    };
    logEl.innerHTML = '';
    breakdownEl.innerHTML = '<div class="muted">Cache cleared. Click <strong>Step Next</strong> or <strong>Run All</strong> to trace memory accesses.</div>';
    renderGeometry();
    renderStats();
    renderTable();
  }

  function renderGeometry() {
    const c = state.cfg;
    const totalBytes = c.numLines * c.blockSize;
    geoBar.innerHTML = `
      <span class="geo-chip mono">Capacity: <strong>${totalBytes} B</strong></span>
      <span class="geo-chip mono">Sets: <strong>${c.numSets}</strong> &times; Ways: <strong>${c.assoc}</strong></span>
      <span class="geo-chip mono" style="color:var(--violet)">Tag: <strong>${c.tagBits} bits</strong></span>
      <span class="geo-chip mono" style="color:var(--cyan)">Index: <strong>${c.indexBits} bits</strong></span>
      <span class="geo-chip mono" style="color:var(--emerald)">Offset: <strong>${c.offsetBits} bits</strong></span>
    `;
  }

  function parseTrace() {
    return traceInput.value
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .map(token => {
        const parts = token.split(/\s+/);
        let op = 'R';
        let addrStr = parts[0];
        if (parts.length >= 2) {
          op = parts[0].toUpperCase().startsWith('W') ? 'W' : 'R';
          addrStr = parts[1];
        }
        const raw = addrStr.startsWith('0x') || addrStr.startsWith('0X')
          ? parseInt(addrStr, 16)
          : parseInt(addrStr, 10);
        const addr = (Number.isNaN(raw) ? 0 : raw) & ((1 << ADDR_BITS) - 1);
        return { op, addr };
      });
  }

  function binPad(val, bits) {
    if (bits <= 0) return '—';
    return val.toString(2).padStart(bits, '0');
  }

  function hexPad(val, digits = 3) {
    return '0x' + val.toString(16).toUpperCase().padStart(digits, '0');
  }

  function stepOnce() {
    const trace = parseTrace();
    if (trace.length === 0) return false;
    if (state.traceIndex >= trace.length) {
      state.traceIndex = 0;
    }

    const { op, addr } = trace[state.traceIndex];
    state.traceIndex += 1;
    state.stepCount += 1;

    const c = state.cfg;
    const offsetMask = (1 << c.offsetBits) - 1;
    const indexMask = (1 << c.indexBits) - 1;

    const offset = addr & offsetMask;
    const blockNum = addr >> c.offsetBits;
    const setIndex = c.indexBits > 0 ? blockNum & indexMask : 0;
    const tag = blockNum >> c.indexBits;

    const setWays = state.sets[setIndex];
    let hitWay = setWays.findIndex(w => w.valid && w.tag === tag);
    let outcome = '';
    let note = '';

    if (hitWay !== -1) {
      state.hits += 1;
      const line = setWays[hitWay];
      line.lastUsedAt = state.stepCount;
      if (op === 'W') {
        if (c.writePolicy === 'wb') {
          line.dirty = true;
          note = 'Write Hit (Write-Back): Updated cache line & set Dirty=1.';
        } else {
          state.memWrites += 1;
          note = 'Write Hit (Write-Through): Updated cache line + main RAM.';
        }
      } else {
        note = `Read Hit in Set ${setIndex}, Way ${hitWay} (offset +${offset}).`;
      }
      outcome = 'HIT';
      state.lastSet = setIndex;
      state.lastWay = hitWay;
      state.lastOutcome = 'hit';
    } else {
      state.misses += 1;
      const isCold = !state.seenBlocks.has(blockNum);
      state.seenBlocks.add(blockNum);
      const allLinesFull = state.sets.every(s => s.every(w => w.valid));
      const missType = isCold ? 'Compulsory (Cold)' : allLinesFull ? 'Capacity' : 'Conflict';

      let targetWay = setWays.findIndex(w => !w.valid);
      let evictedMsg = '';
      if (targetWay === -1) {
        // Choose victim by LRU or FIFO
        targetWay = 0;
        for (let i = 1; i < setWays.length; i++) {
          const metricA = c.repl === 'lru' ? setWays[targetWay].lastUsedAt : setWays[targetWay].loadedAt;
          const metricB = c.repl === 'lru' ? setWays[i].lastUsedAt : setWays[i].loadedAt;
          if (metricB < metricA) targetWay = i;
        }
        const victim = setWays[targetWay];
        if (victim.dirty && c.writePolicy === 'wb') {
          state.writeBacks += 1;
          state.memWrites += 1;
          evictedMsg = ` Evicted dirty tag ${hexPad(victim.tag, 2)} &rarr; wrote block back to RAM.`;
        } else {
          evictedMsg = ` Evicted clean tag ${hexPad(victim.tag, 2)}.`;
        }
      }

      const line = setWays[targetWay];
      line.valid = true;
      line.tag = tag;
      line.blockNum = blockNum;
      line.loadedAt = state.stepCount;
      line.lastUsedAt = state.stepCount;
      line.dirty = op === 'W' && c.writePolicy === 'wb';

      if (op === 'W' && c.writePolicy === 'wt') {
        state.memWrites += 1;
      }

      outcome = `MISS (${missType})`;
      note = `Loaded block ${hexPad(blockNum * c.blockSize)}..${hexPad(blockNum * c.blockSize + c.blockSize - 1)} into Set ${setIndex}, Way ${targetWay}.${evictedMsg}`;
      state.lastSet = setIndex;
      state.lastWay = targetWay;
      state.lastOutcome = 'miss';
    }

    renderBreakdown({ op, addr, tag, setIndex, offset, outcome, note });
    appendLog({ step: state.stepCount, op, addr, setIndex, tag, outcome, note });
    renderStats();
    renderTable();
    return true;
  }

  function renderBreakdown({ op, addr, tag, setIndex, offset, outcome, note }) {
    const c = state.cfg;
    const isHit = outcome === 'HIT';
    breakdownEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
        <div class="mono">
          <strong>#${state.stepCount}</strong> &nbsp;
          <span class="badge info">${op === 'R' ? 'READ' : 'WRITE'}</span>
          <strong>${hexPad(addr)}</strong>
          <span class="muted">(${binPad(addr, ADDR_BITS)})</span>
        </div>
        <span class="badge ${isHit ? 'hit' : 'miss'}">${outcome}</span>
      </div>
      <div class="bit-bar" style="margin-top:0.6rem;">
        <div class="bit-seg tag">Tag = ${hexPad(tag, 2)}<span>${binPad(tag, c.tagBits)} (${c.tagBits}b)</span></div>
        <div class="bit-seg index">Set = ${setIndex}<span>${binPad(setIndex, c.indexBits)} (${c.indexBits}b)</span></div>
        <div class="bit-seg offset">Offset = ${offset}<span>${binPad(offset, c.offsetBits)} (${c.offsetBits}b)</span></div>
      </div>
      <div class="muted" style="font-size:0.84rem;">${note}</div>
    `;
  }

  function appendLog({ step, op, addr, setIndex, tag, outcome, note }) {
    const isHit = outcome === 'HIT';
    const entry = document.createElement('div');
    entry.className = `log-entry ${isHit ? 'hit' : 'miss'}`;
    entry.innerHTML = `
      <div><strong>#${step}</strong> ${op} ${hexPad(addr)} [Set ${setIndex}, Tag ${hexPad(tag, 2)}] &rarr; <strong>${outcome}</strong></div>
      <div class="muted" style="font-size:0.74rem;">${note}</div>
    `;
    logEl.prepend(entry);
  }

  function renderStats() {
    const total = state.hits + state.misses;
    const hitRate = total ? ((state.hits / total) * 100).toFixed(1) : '0.0';
    const missRate = total ? state.misses / total : 0;
    // Illustrative AMAT: 1 cycle hit + 20 cycle miss penalty
    const amat = total ? (1 + missRate * 20).toFixed(2) : '1.00';

    statsEl.innerHTML = `
      <div class="stat-pill"><span class="label">Accesses</span><span class="val">${total}</span></div>
      <div class="stat-pill"><span class="label">Hits / Misses</span><span class="val">${state.hits} / ${state.misses}</span></div>
      <div class="stat-pill"><span class="label">Hit Rate</span><span class="val" style="color:var(--emerald)">${hitRate}%</span></div>
      <div class="stat-pill"><span class="label">Est. AMAT (1 + MR&times;20)</span><span class="val" style="color:var(--amber)">${amat} cyc</span></div>
    `;
  }

  function renderTable() {
    const c = state.cfg;
    const rows = [];
    for (let s = 0; s < c.numSets; s++) {
      for (let w = 0; w < c.assoc; w++) {
        const line = state.sets[s][w];
        const isLast = s === state.lastSet && w === state.lastWay;
        let rowClass = '';
        if (isLast) {
          rowClass = state.lastOutcome === 'hit' ? 'row-hit' : 'row-miss';
        } else if (line.valid && line.dirty) {
          rowClass = 'row-dirty';
        }
        const baseAddr = line.blockNum * c.blockSize;
        const range = line.valid ? `${hexPad(baseAddr)}–${hexPad(baseAddr + c.blockSize - 1)}` : '—';
        rows.push(`
          <tr class="${rowClass}">
            <td>${s}</td>
            <td>${w}</td>
            <td>${line.valid ? '1' : '0'}</td>
            <td>${line.valid ? (line.dirty ? '<span class="badge warn">1</span>' : '0') : '0'}</td>
            <td>${line.valid ? hexPad(line.tag, 2) : '—'}</td>
            <td>${range}</td>
            <td>${line.valid ? (c.repl === 'lru' ? `used @#${line.lastUsedAt}` : `in @#${line.loadedAt}`) : 'empty'}</td>
          </tr>
        `);
      }
    }
    tableBody.innerHTML = rows.join('');
  }

  document.querySelectorAll('[data-cache-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      traceInput.value = CACHE_PRESETS[btn.dataset.cachePreset];
      resetState();
    });
  });

  [linesSel, blockSel, assocSel, replSel, writeSel].forEach(el => {
    el.addEventListener('change', resetState);
  });

  stepBtn.addEventListener('click', stepOnce);
  runBtn.addEventListener('click', () => {
    const trace = parseTrace();
    if (trace.length === 0) return;
    if (state.traceIndex >= trace.length) state.traceIndex = 0;
    const remaining = trace.length - state.traceIndex;
    for (let i = 0; i < remaining; i++) stepOnce();
  });
  resetBtn.addEventListener('click', resetState);

  resetState();
}
