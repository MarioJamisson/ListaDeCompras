/* =============================================
   MERCANTIL — app.js
   Lista de Compras Interativa & Inteligente
   ============================================= */

'use strict';

// ── Food Particle Background ───────────────────
(function initFoodParticles() {
  const EMOJIS = [
    '🍅','🥕','🌽','🥦','🍊','🍋','🫑','🍆','🍓','🧅',
    '🥑','🍇','🍉','🍎','🍌','🥝','🫐','🍑','🥥','🌶️',
    '🧄','🥔','🍠','🫛','🍒','🥭','🍍','🫒','🥬','🌿',
  ];

  const COUNT  = 28;   // número de partículas
  const container = document.getElementById('food-bg');
  if (!container) return;

  // Gera um número aleatório entre min e max
  function rnd(min, max) { return min + Math.random() * (max - min); }
  function rndInt(min, max) { return Math.floor(rnd(min, max + 1)); }
  function pick(arr) { return arr[rndInt(0, arr.length - 1)]; }
  function px(v) { return v.toFixed(1) + 'px'; }
  function deg(v) { return v.toFixed(1) + 'deg'; }

  // Embaralha array para distribuição uniforme
  const shuffled = [...EMOJIS].sort(() => Math.random() - .5);

  // Distribui partículas em grid irregular para cobrir toda a tela
  const cols = 5;
  const rows = Math.ceil(COUNT / cols);

  for (let i = 0; i < COUNT; i++) {
    const el = document.createElement('div');
    el.className = 'food-particle';
    el.textContent = shuffled[i % shuffled.length];

    // Posição base em grid com ruído para parecer orgânico
    const col = i % cols;
    const row = Math.floor(i / cols);
    const baseX = (col / (cols - 1)) * 88 + 2;           // % horizontal 2–90
    const baseY = (row / (rows - 1)) * 88 + 2;           // % vertical 2–90
    const jitterX = rnd(-8, 8);
    const jitterY = rnd(-6, 6);

    el.style.left = Math.max(0, Math.min(95, baseX + jitterX)).toFixed(1) + '%';
    el.style.top  = Math.max(0, Math.min(95, baseY + jitterY)).toFixed(1) + '%';

    // Tamanho variado (maior perto dos cantos, menor no centro)
    const distFromCenter = Math.hypot((baseX - 50) / 50, (baseY - 50) / 50);
    const sizePx = rnd(48, 72) + distFromCenter * 28;
    el.style.setProperty('--size', sizePx.toFixed(0) + 'px');

    // Opacidade elegante — mais intensa nas bordas, suave no centro
    const opacity = rnd(0.35, 0.55) + distFromCenter * 0.18;
    el.style.setProperty('--opacity', Math.min(0.75, opacity).toFixed(2));

    // Duração e delay totalmente únicos por partícula
    const dur   = rnd(7, 16).toFixed(1) + 's';
    const delay = rnd(0, -14).toFixed(1) + 's'; // delay negativo = já em movimento
    el.style.setProperty('--dur',   dur);
    el.style.setProperty('--delay', delay);

    // 4 pontos de trajetória — movimento orgânico amplo
    const amp = rnd(18, 40); // amplitude de movimento em px
    for (let k = 0; k < 4; k++) {
      el.style.setProperty(`--tx${k}`, px(rnd(-amp, amp)));
      el.style.setProperty(`--ty${k}`, px(rnd(-amp, amp)));
      el.style.setProperty(`--r${k}`,  deg(rnd(-25, 25)));
      el.style.setProperty(`--s${k}`,  rnd(0.88, 1.12).toFixed(3));
    }

    container.appendChild(el);
  }
})();

// ── State ──────────────────────────────────────
const STATE = {
  items: [],
  filter: 'all',
  search: '',
  categoryFilter: 'all',
  editingId: null,
  confirmCallback: null,
};

// ── Persistence ────────────────────────────────
const STORAGE_KEY = 'mercantil_items_v2';

function loadItems() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveItems() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(STATE.items));
  } catch { /* storage full */ }
}

// ── Categories metadata ─────────────────────────
const CATEGORIES = {
  '🛒': { label: 'Geral',      color: '#f59e0b' },
  '🥩': { label: 'Carnes',     color: '#ef4444' },
  '🥦': { label: 'Hortifruti', color: '#22c55e' },
  '🥛': { label: 'Laticínios', color: '#3b82f6' },
  '🍞': { label: 'Padaria',    color: '#d97706' },
  '🫙': { label: 'Enlatados',  color: '#8b5cf6' },
  '🧹': { label: 'Limpeza',    color: '#06b6d4' },
  '💊': { label: 'Higiene',    color: '#ec4899' },
  '🍷': { label: 'Bebidas',    color: '#dc2626' },
  '❄️': { label: 'Congelados', color: '#0ea5e9' },
};

// ── Utilities ──────────────────────────────────
function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function fmtPrice(val) {
  if (!val && val !== 0) return '';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
}

function sanitize(str) {
  return str.replace(/[<>"'`]/g, '').trim();
}

// ── Toast ──────────────────────────────────────
function showToast(msg, type = 'info', duration = 2800) {
  const container = document.getElementById('toast-container');
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.setAttribute('role', 'alert');
  toast.innerHTML = `<span aria-hidden="true">${icons[type] ?? 'ℹ️'}</span>${msg}`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toastOut .3s ease forwards';
    setTimeout(() => toast.remove(), 320);
  }, duration);
}

// ── Confirm dialog ─────────────────────────────
function showConfirm(message, callback) {
  STATE.confirmCallback = callback;
  document.getElementById('confirm-message').textContent = message;
  document.getElementById('confirm-modal').classList.remove('hidden');
  document.getElementById('confirm-ok').focus();
}

// ── Build category filter pills ────────────────
function buildCategoryFilter() {
  const container = document.getElementById('category-filter');
  container.innerHTML = '';

  const usedCats = [...new Set(STATE.items.map(i => i.category))];
  if (usedCats.length < 2) { container.style.display = 'none'; return; }
  container.style.display = 'flex';

  const allPill = document.createElement('button');
  allPill.className = 'cat-pill' + (STATE.categoryFilter === 'all' ? ' cat-pill--active' : '');
  allPill.textContent = 'Todos';
  allPill.dataset.cat = 'all';
  allPill.setAttribute('aria-pressed', STATE.categoryFilter === 'all' ? 'true' : 'false');
  if (STATE.categoryFilter === 'all') {
    allPill.style.background = '#1c1917';
  }
  container.appendChild(allPill);

  usedCats.forEach(cat => {
    const meta = CATEGORIES[cat] || { label: cat, color: '#888' };
    const pill = document.createElement('button');
    const isActive = STATE.categoryFilter === cat;
    pill.className = 'cat-pill' + (isActive ? ' cat-pill--active' : '');
    pill.textContent = `${cat} ${meta.label}`;
    pill.dataset.cat = cat;
    pill.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    if (isActive) pill.style.background = meta.color;
    container.appendChild(pill);
  });
}

// ── Stats & progress ──────────────────────────
function updateStats() {
  const total   = STATE.items.length;
  const checked = STATE.items.filter(i => i.done).length;
  const pending = total - checked;

  document.getElementById('stat-total').textContent   = total;
  document.getElementById('stat-checked').textContent = checked;
  document.getElementById('stat-pending').textContent = pending;

  const pct = total ? Math.round((checked / total) * 100) : 0;
  const bar = document.getElementById('progress-bar');
  bar.style.width = pct + '%';
  const wrap = document.getElementById('progress-bar-wrap');
  wrap.setAttribute('aria-valuenow', pct);

  // Budget
  let totalPrice    = 0;
  let selectedPrice = 0;
  STATE.items.forEach(item => {
    const val = (item.price || 0) * (item.qty || 1);
    totalPrice += val;
    if (item.done) selectedPrice += val;
  });
  document.getElementById('budget-total').textContent    = fmtPrice(totalPrice) || 'R$ 0,00';
  document.getElementById('budget-selected').textContent = fmtPrice(selectedPrice) || 'R$ 0,00';
}

// ── Render list ────────────────────────────────
function getFilteredItems() {
  const search = STATE.search.toLowerCase().trim();
  return STATE.items.filter(item => {
    if (STATE.filter === 'done'    && !item.done) return false;
    if (STATE.filter === 'pending' && item.done)  return false;
    if (STATE.categoryFilter !== 'all' && item.category !== STATE.categoryFilter) return false;
    if (search && !item.name.toLowerCase().includes(search)) return false;
    return true;
  });
}

function renderList() {
  const list      = document.getElementById('items-list');
  const emptyEl   = document.getElementById('empty-state');
  const noResults = document.getElementById('no-results-state');

  list.innerHTML = '';

  const filtered = getFilteredItems();

  emptyEl.classList.add('hidden');
  noResults.classList.add('hidden');

  if (STATE.items.length === 0) {
    emptyEl.classList.remove('hidden');
    updateStats();
    buildCategoryFilter();
    return;
  }

  if (filtered.length === 0) {
    noResults.classList.remove('hidden');
    updateStats();
    buildCategoryFilter();
    return;
  }

  // Group by category
  const groups = {};
  filtered.forEach(item => {
    if (!groups[item.category]) groups[item.category] = [];
    groups[item.category].push(item);
  });

  Object.entries(groups).forEach(([cat, items]) => {
    // Group header
    const meta = CATEGORIES[cat] || { label: cat, color: '#888' };
    const header = document.createElement('li');
    header.className = 'group-header';
    header.setAttribute('role', 'presentation');
    header.innerHTML = `
      <span class="group-header__icon" aria-hidden="true">${cat}</span>
      <span class="group-header__label">${meta.label}</span>
      <span class="group-header__count">${items.length}</span>
    `;
    header.style.setProperty('--cat-color', meta.color);
    list.appendChild(header);

    items.forEach(item => {
      const li = createItemEl(item);
      list.appendChild(li);
    });
  });

  updateStats();
  buildCategoryFilter();
}

function createItemEl(item) {
  const li = document.createElement('li');
  li.className = 'item-card' + (item.done ? ' item-card--done' : '');
  li.dataset.id = item.id;
  li.setAttribute('role', 'listitem');

  const priceStr = item.price
    ? `<span class="item-price">${fmtPrice(item.price * (item.qty || 1))}</span>`
    : '';
  const noteStr = item.note
    ? `<span class="item-note" title="${item.note}">📝 ${item.note}</span>`
    : '';

  li.innerHTML = `
    <input
      type="checkbox"
      class="item-check"
      ${item.done ? 'checked' : ''}
      aria-label="Marcar ${item.name} como ${item.done ? 'não comprado' : 'comprado'}"
      id="chk-${item.id}"
    />
    <span class="item-cat" aria-hidden="true">${item.category}</span>
    <div class="item-info">
      <p class="item-name">${escapeHtml(item.name)}</p>
      <div class="item-meta">
        <span class="item-qty">${item.qty} ${item.unit}</span>
        ${priceStr}
        ${noteStr}
      </div>
    </div>
    <div class="item-actions">
      <button class="item-btn item-btn--edit" aria-label="Editar ${item.name}" title="Editar">✏️</button>
      <button class="item-btn item-btn--delete" aria-label="Remover ${item.name}" title="Remover">🗑️</button>
    </div>
  `;

  // Events
  li.querySelector('.item-check').addEventListener('change', () => toggleItem(item.id));
  li.querySelector('.item-btn--edit').addEventListener('click', () => openEdit(item.id));
  li.querySelector('.item-btn--delete').addEventListener('click', () => deleteItem(item.id));

  return li;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// ── CRUD ───────────────────────────────────────
function addItem() {
  const nameInput = document.getElementById('item-name');
  const name = sanitize(nameInput.value);
  if (!name) {
    nameInput.focus();
    nameInput.classList.add('shake');
    setTimeout(() => nameInput.classList.remove('shake'), 500);
    showToast('Digite o nome do item!', 'error');
    return;
  }

  const qty      = Math.max(1, parseInt(document.getElementById('item-qty').value) || 1);
  const unit     = document.getElementById('item-unit').value;
  const category = document.getElementById('item-category').value;
  const priceRaw = parseFloat(document.getElementById('item-price').value);
  const price    = isNaN(priceRaw) ? null : priceRaw;

  // Duplicate check
  const dup = STATE.items.find(i => i.name.toLowerCase() === name.toLowerCase() && !i.done);
  if (dup) {
    showToast(`"${name}" já está na lista!`, 'info');
    nameInput.focus();
    return;
  }

  const item = { id: genId(), name, qty, unit, category, price, note: '', done: false, createdAt: Date.now() };
  STATE.items.unshift(item);
  saveItems();
  renderList();

  // Reset inputs
  nameInput.value = '';
  document.getElementById('item-qty').value = '1';
  document.getElementById('item-price').value = '';
  nameInput.focus();

  showToast(`✅ "${name}" adicionado!`, 'success');
}

function toggleItem(id) {
  const item = STATE.items.find(i => i.id === id);
  if (!item) return;
  item.done = !item.done;
  saveItems();
  renderList();

  if (item.done) {
    const done  = STATE.items.filter(i => i.done).length;
    const total = STATE.items.length;
    if (done === total) showToast('🎉 Lista concluída! Boas compras!', 'success', 3500);
  }
}

function deleteItem(id) {
  const item = STATE.items.find(i => i.id === id);
  if (!item) return;
  showConfirm(`Remover "${item.name}" da lista?`, () => {
    STATE.items = STATE.items.filter(i => i.id !== id);
    saveItems();
    renderList();
    showToast(`"${item.name}" removido.`, 'info');
  });
}

// ── Edit Modal ─────────────────────────────────
function openEdit(id) {
  const item = STATE.items.find(i => i.id === id);
  if (!item) return;
  STATE.editingId = id;

  document.getElementById('edit-name').value     = item.name;
  document.getElementById('edit-qty').value      = item.qty;
  document.getElementById('edit-unit').value     = item.unit;
  document.getElementById('edit-category').value = item.category;
  document.getElementById('edit-price').value    = item.price || '';
  document.getElementById('edit-note').value     = item.note || '';

  document.getElementById('edit-modal').classList.remove('hidden');
  document.getElementById('edit-name').focus();
}

function closeEdit() {
  document.getElementById('edit-modal').classList.add('hidden');
  STATE.editingId = null;
}

function saveEdit() {
  const id = STATE.editingId;
  if (!id) return;
  const item = STATE.items.find(i => i.id === id);
  if (!item) return;

  const name = sanitize(document.getElementById('edit-name').value);
  if (!name) {
    document.getElementById('edit-name').focus();
    showToast('O nome não pode ficar vazio!', 'error');
    return;
  }

  item.name     = name;
  item.qty      = Math.max(1, parseInt(document.getElementById('edit-qty').value) || 1);
  item.unit     = document.getElementById('edit-unit').value;
  item.category = document.getElementById('edit-category').value;
  const p       = parseFloat(document.getElementById('edit-price').value);
  item.price    = isNaN(p) ? null : p;
  item.note     = sanitize(document.getElementById('edit-note').value);

  saveItems();
  renderList();
  closeEdit();
  showToast('Item atualizado! ✏️', 'success');
}

// ── Bulk actions ───────────────────────────────
function clearDone() {
  const count = STATE.items.filter(i => i.done).length;
  if (!count) { showToast('Nenhum item marcado para remover.', 'info'); return; }
  showConfirm(`Remover ${count} item(s) marcado(s)?`, () => {
    STATE.items = STATE.items.filter(i => !i.done);
    saveItems();
    renderList();
    showToast(`${count} item(s) removido(s).`, 'info');
  });
}

function clearAll() {
  if (!STATE.items.length) { showToast('A lista já está vazia.', 'info'); return; }
  showConfirm('Limpar TODA a lista? Esta ação não pode ser desfeita.', () => {
    STATE.items = [];
    saveItems();
    renderList();
    showToast('Lista limpa!', 'info');
  });
}

// ── Footer date ────────────────────────────────
function setFooterDate() {
  const el = document.getElementById('footer-date');
  if (!el) return;
  el.textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
}

// ── Default suggestions on first load ─────────
function addDefaultItems() {
  const defaults = [
    { name: 'Arroz', qty: 2, unit: 'kg',  category: '🛒', price: 7.90 },
    { name: 'Feijão', qty: 1, unit: 'kg', category: '🛒', price: 8.50 },
    { name: 'Leite', qty: 6, unit: 'un',  category: '🥛', price: 4.99 },
    { name: 'Pão francês', qty: 1, unit: 'kg', category: '🍞', price: 12.00 },
    { name: 'Tomate', qty: 500, unit: 'g', category: '🥦', price: 5.00 },
  ];
  defaults.forEach(d => STATE.items.push({ ...d, id: genId(), note: '', done: false, createdAt: Date.now() }));
  saveItems();
}

// ── Event bindings ─────────────────────────────
function bindEvents() {
  // Add button
  document.getElementById('btn-add').addEventListener('click', addItem);

  // Enter on name input
  document.getElementById('item-name').addEventListener('keydown', e => {
    if (e.key === 'Enter') addItem();
  });

  // Search
  document.getElementById('search-input').addEventListener('input', e => {
    STATE.search = e.target.value;
    renderList();
  });

  // Filter chips
  document.querySelectorAll('.filter-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      STATE.filter = btn.dataset.filter;
      document.querySelectorAll('.filter-chip').forEach(b => {
        b.classList.toggle('filter-chip--active', b === btn);
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      renderList();
    });
  });

  // Category filter pills (delegated)
  document.getElementById('category-filter').addEventListener('click', e => {
    const pill = e.target.closest('.cat-pill');
    if (!pill) return;
    STATE.categoryFilter = pill.dataset.cat;
    buildCategoryFilter();
    renderList();
  });

  // Bulk actions
  document.getElementById('btn-clear-done').addEventListener('click', clearDone);
  document.getElementById('btn-clear-all').addEventListener('click', clearAll);

  // Modal close
  document.getElementById('modal-close').addEventListener('click', closeEdit);
  document.getElementById('modal-cancel').addEventListener('click', closeEdit);
  document.getElementById('modal-save').addEventListener('click', saveEdit);

  // Close modal on overlay click
  document.getElementById('edit-modal').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeEdit();
  });

  // Modal keyboard
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeEdit();
      document.getElementById('confirm-modal').classList.add('hidden');
    }
  });

  // Edit modal save on Enter
  document.getElementById('edit-modal').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.target.matches('select')) saveEdit();
  });

  // Confirm dialog
  document.getElementById('confirm-ok').addEventListener('click', () => {
    document.getElementById('confirm-modal').classList.add('hidden');
    if (STATE.confirmCallback) STATE.confirmCallback();
    STATE.confirmCallback = null;
  });

  document.getElementById('confirm-cancel').addEventListener('click', () => {
    document.getElementById('confirm-modal').classList.add('hidden');
    STATE.confirmCallback = null;
  });

  document.getElementById('confirm-modal').addEventListener('click', e => {
    if (e.target === e.currentTarget) {
      document.getElementById('confirm-modal').classList.add('hidden');
      STATE.confirmCallback = null;
    }
  });
}

// ── CSS for group headers (injected once) ──────
function injectGroupHeaderCSS() {
  const style = document.createElement('style');
  style.textContent = `
    .group-header {
      display: flex;
      align-items: center;
      gap: .5rem;
      padding: .5rem 1rem .3rem;
      background: var(--clr-bg);
      border-bottom: 1px solid var(--clr-border);
      position: sticky;
      top: 0;
    }
    .group-header__icon { font-size: 1rem; }
    .group-header__label {
      font-size: .75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: .06em;
      color: var(--cat-color, var(--clr-muted));
      flex: 1;
    }
    .group-header__count {
      font-size: .72rem;
      background: var(--clr-border);
      border-radius: 999px;
      padding: .1rem .5rem;
      color: var(--clr-muted);
      font-weight: 600;
    }
    .input-field.shake {
      animation: shakeField .4s ease;
      border-color: var(--clr-danger) !important;
    }
    @keyframes shakeField {
      0%,100% { transform: translateX(0); }
      25% { transform: translateX(-6px); }
      75% { transform: translateX(6px); }
    }
  `;
  document.head.appendChild(style);
}

// ── Init ───────────────────────────────────────
function init() {
  injectGroupHeaderCSS();
  STATE.items = loadItems();
  if (STATE.items.length === 0) addDefaultItems();
  bindEvents();
  setFooterDate();
  renderList();
}

document.addEventListener('DOMContentLoaded', init);
