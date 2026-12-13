import { encodeDraft, decodeDraft } from './transfer.js';

const $ = id => document.getElementById(id);
const inputs = ['company', 'contact', 'interest', 'nextStep', 'due'];
const labels = { follow: '待草擬', network: '留人脈', skip: '不追' };
const prefix = 'andes:field:ipad:v1:';
const selected = prefix + 'selected';
const rows = new Map();
// Compare the bytes this tab read, including incomplete edits. A newer timestamp
// alone must never determine which draft wins.
const baselines = new Map();
const rowKey = id => prefix + 'row:' + id;
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
  n => n.toString(16).padStart(2, '0')).join('');
let active;
let onlyFollow = false;

function warn(message) {
  $('warning').textContent = message;
  $('warning').hidden = false;
}

function readStorage() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix + 'row:')) continue;
      try {
        const raw = localStorage.getItem(key);
        const { record, complete } = JSON.parse(raw);
        baselines.set(record.id, raw);
        if (!record || typeof complete !== 'boolean' || key !== prefix + 'row:' + record.id ||
            !/^[\w-]{1,80}$/.test(record.id) || !['', 'card', 'encounter'].includes(record.kind) ||
            [...inputs, 'decision', 'updatedAt'].some(field => typeof record[field] !== 'string')) throw Error();
        const valid = complete ? decodeDraft(encodeDraft(record)) : record;
        rows.set(record.id, { record: valid, complete });
      } catch {
        warn('有一筆資料無法辨識，已保留原檔。');
      }
    }
    return rows.get(localStorage.getItem(selected));
  } catch {
    warn('無法讀取本機儲存。請勿關閉此頁，完成後可下載單筆草稿。');
  }
}

function describe(row) {
  if (!row) return '原筆已不在裝置上';
  const r = row.record;
  return [r.updatedAt, r.company, r.contact, r.interest, labels[r.decision],
    r.nextStep, r.due].filter(Boolean).join(' · ');
}

function resolveConflict(stored, proposed, savedKey) {
  const id = proposed.record.id;
  const tempKey = savedKey || prefix + 'conflict:' + newId();
  const draft = {record: proposed.record, complete: false};
  localStorage.setItem(tempKey, JSON.stringify(draft));
  const panel = $('conflict');
  $('storedVersion').textContent = describe(stored);
  $('tabVersion').textContent = describe(proposed);
  $('keepStored').disabled = !stored;
  const resolve = keepBoth => {
    // Reload the latest record instead of writing back either stale snapshot.
    if (!localStorage.getItem(tempKey)) { location.reload(); return; }
    const raw = localStorage.getItem(rowKey(id));
    if (raw !== (stored ? JSON.stringify(stored) : null)) {
      panel.close();
      resolveConflict(raw ? JSON.parse(raw) : null, draft);
      localStorage.removeItem(tempKey);
      return;
    }
    if (stored) {
      rows.set(id, stored);
      baselines.set(id, raw);
    } else rows.delete(id);
    if (keepBoth) {
      const copy = {record: {...draft.record, id: newId()}, complete: false};
      if (!persist(copy)) return;
      openRow(copy);
    } else openRow(stored);
    localStorage.removeItem(tempKey);
    panel.close();
    recoverConflict();
  };
  $('keepStored').onclick = () => resolve(false);
  $('keepBoth').onclick = () => resolve(true);
  panel.oncancel = event => event.preventDefault();
  panel.showModal();
}

function persist(row) {
  const id = row.record.id;
  const key = rowKey(id);
  try {
    const current = localStorage.getItem(key);
    if (current !== (baselines.get(id) ?? null)) {
      resolveConflict(current ? JSON.parse(current) : null, row);
      return 'conflict';
    }
    const raw = JSON.stringify(row);
    localStorage.setItem(key, raw);
    baselines.set(id, raw);
    localStorage.setItem(selected, id);
    rows.set(id, row);
    return true;
  } catch {
    warn('本機儲存失敗。此筆暫留畫面，完成後請下載單筆草稿。');
    return false;
  }
}

function renderList() {
  const all = [...rows.values()].sort((a, b) => b.record.updatedAt.localeCompare(a.record.updatedAt));
  const queue = all.filter(({ record, complete }) =>
    complete && record.kind === 'encounter' && record.decision === 'follow');
  const shown = onlyFollow ? queue : all;
  $('all').setAttribute('aria-pressed', String(!onlyFollow));
  $('queue').setAttribute('aria-pressed', String(onlyFollow));
  $('all').querySelector('span').textContent = all.length;
  $('queue').querySelector('span').textContent = queue.length;
  $('empty').hidden = shown.length > 0;
  $('empty').querySelector('p').textContent = onlyFollow ? '沒有需要草擬的接觸紀錄' : '尚無紀錄';
  $('list').replaceChildren(...shown.map(row => {
    const { record: r, complete } = row;
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.setAttribute('aria-current', String(r.id === active.record.id));
    const title = document.createElement('b');
    title.textContent = r.company || r.contact || '未命名草稿';
    const tag = document.createElement('span');
    tag.textContent = !complete ? '編輯中' : r.kind === 'card' ? '名片' : labels[r.decision];
    const summary = document.createElement('small');
    summary.textContent = r.interest || r.contact || '僅有公司名稱';
    const time = document.createElement('time');
    time.dateTime = r.updatedAt;
    time.textContent = new Date(r.updatedAt).toLocaleDateString('zh-TW', { month:'numeric', day:'numeric' });
    button.append(title, tag, summary, time);
    button.onclick = () => openRow(row);
    li.append(button);
    return li;
  }));
}

function renderActions() {
  const { record: r, complete } = active;
  const card = r.kind === 'card';
  $('title').textContent = card ? '名片' : r.kind === 'encounter' ? '接觸紀錄' : '新增紀錄';
  $('encounter').hidden = card;
  $('card').hidden = Boolean(r.kind || r.interest || r.nextStep || r.decision || r.due);
  $('fromCard').hidden = !card || !complete;
  $('stepHint').textContent = r.decision === 'follow' ? '必填' : '選追蹤時必填';
  $('download').hidden = !complete;
  $('save').textContent = card ? '儲存名片' : r.decision === 'follow' ? '儲存並列入待草擬' : '儲存接觸紀錄';
}

function openRow(row) {
  active = row;
  const r = row.record;
  for (const key of inputs) $(key).value = r[key] || '';
  for (const radio of document.getElementsByName('decision')) radio.checked = radio.value === r.decision;
  $('error').hidden = true;
  $('status').textContent = row.complete ? '本機紀錄' : rows.has(r.id) ? '未完成草稿' : '資料只存這台裝置';
  try { localStorage.setItem(selected, r.id); } catch { /* A storage warning appears when saving. */ }
  renderActions();
  renderList();
  window.scrollTo(0, 0);
}

function newRow(source) {
  const id = newId();
  onlyFollow = false;
  openRow({ record: { id, kind: '', company: source?.company || '', contact: source?.contact || '' }, complete: false });
  if (source) autosave();
}

function snapshot(kind) {
  const data = Object.fromEntries(inputs.map(key => [key, $(key).value]));
  return { ...data, decision: $('entry').elements.decision.value, kind,
    id: active.record.id, updatedAt: new Date().toISOString() };
}

// An unfinished edit stays recoverable but cannot enter the queue or be exported.
function autosave() {
  active = { record: snapshot(active.record.kind), complete: false };
  $('error').hidden = true;
  const saved = persist(active);
  if (saved === 'conflict') return;
  $('status').textContent = saved ? '草稿已自動存到本機' : '尚未存到本機';
  renderActions();
  renderList();
}

function finish(kind) {
  const record = snapshot(kind);
  for (const key of inputs) record[key] = record[key].trim();
  try {
    // Check the entire handoff contract before making any draft exportable.
    encodeDraft(record);
  } catch (err) {
    $('error').textContent = err.message;
    $('error').hidden = false;
    return;
  }
  active = { record, complete: true };
  const stored = persist(active);
  if (stored === 'conflict') return;
  if (record.decision !== 'follow') onlyFollow = false;
  openRow(active);
  $('status').textContent = !stored ? '尚未存到本機' : kind === 'card' ? '已存為名片，未記為接觸' :
    record.decision === 'follow' ? '已列入待草擬，未寄送' : '已存接觸紀錄，未列入待草擬';
}

$('entry').oninput = autosave;
$('entry').onsubmit = event => {
  event.preventDefault();
  finish(active.record.kind === 'card' ? 'card' : 'encounter');
};
$('card').onclick = () => finish('card');
$('new').onclick = () => newRow();
$('fromCard').onclick = () => newRow(active.record);
$('queue').onclick = () => { onlyFollow = true; renderList(); };
$('all').onclick = () => { onlyFollow = false; renderList(); };
$('download').onclick = () => {
  if (!active.complete) return;
  const json = encodeDraft(active.record);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  link.download = 'andes-field-' + active.record.id + '.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
};

async function offlineStatus() {
  try {
    const registration = await navigator.serviceWorker.register('./sw.js', { scope: './' });
    let timeout;
    try {
      await Promise.race([navigator.serviceWorker.ready, new Promise((_,reject) => {
        timeout = setTimeout(() => reject(Error('Offline installation timed out')), 12000);
      })]);
    } finally { clearTimeout(timeout); }
    if (!registration.active || registration.scope !== new URL('./', location.href).href) throw Error();
    const cache = await caches.open('andes-field-v3:' + registration.scope);
    const entries = await Promise.all(['index.html', 'field.css', 'capture.js', 'transfer.js'].map(name => cache.match(name)));
    if (entries.some(response => !response?.ok)) throw Error();
    $('offline').className = 'ready';
    $('offline').textContent = '離線已備妥';
  } catch {
    $('offline').textContent = '離線尚未備妥';
  }
}

function recoverConflict() {
  try {
    const key = Object.keys(localStorage).find(k => k.startsWith(prefix+'conflict:'));
    if (!key) return;
    const proposed = JSON.parse(localStorage.getItem(key));
    const current = localStorage.getItem(rowKey(proposed.record.id));
    resolveConflict(current ? JSON.parse(current) : null, proposed, key);
  } catch { warn('請確認裝置上的衝突草稿。'); }
}

const restored = readStorage();
if (restored) openRow(restored);
else newRow();
recoverConflict();
offlineStatus();
