const OVERVIEW_DATA = {
  load: [
    {
      title: 'Stage 1 — Data Path (Fetch, Decode & Effective Address)',
      summary: 'The Program Counter (PC) fetches <code>LW x5, 8(x1)</code> from Instruction Cache. Control Unit sets <code>MemRead=1</code>, <code>ALUSrc=1</code>, <code>MemToReg=1</code>, <code>RegWrite=1</code>.',
      details: [
        'Register File outputs base address <code>x1 = 0x00001000</code>.',
        'Immediate Generator sign-extends offset <code>+8</code>.',
        'ALU adds <code>0x00001000 + 8 = 0x00001008</code> (Virtual Effective Address).'
      ]
    },
    {
      title: 'Stage 2 — Virtual Memory (MMU, TLB & Page Table)',
      summary: 'The Memory Management Unit (MMU) translates Virtual Address <code>0x00001008</code> into a Physical Address.',
      details: [
        'With 4 KB pages, low 12 bits (<code>0x008</code>) are the invariant <strong>Page Offset</strong>; upper bits are the <strong>VPN</strong> (<code>0x00001</code>).',
        '<strong>TLB</strong> is checked in parallel. On TLB Hit, Physical Frame Number (e.g., <code>PFN = 0x04A</code>) is returned in 1 cycle.',
        'Permissions are verified (Valid=1, Read=1). Physical Address becomes <code>0x0004A008</code>.'
      ]
    },
    {
      title: 'Stage 3 — Cache Memory (L1 Data Cache Lookup)',
      summary: 'Physical Address <code>0x0004A008</code> is split into <strong>Tag | Set Index | Block Offset</strong> to probe L1 D-Cache.',
      details: [
        'Set Index selects the candidate set; all ways in that set compare their stored <strong>Tag</strong> and <strong>Valid</strong> bit simultaneously.',
        '<strong>Cache Hit:</strong> Block Offset extracts the requested 4-byte word in ~1 ns.',
        '<strong>Cache Miss:</strong> Request cascades to L2/L3 and finally Main RAM to fetch the entire 64-byte cache line (spatial locality).'
      ]
    },
    {
      title: 'Stage 4 — Read/Write Access & Writeback',
      summary: 'If L1/L2/L3 missed, the Memory Controller executes a physical DRAM Bus Read and returns data to the Datapath.',
      details: [
        'Address Bus drives <code>0x0004A008</code>, Control Bus asserts <code>MREQ#</code> + <code>RD#</code>, and waits for <code>READY</code>.',
        'Data Bus transfers the cache line into L1 Cache, then the Datapath routes the loaded word through the <code>MemToReg</code> Mux into register <code>x5</code> on the rising clock edge.'
      ]
    }
  ],
  store: [
    {
      title: 'Stage 1 — Data Path (Decode & Address + Data Prep)',
      summary: 'The CPU fetches <code>SW x5, 8(x1)</code>. Control Unit sets <code>MemWrite=1</code>, <code>ALUSrc=1</code>, <code>RegWrite=0</code>.',
      details: [
        'Register File reads both base pointer <code>x1</code> and store payload <code>x5</code>.',
        'ALU computes Effective Virtual Address <code>x1 + 8</code> while <code>x5</code> travels toward Data Memory write port.'
      ]
    },
    {
      title: 'Stage 2 — Virtual Memory (Translation & Write Permission)',
      summary: 'MMU translates the Virtual Address via TLB / Page Table and checks write privileges.',
      details: [
        'If the page is marked Read-Only (<code>W=0</code>), hardware raises a <strong>Protection Fault</strong> before any data is modified.',
        'On a valid write, the Page Table Entry <strong>Dirty bit (D)</strong> is set to <code>1</code> so the OS knows this frame differs from disk.'
      ]
    },
    {
      title: 'Stage 3 — Cache Memory (Write-Back vs. Write-Through)',
      summary: 'The store targets the L1 Data Cache line matching the translated Physical Address.',
      details: [
        '<strong>Write-Back:</strong> Updates the cached word and sets the cache line <strong>Dirty bit = 1</strong> without immediately writing slow RAM.',
        '<strong>Write-Through:</strong> Updates cache and pushes the store into a <strong>Write Buffer</strong> bound for Main RAM.',
        'On a Write Miss, <em>Write-Allocate</em> fetches the cache line from RAM first before applying the store.'
      ]
    },
    {
      title: 'Stage 4 — Read / Write Bus Cycle (DRAM Store)',
      summary: 'When a Write-Through store or dirty eviction reaches the Memory Controller, a physical Bus Write runs.',
      details: [
        'CPU drives Physical Address onto Address Bus, store payload onto Data Bus, and byte-enable lanes <code>BE[3:0]</code>.',
        'Control Bus pulses <code>WR#</code>; RAM latches the bytes according to CPU Endianness (Little vs. Big Endian) once <code>READY</code> is asserted.'
      ]
    }
  ]
};

export function initOverview() {
  let currentOp = 'load';
  let currentStage = 0;

  const opToggle = document.getElementById('overview-op-toggle');
  const rail = document.getElementById('overview-rail');
  const detailBox = document.getElementById('overview-detail');

  function render() {
    const item = OVERVIEW_DATA[currentOp][currentStage];
    detailBox.innerHTML = `
      <h3>${item.title}</h3>
      <p>${item.summary}</p>
      <ul class="compact-list">
        ${item.details.map(d => `<li>${d}</li>`).join('')}
      </ul>
    `;

    rail.querySelectorAll('.journey-node').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.stage) === currentStage);
    });
    opToggle.querySelectorAll('.pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.op === currentOp);
    });
  }

  opToggle.addEventListener('click', e => {
    const btn = e.target.closest('[data-op]');
    if (!btn) return;
    currentOp = btn.dataset.op;
    render();
  });

  rail.addEventListener('click', e => {
    const btn = e.target.closest('[data-stage]');
    if (!btn) return;
    currentStage = Number(btn.dataset.stage);
    render();
  });

  render();
}
