import { CATALOG, stories, ref, fresh, approvedSlide, forCustomer } from './deck.js';
import { slideSVG } from './artwork.js';
import { makePDF } from './pdf.js';
import { PACK_VERSION, setupOffline, preparePack, packReady } from './offline.js';

const $ = id => document.getElementById(id);
const paths = {
  play:'M6 4l13 8-13 8z', down:'M12 4v16m-7-7 7 7 7-7', up:'M12 20V4m-7 7 7-7 7 7',
  right:'m9 5 7 7-7 7', left:'m15 5-7 7 7 7', reset:'M3 4v6h6M4 10a8.5 8.5 0 1 1 .3 6',
  pdf:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4', note:'M4 3h16v11l-7 7H4zM13 21v-7h7M8 8h7',
  trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  download:'M12 2v13m-5-5 5 5 5-5M4 15v5h16v-5', check:'M4 12l5 5L20 6',
  camera:'M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  sensor:'M2 12h5l3-8 4 16 3-8h5', wearable:'M6 6h12v12H6zM8 6l1-4h6l1 4M8 18l1 4h6l1-4M12 9v3l2 1'
};
function icon(name) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
const image = p => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(slideSVG(p));
const draftKey = 'andes.presales.demo.v1';
const noteKey = 'andes.presales.private.v1';
const positionKey = 'andes.presales.play.v1';
let items = fresh(), index = 0, chosen, storageOK = true;
let memo = '';
try {
  const raw = localStorage.getItem(draftKey);
  if (raw) {
    const saved = JSON.parse(raw);
    if (Array.isArray(saved) && saved.length && saved.length <= 20) items = saved;
    else throw Error('Invalid draft');
  }
  memo = localStorage.getItem(noteKey) || '';
} catch { storageOK = false; }

function render(save = false) {
  if (save) {
    try { localStorage.setItem(draftKey, JSON.stringify(items)); storageOK = true; }
    catch { storageOK = false; }
  }
  const pages = items.map(approvedSlide);
  const page = pages[index];
  const invalid = pages.some(p => !p);
  const total = pages.filter(p => p && !p.hidden).length;
  $('count').textContent = total + ' / ' + pages.length;
  $('list').replaceChildren();
  pages.forEach((p,i) => {
    const btn = document.createElement('button');
    btn.className = 'sheet' + (p?.hidden ? ' off' : '');
    btn.setAttribute('aria-pressed', i === index);
    btn.innerHTML = (p ? '<img alt="" src="'+image(p)+'">' : '<div class="broken">版本不符</div>') +
      '<span><i>'+String(i+1).padStart(2,'0')+'</i>'+(p?.label || '請移除')+(p?.hidden ? ' · 已隱藏' : '')+'</span>';
    btn.onclick = () => { index = i; render(); };
    $('list').append(btn);
  });
  $('title').textContent = page?.label || '版本或授權不符';
  $('preview').className = page ? '' : 'error';
  $('preview').replaceChildren();
  if (page) {
    const img = new Image();
    img.alt = page.lines.join(' · ');
    img.src = image(page);
    $('preview').append(img);
    if (page.hidden) $('preview').insertAdjacentHTML('beforeend','<em>已隱藏 · 不會展示或匯出</em>');
  } else {
    const old = items[index]?.version;
    $('preview').textContent = '請移除舊頁並重新插入。需要 '+ CATALOG +
      (typeof old === 'string' && /^[\w.-]{1,22}$/.test(old) ? '，現有 '+old : '');
  }
  $('status').className = invalid || !storageOK ? 'error' : '';
  $('status').textContent = invalid ? '請移除版本不符的頁面' :
    !storageOK ? '儲存異常，請勿關閉' : '裝置草稿 · ' + total + ' 頁對客';
  $('hide').textContent = page?.hidden ? '取消隱藏' : '隱藏';
  $('hide').disabled = !page || (!page.hidden && total <= 1);
  $('up').disabled = index === 0;
  $('down').disabled = index === items.length-1;
  $('remove').disabled = items.length === 1 || (!invalid && !page?.hidden && total <= 1);
  $('play').disabled = $('pdf').disabled = invalid || !total;
  $('insert').disabled = items.length >= 20 || pages.some(p => p?.id === chosen?.id);
  $('insert').textContent = $('insert').disabled ? '已在簡報中' : '＋ 插入案例';
}
function move(offset) {
  const next = index+offset;
  [items[index], items[next]] = [items[next], items[index]];
  index = next;
  render(true);
}
$('up').onclick = () => move(-1);
$('down').onclick = () => move(1);
$('hide').onclick = () => { items[index].hidden = !items[index].hidden; render(true); };
$('remove').onclick = () => {
  items.splice(index,1);
  index = Math.min(index,items.length-1);
  render(true);
};
$('catalog').textContent = CATALOG;
for (const story of stories) {
  const btn = document.createElement('button');
  btn.innerHTML = icon(story.id)+story.label+icon('right');
  btn.id = story.id;
  btn.setAttribute('aria-pressed','false');
  btn.onclick = () => {
    chosen = story;
    for (const b of $('applications').children) b.setAttribute('aria-pressed',b===btn);
    $('pick').hidden = false;
    $('story').textContent = story.lines[0]+' · '+story.lines[1];
    $('storyInfo').textContent = '示範核准 · '+story.version+' · 1 頁';
    render();
    $('pick').scrollIntoView({block:'nearest'});
  };
  $('applications').append(btn);
}
$('insert').onclick = () => {
  items.splice(++index,0,ref(chosen.id));
  render(true);
};

const panel = $('panel');
function ask(title, detail, action, fn) {
  $('dialogTitle').textContent = title;
  $('detail').textContent = detail;
  $('memo').hidden = true;
  $('confirm').hidden = !action;
  $('confirm').textContent = action;
  $('confirm').onclick = fn;
  $('download').hidden = true;
  panel.showModal();
}
$('close').onclick = () => panel.close();
panel.onclose = () => {
  $('memo').value = '';
  if ($('download').hasAttribute('href')) {
    URL.revokeObjectURL($('download').href);
    $('download').removeAttribute('href');
  }
};
$('notes').onclick = () => {
  ask('內部 SA 備註','僅留在這台裝置，請只輸入測試資料。','儲存備註',() => {
    memo = $('memo').value;
    try { localStorage.setItem(noteKey,memo); panel.close(); }
    catch { $('detail').textContent = '儲存失敗，這次備註只留在記憶體中。'; }
  });
  $('memo').hidden = false;
  $('memo').value = memo;
};
$('reset').onclick = () => ask('重新組稿','清除這份示範簡報的排序、案例與內部備註，回到韓文開場。','重新組稿',() => {
  try { localStorage.removeItem(noteKey); }
  catch { $('detail').textContent='無法清除舊備註。'; return; }
  memo = ''; items = fresh(); index = 0; chosen = null;
  $('pick').hidden = true;
  for (const b of $('applications').children) b.setAttribute('aria-pressed','false');
  panel.close(); render(true);
});

let generation = 0;
$('pdf').onclick = async () => {
  const pages = forCustomer(items);
  const token = ++generation;
  ask('客戶 PDF','正在裝置上製作 '+pages.length+' 頁…','',null);
  const current = () => panel.open && generation === token;
  try {
    const file = await makePDF(pages);
    if (!current()) return;
    $('download').href = URL.createObjectURL(file);
    $('download').hidden = false;
    $('detail').textContent = pages.length+' 頁 · '+pages.map(p=>p.label).join('、')+'。僅包含對客畫面。';
  } catch {
    if (current()) $('detail').textContent = 'PDF 產生失敗。請重新嘗試，或直接展示。';
  }
};
panel.addEventListener('close',()=>generation++);

const screen = $('projector');
let show = [], pos = 0, timer, startX;
function controls() {
  $('controls').classList.remove('idle');
  clearTimeout(timer);
  timer = setTimeout(()=>$('controls').classList.add('idle'),3200);
}
function step(by) {
  pos = Math.min(show.length-1,Math.max(0,pos+by));
  try { sessionStorage.setItem(positionKey, JSON.stringify({ deck: show.map(p=>p.id+':'+p.version), pos })); }
  catch { /* Resuming after memory eviction is optional. */ }
  $('slide').src = image(show[pos]);
  $('slide').alt = show[pos].lines.join(' · ');
  $('counter').textContent = (pos+1)+' / '+show.length;
  $('previous').disabled = !pos;
  $('next').disabled = pos === show.length-1;
  controls();
}
function stop() {
  if (screen.hidden) return;
  screen.hidden = true;
  try { sessionStorage.removeItem(positionKey); } catch { /* No session storage. */ }
  clearTimeout(timer);
  if (document.fullscreenElement) document.exitFullscreen().catch(()=>{});
  else if (document.webkitFullscreenElement) document.webkitExitFullscreen?.();
  $('slide').removeAttribute('src');
  $('slide').alt = '';
  $('edit').hidden = false;
  show = [];
  $('play').focus();
}
$('play').onclick = () => {
  show = forCustomer(items);
  $('edit').hidden = true;
  screen.hidden = false;
  pos = 0;
  step(0);
  // Request synchronously in the tap. The fixed viewport remains the fallback.
  try { (screen.requestFullscreen || screen.webkitRequestFullscreen)?.call(screen)?.catch(()=>{}); }
  catch { /* Browser denied native fullscreen. */ }
};
$('exit').onclick = stop;
$('next').onclick = () => step(1);
$('previous').onclick = () => step(-1);
$('slide').onclick = controls;
$('slide').ontouchstart = e => startX = e.touches.length === 1 ? e.touches[0].clientX : null;
$('slide').ontouchend = e => {
  const dx = e.changedTouches[0].clientX-startX;
  if (startX !== null && Math.abs(dx)>48) step(dx<0?1:-1);
  else controls();
  startX = null;
};
document.addEventListener('keydown', e => {
  if (screen.hidden) return;
  if (e.key === 'Escape') stop();
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'ArrowLeft') step(-1);
});

$('version').textContent = 'v'+PACK_VERSION;
async function updatePack() {
  const ready = await packReady();
  $('pack').classList.toggle('done', ready);
  $('pack').firstElementChild.innerHTML = icon(ready?'check':'download');
  $('ready').textContent = ready ? '離線已備妥' : '下載備用';
}
$('pack').onclick = async () => {
  $('pack').disabled = true;
  $('ready').textContent = '下載中…';
  try { await preparePack(); }
  catch { if (!panel.open && screen.hidden) ask('尚未備妥','請確認連線、儲存空間，以及使用 HTTPS 或 localhost。','',null); }
  finally { await updatePack(); $('pack').disabled = false; }
};
render();
// Reopen the last visible slide in this tab after a reload. Never open notes
// or attempt native fullscreen without a fresh user gesture.
try {
  const resume = JSON.parse(sessionStorage.getItem(positionKey));
  if (resume && Number.isInteger(resume.pos)) {
    const current = forCustomer(items);
    if (resume.pos >= 0 && resume.pos < current.length &&
        JSON.stringify(current.map(p=>p.id+':'+p.version)) === JSON.stringify(resume.deck)) {
      show = current;
      $('edit').hidden = true;
      screen.hidden = false;
      pos = resume.pos;
      step(0);
    }
  }
} catch { /* The editor shows a recovery message for obsolete slide references. */ }
setupOffline().then(updatePack);
window.addEventListener('pageshow', updatePack);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !$('pack').disabled) updatePack();
});
