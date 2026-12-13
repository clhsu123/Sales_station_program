// Only these synthetic slides are approved for the demo. Saved drafts contain
// references, never markup, customer information, notes, or approval decisions.
export const CATALOG = 'KR-1.0';
const entries = [
  ['opening', '韓文開場', '어떤 제품을', '개발하고 계신가요?', 'What are you building?'],
  ['intro', 'CPU IP 簡介', '칩 설계에 쓰이는', 'RISC-V CPU IP', 'RISC-V CPU IP for your chip design'],
  ['camera', '智慧相機', '검사 카메라', 'Inspection camera', '검사 장비가 센서의 신호를 읽습니다.', 'The inspection system reads a sensor signal.',
    '제어 CPU가 촬영 시점을 조절합니다.', 'A control CPU coordinates image capture.'],
  ['sensor', '工業感測', '설비 모니터링', 'Equipment monitoring', '센서가 기계의 진동을 감지합니다.', 'A sensor detects machine vibration.',
    '제어 CPU가 측정 순서를 관리합니다.', 'A control CPU schedules measurements.'],
  ['wearable', '穿戴裝置', '손목형 활동계', 'Activity tracker', '움직임에 따라 측정 주기가 달라집니다.', 'Sampling changes with movement.',
    '제어 CPU가 센서의 동작 모드를 바꿉니다.', 'A control CPU switches the sensor mode.']
];
const catalog = new Map(entries.map(([id, label, ...lines]) => [id, Object.freeze({
  id, label, lines: Object.freeze(lines), version: CATALOG, audience: 'customer', approved: true
})]));
export const stories = [...catalog.values()].slice(2);
export function ref(id) { return { id, version: CATALOG, hidden: false }; }
export const fresh = () => [ref('opening'), ref('intro')];

export function approvedSlide(item) {
  const known = item && catalog.get(item.id);
  if (!known || known.version !== item.version || typeof item.hidden !== 'boolean' ||
      ('approved' in item && item.approved !== true) ||
      ('audience' in item && item.audience !== 'customer')) return null;
  return { ...known, hidden: item.hidden };
}

// Fail closed on unrecognized content. An editor may still remove a stale page.
export function forCustomer(items) {
  const pages = items.map(approvedSlide);
  if (pages.some(p => !p)) throw Error('案例版本或授權不符，請移除舊頁再插入。');
  const selected = pages.filter(p => !p.hidden);
  if (!selected.length) throw Error('至少需要一張可展示的頁面。');
  return selected;
}
