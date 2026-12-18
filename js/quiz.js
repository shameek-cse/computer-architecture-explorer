const QUIZ_QUESTIONS = [
  {
    topic: 'Cache Memory',
    q: 'An 8-line, 2-way set-associative cache uses 16-byte blocks in a 16-bit address space. How many bits are used for Tag, Index, and Offset?',
    options: [
      'Tag = 10 bits, Index = 2 bits, Offset = 4 bits',
      'Tag = 9 bits, Index = 3 bits, Offset = 4 bits',
      'Tag = 11 bits, Index = 1 bit, Offset = 4 bits',
      'Tag = 8 bits, Index = 4 bits, Offset = 4 bits'
    ],
    answer: 0,
    explain: '16-byte blocks require log2(16) = 4 Offset bits. 8 lines / 2 ways = 4 sets, requiring log2(4) = 2 Index bits. Tag = 16 - 4 - 2 = 10 bits.'
  },
  {
    topic: 'Cache Memory',
    q: 'Why does a Write-Back cache require a Dirty (D) bit on each cache line?',
    options: [
      'To track whether the cache line has been modified and must be written to RAM before eviction',
      'To mark whether a block belongs to kernel space or user space',
      'To indicate that the block suffered a parity bit error',
      'To convert a direct-mapped cache into a fully associative cache'
    ],
    answer: 0,
    explain: 'Write-Back only updates the cache on a store; the Dirty bit records that RAM is stale so the modified line is flushed upon eviction.'
  },
  {
    topic: 'Virtual Memory',
    q: 'During Virtual-to-Physical address translation, what happens to the Page Offset bits?',
    options: [
      'They are hashed by the TLB to locate the Page Table Entry',
      'They pass directly from Virtual Address to Physical Address unchanged',
      'They are discarded and replaced with zeros',
      'They are inverted when a Page Fault occurs'
    ],
    answer: 1,
    explain: 'Because virtual pages and physical frames share the same size, only the VPN is translated to a PFN; the Page Offset bits remain identical.'
  },
  {
    topic: 'Virtual Memory',
    q: 'Which statement accurately describes a TLB Miss when the page is still resident in physical RAM?',
    options: [
      'The CPU must always swap the page in from NVMe disk storage',
      'Hardware or OS walks the Page Table in RAM, refills the TLB with the mapping, and completes the access',
      'The process immediately terminates with a segmentation fault',
      'The CPU switches to Big-Endian mode to re-read the address'
    ],
    answer: 1,
    explain: 'A TLB Miss only means the fast translation cache lacked the entry; if the PTE has Valid=1, a Page Table walk resolves it without a disk Page Fault.'
  },
  {
    topic: 'Data Path Design',
    q: 'Which Control Unit signal settings are required to execute a Load Word (LW) instruction?',
    options: [
      'ALUSrc=0, MemRead=0, MemToReg=0, RegWrite=1',
      'ALUSrc=1, MemRead=1, MemToReg=1, RegWrite=1',
      'ALUSrc=1, MemWrite=1, MemToReg=0, RegWrite=0',
      'ALUSrc=0, Branch=1, MemRead=1, RegWrite=0'
    ],
    answer: 1,
    explain: 'LW adds a sign-extended immediate offset (ALUSrc=1), reads Data Memory (MemRead=1), selects memory data at the Writeback Mux (MemToReg=1), and writes the register (RegWrite=1).'
  },
  {
    topic: 'Data Path Design',
    q: 'What is the primary purpose of pipeline registers (IF/ID, ID/EX, EX/MEM, MEM/WB) in a 5-stage datapath?',
    options: [
      'To permanently store global program variables',
      'To isolate and latch stage outputs on each clock edge so five instructions can overlap concurrently',
      'To eliminate the need for an ALU',
      'To replace the TLB during branch instructions'
    ],
    answer: 1,
    explain: 'Pipeline registers hold instruction fields, operands, and control signals between combinational stages so each stage can work on a different instruction every cycle.'
  },
  {
    topic: 'Read / Write Access',
    q: 'If the 32-bit word 0x1234ABCD is written to byte address 0x00 in a Little-Endian system, what byte value is stored at 0x00?',
    options: [
      '0x12',
      '0x34',
      '0xAB',
      '0xCD'
    ],
    answer: 3,
    explain: 'Little-Endian places the Least Significant Byte (0xCD) at the lowest memory address (0x00), and the Most Significant Byte (0x12) at 0x03.'
  },
  {
    topic: 'Read / Write Access',
    q: 'In a synchronous bus Read cycle, why does slow DRAM hold the READY (or WAIT#) signal de-asserted for extra clock cycles?',
    options: [
      'To force the CPU to flush its Register File',
      'To insert Wait States until DRAM row/column access completes and valid data is stable on the Data Bus',
      'To switch the Address Bus into bidirectional mode',
      'To clear the Page Table Dirty bit'
    ],
    answer: 1,
    explain: 'Wait states pause the bus cycle while DRAM completes row/column sensing so the CPU only latches the Data Bus once READY is asserted.'
  }
];

export function initQuiz() {
  const container = document.getElementById('quiz-container');
  const scoreChip = document.getElementById('quiz-score-chip');
  const answered = new Map();

  function updateScore() {
    let correct = 0;
    for (const [qIdx, choice] of answered.entries()) {
      if (QUIZ_QUESTIONS[qIdx].answer === choice) correct += 1;
    }
    scoreChip.textContent = `Score: ${correct} / ${QUIZ_QUESTIONS.length}`;
  }

  container.innerHTML = QUIZ_QUESTIONS.map((item, qIdx) => `
    <article class="quiz-card" data-q="${qIdx}">
      <div class="quiz-topic">${item.topic}</div>
      <h3>${qIdx + 1}. ${item.q}</h3>
      <div class="quiz-options">
        ${item.options.map((opt, oIdx) => `
          <button class="quiz-opt" data-opt="${oIdx}">${opt}</button>
        `).join('')}
      </div>
      <div class="quiz-feedback" hidden></div>
    </article>
  `).join('');

  container.addEventListener('click', e => {
    const optBtn = e.target.closest('.quiz-opt');
    if (!optBtn) return;
    const card = optBtn.closest('.quiz-card');
    const qIdx = Number(card.dataset.q);
    if (answered.has(qIdx)) return;

    const chosen = Number(optBtn.dataset.opt);
    const item = QUIZ_QUESTIONS[qIdx];
    answered.set(qIdx, chosen);

    card.querySelectorAll('.quiz-opt').forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === item.answer) btn.classList.add('correct');
      else if (idx === chosen) btn.classList.add('wrong');
    });

    const fb = card.querySelector('.quiz-feedback');
    fb.hidden = false;
    fb.innerHTML = `<strong>${chosen === item.answer ? 'Correct!' : 'Not quite.'}</strong> ${item.explain}`;
    updateScore();
  });

  updateScore();
}
