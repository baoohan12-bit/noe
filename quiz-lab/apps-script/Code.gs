/**
 * ============================================================
 * NOE Quiz Lab · Backend (Google Apps Script)
 * ============================================================
 * Việc của backend này:
 *  - Tạo đơn (gói credit, combo lộ trình, trọn bộ), tính giá ở phía máy chủ
 *  - Tự áp ưu đãi cho người đã mua vé webinar (đối chiếu Sheet webinar)
 *  - Nhận webhook Sepay → đánh dấu PAID → mở quyền cho tài khoản (theo email)
 *  - Tài khoản theo email: khôi phục bằng mã 6 số gửi qua email
 *  - Trừ credit khi người dùng mở kết quả một Quiz
 *  - Kiểm tra quyền dùng phản hồi AI (máy chủ Vercel gọi vào, có khóa bí mật)
 *
 * Triển khai: Deploy → New deployment → Web app
 *   - Execute as: Me
 *   - Who has access: Anyone
 * Webhook Sepay: {URL Web app}?key={SEPAY_API_KEY}
 * ============================================================
 */

const CONFIG = {
  SHEET_ID: '1ND4rFQg7IQZXv7UZ-ROSim4dESfqnkxpTDzWk9aYGiE', // Sheet "NOE Quiz Lab - Orders"
  SEPAY_API_KEY: '__SEPAY_API_KEY__',     // giống phần ?key=... trong webhook Sepay
  AI_SECRET: '__AI_SECRET__',             // giống biến NOE_AI_SECRET trên Vercel

  // Ưu đãi cho người đã mua vé webinar
  WEBINAR_SHEET_ID: '1nHxRhjGGh8lXkZH4v5vcB4DlCaQ6zYVJh45QGkQ2ZKE', // NOE · Vé webinar 9–10/12
  WEBINAR_TAB: 'Orders',
  WEBINAR_DISCOUNT: 0.5,                  // giảm 50%
  WEBINAR_VOUCHER_END: '2026-12-20T23:59:59+07:00',

  CK_PREFIX: 'NOEQ',
  EMAIL_SENDER_NAME: 'NOE Quiz Lab',
  EMAIL_REPLY_TO: 'hello.noevn@gmail.com',
  SITE_URL: 'https://quiz.noe.com.vn',
  ZALO: '0342 580 741',
  AI_DAILY_LIMIT: 40
};

// Bảng giá: phải khớp với trang (NOE.packs, NOE.lo[].combo)
const CATALOG = {
  'single-1': { label: 'Mua lẻ 1 credit', price: 49000, credits: 1 },
  'single-2': { label: 'Mua lẻ 2 credit', price: 99000, credits: 2 },
  'single-3': { label: 'Mua lẻ 3 credit', price: 149000, credits: 3 },
  'single-4': { label: 'Mua lẻ 4 credit', price: 199000, credits: 4 },
  'single-5': { label: 'Mua lẻ 5 credit', price: 249000, credits: 5 },
  'pack-0':  { label: 'Gói 5 credit',  price: 199000, credits: 5 },
  'pack-1':  { label: 'Gói 12 credit', price: 449000, credits: 12 },
  'pack-2':  { label: 'Gói 30 credit', price: 990000, credits: 30 },
  'combo-1': { label: 'Combo lộ trình 1 · Hiểu bản thân trong giao tiếp', price: 109000, combo: 1 },
  'combo-2': { label: 'Combo lộ trình 2 · Quan sát và hiểu người đối diện', price: 209000, combo: 2 },
  'combo-3': { label: 'Combo lộ trình 3 · Thể hiện năng lực và truyền đạt giá trị', price: 489000, combo: 3 },
  'combo-4': { label: 'Combo lộ trình 4 · Xây dựng sự tin tưởng và kết nối', price: 249000, combo: 4 },
  'combo-5': { label: 'Combo lộ trình 5 · Chủ động và duy trì các mối quan hệ', price: 179000, combo: 5 },
  'full':    { label: 'Trọn bộ Communication Skills (18 Quiz)', price: 890000, full: true }
};
// Số credit cần cho từng Quiz (0 = miễn phí)
const QUIZ_CREDITS = {
  '00':0,'01':1,'02':0,'03':1,'04':1,'05':1,'06':2,'07':3,'08':1,'09':2,'10':1,'11':4,'12':5,
  '13':4,'14':2,'15':2,'16':1,'17':2,'18':3,'19':2,'20':1,'21':1,'22':3,'23':2,'24':1
};
const QUIZ_PATH = {
  '01':1,'02':1,'03':1,'04':1,'05':1,'06':2,'07':2,'08':2,'09':2,'10':3,'11':3,'12':3,'13':3,'14':3,'15':3,
  '16':4,'17':4,'18':4,'19':4,'20':4,'21':5,'22':5,'23':5,'24':5
};

// ============================================================
// SHEETS
// ============================================================
const TABS = {
  Orders: ['orderId','createdAt','name','phone','email','item','itemLabel','basePrice','discount','amount','ckContent','status','paidAt','sepayTxId','granted','emailSent','raw'],
  Accounts: ['email','phone','name','token','credits','owned','combos','full','createdAt','updatedAt','aiDate','aiCount'],
  Codes: ['email','code','expiresAt','used'],
  Ledger: ['time','email','type','detail','creditsDelta','creditsAfter']
};
function tab(name) {
  const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(TABS[name]);
    sh.getRange(1, 1, 1, TABS[name].length).setFontWeight('bold').setBackground('#3A281D').setFontColor('#FFF7EE');
    sh.setFrozenRows(1);
  }
  return sh;
}
function col(name, field) { return TABS[name].indexOf(field) + 1; }
function rows(name) { return tab(name).getDataRange().getValues(); }
function setupSheets() { Object.keys(TABS).forEach(tab); Logger.log('Đã tạo đủ các tab'); }

// ============================================================
// HELPERS
// ============================================================
function normPhone(p) {
  p = String(p || '').replace(/[^\d+]/g, '');
  if (p.indexOf('+84') === 0) p = '0' + p.slice(3);
  else if (p.indexOf('84') === 0 && p.length === 11) p = '0' + p.slice(2);
  if (/^[1-9]\d{8}$/.test(p)) p = '0' + p;
  return p;
}
function normEmail(e) { return String(e || '').trim().toLowerCase(); }
function newToken() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); }
function json(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function vnd(n) { return Number(n).toLocaleString('en-US').replace(/,/g, '.') + 'đ'; }
function esc(s) { return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function withLock(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

// ============================================================
// ACCOUNTS
// ============================================================
function findAccount(by, value) {
  const data = rows('Accounts'), c = col('Accounts', by) - 1;
  for (let i = 1; i < data.length; i++) if (data[i][c] && String(data[i][c]) === String(value)) return { row: i + 1, data: data[i] };
  return null;
}
function accountView(a) {
  const d = a.data, A = TABS.Accounts;
  return {
    email: d[A.indexOf('email')], phone: String(d[A.indexOf('phone')] || ''), name: d[A.indexOf('name')],
    token: d[A.indexOf('token')], credits: Number(d[A.indexOf('credits')]) || 0,
    owned: JSON.parse(d[A.indexOf('owned')] || '{}'), combos: JSON.parse(d[A.indexOf('combos')] || '{}'),
    full: d[A.indexOf('full')] === true || String(d[A.indexOf('full')]).toUpperCase() === 'TRUE'
  };
}
function saveAccount(row, v) {
  const sh = tab('Accounts');
  sh.getRange(row, col('Accounts', 'credits')).setValue(v.credits);
  sh.getRange(row, col('Accounts', 'owned')).setValue(JSON.stringify(v.owned || {}));
  sh.getRange(row, col('Accounts', 'combos')).setValue(JSON.stringify(v.combos || {}));
  sh.getRange(row, col('Accounts', 'full')).setValue(!!v.full);
  sh.getRange(row, col('Accounts', 'updatedAt')).setValue(new Date());
}
function getOrCreateAccount(email, phone, name) {
  let a = findAccount('email', email);
  if (a) return a;
  tab('Accounts').appendRow([email, phone ? "'" + phone : '', name, newToken(), 0, '{}', '{}', false, new Date(), new Date(), '', 0]);
  return findAccount('email', email);
}
function ledger(email, type, detail, delta, after) { tab('Ledger').appendRow([new Date(), email, type, detail, delta, after]); }
// Bản 19 Quiz (22/12/2026): khách đã mua bài cũ được mở bài gộp tương ứng
const MERGED_FROM = { '02': ['04'], '07': ['06'], '12': ['13'], '18': ['19'], '22': ['23'] };
function unlockedFor(v, quizId) {
  if (QUIZ_CREDITS[quizId] === 0) return true;
  return !!(v.full || v.owned[quizId] || v.combos[QUIZ_PATH[quizId]] || (MERGED_FROM[quizId] || []).some(function (o) { return v.owned[o]; }));
}

// ============================================================
// WEBINAR VOUCHER
// ============================================================
function webinarBuyer(email, phone) {
  if (!CONFIG.WEBINAR_SHEET_ID || CONFIG.WEBINAR_SHEET_ID.indexOf('__') === 0) return false;
  if (new Date() > new Date(CONFIG.WEBINAR_VOUCHER_END)) return false;
  const cache = CacheService.getScriptCache();
  let list = cache.get('webinar_buyers');
  if (!list) {
    const sh = SpreadsheetApp.openById(CONFIG.WEBINAR_SHEET_ID).getSheetByName(CONFIG.WEBINAR_TAB);
    const data = sh.getDataRange().getValues(), head = data[0].map(String);
    const ip = head.indexOf('phone'), ie = head.indexOf('email'), is = head.indexOf('status');
    const out = [];
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][is]).toUpperCase() !== 'PAID') continue;
      out.push(normEmail(data[i][ie]) + '|' + normPhone(data[i][ip]));
    }
    list = out.join('\n');
    cache.put('webinar_buyers', list, 600);
  }
  return list.split('\n').some(function (l) {
    const p = l.split('|');
    return (email && p[0] === email) || (phone && p[1] === phone);
  });
}

// ============================================================
// ORDERS
// ============================================================
function nextCk() {
  const data = rows('Orders'), c = col('Orders', 'ckContent') - 1;
  let max = 0;
  const re = new RegExp('^' + CONFIG.CK_PREFIX + '(\\d{5})$');
  for (let i = 1; i < data.length; i++) { const m = String(data[i][c]).match(re); if (m) max = Math.max(max, +m[1]); }
  return CONFIG.CK_PREFIX + String(max + 1).padStart(5, '0');
}
function createOrder(d) {
  const item = CATALOG[d.item];
  const email = normEmail(d.email), phone = normPhone(d.phone), name = String(d.name || '').trim().slice(0, 120);
  if (!item) return { success: false, error: 'Gói không hợp lệ.' };
  if (!name) return { success: false, error: 'Bạn điền giúp NOE họ và tên nhé.' };
  if (!/^0\d{9,10}$/.test(phone)) return { success: false, error: 'Số điện thoại chưa đúng.' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { success: false, error: 'Email chưa đúng.' };
  const isBuyer = webinarBuyer(email, phone);
  const discount = isBuyer ? Math.round(item.price * CONFIG.WEBINAR_DISCOUNT / 1000) * 1000 : 0;
  const amount = item.price - discount;
  return withLock(function () {
    const orderId = Utilities.getUuid();
    const ck = nextCk();
    tab('Orders').appendRow([orderId, new Date(), name, "'" + phone, email, d.item, item.label, item.price, discount, amount, ck, 'PENDING', '', '', '', '', '']);
    return {
      success: true, orderId: orderId, ckContent: ck, amount: amount, basePrice: item.price, discount: discount,
      discountLabel: discount ? 'Ưu đãi học viên webinar NOE' : '', itemLabel: item.label
    };
  });
}
function findOrder(by, value) {
  const data = rows('Orders'), c = col('Orders', by) - 1;
  for (let i = 1; i < data.length; i++) if (String(data[i][c]) === String(value)) return { row: i + 1, data: data[i] };
  return null;
}
function getStatus(orderId) {
  const o = findOrder('orderId', orderId);
  if (!o) return { success: false, error: 'not_found' };
  const status = o.data[col('Orders', 'status') - 1];
  const out = { success: true, status: status };
  if (status === 'PAID') {
    const a = findAccount('email', o.data[col('Orders', 'email') - 1]);
    if (a) out.account = accountView(a);
  }
  return out;
}
function grantOrder(row) {
  return withLock(function () {
    const sh = tab('Orders');
    const d = sh.getRange(row, 1, 1, TABS.Orders.length).getValues()[0];
    const O = TABS.Orders;
    if (d[O.indexOf('granted')]) return;
    const item = CATALOG[d[O.indexOf('item')]];
    const email = d[O.indexOf('email')];
    const a = getOrCreateAccount(email, d[O.indexOf('phone')], d[O.indexOf('name')]);
    const v = accountView(a);
    let delta = 0;
    if (item.credits) { v.credits += item.credits; delta = item.credits; }
    if (item.combo) v.combos[item.combo] = true;
    if (item.full) v.full = true;
    saveAccount(a.row, v);
    ledger(email, 'purchase', d[O.indexOf('item')] + ' · ' + d[O.indexOf('ckContent')], delta, v.credits);
    sh.getRange(row, col('Orders', 'granted')).setValue(new Date());
    try {
      sendPaidEmail(email, d[O.indexOf('name')], d[O.indexOf('itemLabel')], d[O.indexOf('amount')], v);
      sh.getRange(row, col('Orders', 'emailSent')).setValue(new Date());
    } catch (err) { sh.getRange(row, col('Orders', 'emailSent')).setValue('ERROR: ' + err); }
  });
}
function handleSepay(p) {
  if (p.transferType !== 'in') return { success: true, message: 'skip outgoing' };
  const content = String(p.content || '').toUpperCase();
  const amount = Number(p.transferAmount || 0);
  const data = rows('Orders'), O = TABS.Orders;
  for (let i = 1; i < data.length; i++) {
    const ck = String(data[i][O.indexOf('ckContent')]).toUpperCase();
    if (data[i][O.indexOf('status')] !== 'PENDING' || !ck || content.indexOf(ck) === -1) continue;
    const sh = tab('Orders'), row = i + 1;
    const ok = amount >= Number(data[i][O.indexOf('amount')]);
    sh.getRange(row, col('Orders', 'status')).setValue(ok ? 'PAID' : 'UNDERPAID');
    sh.getRange(row, col('Orders', 'paidAt')).setValue(new Date());
    sh.getRange(row, col('Orders', 'sepayTxId')).setValue(String(p.id || ''));
    sh.getRange(row, col('Orders', 'raw')).setValue(JSON.stringify(p));
    if (ok) grantOrder(row);
    return { success: true, message: ok ? 'paid' : 'underpaid' };
  }
  // Giao dịch không thuộc NOE Quiz Lab (ví dụ vé webinar): bỏ qua, không ghi vào Sheet.
  return { success: true, message: 'not a Quiz Lab order' };
}
/** Xác nhận tay: đổi cột status thành PAID trong tab Orders → tự mở quyền và gửi email. */
function onSheetEdit(e) {
  if (!e || !e.range) return;
  const sh = e.range.getSheet();
  if (sh.getName() !== 'Orders' || e.range.getRow() === 1 || e.range.getColumn() !== col('Orders', 'status')) return;
  if (String(e.range.getValue()).toUpperCase().trim() !== 'PAID') return;
  if (!sh.getRange(e.range.getRow(), col('Orders', 'paidAt')).getValue()) sh.getRange(e.range.getRow(), col('Orders', 'paidAt')).setValue(new Date());
  grantOrder(e.range.getRow());
}

// ============================================================
// LOGIN BY EMAIL CODE
// ============================================================
function requestCode(d) {
  const email = normEmail(d.email);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { success: false, error: 'Email chưa đúng.' };
  const cache = CacheService.getScriptCache();
  if (cache.get('rc_' + email)) return { success: false, error: 'NOE vừa gửi mã cho email này. Bạn đợi 1 phút rồi thử lại nhé.' };
  let a = findAccount('email', email);
  if (!a && !d.create) return { success: true, sent: false };
  cache.put('rc_' + email, '1', 60);
  const code = String(Math.floor(100000 + Math.random() * 900000));
  tab('Codes').appendRow([email, code, new Date(Date.now() + 15 * 60000), '']);
  MailApp.sendEmail({
    to: email, name: CONFIG.EMAIL_SENDER_NAME, replyTo: CONFIG.EMAIL_REPLY_TO,
    subject: 'Mã đăng nhập NOE Quiz Lab: ' + code,
    htmlBody: mailWrap('<p>Mã đăng nhập NOE Quiz Lab của bạn là:</p><p style="font-size:28px;letter-spacing:6px;font-weight:bold;color:#B84E24">' + code + '</p><p>Mã có hiệu lực trong 15 phút. Nếu bạn không yêu cầu mã này, bạn có thể bỏ qua email.</p>'),
    body: 'Mã đăng nhập NOE Quiz Lab của bạn là: ' + code + '\nMã có hiệu lực trong 15 phút.'
  });
  return { success: true, sent: true };
}
function verifyCode(d) {
  const email = normEmail(d.email), code = String(d.code || '').trim();
  const cache = CacheService.getScriptCache(), ck = 'try_' + email, tries = Number(cache.get(ck) || 0);
  if (tries >= 5) return { success: false, error: 'Bạn đã nhập sai quá nhiều lần. Bạn đợi 15 phút rồi yêu cầu mã mới nhé.' };
  cache.put(ck, String(tries + 1), 900);
  const sh = tab('Codes'), data = sh.getDataRange().getValues();
  for (let i = data.length - 1; i >= 1; i--) {
    if (data[i][0] !== email || String(data[i][1]) !== code || data[i][3]) continue;
    if (new Date(data[i][2]) < new Date()) return { success: false, error: 'Mã đã hết hạn. Bạn yêu cầu mã mới nhé.' };
    sh.getRange(i + 1, 4).setValue(new Date());
    cache.remove(ck);
    let a = findAccount('email', email);
    if (!a) {
      a = withLock(function () { return getOrCreateAccount(email, '', String(d.name || '').trim().slice(0, 120)); });
      ledger(email, 'register', 'Tạo tài khoản', 0, 0);
    }
    return { success: true, account: accountView(a) };
  }
  return { success: false, error: 'Mã chưa đúng. Bạn kiểm tra lại email nhé.' };
}
function getAccount(d) {
  const a = d.token && findAccount('token', d.token);
  return a ? { success: true, account: accountView(a) } : { success: false, error: 'invalid_token' };
}

// ============================================================
// SPEND CREDIT · AI CHECK
// ============================================================
function spend(d) {
  return withLock(function () {
    const a = d.token && findAccount('token', d.token);
    if (!a) return { success: false, error: 'invalid_token' };
    const v = accountView(a), id = String(d.quizId || '');
    if (!(id in QUIZ_CREDITS)) return { success: false, error: 'Quiz không hợp lệ.' };
    if (unlockedFor(v, id)) return { success: true, account: v };
    const cost = QUIZ_CREDITS[id];
    if (v.credits < cost) return { success: false, error: 'not_enough_credits', account: v };
    v.credits -= cost; v.owned[id] = true;
    saveAccount(a.row, v);
    ledger(v.email, 'spend', 'Quiz ' + id, -cost, v.credits);
    return { success: true, account: v };
  });
}
function aiCheck(d) {
  if (d.secret !== CONFIG.AI_SECRET) return { success: false, error: 'unauthorized' };
  const a = d.token && findAccount('token', d.token);
  if (!a) return { success: false, error: 'invalid_token' };
  const v = accountView(a);
  if (!unlockedFor(v, String(d.quizId || ''))) return { success: false, error: 'locked' };
  return withLock(function () {
    const sh = tab('Accounts'), today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
    const dateCell = sh.getRange(a.row, col('Accounts', 'aiDate')), countCell = sh.getRange(a.row, col('Accounts', 'aiCount'));
    let n = String(dateCell.getDisplayValue()) === today ? Number(countCell.getValue()) || 0 : 0;
    if (n >= CONFIG.AI_DAILY_LIMIT) return { success: false, error: 'daily_limit' };
    dateCell.setNumberFormat('@').setValue(today); countCell.setValue(n + 1);
    return { success: true };
  });
}

// ============================================================
// EMAIL
// ============================================================
function mailWrap(inner) {
  return '<div style="font-family:Georgia,serif;font-size:15px;line-height:1.7;color:#3A281D;max-width:560px;margin:0 auto;padding:24px;background:#FCF8F1">' +
    '<p style="font-size:13px;letter-spacing:.2em;text-transform:uppercase;color:#B84E24;margin:0 0 18px">NOE Quiz Lab</p>' + inner +
    '<p style="font-size:13px;color:#7A6757;margin-top:28px;border-top:1px solid #E3D5BF;padding-top:14px">NOE · ' + CONFIG.EMAIL_REPLY_TO + ' · Zalo ' + CONFIG.ZALO + '</p></div>';
}
function sendPaidEmail(email, name, label, amount, v) {
  const rights = [];
  if (v.full) rights.push('Trọn bộ 18 Quiz trả phí');
  Object.keys(v.combos).forEach(function (n) { if (v.combos[n]) rights.push('Combo lộ trình ' + n); });
  rights.push('Số credit hiện có: ' + v.credits);
  MailApp.sendEmail({
    to: email, name: CONFIG.EMAIL_SENDER_NAME, replyTo: CONFIG.EMAIL_REPLY_TO,
    subject: 'NOE Quiz Lab · Đã nhận thanh toán ' + label,
    htmlBody: mailWrap('<p>Chào ' + esc(name) + ',</p><p>NOE đã nhận thanh toán <b>' + vnd(amount) + '</b> cho <b>' + esc(label) + '</b>. Quyền truy cập đã được mở cho tài khoản <b>' + esc(email) + '</b>.</p>' +
      '<ul>' + rights.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul>' +
      '<p>Khi dùng thiết bị khác, bạn mở <a href="' + CONFIG.SITE_URL + '" style="color:#B84E24">' + CONFIG.SITE_URL.replace('https://', '') + '</a>, chọn <b>Đăng nhập</b> và nhập email này để nhận mã đăng nhập.</p>'),
    body: 'NOE đã nhận thanh toán ' + vnd(amount) + ' cho ' + label + '.\n' + rights.join('\n') + '\nĐăng nhập bằng email ' + email + ' tại ' + CONFIG.SITE_URL
  });
}

// ============================================================
// HTTP
// ============================================================
function doPost(e) {
  try {
    const b = JSON.parse((e.postData && e.postData.contents) || '{}');
    if (b.transferAmount !== undefined && b.content !== undefined) {
      if (((e.parameter && e.parameter.key) || '') !== CONFIG.SEPAY_API_KEY) return json({ success: false, error: 'Unauthorized' });
      return json(handleSepay(b));
    }
    switch (b.action) {
      case 'createOrder': return json(createOrder(b.data || {}));
      case 'requestCode': return json(requestCode(b.data || {}));
      case 'verifyCode': return json(verifyCode(b.data || {}));
      case 'account': return json(getAccount(b.data || {}));
      case 'spend': return json(spend(b.data || {}));
      case 'aiCheck': return json(aiCheck(b.data || {}));
    }
    return json({ success: false, error: 'Unknown request' });
  } catch (err) { return json({ success: false, error: String(err) }); }
}
function doGet(e) {
  const p = e.parameter || {};
  if (p.action === 'getStatus') return json(getStatus(p.orderId));
  if (p.action === 'health') return json({ success: true, message: 'NOE Quiz Lab backend running' });
  return json({ success: false, error: 'Unknown action' });
}

// ============================================================
// KIỂM THỬ (chạy trong trình soạn Apps Script)
// ============================================================
function testCreateOrder() { Logger.log(JSON.stringify(createOrder({ item: 'pack-0', name: 'Test', phone: '0900000000', email: CONFIG.EMAIL_REPLY_TO }))); }
function testWebinarVoucher() { Logger.log('Có trong danh sách webinar: ' + webinarBuyer(normEmail(CONFIG.EMAIL_REPLY_TO), '')); }
