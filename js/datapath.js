const INSTRUCTIONS = {
  ADD: {
    asm: 'ADD x5, x1, x2',
    desc: 'R-type ALU addition: x5 = x1 + x2 (10 + 25 = 35)',
    signals: { RegWrite: 1, ALUSrc: 0, MemRead: 0, MemWrite: 0, MemToReg: 0, Branch: 0, ALUOp: 'ADD', PCSrc: 0 },
    stages: [
      {
        title: '1. IF — Instruction Fetch',
        activeBlocks: ['pc', 'adder4', 'imem', 'pcmux'],
        activeWires: ['w-pc-imem', 'w-pc-add4', 'w-add4-pcmux', 'w-pcmux-pc'],
        explain: 'PC (0x0040) fetches <code>ADD x5, x1, x2</code> from Instruction Memory while PC+4 Adder computes <code>0x0044</code>.'
      },
      {
        title: '2. ID — Instruction Decode & Register Read',
        activeBlocks: ['imem', 'ctrl', 'regfile'],
        activeWires: ['w-imem-ctrl', 'w-imem-reg'],
        explain: 'Control Unit decodes R-type opcode (<code>RegWrite=1, ALUSrc=0, MemToReg=0</code>). Register File reads <code>x1=10</code> and <code>x2=25</code>.'
      },
      {
        title: '3. EX — Execute (ALU)',
        activeBlocks: ['regfile', 'alumux', 'alu', 'ctrl'],
        activeWires: ['w-reg-aluA', 'w-reg-alumux', 'w-alumux-alu', 'w-ctrl-alu'],
        explain: '<code>ALUSrc=0</code> selects Register <code>x2 (25)</code>. ALU computes <code>10 + 25 = 35</code>.'
      },
      {
        title: '4. MEM — Memory Stage (Idle for R-type)',
        activeBlocks: ['alu', 'wbmux'],
        activeWires: ['w-alu-bypass'],
        explain: '<code>MemRead=0, MemWrite=0</code>. Data Memory is bypassed; ALU result <code>35</code> flows directly toward the Writeback Mux.'
      },
      {
        title: '5. WB — Writeback to Register File',
        activeBlocks: ['wbmux', 'regfile'],
        activeWires: ['w-alu-bypass', 'w-wb-reg'],
        explain: '<code>MemToReg=0</code> routes ALU result <code>35</code> through the WB Mux into destination register <code>x5</code> on clock edge.'
      }
    ]
  },
  SUB: {
    asm: 'SUB x6, x3, x4',
    desc: 'R-type ALU subtraction: x6 = x3 - x4 (50 - 18 = 32)',
    signals: { RegWrite: 1, ALUSrc: 0, MemRead: 0, MemWrite: 0, MemToReg: 0, Branch: 0, ALUOp: 'SUB', PCSrc: 0 },
    stages: [
      {
        title: '1. IF — Instruction Fetch',
        activeBlocks: ['pc', 'adder4', 'imem', 'pcmux'],
        activeWires: ['w-pc-imem', 'w-pc-add4', 'w-add4-pcmux', 'w-pcmux-pc'],
        explain: 'PC (0x0044) fetches <code>SUB x6, x3, x4</code> and updates next sequential PC to <code>0x0048</code>.'
      },
      {
        title: '2. ID — Decode & Register Read',
        activeBlocks: ['imem', 'ctrl', 'regfile'],
        activeWires: ['w-imem-ctrl', 'w-imem-reg'],
        explain: 'Control Unit asserts <code>RegWrite=1</code> and <code>ALUOp=SUB</code>. Register File outputs <code>x3=50</code> and <code>x4=18</code>.'
      },
      {
        title: '3. EX — Execute Subtraction',
        activeBlocks: ['regfile', 'alumux', 'alu', 'ctrl'],
        activeWires: ['w-reg-aluA', 'w-reg-alumux', 'w-alumux-alu', 'w-ctrl-alu'],
        explain: 'ALU subtracts <code>50 - 18 = 32</code> (Zero flag = 0).'
      },
      {
        title: '4. MEM — Memory Bypass',
        activeBlocks: ['alu', 'wbmux'],
        activeWires: ['w-alu-bypass'],
        explain: 'No memory access needed (<code>MemRead=0, MemWrite=0</code>).'
      },
      {
        title: '5. WB — Register Writeback',
        activeBlocks: ['wbmux', 'regfile'],
        activeWires: ['w-alu-bypass', 'w-wb-reg'],
        explain: 'Result <code>32</code> is written into register <code>x6</code>.'
      }
    ]
  },
  LW: {
    asm: 'LW x7, 8(x1)',
    desc: 'Load Word: x7 = Mem[x1 + 8] (Mem[0x1000 + 8])',
    signals: { RegWrite: 1, ALUSrc: 1, MemRead: 1, MemWrite: 0, MemToReg: 1, Branch: 0, ALUOp: 'ADD', PCSrc: 0 },
    stages: [
      {
        title: '1. IF — Instruction Fetch',
        activeBlocks: ['pc', 'adder4', 'imem', 'pcmux'],
        activeWires: ['w-pc-imem', 'w-pc-add4', 'w-add4-pcmux', 'w-pcmux-pc'],
        explain: 'PC fetches <code>LW x7, 8(x1)</code> from Instruction Memory.'
      },
      {
        title: '2. ID — Decode & Immediate Extend',
        activeBlocks: ['imem', 'ctrl', 'regfile', 'immgen'],
        activeWires: ['w-imem-ctrl', 'w-imem-reg', 'w-imem-imm'],
        explain: 'Control Unit sets <code>ALUSrc=1, MemRead=1, MemToReg=1, RegWrite=1</code>. Register File reads <code>x1=0x1000</code>; ImmGen outputs <code>+8</code>.'
      },
      {
        title: '3. EX — Effective Address Calculation',
        activeBlocks: ['regfile', 'immgen', 'alumux', 'alu'],
        activeWires: ['w-reg-aluA', 'w-imm-alumux', 'w-alumux-alu'],
        explain: '<code>ALUSrc=1</code> routes immediate <code>+8</code> into ALU. ALU computes Effective Address <code>0x1000 + 8 = 0x1008</code>.'
      },
      {
        title: '4. MEM — Data Memory Read',
        activeBlocks: ['alu', 'dmem', 'ctrl'],
        activeWires: ['w-alu-dmemAddr', 'w-ctrl-dmem'],
        explain: '<code>MemRead=1</code> triggers TLB/Cache/Memory lookup at <code>0x1008</code>, returning 32-bit word <code>0xCAFEBABE</code>.'
      },
      {
        title: '5. WB — Writeback Loaded Word',
        activeBlocks: ['dmem', 'wbmux', 'regfile'],
        activeWires: ['w-dmem-wb', 'w-wb-reg'],
        explain: '<code>MemToReg=1</code> selects Data Memory output <code>0xCAFEBABE</code> and writes it to register <code>x7</code>.'
      }
    ]
  },
  SW: {
    asm: 'SW x2, 12(x1)',
    desc: 'Store Word: Mem[x1 + 12] = x2',
    signals: { RegWrite: 0, ALUSrc: 1, MemRead: 0, MemWrite: 1, MemToReg: 'X', Branch: 0, ALUOp: 'ADD', PCSrc: 0 },
    stages: [
      {
        title: '1. IF — Instruction Fetch',
        activeBlocks: ['pc', 'adder4', 'imem', 'pcmux'],
        activeWires: ['w-pc-imem', 'w-pc-add4', 'w-add4-pcmux', 'w-pcmux-pc'],
        explain: 'PC fetches <code>SW x2, 12(x1)</code> from Instruction Memory.'
      },
      {
        title: '2. ID — Decode & Dual Register Read',
        activeBlocks: ['imem', 'ctrl', 'regfile', 'immgen'],
        activeWires: ['w-imem-ctrl', 'w-imem-reg', 'w-imem-imm'],
        explain: 'Control sets <code>ALUSrc=1, MemWrite=1, RegWrite=0</code>. Reads base <code>x1=0x1000</code> and store value <code>x2=25</code>; ImmGen yields <code>+12</code>.'
      },
      {
        title: '3. EX — Store Address Calculation',
        activeBlocks: ['regfile', 'immgen', 'alumux', 'alu'],
        activeWires: ['w-reg-aluA', 'w-imm-alumux', 'w-alumux-alu', 'w-reg-dmemData'],
        explain: 'ALU computes target address <code>0x1000 + 12 = 0x100C</code> while <code>x2 (25)</code> travels to Data Memory Write Data port.'
      },
      {
        title: '4. MEM — Data Memory Write',
        activeBlocks: ['alu', 'dmem', 'ctrl'],
        activeWires: ['w-alu-dmemAddr', 'w-reg-dmemData', 'w-ctrl-dmem'],
        explain: '<code>MemWrite=1</code> writes <code>25</code> into <code>Mem[0x100C]</code> (setting Cache Dirty bit or updating Write Buffer).'
      },
      {
        title: '5. WB — No Writeback',
        activeBlocks: ['ctrl'],
        activeWires: [],
        explain: '<code>RegWrite=0</code>: Store instructions never modify the Register File, so WB is idle.'
      }
    ]
  },
  BEQ: {
    asm: 'BEQ x1, x2, +16',
    desc: 'Branch if Equal: if (x1 == x2) PC = PC + 16',
    signals: { RegWrite: 0, ALUSrc: 0, MemRead: 0, MemWrite: 0, MemToReg: 'X', Branch: 1, ALUOp: 'SUB', PCSrc: 1 },
    stages: [
      {
        title: '1. IF — Instruction Fetch',
        activeBlocks: ['pc', 'adder4', 'imem', 'pcmux'],
        activeWires: ['w-pc-imem', 'w-pc-add4', 'w-add4-pcmux', 'w-pcmux-pc'],
        explain: 'PC (0x0040) fetches <code>BEQ x1, x2, +16</code> and computes sequential PC+4 = <code>0x0044</code>.'
      },
      {
        title: '2. ID — Decode & Offset Extend',
        activeBlocks: ['imem', 'ctrl', 'regfile', 'immgen'],
        activeWires: ['w-imem-ctrl', 'w-imem-reg', 'w-imem-imm'],
        explain: 'Control sets <code>Branch=1, ALUOp=SUB, RegWrite=0</code>. Reads <code>x1</code> and <code>x2</code>; ImmGen outputs branch offset <code>+16</code>.'
      },
      {
        title: '3. EX — Equality Compare & Target Adder',
        activeBlocks: ['regfile', 'alumux', 'alu', 'bradder', 'immgen'],
        activeWires: ['w-reg-aluA', 'w-reg-alumux', 'w-alumux-alu', 'w-imm-br', 'w-pc-br'],
        explain: 'ALU computes <code>x1 - x2</code>; if equal, <code>Zero=1</code>. Parallel Branch Adder computes <code>0x0040 + 16 = 0x0050</code>.'
      },
      {
        title: '4. MEM — Branch Resolution (PCSrc)',
        activeBlocks: ['ctrl', 'pcmux', 'pc', 'bradder'],
        activeWires: ['w-br-pcmux', 'w-pcmux-pc'],
        explain: '<code>PCSrc = Branch &amp; Zero = 1</code> switches PC Mux to branch target <code>0x0050</code> instead of <code>PC+4</code>.'
      },
      {
        title: '5. WB — No Register Writeback',
        activeBlocks: ['ctrl'],
        activeWires: [],
        explain: '<code>RegWrite=0</code>: Branch only updates PC; Register File and Data Memory are untouched.'
      }
    ]
  }
};

const COMPONENT_INFO = {
  pc: { name: 'Program Counter (PC)', role: 'State Register holding the virtual address of the current instruction. Updates on every rising clock edge via PC Mux.' },
  adder4: { name: 'PC + 4 Adder', role: 'Dedicated combinational adder computing the next sequential instruction address (PC + 4 bytes).' },
  imem: { name: 'Instruction Memory (I-Cache)', role: 'Read-only during execution; outputs the 32-bit machine instruction word addressed by PC.' },
  ctrl: { name: 'Control Unit', role: 'Decodes instruction opcode/funct fields into control signals (RegWrite, ALUSrc, MemRead, MemWrite, MemToReg, Branch, ALUOp).' },
  regfile: { name: 'Register File (32 &times; 32-bit)', role: 'Dual read-port, single write-port SRAM array storing architectural registers x0–x31.' },
  immgen: { name: 'Immediate Generator (Sign Extender)', role: 'Extracts and sign-extends 12-bit/20-bit instruction immediates to 32 bits for offsets and branch targets.' },
  alumux: { name: 'ALU Input Mux (ALUSrc)', role: 'Selects ALU operand B: either Register rs2 (ALUSrc=0) or Sign-Extended Immediate (ALUSrc=1).' },
  alu: { name: 'Arithmetic Logic Unit (ALU)', role: 'Performs arithmetic (ADD, SUB), bitwise logic, comparisons, and effective memory address calculation; outputs Result and Zero flag.' },
  bradder: { name: 'Branch Target Adder', role: 'Computes PC + Immediate offset in parallel with the ALU during EX stage.' },
  dmem: { name: 'Data Memory (D-Cache)', role: 'Handles Load (MemRead=1) and Store (MemWrite=1) accesses at the ALU-computed Effective Address.' },
  wbmux: { name: 'Writeback Mux (MemToReg)', role: 'Selects whether Register File receives the ALU Result (MemToReg=0) or Data Memory Read Data (MemToReg=1).' },
  pcmux: { name: 'Next-PC Mux (PCSrc)', role: 'Selects sequential PC+4 (PCSrc=0) or Branch Target Address (PCSrc=1 = Branch & Zero).' }
};

export function initDatapath() {
  const svg = document.getElementById('dp-svg');
  const instrSelect = document.getElementById('dp-instr-select');
  const stagePills = document.getElementById('dp-stage-pills');
  const prevBtn = document.getElementById('dp-prev-btn');
  const nextBtn = document.getElementById('dp-next-btn');
  const modeToggle = document.getElementById('dp-mode-toggle');
  const explainEl = document.getElementById('dp-stage-explain');
  const signalGrid = document.getElementById('dp-signal-grid');
  const pipelineBox = document.getElementById('dp-pipeline-box');

  let currentInstr = 'ADD';
  let currentStage = 0;
  let currentMode = 'single'; // 'single' | 'pipeline'
  let selectedBlock = null;

  function renderSVG() {
    const instr = INSTRUCTIONS[currentInstr];
    const st = instr.stages[currentStage];
    const activeB = new Set(st.activeBlocks);
    const activeW = new Set(st.activeWires);

    const wire = (id, d, isCtrl = false) => {
      const on = activeW.has(id);
      const stroke = on ? (isCtrl ? '#fbbf24' : '#38bdf8') : '#334155';
      const width = on ? 3.2 : 1.7;
      const dash = isCtrl ? 'stroke-dasharray="5 3"' : '';
      return `<path id="${id}" d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" ${dash} stroke-linecap="round" stroke-linejoin="round" />`;
    };

    const block = (id, x, y, w, h, title, sub, accent = '#38bdf8') => {
      const on = activeB.has(id);
      const sel = selectedBlock === id;
      const stroke = sel ? '#fbbf24' : on ? accent : '#475569';
      const sw = sel || on ? 2.6 : 1.4;
      const fill = on ? 'rgba(56, 189, 248, 0.14)' : 'rgba(30, 41, 59, 0.72)';
      return `
        <g class="dp-block" data-block="${id}">
          <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />
          <text x="${x + w / 2}" y="${y + h / 2 - 4}" text-anchor="middle" fill="currentColor" font-size="12" font-weight="700" font-family="Inter, sans-serif">${title}</text>
          <text x="${x + w / 2}" y="${y + h / 2 + 12}" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="JetBrains Mono, monospace">${sub}</text>
        </g>
      `;
    };

    const pipeReg = (x, label) => {
      if (currentMode !== 'pipeline') return '';
      return `
        <g>
          <rect x="${x}" y="35" width="12" height="390" rx="4" fill="rgba(167, 139, 250, 0.25)" stroke="#a78bfa" stroke-width="1.5" />
          <text x="${x + 6}" y="25" text-anchor="middle" fill="#a78bfa" font-size="10" font-weight="700" font-family="JetBrains Mono, monospace">${label}</text>
        </g>
      `;
    };

    svg.innerHTML = `
      <!-- Stage Zone Labels -->
      <text x="85" y="18" fill="#64748b" font-size="11" font-weight="700" font-family="Inter, sans-serif">IF STAGE</text>
      <text x="330" y="18" fill="#64748b" font-size="11" font-weight="700" font-family="Inter, sans-serif">ID STAGE</text>
      <text x="580" y="18" fill="#64748b" font-size="11" font-weight="700" font-family="Inter, sans-serif">EX STAGE</text>
      <text x="795" y="18" fill="#64748b" font-size="11" font-weight="700" font-family="Inter, sans-serif">MEM STAGE</text>
      <text x="970" y="18" fill="#64748b" font-size="11" font-weight="700" font-family="Inter, sans-serif">WB</text>

      <!-- Wires -->
      ${wire('w-pcmux-pc', 'M 55 117 L 55 210 L 72 210')}
      ${wire('w-pc-imem', 'M 124 210 L 160 210')}
      ${wire('w-pc-add4', 'M 140 210 L 140 95 L 160 95')}
      ${wire('w-add4-pcmux', 'M 250 95 L 270 95 L 270 42 L 22 42 L 22 80 L 35 80')}
      ${wire('w-imem-ctrl', 'M 265 185 L 320 185 L 320 105 L 345 105', true)}
      ${wire('w-imem-reg', 'M 265 215 L 345 215')}
      ${wire('w-imem-imm', 'M 265 235 L 300 235 L 300 365 L 345 365')}
      ${wire('w-reg-aluA', 'M 475 200 L 595 200')}
      ${wire('w-reg-alumux', 'M 475 245 L 525 245')}
      ${wire('w-imm-alumux', 'M 465 365 L 505 365 L 505 275 L 525 275')}
      ${wire('w-alumux-alu', 'M 565 260 L 595 260')}
      ${wire('w-ctrl-alu', 'M 465 105 L 635 105 L 635 185', true)}
      ${wire('w-pc-br', 'M 140 130 L 560 130 L 560 355 L 590 355')}
      ${wire('w-imm-br', 'M 465 385 L 590 385')}
      ${wire('w-br-pcmux', 'M 685 370 L 705 370 L 705 30 L 15 30 L 15 105 L 40 105')}
      ${wire('w-alu-dmemAddr', 'M 675 230 L 760 230')}
      ${wire('w-reg-dmemData', 'M 495 245 L 495 315 L 740 315 L 740 275 L 760 275')}
      ${wire('w-ctrl-dmem', 'M 465 85 L 815 85 L 815 185', true)}
      ${wire('w-alu-bypass', 'M 715 230 L 715 160 L 925 160 L 925 215 L 950 215')}
      ${wire('w-dmem-wb', 'M 880 245 L 950 245')}
      ${wire('w-wb-reg', 'M 990 230 L 1025 230 L 1025 425 L 325 425 L 325 265 L 345 265')}

      <!-- Pipeline Barrier Registers (in pipeline mode) -->
      ${pipeReg(282, 'IF/ID')}
      ${pipeReg(502, 'ID/EX')}
      ${pipeReg(722, 'EX/MEM')}
      ${pipeReg(910, 'MEM/WB')}

      <!-- Datapath Blocks -->
      ${block('pcmux', 35, 65, 36, 52, 'Mux', 'PCSrc', '#fbbf24')}
      ${block('pc', 72, 182, 52, 56, 'PC', '0x0040', '#38bdf8')}
      ${block('adder4', 160, 70, 90, 50, 'Adder', 'PC + 4', '#38bdf8')}
      ${block('imem', 160, 175, 105, 80, 'Instr Mem', 'I-Cache', '#38bdf8')}
      ${block('ctrl', 345, 70, 120, 62, 'Control', 'Decoder', '#fbbf24')}
      ${block('regfile', 345, 175, 130, 105, 'Reg File', 'x0..x31', '#34d399')}
      ${block('immgen', 345, 340, 120, 56, 'ImmGen', 'Sign-Ext', '#a78bfa')}
      ${block('alumux', 525, 232, 40, 56, 'Mux', 'ALUSrc', '#fbbf24')}
      ${block('alu', 595, 185, 80, 90, 'ALU', instr.signals.ALUOp, '#34d399')}
      ${block('bradder', 590, 342, 95, 54, 'Br Adder', 'PC+Imm', '#a78bfa')}
      ${block('dmem', 760, 185, 120, 105, 'Data Mem', 'D-Cache', '#fb7185')}
      ${block('wbmux', 950, 200, 42, 62, 'Mux', 'Mem2Reg', '#fbbf24')}
    `;

    svg.querySelectorAll('.dp-block').forEach(g => {
      g.addEventListener('click', () => {
        selectedBlock = g.dataset.block;
        renderInspector();
        renderSVG();
      });
    });
  }

  function renderInspector() {
    const instr = INSTRUCTIONS[currentInstr];
    const st = instr.stages[currentStage];
    const comp = selectedBlock ? COMPONENT_INFO[selectedBlock] : null;

    explainEl.innerHTML = `
      <div style="margin-bottom:0.65rem;">
        <span class="badge info">${instr.asm}</span>
        <span class="muted" style="font-size:0.84rem;margin-left:0.4rem;">${instr.desc}</span>
      </div>
      <div style="padding:0.75rem;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border);margin-bottom:0.65rem;">
        <strong style="color:var(--cyan);">${st.title}</strong>
        <p style="margin:0.35rem 0 0 0;font-size:0.9rem;">${st.explain}</p>
      </div>
      ${comp ? `
        <div style="padding:0.75rem;border-radius:8px;background:var(--amber-soft);border:1px solid var(--amber);">
          <strong>Selected Block: ${comp.name}</strong>
          <p style="margin:0.25rem 0 0 0;font-size:0.86rem;">${comp.role}</p>
        </div>
      ` : '<div class="muted" style="font-size:0.82rem;">Tip: Click any block inside the schematic to inspect its hardware role.</div>'}
    `;

    signalGrid.innerHTML = Object.entries(instr.signals).map(([k, v]) => `
      <div class="signal-item">
        <span>${k}</span>
        <span class="${v === 1 ? 'signal-val-1' : 'signal-val-0'}">${v}</span>
      </div>
    `).join('');

    if (currentMode === 'pipeline') {
      pipelineBox.hidden = false;
      pipelineBox.innerHTML = `
        <strong>5-Stage Pipeline Registers Active:</strong>
        <code>IF/ID</code>, <code>ID/EX</code>, <code>EX/MEM</code>, and <code>MEM/WB</code> latch intermediate instruction bits, register operands, ALU results, and Control Signals on each rising clock edge so 5 instructions overlap simultaneously.
      `;
    } else {
      pipelineBox.hidden = true;
    }

    stagePills.querySelectorAll('[data-dp-stage]').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.dpStage) === currentStage);
    });
  }

  function renderAll() {
    renderSVG();
    renderInspector();
  }

  instrSelect.addEventListener('change', () => {
    currentInstr = instrSelect.value;
    currentStage = 0;
    renderAll();
  });

  stagePills.addEventListener('click', e => {
    const btn = e.target.closest('[data-dp-stage]');
    if (!btn) return;
    currentStage = Number(btn.dataset.dpStage);
    renderAll();
  });

  prevBtn.addEventListener('click', () => {
    currentStage = (currentStage + 4) % 5;
    renderAll();
  });

  nextBtn.addEventListener('click', () => {
    currentStage = (currentStage + 1) % 5;
    renderAll();
  });

  modeToggle.addEventListener('click', e => {
    const btn = e.target.closest('[data-dp-mode]');
    if (!btn) return;
    currentMode = btn.dataset.dpMode;
    modeToggle.querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p.dataset.dpMode === currentMode));
    renderAll();
  });

  renderAll();
}
