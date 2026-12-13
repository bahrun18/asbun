// ==================== STATE & STORAGE ====================
const STORAGE_KEY = 'asbun_app_final_v1';

const defaultState = {
  balance: 0,
  goal: 5000000,
  hideBalance: false,
  transactions: [],
  notes: [
    {
      id: 'note-1',
      title: 'Tugas & Belajar',
      createdAt: '13/12/2026',
      tasks: [
        { id: 't1', text: 'Selesaikan rangkuman bab 3', done: false },
        { id: 't2', text: 'Latihan soal 30 menit', done: true }
      ]
    },
    {
      id: 'note-2',
      title: 'Target Pribadi',
      createdAt: '13/12/2026',
      tasks: [
        { id: 't3', text: 'Nabung rutin Rp 20.000', done: false },
        { id: 't4', text: 'Rapikan meja belajar', done: false }
      ]
    }
  ],
  focusMinutesToday: 25,
  quickMemo: 'Tetap konsisten nabung dikit-dikit & selesaikan target hari ini!',
  darkMode: true
};

let state = loadState();
let currentSlide = 2; // Center Dashboard
let activeNoteId = null;
let txMode = 'in';

// To-Do Explorer states
let dialogMode = 'create-folder'; // 'create-folder' | 'create-note' | 'rename'
let renameTargetId = null;
let holdTargetId = null;
let isSelectionMode = false;
let selectedIds = new Set();
let explorerView = 'list'; // 'list' | 'grid'
let explorerSort = 'newest'; // 'newest' | 'name' | 'status'

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? { ...defaultState, ...JSON.parse(saved) } : structuredClone(defaultState);
  } catch (e) {
    return structuredClone(defaultState);
  }
}

function saveAndSyncAll() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  renderBank();
  renderExplorer();
  renderDashboard();
  updateTimerUI();
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2000);
}

function formatNumberID(num) {
  return Number(num || 0).toLocaleString('id-ID');
}

function formatRupiah(num) {
  return 'Rp ' + formatNumberID(num);
}

// ==================== NAVIGATION & SWIPE ====================
const slidesTrack = document.getElementById('slidesTrack');
const viewport = document.getElementById('viewport');
const navItems = document.querySelectorAll('.nav-item');

function goToSlide(index) {
  currentSlide = Math.max(0, Math.min(4, index));
  slidesTrack.classList.remove('dragging');
  slidesTrack.style.transform = `translateX(-${currentSlide * 20}%)`;

  navItems.forEach((btn, idx) => {
    btn.classList.toggle('active', idx === currentSlide);
  });

  // Always refresh Dashboard data whenever user visits Dashboard
  if (currentSlide === 2) {
    renderDashboard();
  }

  if (currentSlide !== 1) {
    document.getElementById('zaSpeedDial').classList.remove('open');
    document.getElementById('zaFilterPopover').classList.add('hidden');
    if (isSelectionMode) {
      isSelectionMode = false;
      selectedIds.clear();
      updateSelectionHeader();
      renderExplorer();
    }
  }
}

navItems.forEach(btn => {
  btn.addEventListener('click', () => goToSlide(Number(btn.dataset.index)));
});

// Touch Horizontal Swipe
let startX = 0, startY = 0, deltaX = 0, isSwiping = false, isHorizontalLock = null;

viewport.addEventListener('touchstart', (e) => {
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
  startX = e.touches[0].clientX;
  startY = e.touches[0].clientY;
  deltaX = 0;
  isSwiping = true;
  isHorizontalLock = null;
}, { passive: true });

viewport.addEventListener('touchmove', (e) => {
  if (!isSwiping) return;
  const dx = e.touches[0].clientX - startX;
  const dy = e.touches[0].clientY - startY;

  if (isHorizontalLock === null) {
    isHorizontalLock = Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8;
  }

  if (isHorizontalLock) {
    deltaX = dx;
    slidesTrack.classList.add('dragging');
    const basePercent = -currentSlide * 20;
    const dragPercent = (deltaX / viewport.offsetWidth) * 20;
    slidesTrack.style.transform = `translateX(${basePercent + dragPercent}%)`;
  }
}, { passive: true });

viewport.addEventListener('touchend', () => {
  if (!isSwiping) return;
  isSwiping = false;
  if (isHorizontalLock) {
    const threshold = viewport.offsetWidth * 0.18;
    if (deltaX < -threshold && currentSlide < 4) goToSlide(currentSlide + 1);
    else if (deltaX > threshold && currentSlide > 0) goToSlide(currentSlide - 1);
    else goToSlide(currentSlide);
  }
});

// ==================== MENU 1: TABUNGAN (CLEAN OVO STYLE) ====================
function renderBank() {
  const balEl = document.getElementById('balanceDisplay');
  balEl.textContent = state.hideBalance ? '•••••••' : formatNumberID(state.balance);

  const listEl = document.getElementById('txList');
  document.getElementById('txCountBadge').textContent = state.transactions.length;
  listEl.innerHTML = '';

  state.transactions.slice().reverse().forEach(tx => {
    const div = document.createElement('div');
    div.className = 'tx-item';
    div.innerHTML = `
      <div class="tx-badge-icon ${tx.type}">
        ${tx.type === 'in' ? '↑' : '↓'}
      </div>
      <div class="tx-info">
        <strong>${tx.note || (tx.type === 'in' ? 'Tambahkan Saldo' : 'Kurangi Saldo')}</strong>
        <span>${tx.date}</span>
      </div>
      <div class="tx-amt ${tx.type}">
        ${tx.type === 'in' ? '+' : '-'} ${formatRupiah(tx.amount)}
      </div>
    `;
    listEl.appendChild(div);
  });
}

document.getElementById('toggleBalanceBtn').addEventListener('click', () => {
  state.hideBalance = !state.hideBalance;
  saveAndSyncAll();
});

const txDrawer = document.getElementById('txDrawer');
document.getElementById('openDepositBtn').addEventListener('click', () => {
  txMode = 'in';
  document.getElementById('txDrawerTitle').textContent = 'Tambahkan Saldo';
  txDrawer.classList.add('open');
});

document.getElementById('openWithdrawBtn').addEventListener('click', () => {
  txMode = 'out';
  document.getElementById('txDrawerTitle').textContent = 'Kurangi Saldo';
  txDrawer.classList.add('open');
});

document.getElementById('closeTxDrawer').addEventListener('click', () => txDrawer.classList.remove('open'));

document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    const input = document.getElementById('txAmountInput');
    input.value = Number(input.value || 0) + Number(chip.dataset.amt);
  });
});

document.getElementById('submitTxBtn').addEventListener('click', () => {
  const amount = Number(document.getElementById('txAmountInput').value);
  const note = document.getElementById('txNoteInput').value.trim();

  if (!amount || amount <= 0) return showToast('Masukkan nominal valid');
  if (txMode === 'out' && amount > state.balance) return showToast('Saldo Asbun Cash tidak cukup');

  state.balance = txMode === 'in' ? state.balance + amount : state.balance - amount;
  state.transactions.push({
    id: Date.now(),
    type: txMode,
    amount,
    note: note || (txMode === 'in' ? 'Tambahkan Saldo' : 'Pengeluaran'),
    date: new Date().toLocaleDateString('id-ID')
  });

  document.getElementById('txAmountInput').value = '';
  document.getElementById('txNoteInput').value = '';
  txDrawer.classList.remove('open');
  saveAndSyncAll();
  showToast(txMode === 'in' ? 'Saldo ditambahkan!' : 'Saldo dikurangi!');
});

// ==================== MENU 2: TO-DO EXPLORER (INSTANT REACTIVE RENDERING) ====================
const purpleFolderSVG = `
  <svg width="34" height="30" viewBox="0 0 36 32" fill="none">
    <path d="M2 6C2 4.34315 3.34315 3 5 3H13.5L16.5 6.5H31C32.6569 6.5 34 7.84315 34 9.5V26C34 27.6569 32.6569 29 31 29H5C3.34315 29 2 27.6569 2 26V6Z" fill="#7C3AED"/>
    <path d="M2 10H34V26C34 27.6569 32.6569 29 31 29H5C3.34315 29 2 27.6569 2 26V10Z" fill="#8B5CF6"/>
  </svg>
`;

const parentFolderSVG = `
  <svg width="34" height="30" viewBox="0 0 36 32" fill="none">
    <path d="M2 6C2 4.34315 3.34315 3 5 3H13.5L16.5 6.5H31C32.6569 6.5 34 7.84315 34 9.5V26C34 27.6569 32.6569 29 31 29H5C3.34315 29 2 27.6569 2 26V6Z" fill="#6D28D9"/>
    <path d="M13 13L8 18H11.5V24H14.5V18H18L13 13Z" fill="#DDD6FE"/>
  </svg>
`;

function updateSelectionHeader() {
  const normalHeader = document.getElementById('zaHeaderNormal');
  const selectHeader = document.getElementById('zaSelectionBar');
  const renameBtn = document.getElementById('zaRenameSelectedBtn');
  const completeBtn = document.getElementById('zaCompleteSelectedBtn');

  if (isSelectionMode && selectedIds.size > 0) {
    normalHeader.classList.add('hidden');
    selectHeader.classList.remove('hidden');
    document.getElementById('zaSelectedCount').textContent = `${selectedIds.size} dipilih`;
    renameBtn.classList.toggle('hidden', selectedIds.size > 1);
    completeBtn.classList.toggle('hidden', !activeNoteId);
  } else {
    isSelectionMode = false;
    selectedIds.clear();
    normalHeader.classList.remove('hidden');
    selectHeader.classList.add('hidden');
  }
}

function exitSelectionMode() {
  isSelectionMode = false;
  selectedIds.clear();
  updateSelectionHeader();
  renderExplorer();
}

function toggleSelectItem(id) {
  if (selectedIds.has(id)) {
    selectedIds.delete(id);
  } else {
    selectedIds.add(id);
  }
  isSelectionMode = selectedIds.size > 0;
  updateSelectionHeader();
  renderExplorer();
}

function bindZArchiverRow(rowEl, iconZoneEl, textZoneEl, itemId, itemLabel, onTapText) {
  iconZoneEl.addEventListener('click', (e) => {
    e.stopPropagation();
    isSelectionMode = true;
    toggleSelectItem(itemId);
  });

  let holdTimer = null;
  let held = false;
  let startPos = { x: 0, y: 0 };

  const startHold = (x, y) => {
    held = false;
    startPos = { x, y };
    clearHold();
    holdTimer = setTimeout(() => {
      held = true;
      if (navigator.vibrate) navigator.vibrate(25);
      openContextSheet(itemId, itemLabel);
    }, 400);
  };

  const clearHold = () => {
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
  };

  textZoneEl.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    startHold(t.clientX, t.clientY);
  }, { passive: true });

  textZoneEl.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    if (Math.abs(t.clientX - startPos.x) > 10 || Math.abs(t.clientY - startPos.y) > 10) {
      clearHold();
    }
  }, { passive: true });

  textZoneEl.addEventListener('touchend', clearHold);
  textZoneEl.addEventListener('touchcancel', clearHold);

  textZoneEl.addEventListener('mousedown', (e) => {
    if (e.button === 0) startHold(e.clientX, e.clientY);
  });
  textZoneEl.addEventListener('mouseup', clearHold);
  textZoneEl.addEventListener('mouseleave', clearHold);

  rowEl.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    clearHold();
    openContextSheet(itemId, itemLabel);
  });

  textZoneEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (held) return;
    if (isSelectionMode) {
      toggleSelectItem(itemId);
    } else {
      onTapText();
    }
  });
}

function getSortedItems(items, isFolderList) {
  const arr = [...items];
  if (explorerSort === 'name') {
    arr.sort((a, b) => (isFolderList ? a.title : a.text).localeCompare(isFolderList ? b.title : b.text));
  } else if (explorerSort === 'status' && !isFolderList) {
    arr.sort((a, b) => Number(a.done) - Number(b.done));
  }
  return arr;
}

function renderExplorer() {
  const listEl = document.getElementById('zaFileList');
  const titleEl = document.getElementById('zaCurrentTitle');
  const pathEl = document.getElementById('zaPathBreadcrumb');

  listEl.classList.toggle('grid-mode', explorerView === 'grid');
  listEl.innerHTML = '';

  if (!activeNoteId) {
    titleEl.textContent = 'asbun_notes';
    pathEl.textContent = '/storage/asbun/notes';

    const folders = getSortedItems(state.notes, true);
    folders.forEach(note => {
      const doneCount = note.tasks.filter(t => t.done).length;
      const isSelected = selectedIds.has(note.id);
      const row = document.createElement('div');
      row.className = `za-row ${isSelected ? 'selected' : ''}`;

      const iconHTML = isSelectionMode
        ? `<div class="za-select-check">${isSelected ? '✓' : ''}</div>`
        : purpleFolderSVG;

      row.innerHTML = `
        <div class="za-icon-box" title="Ketuk ikon untuk seleksi">${iconHTML}</div>
        <div class="za-row-main">
          <div class="za-row-name">${note.title}</div>
          <div class="za-row-sub">${note.createdAt || '13/12/2026'} • ${doneCount}/${note.tasks.length} selesai</div>
        </div>
        <div class="za-row-right">
          <span class="za-dir-tag">&lt;DIR&gt;</span>
        </div>
      `;

      bindZArchiverRow(
        row,
        row.querySelector('.za-icon-box'),
        row.querySelector('.za-row-main'),
        note.id,
        note.title,
        () => {
          activeNoteId = note.id;
          document.getElementById('zaSpeedDial').classList.remove('open');
          renderExplorer();
        }
      );

      listEl.appendChild(row);
    });
  } else {
    const note = state.notes.find(n => n.id === activeNoteId);
    if (!note) { activeNoteId = null; return renderExplorer(); }

    titleEl.textContent = note.title;
    pathEl.textContent = `/storage/asbun/notes/${note.title}`;

    // Parent ".." row
    const upRow = document.createElement('div');
    upRow.className = 'za-row';
    upRow.innerHTML = `
      <div class="za-icon-box">${parentFolderSVG}</div>
      <div class="za-row-main">
        <div class="za-row-name">..</div>
        <div class="za-row-sub">Folder induk</div>
      </div>
    `;
    upRow.addEventListener('click', () => {
      exitSelectionMode();
      activeNoteId = null;
      document.getElementById('zaSpeedDial').classList.remove('open');
      renderExplorer();
    });
    listEl.appendChild(upRow);

    const tasks = getSortedItems(note.tasks, false);
    tasks.forEach(task => {
      const isSelected = selectedIds.has(task.id);
      const row = document.createElement('div');
      row.className = `za-row ${task.done ? 'task-done' : ''} ${isSelected ? 'selected' : ''}`;

      const iconHTML = isSelectionMode
        ? `<div class="za-select-check">${isSelected ? '✓' : ''}</div>`
        : `<svg width="32" height="32" viewBox="0 0 32 32" fill="none">
            <path d="M7 4C5.89543 4 5 4.89543 5 6V26C5 27.1046 5.89543 28 7 28H25C26.1046 28 27 27.1046 27 26V11L20 4H7Z" fill="${task.done ? '#4c1d95' : '#6d28d9'}"/>
            <path d="M20 4V11H27L20 4Z" fill="#a78bfa"/>
            <line x1="10" y1="16" x2="22" y2="16" stroke="#ede9fe" stroke-width="2" stroke-linecap="round"/>
            <line x1="10" y1="21" x2="18" y2="21" stroke="#ede9fe" stroke-width="2" stroke-linecap="round"/>
          </svg>`;

      row.innerHTML = `
        <div class="za-icon-box" title="Ketuk ikon untuk seleksi">${iconHTML}</div>
        <div class="za-row-main">
          <div class="za-row-name">${task.text}</div>
          <div class="za-row-sub">${task.done ? 'Selesai' : 'Belum selesai • Tahan untuk opsi'}</div>
        </div>
      `;

      bindZArchiverRow(
        row,
        row.querySelector('.za-icon-box'),
        row.querySelector('.za-row-main'),
        task.id,
        task.text,
        () => {
          openContextSheet(task.id, task.text);
        }
      );

      listEl.appendChild(row);
    });
  }
}

// Top-Right Filter Popover
const filterPopover = document.getElementById('zaFilterPopover');
document.getElementById('zaFilterToggleBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  filterPopover.classList.toggle('hidden');
});

document.addEventListener('click', (e) => {
  if (!filterPopover.contains(e.target) && e.target.id !== 'zaFilterToggleBtn') {
    filterPopover.classList.add('hidden');
  }
});

document.querySelectorAll('.za-pop-opt[data-view]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.za-pop-opt[data-view]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    explorerView = btn.dataset.view;
    renderExplorer();
  });
});

document.querySelectorAll('.za-pop-opt[data-sort]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.za-pop-opt[data-sort]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    explorerSort = btn.dataset.sort;
    renderExplorer();
  });
});

// Context Sheet Actions
const contextBackdrop = document.getElementById('zaContextBackdrop');
function openContextSheet(id, label) {
  holdTargetId = id;
  document.getElementById('zaSheetTitle').textContent = label;

  const toggleDoneBtn = document.getElementById('ctxToggleDoneBtn');
  const toggleDoneLabel = document.getElementById('ctxToggleDoneLabel');

  if (activeNoteId) {
    const folder = state.notes.find(n => n.id === activeNoteId);
    const task = folder ? folder.tasks.find(t => t.id === id) : null;
    if (task) {
      toggleDoneBtn.classList.remove('hidden');
      toggleDoneLabel.textContent = task.done ? 'Batal Selesai' : 'Tandai Selesai';
    } else {
      toggleDoneBtn.classList.add('hidden');
    }
  } else {
    toggleDoneBtn.classList.add('hidden');
  }

  contextBackdrop.classList.remove('hidden');
}

document.getElementById('ctxToggleDoneBtn').addEventListener('click', () => {
  contextBackdrop.classList.add('hidden');
  if (activeNoteId && holdTargetId) {
    const folder = state.notes.find(n => n.id === activeNoteId);
    const task = folder ? folder.tasks.find(t => t.id === holdTargetId) : null;
    if (task) {
      task.done = !task.done;
      saveAndSyncAll();
      showToast(task.done ? 'Tugas selesai!' : 'Ditandai belum selesai');
    }
  }
});

document.getElementById('zaCompleteSelectedBtn').addEventListener('click', () => {
  if (activeNoteId && selectedIds.size > 0) {
    const folder = state.notes.find(n => n.id === activeNoteId);
    if (folder) {
      folder.tasks.forEach(t => {
        if (selectedIds.has(t.id)) t.done = true;
      });
      const count = selectedIds.size;
      isSelectionMode = false;
      selectedIds.clear();
      updateSelectionHeader();
      saveAndSyncAll();
      showToast(`${count} tugas selesai!`);
    }
  }
});

contextBackdrop.addEventListener('click', (e) => {
  if (e.target === contextBackdrop) contextBackdrop.classList.add('hidden');
});

document.getElementById('ctxSelectBtn').addEventListener('click', () => {
  contextBackdrop.classList.add('hidden');
  isSelectionMode = true;
  if (holdTargetId) selectedIds.add(holdTargetId);
  updateSelectionHeader();
  renderExplorer();
});

document.getElementById('ctxRenameBtn').addEventListener('click', () => {
  contextBackdrop.classList.add('hidden');
  if (holdTargetId) openDialog('rename', holdTargetId);
});

document.getElementById('ctxDeleteBtn').addEventListener('click', () => {
  contextBackdrop.classList.add('hidden');
  if (holdTargetId) deleteItemsByIds([holdTargetId]);
});

// Selection Header Bar Buttons
document.getElementById('zaCancelSelectBtn').addEventListener('click', exitSelectionMode);

document.getElementById('zaSelectAllBtn').addEventListener('click', () => {
  if (!activeNoteId) {
    state.notes.forEach(n => selectedIds.add(n.id));
  } else {
    const folder = state.notes.find(n => n.id === activeNoteId);
    if (folder) folder.tasks.forEach(t => selectedIds.add(t.id));
  }
  updateSelectionHeader();
  renderExplorer();
});

document.getElementById('zaRenameSelectedBtn').addEventListener('click', () => {
  if (selectedIds.size === 1) {
    const targetId = Array.from(selectedIds)[0];
    exitSelectionMode();
    openDialog('rename', targetId);
  }
});

document.getElementById('zaDeleteSelectedBtn').addEventListener('click', () => {
  if (selectedIds.size > 0) {
    const ids = Array.from(selectedIds);
    isSelectionMode = false;
    selectedIds.clear();
    updateSelectionHeader();
    deleteItemsByIds(ids);
  }
});

function deleteItemsByIds(ids) {
  const idSet = new Set(ids);
  if (!activeNoteId) {
    state.notes = state.notes.filter(n => !idSet.has(n.id));
  } else {
    const folder = state.notes.find(n => n.id === activeNoteId);
    if (folder) {
      folder.tasks = folder.tasks.filter(t => !idSet.has(t.id));
    }
  }
  saveAndSyncAll();
  showToast(`${ids.length} item dihapus`);
}

// Clean ZArchiver Modal Dialog
const modalBackdrop = document.getElementById('zaModalBackdrop');
const dialogTitle = document.getElementById('zaDialogTitle');
const dialogLabel = document.getElementById('zaDialogLabel');
const dialogInput = document.getElementById('zaDialogInput');

function openDialog(mode, targetId = null) {
  dialogMode = mode;
  renameTargetId = targetId;

  if (mode === 'create-folder') {
    dialogTitle.textContent = 'Buat Folder Baru';
    dialogLabel.textContent = 'Nama folder:';
    dialogInput.value = '';
    dialogInput.placeholder = 'Misal: Tugas Kuliah';
  } else if (mode === 'create-note') {
    dialogTitle.textContent = activeNoteId ? 'Tambah To-Do Baru' : 'Buat Note To-Do';
    dialogLabel.textContent = activeNoteId ? 'Isi kegiatan:' : 'Judul note:';
    dialogInput.value = '';
    dialogInput.placeholder = activeNoteId ? 'Misal: Kerjakan latihan soal' : 'Misal: Rencana Minggu Ini';
  } else if (mode === 'rename') {
    dialogTitle.textContent = 'Ganti Nama';
    dialogLabel.textContent = 'Nama baru:';
    if (!activeNoteId) {
      const folder = state.notes.find(n => n.id === targetId);
      dialogInput.value = folder ? folder.title : '';
    } else {
      const folder = state.notes.find(n => n.id === activeNoteId);
      const task = folder ? folder.tasks.find(t => t.id === targetId) : null;
      dialogInput.value = task ? task.text : '';
    }
  }

  modalBackdrop.classList.remove('hidden');
  setTimeout(() => dialogInput.focus(), 50);
}

modalBackdrop.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) modalBackdrop.classList.add('hidden');
});

document.getElementById('zaDialogCancelBtn').addEventListener('click', () => {
  modalBackdrop.classList.add('hidden');
});

dialogInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('zaDialogOkBtn').click();
});

document.getElementById('zaDialogOkBtn').addEventListener('click', () => {
  const val = dialogInput.value.trim();
  if (!val) return;

  if (dialogMode === 'rename' && renameTargetId) {
    if (!activeNoteId) {
      const folder = state.notes.find(n => n.id === renameTargetId);
      if (folder) folder.title = val;
    } else {
      const folder = state.notes.find(n => n.id === activeNoteId);
      const task = folder ? folder.tasks.find(t => t.id === renameTargetId) : null;
      if (task) task.text = val;
    }
    showToast('Nama berhasil diubah');
  } else if (dialogMode === 'create-folder') {
    state.notes.unshift({
      id: 'note-' + Date.now(),
      title: val,
      createdAt: new Date().toLocaleDateString('id-ID'),
      tasks: []
    });
    activeNoteId = null;
    showToast('Folder dibuat');
  } else if (dialogMode === 'create-note') {
    if (activeNoteId) {
      const note = state.notes.find(n => n.id === activeNoteId);
      if (note) {
        note.tasks.push({ id: 't-' + Date.now(), text: val, done: false });
        showToast('To-do ditambahkan');
      }
    } else {
      const newId = 'note-' + Date.now();
      state.notes.unshift({
        id: newId,
        title: val,
        createdAt: new Date().toLocaleDateString('id-ID'),
        tasks: [{ id: 't-' + Date.now(), text: val, done: false }]
      });
      activeNoteId = newId;
      showToast('Note To-Do dibuat');
    }
  }

  modalBackdrop.classList.add('hidden');
  saveAndSyncAll();
});

// Speed-Dial FAB Controls
const zaSpeedDial = document.getElementById('zaSpeedDial');
document.getElementById('zaFabBtn').addEventListener('click', () => {
  zaSpeedDial.classList.toggle('open');
});

document.getElementById('dialAddFolderBtn').addEventListener('click', () => {
  zaSpeedDial.classList.remove('open');
  openDialog('create-folder');
});

document.getElementById('dialAddNoteBtn').addEventListener('click', () => {
  zaSpeedDial.classList.remove('open');
  openDialog('create-note');
});

// ==================== MENU 3: DASHBOARD (ALWAYS IN SYNC) ====================
function renderDashboard() {
  document.getElementById('dashBalanceText').textContent = state.hideBalance ? 'Rp •••••••' : formatRupiah(state.balance);
  const lastTx = state.transactions[state.transactions.length - 1];
  document.getElementById('dashLastTxText').textContent = lastTx
    ? `${lastTx.type === 'in' ? '+' : '-'}${formatRupiah(lastTx.amount)} (${lastTx.note})`
    : 'Belum ada transaksi';

  const pendingTasks = [];
  if (Array.isArray(state.notes)) {
    state.notes.forEach(n => {
      if (Array.isArray(n.tasks)) {
        n.tasks.forEach(t => {
          if (!t.done) {
            pendingTasks.push(`${t.text} (${n.title})`);
          }
        });
      }
    });
  }

  document.getElementById('dashPendingCount').textContent = `${pendingTasks.length} tugas`;
  const pendingListEl = document.getElementById('dashPendingList');
  pendingListEl.innerHTML = pendingTasks.length === 0
    ? '<li>Semua tugas beres! 🎉</li>'
    : pendingTasks.slice(0, 3).map(txt => `<li>${txt}</li>`).join('');

  document.getElementById('dashFocusMinutes').textContent = `${state.focusMinutesToday} Mnt`;

  const memoEl = document.getElementById('quickMemoInput');
  if (document.activeElement !== memoEl) {
    memoEl.value = state.quickMemo || '';
  }
}

document.getElementById('quickMemoInput').addEventListener('input', (e) => {
  state.quickMemo = e.target.value;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
});

document.querySelectorAll('.sticky-note[data-jump]').forEach(note => {
  note.addEventListener('click', () => goToSlide(Number(note.dataset.jump)));
});

// ==================== MENU 4: FOCUS TIMER ====================
let totalSeconds = 25 * 60, remainingSeconds = totalSeconds, timerInterval = null, isRunning = false;
const RING_CIRCUMFERENCE = 2 * Math.PI * 96;

function updateTimerUI() {
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  document.getElementById('timerDisplay').textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const progress = remainingSeconds / Math.max(1, totalSeconds);
  document.getElementById('timerRingProgress').style.strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress);
  document.getElementById('totalFocusToday').textContent = `Total hari ini: ${state.focusMinutesToday} mnt`;
}

function setTimerDuration(minutes) {
  pauseTimer();
  totalSeconds = Math.max(1, minutes) * 60;
  remainingSeconds = totalSeconds;
  document.getElementById('timerStateLabel').textContent = 'SIAP FOKUS';
  updateTimerUI();
}

function startTimer() {
  if (isRunning) return;
  isRunning = true;
  document.getElementById('playPauseText').textContent = 'Jeda';
  document.getElementById('timerStateLabel').textContent = 'SEDANG FOKUS...';
  document.getElementById('dashFocusStatus').textContent = 'Sedang berjalan ⏳';

  timerInterval = setInterval(() => {
    if (remainingSeconds > 0) {
      remainingSeconds--;
      updateTimerUI();
    } else {
      pauseTimer();
      const completed = Math.round(totalSeconds / 60);
      state.focusMinutesToday += completed;
      saveAndSyncAll();
      document.getElementById('timerStateLabel').textContent = 'SELESAI! 🎉';
      document.getElementById('dashFocusStatus').textContent = `Selesai ${completed} mnt!`;
      showToast(`Fokus ${completed} menit selesai!`);
    }
  }, 1000);
}

function pauseTimer() {
  isRunning = false;
  clearInterval(timerInterval);
  document.getElementById('playPauseText').textContent = 'Mulai';
  document.getElementById('timerStateLabel').textContent = 'DIJEDA';
}

function stopTimer() {
  pauseTimer();
  remainingSeconds = totalSeconds;
  document.getElementById('timerStateLabel').textContent = 'SIAP FOKUS';
  document.getElementById('dashFocusStatus').textContent = 'Siap mulai sesi!';
  updateTimerUI();
}

document.getElementById('playPauseBtn').addEventListener('click', () => isRunning ? pauseTimer() : startTimer());
document.getElementById('stopTimerBtn').addEventListener('click', stopTimer);

document.querySelectorAll('.mode-pill').forEach(pill => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.mode-pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    setTimerDuration(Number(pill.dataset.mins));
  });
});

document.getElementById('decreaseMinBtn').addEventListener('click', () => {
  const m = Math.round(totalSeconds / 60);
  if (m > 5) setTimerDuration(m - 5);
});

document.getElementById('increaseMinBtn').addEventListener('click', () => {
  setTimerDuration(Math.round(totalSeconds / 60) + 5);
});

// ==================== MENU 5: PENGATURAN ====================
const darkToggle = document.getElementById('darkModeToggle');
function applyTheme() {
  document.body.classList.toggle('dark', state.darkMode);
  darkToggle.checked = state.darkMode;
}
applyTheme();

darkToggle.addEventListener('change', () => {
  state.darkMode = darkToggle.checked;
  applyTheme();
  saveAndSyncAll();
  showToast(state.darkMode ? 'Mode Gelap aktif' : 'Mode Terang aktif');
});

const goalInput = document.getElementById('goalSettingInput');
goalInput.value = state.goal;
goalInput.addEventListener('change', () => {
  state.goal = Math.max(10000, Number(goalInput.value) || 5000000);
  saveAndSyncAll();
  showToast('Target tabungan disimpan');
});

document.getElementById('exportDataBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'asbun-backup.json';
  a.click();
});

document.getElementById('resetAllBtn').addEventListener('click', () => {
  if (confirm('Reset semua data Asbun ke pengaturan awal?')) {
    state = structuredClone(defaultState);
    state.focusMinutesToday = 0;
    applyTheme();
    saveAndSyncAll();
    showToast('Data direset');
  }
});

// ==================== INIT ====================
saveAndSyncAll();
goToSlide(2);