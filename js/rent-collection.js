/**
 * 收租與電費分攤計算機（rent-collection.html）
 *
 * 電費算法依行政院消費者保護會網站〈租屋電費新制常見問題【房東篇】〉（113.8.6 更新）：
 *   Q1  按度計費時，每度不得超過電費單所示「當期每度平均電價」
 *   Q11 屋內公用度數 ＝ 電費單總度數 − 各房分表度數，再依約定方式分攤
 *   Q12 每度電價 ＝ 電費總額 ÷ 用電度數
 * 本工具取「電費單所示電價」與「應繳金額 ÷ 度數」較低者，且元以下捨去，
 * 因此單價不會高於電費單，全部房客的電費合計也不會高於帳單金額。
 *
 * 資料只存在瀏覽器 localStorage，不上傳。
 */
import { escapeHTML, showToast } from './utils.js';

const STORAGE_KEY = 'ganju_rent_collection_v1';
const BACKUP_APP = 'ganju-rent-collection';
const MAX_ROOMS = 30;
const PUBLIC_METHODS = ['equal', 'people', 'usage', 'landlord'];
const EPS = 1e-6; // 抵銷浮點誤差，避免 276 被算成 275.9999 再捨去成 275

/* ---------- 數字與日期 ---------- */

// 空白代表「沒有填」，不可當成 0
function toNumber(value) {
  return String(value ?? '').trim() === '' ? NaN : Number(value);
}

const floorYuan = (value) => Math.floor(value + EPS);
const floorRate = (value) => Math.floor(value * 10000 + EPS) / 10000;
const round2 = (value) => Math.round(value * 100) / 100;
const sum = (list) => list.reduce((total, value) => total + value, 0);

const money = (value) => value.toLocaleString('zh-TW', { maximumFractionDigits: 2 });
const qty = (value) => value.toLocaleString('zh-TW', { maximumFractionDigits: 2 });
const rate = (value) => value.toLocaleString('zh-TW', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

function todayISO() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function currentMonthTitle() {
  const now = new Date();
  return `${now.getFullYear() - 1911}年${now.getMonth() + 1}月`;
}

function formatDueDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return '';
  const [, y, m, d] = match.map(Number);
  const weekday = '日一二三四五六'[new Date(y, m - 1, d).getDay()];
  return `${y}年${m}月${d}日（${weekday}）`;
}

/* ---------- 資料結構 ---------- */

function newRoom(id) {
  return { id, name: `第${id}室`, rented: true, rent: '', prev: '', curr: '', people: '1', otherName: '', other: '' };
}

function defaultState() {
  return {
    title: currentMonthTitle(),
    due: '',
    hasBill: true,
    amount: '',
    kwh: '',
    printed: '',
    billPeriod: '',
    method: 'equal',
    vacantShare: 'tenants',
    bank: '',
    note: '',
    nextRoomId: 4,
    rooms: [newRoom(1), newRoom(2), newRoom(3)],
    history: [],
    backedUp: true
  };
}

// 讀取瀏覽器資料與備份檔都經過這裡，只留下認得的欄位與型別
export function normalizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.rooms)) return base;

  const text = (value, max = 200) => String(value ?? '').slice(0, max);
  const amount = (value) => (Number.isFinite(toNumber(value)) ? String(value).trim() : '');
  const whole = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);

  const rooms = raw.rooms.slice(0, MAX_ROOMS).map((r, i) => ({
    id: Math.max(1, Math.floor(whole(r?.id)) || i + 1),
    name: text(r?.name, 40),
    rented: r?.rented !== false,
    rent: amount(r?.rent),
    prev: amount(r?.prev),
    curr: amount(r?.curr),
    people: amount(r?.people),
    otherName: text(r?.otherName, 20),
    other: amount(r?.other)
  }));
  if (!rooms.length) rooms.push(newRoom(1));
  // 編號重複會讓兩間房互相覆蓋，遇到就整批重編
  if (new Set(rooms.map((r) => r.id)).size !== rooms.length) rooms.forEach((r, i) => { r.id = i + 1; });

  const history = (Array.isArray(raw.history) ? raw.history : [])
    .filter((record) => record && Array.isArray(record.rooms))
    .map((record, i) => ({
      id: text(record.id, 40) || `r${i}`,
      title: text(record.title, 60),
      savedAt: text(record.savedAt, 10),
      price: Number.isFinite(record.price) ? record.price : null,
      rooms: record.rooms.slice(0, MAX_ROOMS).map((r) => ({
        id: whole(r?.id),
        name: text(r?.name, 40),
        detail: text(r?.detail, 200),
        total: whole(r?.total),
        message: text(r?.message, 2000),
        paidAt: /^\d{4}-\d{2}-\d{2}$/.test(r?.paidAt) ? r.paidAt : ''
      }))
    }));

  return {
    title: text(raw.title, 60),
    due: /^\d{4}-\d{2}-\d{2}$/.test(raw.due) ? raw.due : '',
    hasBill: raw.hasBill !== false,
    amount: amount(raw.amount),
    kwh: amount(raw.kwh),
    printed: amount(raw.printed),
    billPeriod: text(raw.billPeriod, 60),
    method: PUBLIC_METHODS.includes(raw.method) ? raw.method : base.method,
    vacantShare: raw.vacantShare === 'landlord' ? 'landlord' : 'tenants',
    bank: text(raw.bank),
    note: text(raw.note),
    nextRoomId: Math.max(whole(raw.nextRoomId), ...rooms.map((r) => r.id + 1)),
    rooms,
    history,
    backedUp: raw.backedUp === true || !history.length
  };
}

/* ---------- 計算 ---------- */

const roomLabel = (room, index) => room.name.trim() || `第${index + 1}間`;

export function compute(s) {
  const missing = [];
  const errors = [];
  const warnings = [];

  const rooms = s.rooms.map((r, i) => ({
    id: r.id,
    name: roomLabel(r, i),
    rented: r.rented,
    prev: toNumber(r.prev),
    curr: toNumber(r.curr),
    people: toNumber(r.people),
    rent: r.rented ? toNumber(r.rent) : NaN,
    other: r.rented ? toNumber(r.other) : NaN,
    otherName: r.otherName.trim() || '其他費用',
    used: NaN,
    pubKwh: 0,
    elecOwn: 0,
    elecPub: 0,
    elec: 0,
    total: NaN
  }));
  const rented = rooms.filter((r) => r.rented);
  const vacant = rooms.filter((r) => !r.rented);
  const typed = [s.amount, s.kwh, s.printed, ...s.rooms.flatMap((r) => [r.rent, r.prev, r.curr, r.other])].some((v) => v !== '');

  if (!rented.length) missing.push('至少一間出租中的房間');
  rented.forEach((r) => { if (r.rent < 0) errors.push(`${r.name}的房租不能是負數`); });

  let elec = null;
  if (s.hasBill) {
    const amount = toNumber(s.amount);
    const kwh = toNumber(s.kwh);
    const printed = toNumber(s.printed);
    if (!(amount > 0)) missing.push('台電應繳總金額');
    if (!(kwh > 0)) missing.push('台電總用電度數');
    if (printed <= 0) errors.push('帳單上的每度平均電價要大於 0');

    rooms.forEach((r) => {
      const noPrev = Number.isNaN(r.prev);
      const noCurr = Number.isNaN(r.curr);
      if (noPrev && noCurr) {
        if (r.rented) missing.push(`${r.name}的上期與本期度數`);
        else r.used = 0;
      } else if (noPrev || noCurr) {
        missing.push(`${r.name}的${noPrev ? '上期' : '本期'}度數`);
      } else if (r.prev < 0 || r.curr < 0) {
        errors.push(`${r.name}的度數不能是負數`);
      } else if (r.curr < r.prev) {
        errors.push(`${r.name}的本期度數（${qty(r.curr)}）比上期（${qty(r.prev)}）小，請核對`);
      } else {
        r.used = round2(r.curr - r.prev);
      }
      if (s.method === 'people' && r.rented && !(r.people > 0)) missing.push(`${r.name}的入住人數`);
    });

    const submeterKwh = round2(sum(rooms.map((r) => r.used)));
    if (!missing.length && submeterKwh > kwh * 1.1) {
      errors.push(`各房度數合計 ${qty(submeterKwh)} 度，比台電帳單的 ${qty(kwh)} 度多太多，請核對抄表數字`);
    }

    if (!missing.length && !errors.length) {
      // 分表合計略高於帳單時改以分表合計為分母，單價降低，合計就不會超過帳單
      const average = floorRate(amount / Math.max(kwh, submeterKwh));
      const price = printed > 0 ? Math.min(printed, average) : average;
      const publicKwh = Math.max(0, round2(kwh - submeterKwh));

      const usedByTenants = sum(rented.map((r) => r.used));
      const people = sum(rented.map((r) => r.people));
      const ratioOf = (r) => {
        if (s.method === 'landlord') return 0;
        if (s.method === 'people') return r.people / people;
        if (s.method === 'usage' && usedByTenants > 0) return r.used / usedByTenants;
        return 1 / (s.method === 'equal' && s.vacantShare === 'landlord' ? rooms.length : rented.length);
      };

      rented.forEach((r) => {
        const ratio = ratioOf(r);
        r.pubKwh = publicKwh * ratio;
        r.elecOwn = floorYuan(r.used * price);
        r.elecPub = floorYuan(publicKwh * price * ratio);
        r.elec = r.elecOwn + r.elecPub;
      });

      const tenantTotal = sum(rented.map((r) => r.elec));
      elec = {
        amount, kwh, printed, price, submeterKwh, publicKwh, tenantTotal,
        landlordTotal: amount - tenantTotal,
        vacantKwh: round2(sum(vacant.map((r) => r.used)))
      };

      if (!(printed > 0)) {
        warnings.push(`還沒填帳單上的「當期每度平均電價」。目前用應繳金額 ÷ 度數計算，請核對每度 ${rate(price)} 元沒有高於帳單上的數字。`);
      } else if (Math.abs(printed * kwh / amount - 1) > 0.15) {
        warnings.push(`帳單電價 ${rate(printed)} 元和應繳金額 ÷ 度數的 ${rate(floorRate(amount / kwh))} 元差很多，請再核對帳單上的三個數字。`);
      }
      if (submeterKwh > kwh) {
        warnings.push(`各房度數合計比台電帳單多 ${qty(round2(submeterKwh - kwh))} 度，可能是抄表日不同。這期已改用較低的單價，全部房客的電費不會超過帳單金額。`);
      }
      vacant.forEach((r) => {
        if (Number.isNaN(r.prev) && publicKwh > 0 && s.method !== 'landlord') {
          warnings.push(`${r.name}是空房但沒填度數。如果這間有用電，會被算進公用電費，由房客分攤。`);
        }
      });
    }
  }

  const elecDone = !s.hasBill || elec !== null;
  rented.forEach((r) => {
    const charges = [r.rent, r.other].filter(Number.isFinite);
    if (!elecDone || (!s.hasBill && !charges.length)) return;
    r.total = r.elec + sum(charges);
    if (r.total < 0) errors.push(`${r.name}的折抵比應繳金額還多`);
  });

  const billed = rented.filter((r) => Number.isFinite(r.total));
  if (!s.hasBill && rented.length && !billed.length) missing.push('至少一間的房租或其他費用');
  if (billed.some((r) => Number.isFinite(r.rent))) {
    rented.filter((r) => Number.isNaN(r.rent)).forEach((r) => warnings.push(`${r.name}沒有填房租，這期的通知不會有房租。`));
  }

  return {
    ready: !missing.length && !errors.length && billed.length > 0,
    empty: !typed,
    missing, errors, warnings, elec, rooms, billed,
    grandTotal: sum(billed.map((r) => r.total))
  };
}

/* ---------- 通知文字 ---------- */

function detailText(calc, r) {
  const parts = [];
  if (Number.isFinite(r.rent)) parts.push(`房租 ${money(r.rent)}`);
  if (calc.elec) parts.push(`電費 ${money(r.elec)}`);
  if (Number.isFinite(r.other) && r.other !== 0) parts.push(`${r.otherName} ${money(r.other)}`);
  return parts.join('＋');
}

export function buildMessage(s, calc, r) {
  const lines = [`【${s.title.trim() || '本期'}繳費通知】`, `${r.name} 您好：`, ''];

  if (Number.isFinite(r.rent)) lines.push(`房租：${money(r.rent)} 元`);
  if (calc.elec) {
    const price = rate(calc.elec.price);
    lines.push(`電費：${money(r.elec)} 元`);
    lines.push(`・房間 ${qty(r.used)} 度（${qty(r.prev)} → ${qty(r.curr)}）× ${price} 元 ＝ ${money(r.elecOwn)} 元`);
    if (r.pubKwh > 0) lines.push(`・屋內公用分攤 ${qty(r.pubKwh)} 度 × ${price} 元 ＝ ${money(r.elecPub)} 元`);
  }
  if (Number.isFinite(r.other) && r.other !== 0) lines.push(`${r.otherName}：${money(r.other)} 元`);
  lines.push('－－－－－－－－', `應繳合計：${money(r.total)} 元`);

  const closing = [];
  if (s.due) closing.push(`繳費期限：${formatDueDate(s.due)}`);
  if (s.bank.trim()) closing.push(`匯款帳戶：${s.bank.trim()}`);
  if (s.note.trim()) closing.push(s.note.trim());
  if (closing.length) lines.push('', ...closing);

  if (calc.elec) {
    const { amount, kwh, printed, price } = calc.elec;
    const period = s.billPeriod.trim() ? `（計費期間 ${s.billPeriod.trim()}）` : '';
    const shown = printed > 0 ? `帳單所示當期每度平均電價 ${rate(printed)} 元，` : '';
    lines.push('', `電費依據：台電帳單應繳 ${money(amount)} 元、用電 ${qty(kwh)} 度${period}。${shown}這期以每度 ${rate(price)} 元計算，元以下捨去。`);
  }
  return lines.join('\n');
}

/* ---------- 收租紀錄 ---------- */

export function buildRecord(s, calc) {
  return {
    id: `r${Date.now().toString(36)}`,
    title: s.title.trim(),
    savedAt: todayISO(),
    price: calc.elec ? calc.elec.price : null,
    rooms: calc.billed.map((r) => ({
      id: r.id, name: r.name, detail: detailText(calc, r), total: r.total,
      message: buildMessage(s, calc, r), paidAt: ''
    }))
  };
}

// 更新同一期時，只有房間、名稱與金額都沒變的才保留「已繳」
export function mergeRecord(old, fresh) {
  let reset = 0;
  const rooms = fresh.rooms.map((r) => {
    const before = old.rooms.find((o) => o.id === r.id && o.name === r.name);
    if (!before?.paidAt) return r;
    if (before.total === r.total) return { ...r, paidAt: before.paidAt };
    reset += 1;
    return r;
  });
  const dropped = old.rooms.filter((o) => o.paidAt && !fresh.rooms.some((r) => r.id === o.id && r.name === o.name)).length;
  return { record: { ...fresh, id: old.id, rooms }, reset: reset + dropped };
}

function sameContent(record, fresh) {
  const pick = (rec) => JSON.stringify(rec.rooms.map((r) => [r.id, r.name, r.total, r.message]));
  return pick(record) === pick(fresh);
}

/* ---------- 畫面 ---------- */

const $ = (id) => document.getElementById(id);
let state = defaultState();
let calc = compute(state);
let storageOk = true;

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeState(JSON.parse(raw)) : defaultState();
  } catch (err) {
    console.warn('無法讀取收租資料:', err);
    return defaultState();
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    storageOk = true;
  } catch (err) {
    console.warn('無法儲存收租資料:', err);
    storageOk = false;
  }
  $('rcStorageError').hidden = storageOk;
}

function fillStaticFields() {
  document.querySelectorAll('[data-key]').forEach((el) => {
    if (el.type === 'checkbox') el.checked = state[el.dataset.key];
    else el.value = state[el.dataset.key];
  });
}

function numberField(room, field, label, placeholder, attrs = 'min="0" step="any" inputmode="decimal"', wide = false) {
  return `
    <div class="utility-field${wide ? ' full' : ''}">
      <label for="rc-${field}-${room.id}">${label}</label>
      <input type="number" id="rc-${field}-${room.id}" data-field="${field}" value="${escapeHTML(room[field])}" placeholder="${placeholder}" ${attrs}>
    </div>`;
}

// 只在房間增減或欄位需要切換時重畫，打字時不重畫，游標才不會跳掉
function renderRooms() {
  const askPeople = state.hasBill && state.method === 'people';
  $('rcRooms').innerHTML = state.rooms.map((room, i) => {
    const label = escapeHTML(roomLabel(room, i));
    return `
    <div class="room-item-card rc-room${room.rented ? '' : ' is-vacant'}" data-room="${room.id}">
      <div class="rc-room-head">
        <div class="utility-field">
          <label for="rc-name-${room.id}">房間名稱</label>
          <input type="text" id="rc-name-${room.id}" data-field="name" value="${escapeHTML(room.name)}" maxlength="40" autocomplete="off">
        </div>
        ${state.rooms.length > 1 ? `<button type="button" class="room-remove-btn" data-action="remove-room" aria-label="刪除${label}" title="刪除${label}"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>` : ''}
      </div>
      <label class="rc-check"><input type="checkbox" data-field="rented"${room.rented ? ' checked' : ''}> 出租中</label>
      <div class="rc-room-grid">
        ${state.hasBill ? numberField(room, 'prev', '上期度數', '') + numberField(room, 'curr', '本期度數', '') : ''}
        ${room.rented ? numberField(room, 'rent', '房租（元）', '不收就留空', undefined, !askPeople) : ''}
        ${room.rented && askPeople ? numberField(room, 'people', '入住人數', '', 'min="1" step="1" inputmode="numeric"') : ''}
        ${room.rented ? `
        <div class="utility-field">
          <label for="rc-otherName-${room.id}">其他費用名稱</label>
          <input type="text" id="rc-otherName-${room.id}" data-field="otherName" value="${escapeHTML(room.otherName)}" maxlength="20" placeholder="例：網路費" autocomplete="off">
        </div>
        ${/* 不設 inputmode：iPhone 的數字鍵盤沒有負號 */ numberField(room, 'other', '其他費用（元）', '折抵填負數', 'step="any"')}` : ''}
      </div>
      <p class="rc-room-sum" data-room-sum="${room.id}"></p>
    </div>`;
  }).join('');
  $('rcAddRoom').hidden = state.rooms.length >= MAX_ROOMS;
}

function renderConditionalFields() {
  $('rcBillCard').hidden = !state.hasBill;
  $('rcVacantField').hidden = !(state.method === 'equal' && state.rooms.some((r) => !r.rented));
}

function renderRoomSums() {
  calc.rooms.forEach((r) => {
    const el = document.querySelector(`[data-room-sum="${r.id}"]`);
    if (!el) return;
    const parts = [];
    if (state.hasBill && Number.isFinite(r.used)) parts.push(`用電 ${qty(r.used)} 度`);
    if (!r.rented) parts.push(state.hasBill ? '空房，電費由房東負擔' : '空房，這期不收費');
    else if (Number.isFinite(r.total)) parts.push(`應繳 ${money(r.total)} 元`);
    el.textContent = parts.join('，');
  });
}

function listHTML(title, items, kind) {
  if (!items.length) return '';
  return `<div class="rc-box ${kind}"><strong>${title}</strong><ul>${items.map((t) => `<li>${escapeHTML(t)}</li>`).join('')}</ul></div>`;
}

function renderStatus() {
  let html = '';
  if (calc.empty) {
    html = '<p class="rc-empty">填好帳單和各房資料後，這裡會出現每間該繳的金額和 LINE 通知。</p>';
  } else {
    html = listHTML('請先修正', calc.errors, 'is-error')
      + listHTML('還要填', calc.missing, 'is-missing')
      + (calc.ready ? listHTML('提醒', calc.warnings, 'is-warning') : '');
  }
  if ($('rcStatus').innerHTML !== html) $('rcStatus').innerHTML = html;
}

function renderSummary() {
  const box = $('rcSummary');
  box.hidden = !calc.ready;
  if (!calc.ready) return;

  const cells = [['這期應收', `${money(calc.grandTotal)} 元`, `${calc.billed.length} 間`]];
  const { elec } = calc;
  if (elec) {
    cells.push(
      ['每度計收', `${rate(elec.price)} 元`, elec.printed > 0 ? `帳單所示 ${rate(elec.printed)} 元` : '帳單所示電價未填'],
      ['屋內公用', `${qty(elec.publicKwh)} 度`, `帳單 ${qty(elec.kwh)} − 各房 ${qty(elec.submeterKwh)}`],
      ['房客電費合計', `${money(elec.tenantTotal)} 元`,
        `帳單 ${money(elec.amount)} 元，房東負擔 ${money(elec.landlordTotal)} 元${elec.vacantKwh > 0 ? `（含空房 ${qty(elec.vacantKwh)} 度）` : ''}`]
    );
  }
  box.innerHTML = cells.map(([label, value, sub]) => `
    <div class="sheet-kpi-box">
      <div class="sheet-kpi-label">${label}</div>
      <div class="sheet-kpi-val">${value}</div>
      <div class="sheet-kpi-sub">${sub}</div>
    </div>`).join('');
}

function renderNotices() {
  const box = $('rcNotices');
  const open = new Set([...box.querySelectorAll('details[open]')].map((d) => d.dataset.preview));
  box.innerHTML = !calc.ready ? '' : calc.billed.map((r) => `
    <article class="tenant-notice-card">
      <div class="tenant-notice-head">
        <h3 class="tenant-room-name">${escapeHTML(r.name)}</h3>
        <span class="tenant-amount-tag">${money(r.total)} 元</span>
      </div>
      <p class="rc-detail">${escapeHTML(detailText(calc, r))}</p>
      <details data-preview="${r.id}"${open.has(String(r.id)) ? ' open' : ''}>
        <summary>看訊息內容</summary>
        <pre class="rc-message">${escapeHTML(buildMessage(state, calc, r))}</pre>
      </details>
      <button type="button" class="tenant-action-btn line-copy" data-action="copy" data-room="${r.id}">
        <i class="fa-regular fa-copy" aria-hidden="true"></i> 複製 LINE 通知
      </button>
    </article>`).join('');
  $('rcBankHint').hidden = !calc.ready || state.bank.trim() !== '';
}

const findRecord = () => state.history.find((record) => record.title === state.title.trim());

function renderSaveButton() {
  const button = $('rcSave');
  const old = findRecord();
  const saved = calc.ready && old && sameContent(old, buildRecord(state, calc));
  button.disabled = !calc.ready || Boolean(saved);
  $('rcSaveLabel').textContent = saved ? '已存入收租紀錄' : old && calc.ready ? '更新這期紀錄' : '存入收租紀錄';
}

function renderHistory() {
  const box = $('rcHistory');
  const first = !box.dataset.ready;
  const open = new Set([...box.querySelectorAll('details[open]')].map((d) => d.dataset.record));
  box.dataset.ready = '1';

  box.innerHTML = state.history.length ? state.history.map((record, i) => {
    const total = sum(record.rooms.map((r) => r.total));
    const paid = sum(record.rooms.filter((r) => r.paidAt).map((r) => r.total));
    const unpaidRooms = record.rooms.filter((r) => !r.paidAt).length;
    const isOpen = first ? i === 0 : open.has(record.id);
    return `
    <details class="rc-record" data-record="${escapeHTML(record.id)}"${isOpen ? ' open' : ''}>
      <summary>
        <span class="rc-record-title">${escapeHTML(record.title)}</span>
        <span class="rc-badge ${unpaidRooms ? 'is-unpaid' : 'is-paid'}">${unpaidRooms ? `${unpaidRooms} 間未繳` : '全部已繳'}</span>
        <span class="rc-record-sum">已收 ${money(paid)}／應收 ${money(total)} 元</span>
      </summary>
      <ul class="rc-record-rooms">
        ${record.rooms.map((r) => {
          const name = escapeHTML(r.name);
          const day = r.paidAt ? `${Number(r.paidAt.slice(5, 7))}/${Number(r.paidAt.slice(8))}` : '';
          return `
        <li>
          <div class="rc-record-info">
            <strong>${name}</strong> <span class="rc-record-amount">${money(r.total)} 元</span>
            <span class="rc-detail">${escapeHTML(r.detail)}</span>
          </div>
          <div class="rc-record-actions">
            <button type="button" class="tenant-action-btn" data-action="copy-record" data-room="${r.id}" aria-label="複製${name}的通知"><i class="fa-regular fa-copy" aria-hidden="true"></i> 複製通知</button>
            <button type="button" class="tenant-action-btn rc-paid${r.paidAt ? ' is-paid' : ''}" data-action="toggle-paid" data-room="${r.id}" aria-pressed="${r.paidAt ? 'true' : 'false'}" aria-label="${name}已繳費">
              <i class="fa-${r.paidAt ? 'solid fa-circle-check' : 'regular fa-circle'}" aria-hidden="true"></i> ${r.paidAt ? `已繳 ${day}` : '標記已繳'}
            </button>
          </div>
        </li>`;
        }).join('')}
      </ul>
      <div class="rc-record-foot">
        <span>${escapeHTML(record.savedAt)} 存入${record.price === null ? '' : `，每度 ${rate(record.price)} 元`}</span>
        <button type="button" class="rc-link-danger" data-action="delete-record">刪除這期紀錄</button>
      </div>
    </details>`;
  }).join('') : '<p class="rc-empty">還沒有紀錄。算好後按「存入收租紀錄」，就能在這裡記錄誰已經繳費。</p>';

  $('rcBackupHint').hidden = !state.history.length || state.backedUp;
}

function refresh() {
  calc = compute(state);
  renderConditionalFields();
  renderRoomSums();
  renderStatus();
  renderSummary();
  renderNotices();
  renderSaveButton();
}

function renderAll() {
  fillStaticFields();
  renderRooms();
  refresh();
  renderHistory();
}

function commit() {
  persist();
  refresh();
}

/* ---------- 動作 ---------- */

async function copyText(text, successMessage) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // 部分手機瀏覽器或非 https 環境不支援新版剪貼簿
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.className = 'rc-copy-area';
    document.body.append(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    if (!copied) {
      showToast('這個瀏覽器不能自動複製，請改用 Chrome 或 Safari 開啟');
      return;
    }
  }
  showToast(successMessage);
}

function saveRecord() {
  if (!calc.ready) return;
  if (!state.title.trim()) {
    showToast('請先填本期名稱，例如 115年12月');
    $('rcTitle').focus();
    return;
  }
  const fresh = buildRecord(state, calc);
  const index = state.history.findIndex((record) => record.title === fresh.title);
  let message = `已存入「${fresh.title}」`;
  if (index >= 0) {
    const { record, reset } = mergeRecord(state.history[index], fresh);
    const warning = reset ? `有 ${reset} 間標記已繳的房間金額或名稱變了，會改回未繳。` : '已繳的標記會保留。';
    if (!window.confirm(`「${fresh.title}」已經有紀錄，要用這次的金額更新嗎？\n${warning}`)) return;
    state.history[index] = record;
    message = `已更新「${fresh.title}」`;
  } else {
    state.history.unshift(fresh);
  }
  state.backedUp = false;
  commit();
  renderHistory();
  const saved = findRecord();
  const details = [...$('rcHistory').querySelectorAll('details')].find((d) => d.dataset.record === saved.id);
  if (details) details.open = true;
  showToast(storageOk ? message : '瀏覽器無法儲存，請先匯出備份檔');
}

function startNextPeriod() {
  const old = findRecord();
  const saved = calc.ready && old && sameContent(old, buildRecord(state, calc));
  const lines = saved || calc.empty ? ['要開始下一期嗎？'] : ['這期的內容還沒存入收租紀錄，確定要直接開始下一期嗎？'];
  if (state.hasBill) lines.push('本期度數會變成上期度數，帳單資料會清空。');
  lines.push('房間、房租、其他費用和收款帳戶會保留。');
  if (!window.confirm(lines.join('\n'))) return;

  if (state.hasBill) {
    state.rooms.forEach((r) => {
      if (r.curr !== '') { r.prev = r.curr; r.curr = ''; }
    });
    Object.assign(state, { amount: '', kwh: '', printed: '', billPeriod: '' });
  }
  const title = currentMonthTitle();
  state.title = state.history.some((record) => record.title === title) ? '' : title;
  state.due = '';
  persist();
  renderAll();
  $('rcTitle').focus();
  showToast('已開始下一期，請確認房租和其他費用是否一樣');
}

function exportBackup() {
  state.backedUp = true;
  persist();
  const content = JSON.stringify({ app: BACKUP_APP, version: 1, exportedAt: new Date().toISOString(), data: state }, null, 2);
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `收租紀錄備份_${todayISO().replace(/-/g, '')}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  renderHistory();
  showToast('已下載備份檔，裡面有房客與帳戶資料，請妥善保管');
}

export function parseBackup(content) {
  const file = JSON.parse(content);
  if (file?.app !== BACKUP_APP || !Array.isArray(file.data?.rooms)) throw new Error('不是這個工具的備份檔');
  return { ...normalizeState(file.data), backedUp: true };
}

async function importBackup(event) {
  const input = event.target;
  const file = input.files[0];
  if (!file) return;
  try {
    const restored = parseBackup(await file.text());
    const question = `要還原這份備份嗎？\n備份裡有 ${restored.rooms.length} 間房、${restored.history.length} 期紀錄。\n這台裝置目前的 ${state.rooms.length} 間房、${state.history.length} 期紀錄會被取代。`;
    if (!window.confirm(question)) return;
    state = restored;
    persist();
    renderAll();
    showToast('已還原備份');
  } catch (err) {
    console.warn('還原備份失敗:', err);
    showToast('這不是收租計算機的備份檔，資料沒有變動');
  } finally {
    input.value = '';
  }
}

/* ---------- 事件 ---------- */

function bindEvents() {
  document.querySelectorAll('[data-key]').forEach((el) => {
    el.addEventListener('input', () => {
      const { key } = el.dataset;
      state[key] = el.type === 'checkbox' ? el.checked : el.value;
      if (key === 'hasBill' || key === 'method') renderRooms();
      commit();
    });
  });

  $('rcRooms').addEventListener('input', (e) => {
    const { field } = e.target.dataset;
    const card = e.target.closest('[data-room]');
    if (!field || !card) return;
    const room = state.rooms.find((r) => r.id === Number(card.dataset.room));
    if (field === 'rented') {
      room.rented = e.target.checked;
      renderRooms();
      $('rcRooms').querySelector(`[data-room="${room.id}"] [data-field="rented"]`).focus();
    } else {
      room[field] = e.target.value;
    }
    commit();
  });

  $('rcRooms').addEventListener('click', (e) => {
    const button = e.target.closest('[data-action="remove-room"]');
    if (!button) return;
    const id = Number(button.closest('[data-room]').dataset.room);
    const index = state.rooms.findIndex((r) => r.id === id);
    const room = state.rooms[index];
    const hasData = [room.rent, room.prev, room.curr, room.other].some((v) => v !== '');
    if (hasData && !window.confirm(`確定要刪除${roomLabel(room, index)}嗎？已存入的收租紀錄不受影響。`)) return;
    state.rooms.splice(index, 1);
    renderRooms();
    commit();
    $('rcAddRoom').focus();
  });

  $('rcAddRoom').addEventListener('click', () => {
    const room = newRoom(state.nextRoomId);
    const names = new Set(state.rooms.map((r) => r.name.trim()));
    let number = state.rooms.length + 1;
    while (names.has(`第${number}室`)) number += 1;
    room.name = `第${number}室`;
    state.nextRoomId += 1;
    state.rooms.push(room);
    renderRooms();
    commit();
    $(`rc-name-${room.id}`).focus();
  });

  $('rcNotices').addEventListener('click', (e) => {
    const button = e.target.closest('[data-action="copy"]');
    if (!button) return;
    const room = calc.billed.find((r) => r.id === Number(button.dataset.room));
    copyText(buildMessage(state, calc, room), `已複製${room.name}的通知，可以貼到 LINE`);
  });

  $('rcHistory').addEventListener('click', (e) => {
    const button = e.target.closest('[data-action]');
    if (!button) return;
    const recordId = button.closest('[data-record]').dataset.record;
    const record = state.history.find((item) => item.id === recordId);
    const { action } = button.dataset;

    if (action === 'delete-record') {
      if (!window.confirm(`確定要刪除「${record.title}」的紀錄嗎？刪除後無法復原。`)) return;
      state.history = state.history.filter((item) => item !== record);
      state.backedUp = false;
      commit();
      renderHistory();
      return;
    }

    const index = [...button.closest('ul').children].indexOf(button.closest('li'));
    const room = record.rooms[index];
    if (action === 'copy-record') {
      copyText(room.message, `已複製${room.name}的通知，可以貼到 LINE`);
      return;
    }
    room.paidAt = room.paidAt ? '' : todayISO();
    state.backedUp = false;
    persist();
    renderHistory();
    const details = [...$('rcHistory').querySelectorAll('details')].find((d) => d.dataset.record === recordId);
    details.querySelectorAll('[data-action="toggle-paid"]')[index].focus();
  });

  $('rcSave').addEventListener('click', saveRecord);
  $('rcNext').addEventListener('click', startNextPeriod);
  $('rcExport').addEventListener('click', exportBackup);
  $('rcImport').addEventListener('click', () => $('rcImportFile').click());
  $('rcImportFile').addEventListener('change', importBackup);

  // 同一台裝置開兩個分頁時，跟著另一頁更新，避免舊畫面蓋掉新紀錄
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return;
    state = load();
    renderAll();
  });
}

// LINE、Facebook、Instagram 內建瀏覽器的儲存空間和 Safari／Chrome 分開
const IN_APP_BROWSER = /\bLine\/|FBA[NV]\/|Instagram/i;

if (document.getElementById('rcRooms')) {
  $('rcInAppHint').hidden = !IN_APP_BROWSER.test(navigator.userAgent);
  state = load();
  bindEvents();
  renderAll();
}
