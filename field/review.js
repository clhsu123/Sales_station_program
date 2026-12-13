import { encodeDraft, decodeDraft, MAX_DRAFT_BYTES } from './transfer.js';

const $ = id => document.getElementById(id);
const kind = { card: '名片', encounter: '實際接觸', opportunity: '已驗證商機' };
const decision = { follow: '追蹤', network: '留人脈', skip: '不追' };
const now = Date.now();
const hour = 3600000;
const day = offset => new Date(now + (9 + 24 * offset) * hour).toISOString().slice(0, 10);
const past = hours => new Date(now - hours * hour).toISOString();
const stamp = value => new Date(Date.parse(value) + 9 * hour).toISOString().slice(0, 23).replace('T', ' ') + ' KST';
const dateFormat = value => value ? value.replaceAll('-', '/') : '尚未承諾';

// No workspace handle, storage adapter, or CRM model is loaded on this page.
const windowsRows = Object.freeze([
  {
    id: 'demo-opportunity', updatedAt: past(72), kind: 'opportunity', company: '藍嶼設計', contact: 'Ahn',
    interest: '低功耗效能驗證', decision: 'follow', nextStep: '確認測試清單後交付客戶', due: day(-2),
    owner: 'Mina · SA', progress: '技術評估', review: '待審查', pending: true
  },
  {
    id: 'demo-conflict', updatedAt: past(28), kind: 'encounter', company: '星汐科技', contact: 'Yun',
    interest: '開發工具支援', decision: 'follow', nextStep: '確認可提供的工具版本', due: day(2),
    owner: 'Eric', progress: '已接觸，尚未立案', review: '已審查', pending: true
  },
  {
    id: 'demo-card', updatedAt: past(50), kind: 'card', company: '棲河研究室', contact: 'Han',
    interest: '', decision: '', nextStep: '', due: '',
    owner: 'Eric', progress: '僅留名片', review: '無須審查', pending: false
  }
].map(Object.freeze));

const conflictExample = {
  id: 'demo-conflict', updatedAt: past(3), kind: 'encounter', company: '星汐科技', contact: 'Yun',
  interest: '開發工具支援', decision: 'follow', nextStep: '安排工具操作示範', due: day(4)
};

const staged = new Map();
let pending = null;
let loading = false;
const overdue = item => item.pending && item.due && item.due < day(0);
const filters = [
  ['全部', () => true], ['待確認', item => item.pending],
  ['已逾期', overdue], ['待審查', item => item.review === '待審查']
];

function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function notice(message = '', error = false) {
  $('notice').textContent = message;
  $('notice').hidden = !message;
  $('notice').classList.toggle('error', error);
}

function renderRows(filterIndex) {
  const rows = windowsRows.filter(filters[filterIndex][1]);
  Array.from($('filters').children).forEach((button, index) => {
    button.setAttribute('aria-pressed', String(filterIndex === index));
  });
  $('records').replaceChildren();
  for (const row of rows) {
    const tr = node('tr');
    tr.dataset.id = row.id;
    const account = node('td');
    account.append(node('span', kind[row.kind], 'tag ' + row.kind), node('b', row.company + ' · ' + row.contact));
    const task = node('td');
    task.append(node('strong', row.nextStep || '無待辦'), node('small', row.progress));
    const deadline = node('td', dateFormat(row.due));
    if (overdue(row)) {
      deadline.className = 'late';
      deadline.append(node('small', '逾期 ' + (Date.parse(day(0)) - Date.parse(row.due)) / 86400000 + ' 天'));
    }
    const status = node('td');
    status.append(node('span', row.review, row.review === '待審查' ? 'tag waiting' : 'tag'));
    tr.append(account, task, node('td', row.owner), deadline, status);
    $('records').append(tr);
  }
}

function renderStaged() {
  $('count').textContent = staged.size;
  $('staged').replaceChildren();
  if (!staged.size) {
    $('staged').append(node('p', '尚無草稿。選取一筆 iPad 速記，核對後再暫存。'));
    return;
  }
  for (const row of staged.values()) {
    const item = node('details');
    const title = node('summary', [kind[row.kind], row.company, row.contact, decision[row.decision]].filter(Boolean).join(' · '));
    item.append(title, node('small', 'iPad 草稿 · ' + stamp(row.updatedAt) + ' · 待 Eric 確認'));
    item.append(node('p', '關心事項　' + (row.interest || '—')));
    item.append(node('p', '下一步　' + (row.nextStep || '—') + '　提議日期　' + dateFormat(row.due)));
    $('staged').append(item);
  }
}

const compareFields = [
  ['kind', '類型'], ['company', '公司'], ['contact', '聯絡人'], ['interest', '關心事項'],
  ['decision', '意向'], ['nextStep', '下一步'], ['due', '承諾日期']
];
const differences = (a, b) => compareFields.filter(([key]) => a[key] !== b[key]);
const labels = { windows: 'Windows 本機 · 唯讀', staged: '本機暫存 · 上次選取的 iPad 草稿', ipad: 'iPad · 本次草稿' };

function versionCard(source, row, mismatch) {
  const card = node('article');
  card.dataset.source = source;
  card.append(node('h3', labels[source]), node('time', stamp(row.updatedAt)), node('small', '編號 ' + row.id));
  const list = node('dl');
  for (const [key, label] of compareFields) {
    const value = key === 'kind' ? kind[row.kind] : key === 'decision' ? decision[row.decision] :
      key === 'due' ? dateFormat(row.due) : row[key];
    const pair = node('div', undefined, mismatch.has(key) ? 'changed' : '');
    pair.append(node('dt', label), node('dd', value || '—'));
    list.append(pair);
  }
  card.append(list);
  return card;
}

function lockInput(locked) {
  for (const id of ['file', 'choose', 'demo']) $(id).disabled = locked;
}

function preview(incoming) {
  const official = windowsRows.find(r => r.id === incoming.id);
  const prior = staged.get(incoming.id);
  const versions = [];
  if (official) versions.push(['windows', official]);
  if (prior) versions.push(['staged', prior]);
  const mismatch = new Set(versions.flatMap(([, row]) => differences(row, incoming).map(([key]) => key)));
  if (versions.length && !mismatch.size) {
    notice('內容與現有版本相同，沒有新增草稿或變更本機紀錄。');
    return;
  }
  pending = Object.freeze(incoming);
  lockInput(true);
  const conflict = mismatch.size > 0;
  $('compare-title').textContent = conflict ? '版本衝突，待 Eric 選擇' : '檢查新草稿';
  $('compare-hint').textContent = conflict
    ? '相同編號有 ' + mismatch.size + ' 個欄位不同，已標出差異。請核對修改時間，選擇要保留的版本。'
    : '此編號尚無本機紀錄。請核對內容，暫存後仍須人工確認，不會建立商機。';
  $('versions').replaceChildren();
  $('choices').replaceChildren(node('legend', 'Eric 的選擇'));
  const options = {
    windows: prior ? '保留 Windows 版本，移除這筆暫存' : '保留 Windows 版本',
    staged: '維持先前暫存版本',
    ipad: prior ? '改用本次 iPad 草稿暫存' : '暫存 iPad 草稿'
  };
  versions.push(['ipad', incoming]);
  for (const [source, row] of versions) {
    $('versions').append(versionCard(source, row, mismatch));
    const label = node('label');
    const input = node('input');
    input.type = 'radio';
    input.name = 'version';
    input.value = source;
    label.append(input, options[source]);
    $('choices').append(label);
  }
  $('confirm').disabled = true;
  $('compare').hidden = false;
  $('compare-title').focus();
}

function endPreview(message) {
  pending = null;
  $('compare').hidden = true;
  $('versions').replaceChildren();
  $('choices').replaceChildren();
  $('confirm').disabled = true;
  lockInput(false);
  notice(message);
  $('choose').focus();
}

$('choices').addEventListener('change', () => {
  $('confirm').disabled = !pending || !$('choices').querySelector('input:checked');
});
$('cancel').addEventListener('click', () => endPreview('已取消，原有紀錄與暫存均未變更。'));
$('confirm').addEventListener('click', () => {
  const selected = $('choices').querySelector('input:checked')?.value;
  if (!pending || !selected) return;
  if (selected === 'ipad') staged.set(pending.id, pending);
  if (selected === 'windows') staged.delete(pending.id);
  renderStaged();
  const outcome = { ipad: '已暫存 iPad 草稿', windows: '已保留 Windows 版本', staged: '已維持先前暫存版本' };
  endPreview(outcome[selected] + '。正式紀錄未變更，未寄送郵件。');
});

$('demo').addEventListener('click', () => {
  if (loading || pending) return;
  notice();
  preview(decodeDraft(encodeDraft(conflictExample)));
});
$('choose').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file || loading || pending) return;
  notice();
  loading = true;
  lockInput(true);
  try {
    if (!/\.json$/i.test(file.name) || file.size > MAX_DRAFT_BYTES) {
      throw new Error('僅接受 16 KB 以內的單筆 JSON 速記檔。');
    }
    preview(decodeDraft(await file.text()));
  } catch (error) {
    notice(error instanceof DOMException ? '無法讀取選取的檔案。' : error.message, true);
  } finally {
    loading = false;
    lockInput(Boolean(pending));
  }
});

$('today').textContent = dateFormat(day(0)) + ' · 韓國時間';
filters.forEach(([label, predicate], index) => {
  const button = node('button', label);
  button.append(node('b', windowsRows.filter(predicate).length));
  button.addEventListener('click', () => renderRows(index));
  $('filters').append(button);
});
renderRows(0);
renderStaged();
