// Synthetic, single-record interchange only. Neither endpoint accepts a CRM export.
const envelope = { schema: 'andes-field-draft', version: 1, source: 'ipad', synthetic: true };
const fields = ['id', 'updatedAt', 'kind', 'company', 'contact', 'interest', 'decision', 'nextStep', 'due'];
export const MAX_DRAFT_BYTES = 16384;

function exactKeys(value, keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every(key => Object.prototype.hasOwnProperty.call(value, key));
}

function validDay(day) {
  if (!/^[1-9]\d{3}-\d\d-\d\d$/.test(day)) return false;
  const date = new Date(day + 'T00:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === day;
}

function validate(value) {
  if (!exactKeys(value, fields) || fields.some(key => typeof value[key] !== 'string')) {
    throw new Error('草稿欄位或格式不符，請選擇單筆速記。');
  }
  const record = Object.fromEntries(fields.map(key => [key, value[key]]));
  const { id, updatedAt, kind, company, contact, interest, decision, nextStep, due } = record;
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) throw new Error('草稿編號無效。');
  if (!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z$/.test(updatedAt) ||
      !validDay(updatedAt.slice(0, 10))) throw new Error('最後修改時間必須是 UTC 時間。');
  if (!['card', 'encounter'].includes(kind)) throw new Error('只接受名片或實際接觸草稿。');
  if (!company.trim() && !contact.trim()) throw new Error('請至少填寫公司或聯絡人。');
  if (company.length > 120 || contact.length > 120 || interest.length > 500 || nextStep.length > 500) {
    throw new Error('公司或聯絡人限 120 字，關心事項與下一步各限 500 字。');
  }
  if ([company, contact, interest, nextStep].some(text => /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(text))) {
    throw new Error('草稿含不支援的控制字元。');
  }
  if (due && !validDay(due)) throw new Error('承諾日期無效，請用 YYYY-MM-DD 或留空。');
  if (kind === 'card' && (interest || decision || nextStep || due)) throw new Error('名片只保留公司與聯絡人。');
  if (kind === 'encounter') {
    if (!interest.trim()) throw new Error('請填寫對方關心的事項。');
    if (!['follow', 'network', 'skip'].includes(decision)) throw new Error('請選擇追蹤、留人脈或不追。');
    if (decision === 'follow' && !nextStep.trim()) throw new Error('請填寫下一步。');
  }
  return record;
}

export function encodeDraft(record) {
  const text = JSON.stringify({ ...envelope, record: validate(record) }, null, 2);
  if (new TextEncoder().encode(text).length > MAX_DRAFT_BYTES) throw new Error('草稿超過大小限制。');
  return text;
}

export function decodeDraft(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_DRAFT_BYTES) {
    throw new Error('請選擇 16 KB 以內的速記 JSON。');
  }
  let data;
  try { data = JSON.parse(text); }
  catch { throw new Error('無法讀取 JSON，請重新選擇速記檔。'); }
  if (!exactKeys(data, [...Object.keys(envelope), 'record']) ||
      Object.entries(envelope).some(([key, value]) => data[key] !== value)) {
    throw new Error('此處僅接受 iPad 速記 v1 的合成示例檔。');
  }
  return validate(data.record);
}
