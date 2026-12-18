export function initVirtualMemory() {
  const vaInput = document.getElementById('vm-va-input');
  const opSelect = document.getElementById('vm-op-select');
  const translateBtn = document.getElementById('vm-translate-btn');
  const resetBtn = document.getElementById('vm-reset-btn');

  const stageVA = document.getElementById('vm-stage-va');
  const stageTLB = document.getElementById('vm-stage-tlb');
  const stagePT = document.getElementById('vm-stage-pt');
  const stagePA = document.getElementById('vm-stage-pa');

  const boxVA = document.getElementById('vm-va-box');
  const boxTLB = document.getElementById('vm-tlb-box');
  const boxPT = document.getElementById('vm-pt-box');
  const boxPA = document.getElementById('vm-pa-box');

  const tlbBody = document.querySelector('#vm-tlb-table tbody');
  const ptBody = document.querySelector('#vm-pt-table tbody');
  const logEl = document.getElementById('vm-log');

  let state = null;

  function createInitialState() {
    // 16 virtual pages (VPN 0x00 .. 0x0F), 256B page size (low 8 bits = offset)
    const pageTable = [
      { vpn: 0x00, valid: true,  pfn: 0x04, perm: 'RX', dirty: false, swap: 'Disk #00', lastUsed: 1 },
      { vpn: 0x01, valid: true,  pfn: 0x07, perm: 'R',  dirty: false, swap: 'Disk #01', lastUsed: 2 },
      { vpn: 0x02, valid: true,  pfn: 0x02, perm: 'RW', dirty: false, swap: 'Disk #02', lastUsed: 3 },
      { vpn: 0x03, valid: true,  pfn: 0x0A, perm: 'RW', dirty: true,  swap: 'Disk #03', lastUsed: 5 },
      { vpn: 0x04, valid: false, pfn: null, perm: 'RW', dirty: false, swap: 'Disk #04', lastUsed: 0 },
      { vpn: 0x05, valid: true,  pfn: 0x0E, perm: 'RW', dirty: false, swap: 'Disk #05', lastUsed: 4 },
      { vpn: 0x06, valid: false, pfn: null, perm: 'RW', dirty: false, swap: 'Disk #06', lastUsed: 0 },
      { vpn: 0x07, valid: true,  pfn: 0x01, perm: 'R',  dirty: false, swap: 'Disk #07', lastUsed: 3 },
      { vpn: 0x08, valid: true,  pfn: 0x0C, perm: 'RW', dirty: false, swap: 'Disk #08', lastUsed: 2 },
      { vpn: 0x09, valid: false, pfn: null, perm: 'RW', dirty: false, swap: 'Disk #09', lastUsed: 0 },
      { vpn: 0x0A, valid: true,  pfn: 0x05, perm: 'RW', dirty: false, swap: 'Disk #0A', lastUsed: 1 },
      { vpn: 0x0B, valid: false, pfn: null, perm: 'RW', dirty: false, swap: 'Disk #0B', lastUsed: 0 },
      { vpn: 0x0C, valid: true,  pfn: 0x09, perm: 'RX', dirty: false, swap: 'Disk #0C', lastUsed: 2 },
      { vpn: 0x0D, valid: false, pfn: null, perm: 'RW', dirty: false, swap: 'Disk #0D', lastUsed: 0 },
      { vpn: 0x0E, valid: false, pfn: null, perm: 'RW', dirty: false, swap: 'Disk #0E', lastUsed: 0 },
      { vpn: 0x0F, valid: true,  pfn: 0x03, perm: 'RW', dirty: false, swap: 'Disk #0F', lastUsed: 4 }
    ];

    const tlb = [
      { valid: true, vpn: 0x03, pfn: 0x0A, perm: 'RW', lastUsed: 5 },
      { valid: true, vpn: 0x00, pfn: 0x04, perm: 'RX', lastUsed: 3 },
      { valid: true, vpn: 0x01, pfn: 0x07, perm: 'R',  lastUsed: 2 },
      { valid: false, vpn: 0x00, pfn: 0x00, perm: '—', lastUsed: 0 }
    ];

    return {
      tick: 6,
      pageTable,
      tlb,
      freeFrames: [0x06, 0x08, 0x0B, 0x0D],
      lastVpn: -1
    };
  }

  function hex(val, width = 2) {
    return '0x' + val.toString(16).toUpperCase().padStart(width, '0');
  }

  function reset() {
    state = createInitialState();
    logEl.innerHTML = '';
    clearStageStyles();
    boxVA.innerHTML = 'Enter address (VPN 0x00–0x0F) &amp; click Translate';
    boxTLB.innerHTML = '4-entry Fully Associative (LRU)';
    boxPT.innerHTML = '16 Virtual Pages (256 B each)';
    boxPA.innerHTML = 'Physical Address = PFN &lt;&lt; 8 | Offset';
    renderTables();
  }

  function clearStageStyles() {
    [stageVA, stageTLB, stagePT, stagePA].forEach(el => {
      el.classList.remove('active-hit', 'active-miss', 'active-fault');
    });
  }

  function renderTables() {
    tlbBody.innerHTML = state.tlb.map((slot, idx) => `
      <tr class="${slot.valid && slot.vpn === state.lastVpn ? 'row-hit' : ''}">
        <td>${idx}</td>
        <td>${slot.valid ? '1' : '0'}</td>
        <td>${slot.valid ? hex(slot.vpn) : '—'}</td>
        <td>${slot.valid ? hex(slot.pfn) : '—'}</td>
        <td>${slot.valid ? slot.perm : '—'}</td>
        <td>${slot.valid ? '@' + slot.lastUsed : 'empty'}</td>
      </tr>
    `).join('');

    ptBody.innerHTML = state.pageTable.map(pte => {
      const isLast = pte.vpn === state.lastVpn;
      const cls = isLast ? (pte.valid ? 'row-hit' : 'row-miss') : (pte.dirty ? 'row-dirty' : '');
      return `
        <tr class="${cls}">
          <td>${hex(pte.vpn)}</td>
          <td>${pte.valid ? '<span class="badge hit">1</span>' : '<span class="badge miss">0</span>'}</td>
          <td>${pte.valid ? hex(pte.pfn) : pte.swap}</td>
          <td>${pte.perm}</td>
          <td>${pte.dirty ? '<span class="badge warn">1</span>' : '0'}</td>
          <td>${pte.valid ? 'RAM' : 'Swap/Disk'}</td>
        </tr>
      `;
    }).join('');
  }

  function updateTLB(vpn, pfn, perm) {
    const existing = state.tlb.find(s => s.valid && s.vpn === vpn);
    if (existing) {
      existing.pfn = pfn;
      existing.perm = perm;
      existing.lastUsed = state.tick;
      return;
    }
    let idx = state.tlb.findIndex(s => !s.valid);
    if (idx === -1) {
      idx = 0;
      for (let i = 1; i < state.tlb.length; i++) {
        if (state.tlb[i].lastUsed < state.tlb[idx].lastUsed) idx = i;
      }
    }
    state.tlb[idx] = { valid: true, vpn, pfn, perm, lastUsed: state.tick };
  }

  function translate() {
    const rawStr = vaInput.value.trim();
    const parsed = rawStr.startsWith('0x') || rawStr.startsWith('0X')
      ? parseInt(rawStr, 16)
      : parseInt(rawStr, 10);

    if (Number.isNaN(parsed) || parsed < 0 || parsed > 0x0FFF) {
      boxVA.innerHTML = '<span style="color:var(--rose)">Use VA 0x0000–0x0FFF (VPN 0x00–0x0F)</span>';
      return;
    }

    const op = opSelect.value;
    const vpn = (parsed >> 8) & 0xFF;
    const offset = parsed & 0xFF;
    state.tick += 1;
    state.lastVpn = vpn;

    clearStageStyles();
    stageVA.classList.add('active-hit');
    boxVA.innerHTML = `
      <div>VA: <strong>${hex(parsed, 4)}</strong> (${op})</div>
      <div>VPN = <strong>${hex(vpn)}</strong> | Offset = <strong>${hex(offset)}</strong></div>
    `;

    const tlbEntry = state.tlb.find(s => s.valid && s.vpn === vpn);
    const pte = state.pageTable[vpn];
    let logType = 'hit';
    let logMsg = '';

    if (tlbEntry) {
      tlbEntry.lastUsed = state.tick;
      stageTLB.classList.add('active-hit');
      boxTLB.innerHTML = `<div><span class="badge hit">TLB HIT</span> (~1 cycle)</div><div>VPN ${hex(vpn)} &rarr; PFN ${hex(tlbEntry.pfn)} (${tlbEntry.perm})</div>`;

      if (op === 'W' && !tlbEntry.perm.includes('W')) {
        stagePT.classList.add('active-fault');
        stagePA.classList.add('active-fault');
        boxPT.innerHTML = `<span class="badge miss">PROTECTION FAULT</span><br/>Page ${hex(vpn)} is ${tlbEntry.perm} (not writable).`;
        boxPA.innerHTML = 'Trap to OS Kernel (SIGSEGV / Access Violation)';
        logType = 'miss';
        logMsg = `WRITE ${hex(parsed, 4)}: TLB Hit, but Protection Fault (perm=${tlbEntry.perm}).`;
      } else {
        if (op === 'W') pte.dirty = true;
        pte.lastUsed = state.tick;
        const pa = (tlbEntry.pfn << 8) | offset;
        stagePT.classList.add('active-hit');
        stagePA.classList.add('active-hit');
        boxPT.innerHTML = 'Skipped PT walk (TLB hit)';
        boxPA.innerHTML = `<div>PA = <strong>${hex(pa, 4)}</strong></div><div>PFN ${hex(tlbEntry.pfn)} + Offset ${hex(offset)}</div>`;
        logMsg = `${op} ${hex(parsed, 4)} &rarr; TLB HIT &rarr; PA ${hex(pa, 4)}.`;
      }
    } else {
      // TLB Miss -> check Page Table
      stageTLB.classList.add('active-miss');
      boxTLB.innerHTML = `<div><span class="badge warn">TLB MISS</span></div><div>Walking Page Table for VPN ${hex(vpn)}...</div>`;

      if (!pte.valid) {
        // Page Fault! Allocate or evict a frame from RAM
        let allocatedPfn;
        let swapOutMsg = '';
        if (state.freeFrames.length > 0) {
          allocatedPfn = state.freeFrames.shift();
        } else {
          const validPtes = state.pageTable.filter(p => p.valid);
          validPtes.sort((a, b) => a.lastUsed - b.lastUsed);
          const victim = validPtes[0];
          allocatedPfn = victim.pfn;
          swapOutMsg = victim.dirty
            ? ` (flushed dirty victim VPN ${hex(victim.vpn)} to ${victim.swap})`
            : ` (evicted clean victim VPN ${hex(victim.vpn)})`;
          victim.valid = false;
          victim.pfn = null;
          victim.dirty = false;
          // Invalidate TLB if victim cached
          state.tlb.forEach(s => { if (s.valid && s.vpn === victim.vpn) s.valid = false; });
        }

        pte.valid = true;
        pte.pfn = allocatedPfn;
        pte.dirty = op === 'W';
        pte.lastUsed = state.tick;
        updateTLB(vpn, allocatedPfn, pte.perm);

        const pa = (allocatedPfn << 8) | offset;
        stagePT.classList.add('active-fault');
        stagePA.classList.add('active-miss');
        boxPT.innerHTML = `<div><span class="badge miss">PAGE FAULT</span></div><div>OS loaded ${pte.swap} &rarr; PFN ${hex(allocatedPfn)}${swapOutMsg}</div>`;
        boxPA.innerHTML = `<div>PA = <strong>${hex(pa, 4)}</strong> (restarted)</div><div>TLB refilled with VPN ${hex(vpn)} &rarr; PFN ${hex(allocatedPfn)}</div>`;
        logType = 'warn';
        logMsg = `${op} ${hex(parsed, 4)}: TLB Miss &rarr; PAGE FAULT! Loaded into PFN ${hex(allocatedPfn)}${swapOutMsg} &rarr; PA ${hex(pa, 4)}.`;
      } else if (op === 'W' && !pte.perm.includes('W')) {
        stagePT.classList.add('active-fault');
        stagePA.classList.add('active-fault');
        boxPT.innerHTML = `<span class="badge miss">PROTECTION FAULT</span><br/>PT entry ${hex(vpn)} is ${pte.perm} (Write denied).`;
        boxPA.innerHTML = 'Trap to OS Kernel';
        logType = 'miss';
        logMsg = `WRITE ${hex(parsed, 4)}: TLB Miss &rarr; PT Walk &rarr; Protection Fault (perm=${pte.perm}).`;
      } else {
        if (op === 'W') pte.dirty = true;
        pte.lastUsed = state.tick;
        updateTLB(vpn, pte.pfn, pte.perm);
        const pa = (pte.pfn << 8) | offset;
        stagePT.classList.add('active-hit');
        stagePA.classList.add('active-hit');
        boxPT.innerHTML = `<div><span class="badge hit">PT HIT</span></div><div>PFN ${hex(pte.pfn)} (${pte.perm}) &rarr; refilled TLB</div>`;
        boxPA.innerHTML = `<div>PA = <strong>${hex(pa, 4)}</strong></div><div>PFN ${hex(pte.pfn)} + Offset ${hex(offset)}</div>`;
        logType = 'warn';
        logMsg = `${op} ${hex(parsed, 4)}: TLB Miss &rarr; PT Hit (refilled TLB) &rarr; PA ${hex(pa, 4)}.`;
      }
    }

    const entry = document.createElement('div');
    entry.className = `log-entry ${logType}`;
    entry.innerHTML = `<strong>#${state.tick - 6}</strong> ${logMsg}`;
    logEl.prepend(entry);

    renderTables();
  }

  document.querySelectorAll('[data-vm-va]').forEach(btn => {
    btn.addEventListener('click', () => {
      vaInput.value = btn.dataset.vmVa;
      opSelect.value = btn.dataset.vmOp;
      translate();
    });
  });

  translateBtn.addEventListener('click', translate);
  resetBtn.addEventListener('click', reset);

  reset();
}
