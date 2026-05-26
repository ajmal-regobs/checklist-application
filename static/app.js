const API = '/api';
let currentChecklistId = null;

const $ = id => document.getElementById(id);

// --- Views ---

function showListView() {
  $('checklists-container').classList.remove('hidden');
  $('new-checklist-form').classList.add('hidden');
  $('detail-panel').classList.add('hidden');
  $('new-checklist-btn').classList.remove('hidden');
  currentChecklistId = null;
  loadChecklists();
}

function showDetailView(id) {
  currentChecklistId = id;
  $('checklists-container').classList.add('hidden');
  $('new-checklist-btn').classList.add('hidden');
  $('detail-panel').classList.remove('hidden');
  loadDetail(id);
}

// --- API helpers ---

async function api(method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(await res.text());
  if (res.status === 204) return null;
  return res.json();
}

// --- Checklists ---

async function loadChecklists() {
  const container = $('checklists-container');
  const data = await api('GET', '/checklists');
  if (data.length === 0) {
    container.innerHTML = '<div class="empty-state">No checklists yet. Create one!</div>';
    return;
  }
  container.innerHTML = data.map(c => `
    <div class="card checklist-item" data-id="${c.id}">
      <div>
        <div class="checklist-title">${escHtml(c.title)}</div>
        <div class="checklist-meta">${new Date(c.created_at).toLocaleDateString()}</div>
      </div>
      <div class="checklist-progress">${c.completed_count}/${c.item_count} done</div>
    </div>
  `).join('');
  container.querySelectorAll('.checklist-item').forEach(el => {
    el.addEventListener('click', () => showDetailView(Number(el.dataset.id)));
  });
}

// --- Detail ---

async function loadDetail(id) {
  const data = await api('GET', `/checklists/${id}`);
  $('detail-title').textContent = data.title;
  renderItems(data.items);
}

function renderItems(items) {
  const list = $('items-list');
  if (items.length === 0) {
    list.innerHTML = '<div class="empty-state">No items yet. Add one above!</div>';
    return;
  }
  list.innerHTML = items.map(i => `
    <li class="item-row" data-id="${i.id}">
      <input type="checkbox" ${i.completed ? 'checked' : ''} />
      <span class="item-text ${i.completed ? 'done' : ''}">${escHtml(i.text)}</span>
      <button class="item-delete" title="Delete">✕</button>
    </li>
  `).join('');

  list.querySelectorAll('.item-row').forEach(row => {
    const itemId = Number(row.dataset.id);
    row.querySelector('input[type="checkbox"]').addEventListener('change', async e => {
      await api('PATCH', `/checklists/${currentChecklistId}/items/${itemId}`, { completed: e.target.checked });
      row.querySelector('.item-text').classList.toggle('done', e.target.checked);
    });
    row.querySelector('.item-delete').addEventListener('click', async () => {
      await api('DELETE', `/checklists/${currentChecklistId}/items/${itemId}`);
      row.remove();
      if (!$('items-list').querySelector('.item-row')) {
        $('items-list').innerHTML = '<div class="empty-state">No items yet. Add one above!</div>';
      }
    });
  });
}

// --- Event listeners ---

$('new-checklist-btn').addEventListener('click', () => {
  $('new-checklist-form').classList.remove('hidden');
  $('new-checklist-title').focus();
});

$('cancel-checklist-btn').addEventListener('click', () => {
  $('new-checklist-form').classList.add('hidden');
  $('new-checklist-title').value = '';
});

$('save-checklist-btn').addEventListener('click', async () => {
  const title = $('new-checklist-title').value.trim();
  if (!title) return;
  await api('POST', '/checklists', { title });
  $('new-checklist-title').value = '';
  $('new-checklist-form').classList.add('hidden');
  loadChecklists();
});

$('new-checklist-title').addEventListener('keydown', e => {
  if (e.key === 'Enter') $('save-checklist-btn').click();
  if (e.key === 'Escape') $('cancel-checklist-btn').click();
});

$('back-btn').addEventListener('click', showListView);

$('delete-checklist-btn').addEventListener('click', async () => {
  if (!confirm('Delete this checklist and all its items?')) return;
  await api('DELETE', `/checklists/${currentChecklistId}`);
  showListView();
});

$('add-item-btn').addEventListener('click', async () => {
  const text = $('new-item-text').value.trim();
  if (!text) return;
  await api('POST', `/checklists/${currentChecklistId}/items`, { text });
  $('new-item-text').value = '';
  loadDetail(currentChecklistId);
});

$('new-item-text').addEventListener('keydown', e => {
  if (e.key === 'Enter') $('add-item-btn').click();
});

// --- Utils ---

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// Boot
showListView();
