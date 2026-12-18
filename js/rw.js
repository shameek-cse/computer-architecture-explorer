export function initReadWriteLab() {
  const opSel = document.getElementById('rw-op-select');
  const widthSel = document.getElementById('rw-width-select');
  const addrSel = document.getElementById('rw-addr-select');
  const dataInput = document.getElementById('rw-data-input');
  const endianSel = document.getElementById('rw-endian-select');
  const waitSel = document.getElementById('rw-wait-select');
  const execBtn = document.getElementById('rw-exec-btn');
  const resetBtn = document.getElementById('rw-reset-btn');
  const statusBanner = document.getElementById('rw-status-banner');
  const waveformSvg = document.getElementById('rw-waveform-svg');
  const memGrid = document.getElementById('rw-mem-grid');
  const logEl = document.getElementById('rw-log');

  let memory = [];
  let touchedCells = new Map(); // addr -> { op, label }

  function resetMemory() {
    memory = [
      0x11, 0x22, 0x33, 0x44,
      0xDE, 0xAD, 0xBE, 0xEF,
      0x00, 0x00, 0x00, 0x00,
      0xCA, 0xFE, 0xBA, 0xBE
    ];
    touchedCells.clear();
    logEl.innerHTML = '';
    statusBanner.textContent = 'Ready — Memory initialized. Choose Read/Write parameters and click Execute Bus Transaction.';
    renderMemoryGrid();
    renderWaveform({ op: 'WRITE', addr: 0, dataHex: '0x1234ABCD', waitStates: 2, width: 4 });
  }

  function hexByte(b) {
    return b.toString(16).toUpperCase().padStart(2, '0');
  }

  function renderMemoryGrid() {
    memGrid.innerHTML = memory.map((byteVal, idx) => {
      const touch = touchedCells.get(idx);
      const cls = touch ? (touch.op === 'WRITE' ? 'touched-write' : 'touched-read') : '';
      return `
        <div class="mem-cell ${cls}">
          <span class="mem-addr">0x${idx.toString(16).toUpperCase().padStart(2, '0')}</span>
          <span class="mem-val">0x${hexByte(byteVal)}</span>
          <span class="mem-tag">${touch ? touch.label : '&nbsp;'}</span>
        </div>
      `;
    }).join('');
  }

  function renderWaveform({ op, addr, dataHex, waitStates, width }) {
    const totalCycles = 3 + waitStates; // T1 (Addr), T2..Tw (Wait), Tlast (Latch)
    const leftPad = 110;
    const cycleW = (735 - leftPad) / totalCycles;
    const cycles = [];
    for (let i = 0; i < totalCycles; i++) {
      const label = i === 0 ? 'T1 (Addr)' : i <= waitStates ? `Tw${i} (Wait)` : `T${i + 1} (Data)`;
      cycles.push(label);
    }

    // Build CLK square wave
    let clkPath = `M ${leftPad} 46`;
    for (let i = 0; i < totalCycles; i++) {
      const x0 = leftPad + i * cycleW;
      const xm = x0 + cycleW / 2;
      const x1 = x0 + cycleW;
      clkPath += ` L ${x0} 26 L ${xm} 26 L ${xm} 46 L ${x1} 46`;
    }

    // Active low strobe (RD# or WR#) asserted from T1.3 to end of last cycle
    const strobeStart = leftPad + cycleW * 0.25;
    const strobeEnd = leftPad + totalCycles * cycleW - cycleW * 0.15;
    const strobePath = `M ${leftPad} 118 L ${strobeStart} 118 L ${strobeStart + 6} 138 L ${strobeEnd} 138 L ${strobeEnd + 6} 118 L 735 118`;

    // READY signal: low during wait states, high during last cycle
    const readyLowX = leftPad + cycleW * 0.35;
    const readyHighX = leftPad + (totalCycles - 1) * cycleW + cycleW * 0.1;
    const readyPath = waitStates > 0
      ? `M ${leftPad} 158 L ${readyLowX} 158 L ${readyLowX + 6} 178 L ${readyHighX} 178 L ${readyHighX + 6} 158 L 735 158`
      : `M ${leftPad} 158 L 735 158`;

    // Data Bus valid region
    const dataStart = op === 'WRITE' ? leftPad + cycleW * 0.3 : leftPad + (totalCycles - 1) * cycleW + cycleW * 0.15;
    const dataEnd = leftPad + totalCycles * cycleW - cycleW * 0.08;

    const cycleHeaders = cycles.map((lbl, i) => {
      const x = leftPad + i * cycleW;
      return `
        <line x1="${x}" y1="18" x2="${x}" y2="232" stroke="#263248" stroke-dasharray="3 3" />
        <text x="${x + cycleW / 2}" y="14" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="JetBrains Mono, monospace">${lbl}</text>
      `;
    }).join('');

    const addrStr = `0x${addr.toString(16).toUpperCase().padStart(2, '0')} (${width}B)`;

    waveformSvg.innerHTML = `
      ${cycleHeaders}
      <text x="12" y="40" fill="#e6edf7" font-size="11" font-weight="600" font-family="JetBrains Mono, monospace">CLK</text>
      <path d="${clkPath}" fill="none" stroke="#38bdf8" stroke-width="2" />

      <text x="12" y="88" fill="#e6edf7" font-size="11" font-weight="600" font-family="JetBrains Mono, monospace">ADDR BUS</text>
      <polygon points="${leftPad + 6},72 ${leftPad + 16},64 ${735 - 10},64 ${735},72 ${735 - 10},96 ${leftPad + 16},96" fill="rgba(167,139,250,0.18)" stroke="#a78bfa" stroke-width="1.8" />
      <text x="${(leftPad + 735) / 2}" y="84" text-anchor="middle" fill="#a78bfa" font-size="11" font-weight="700" font-family="JetBrains Mono, monospace">${addrStr}</text>

      <text x="12" y="132" fill="#e6edf7" font-size="11" font-weight="600" font-family="JetBrains Mono, monospace">${op === 'WRITE' ? 'WR# (low)' : 'RD# (low)'}</text>
      <path d="${strobePath}" fill="none" stroke="${op === 'WRITE' ? '#fbbf24' : '#34d399'}" stroke-width="2.2" />

      <text x="12" y="172" fill="#e6edf7" font-size="11" font-weight="600" font-family="JetBrains Mono, monospace">READY</text>
      <path d="${readyPath}" fill="none" stroke="${waitStates > 0 ? '#fb7185' : '#34d399'}" stroke-width="2" />

      <text x="12" y="216" fill="#e6edf7" font-size="11" font-weight="600" font-family="JetBrains Mono, monospace">DATA BUS</text>
      <rect x="${dataStart}" y="196" width="${Math.max(40, dataEnd - dataStart)}" height="28" rx="6" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" stroke-width="1.8" />
      <text x="${(dataStart + dataEnd) / 2}" y="214" text-anchor="middle" fill="#38bdf8" font-size="11" font-weight="700" font-family="JetBrains Mono, monospace">${dataHex}</text>
    `;
  }

  function executeTransaction() {
    const op = opSel.value;
    const width = Number(widthSel.value);
    const addr = Number(addrSel.value);
    const endian = endianSel.value;
    const waitStates = Number(waitSel.value);

    if (addr + width > memory.length) {
      statusBanner.innerHTML = `<span style="color:var(--rose)">Out-of-bounds: ${width} bytes from 0x${addr.toString(16).toUpperCase()} exceeds 16-byte demo RAM.</span>`;
      return;
    }

    const aligned = addr % width === 0;
    touchedCells.clear();

    let value = 0;
    if (op === 'WRITE') {
      const raw = dataInput.value.trim();
      const parsed = raw.startsWith('0x') || raw.startsWith('0X') ? parseInt(raw, 16) : parseInt(raw, 10);
      value = Number.isNaN(parsed) ? 0 : (parsed >>> 0);

      // Extract lowest `width` bytes
      const bytes = [];
      for (let i = 0; i < width; i++) {
        bytes.push((value >>> (i * 8)) & 0xFF);
      }
      // bytes[0] is LSB, bytes[width-1] is MSB
      for (let offset = 0; offset < width; offset++) {
        const byteIndex = endian === 'little' ? offset : (width - 1 - offset);
        memory[addr + offset] = bytes[byteIndex];
        const role = byteIndex === 0 ? 'LSB' : byteIndex === width - 1 ? 'MSB' : `B${byteIndex}`;
        touchedCells.set(addr + offset, { op: 'WRITE', label: `${role} (${endian === 'little' ? 'LE' : 'BE'})` });
      }
    } else {
      const bytes = [];
      for (let offset = 0; offset < width; offset++) {
        bytes.push(memory[addr + offset]);
      }
      const ordered = endian === 'little' ? [...bytes].reverse() : bytes;
      value = ordered.reduce((acc, b) => ((acc << 8) | b) >>> 0, 0);
      for (let offset = 0; offset < width; offset++) {
        const byteIdx = endian === 'little' ? offset : (width - 1 - offset);
        const role = byteIdx === 0 ? 'LSB' : byteIdx === width - 1 ? 'MSB' : `B${byteIdx}`;
        touchedCells.set(addr + offset, { op: 'READ', label: `${role} read` });
      }
    }

    const maskHexWidth = width * 2;
    const maskedVal = width === 4 ? (value >>> 0) : (value & ((1 << (width * 8)) - 1));
    const dataHex = '0x' + maskedVal.toString(16).toUpperCase().padStart(maskHexWidth, '0');
    const totalCycles = 3 + waitStates + (aligned ? 0 : 1);

    statusBanner.innerHTML = `
      <span class="badge ${op === 'WRITE' ? 'warn' : 'hit'}">${op} ${width}B</span>
      <strong>${dataHex}</strong> @ <strong>0x${addr.toString(16).toUpperCase().padStart(2, '0')}</strong>
      (${endian === 'little' ? 'Little-Endian' : 'Big-Endian'}) &bull;
      ${aligned ? '<span style="color:var(--emerald)">Aligned (1 transfer)</span>' : '<span style="color:var(--rose)">Unaligned (+bus split penalty)</span>'} &bull;
      <strong>${totalCycles} bus cycles</strong>
    `;

    const entry = document.createElement('div');
    entry.className = `log-entry ${op === 'WRITE' ? 'warn' : 'hit'}`;
    entry.innerHTML = `
      <div><strong>${op}</strong> ${width}B @ 0x${addr.toString(16).toUpperCase().padStart(2, '0')} = <strong>${dataHex}</strong> [${endian.toUpperCase()}]</div>
      <div class="muted" style="font-size:0.74rem;">
        T1: Address Bus &larr; 0x${addr.toString(16).toUpperCase().padStart(2, '0')}, ${op === 'WRITE' ? 'WR#' : 'RD#'} asserted.
        ${waitStates > 0 ? `Tw1..Tw${waitStates}: Memory holds READY=0 (${waitStates} wait states). ` : ''}
        Final cycle: READY=1, Data Bus transfers ${dataHex}.
      </div>
    `;
    logEl.prepend(entry);

    renderMemoryGrid();
    renderWaveform({ op, addr, dataHex, waitStates, width });
  }

  execBtn.addEventListener('click', executeTransaction);
  resetBtn.addEventListener('click', resetMemory);

  resetMemory();
}
