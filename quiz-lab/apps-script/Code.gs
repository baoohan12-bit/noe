/**
 * ============================================================
 * NOE Quiz Lab · Backend (Google Apps Script)
 * ============================================================
 * Việc của backend này:
 *  - Tạo đơn (gói credit, combo, Communication Profile, Deep Dive), tính giá ở phía máy chủ
 *  - Đối trừ khoản khách đã thực trả khi mua Profile hoặc Deep Dive (chỉ khi đã đăng nhập)
 *  - Tự áp ưu đãi cho người đã mua vé webinar (đối chiếu Sheet webinar)
 *  - Nhận webhook Sepay → ghi tab Payments → cộng dồn theo mã đơn → đủ tiền thì PAID và mở quyền một lần
 *  - Chuyển thừa, đơn đã trả, không rõ đơn: ghi CẦN XEM trong tab Payments và báo email cho NOE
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
  SEPAY_API_KEY: khoaRieng('SEPAY_API_KEY'), // nằm trong Script Properties, xem bằng hàm xemKhoa
  AI_SECRET: khoaRieng('AI_SECRET'),         // nằm trong Script Properties, xem bằng hàm xemKhoa

  // Ưu đãi cho người đã mua vé webinar
  WEBINAR_SHEET_ID: '1nHxRhjGGh8lXkZH4v5vcB4DlCaQ6zYVJh45QGkQ2ZKE', // NOE · Vé webinar 9–10/12
  WEBINAR_TAB: 'Orders',
  WEBINAR_DISCOUNT: 0.5,                  // giảm 50%
  WEBINAR_VOUCHER_END: '2026-12-20T23:59:59+07:00',

  CK_PREFIX: 'NOEQ',
  OTHER_PREFIX: ['NOEWS'],                 // mã vé webinar, do hệ thống khác ghi nhận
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
  'single-4': { label: 'Mua lẻ 4 credit', price: 196000, credits: 4 }, // chỉ để website cũ và trang còn lưu trong trình duyệt vẫn mua được
  'pack-0':  { label: 'Gói 5 credit',  price: 199000, credits: 5 },
  'pack-1':  { label: 'Gói 12 credit', price: 449000, credits: 12 },
  'pack-2':  { label: 'Gói 30 credit', price: 990000, credits: 30 },
  'combo-1': { label: 'Combo lộ trình 1 · Hiểu bản thân trong giao tiếp', price: 109000, combo: 1 },
  'combo-2': { label: 'Combo lộ trình 2 · Quan sát và hiểu người đối diện', price: 209000, combo: 2 },
  'combo-3': { label: 'Combo lộ trình 3 · Thể hiện năng lực và truyền đạt giá trị', price: 489000, combo: 3 },
  'combo-4': { label: 'Combo lộ trình 4 · Xây dựng sự tin tưởng và kết nối', price: 249000, combo: 4 },
  'combo-5': { label: 'Combo lộ trình 5 · Chủ động và duy trì các mối quan hệ', price: 179000, combo: 5 },
  'profile': { label: 'Communication Profile (5 Quiz cốt lõi)', price: 299000, profile: true },
  'full':    { label: 'Communication Deep Dive (19 Quiz)', price: 890000, full: true }
};
// Gói 30 credit: ngừng bán mới, quyền đã mua giữ nguyên
const NOT_FOR_SALE = { 'pack-2': true };
// 5 Quiz của Communication Profile (Quiz 02 miễn phí)
const PROFILE_IDS = ['01', '02', '03', '09', '11'];
// Giá lẻ theo số credit, dùng để chia giá trị combo cho từng Quiz khi đối trừ
const CREDIT_PRICE = { 0: 0, 1: 49000, 2: 99000, 3: 149000, 4: 199000, 5: 249000 };
// 19 Quiz đang bán
const LIVE_IDS = ['01','02','03','05','07','08','09','10','11','12','14','15','16','17','18','20','21','22','24'];
const MERGED_INTO = { '04': '02', '06': '07', '13': '12', '19': '18', '23': '22' };
// Số credit cần cho từng Quiz (0 = miễn phí)
const QUIZ_CREDITS = {
  '00':0,'01':1,'02':0,'03':1,'04':1,'05':1,'06':2,'07':3,'08':1,'09':2,'10':1,'11':4,'12':5,
  '13':4,'14':2,'15':2,'16':1,'17':2,'18':3,'19':2,'20':1,'21':1,'22':3,'23':2,'24':1
};
// Bảo lưu credit cũ: còn ít nhất 1 credit mua trước khi bật bảng giá mới thì Quiz tiếp theo tính theo giá cũ.
// Chỉ ghi những Quiz có giá thay đổi. Credit cũ luôn trừ trước, phần thiếu lấy từ credit mới.
const OLD_QUIZ_CREDITS = { '07': 2, '12': 4, '18': 2, '22': 2 };
const QUIZ_PATH = {
  '01':1,'02':1,'03':1,'04':1,'05':1,'06':2,'07':2,'08':2,'09':2,'10':3,'11':3,'12':3,'13':3,'14':3,'15':3,
  '16':4,'17':4,'18':4,'19':4,'20':4,'21':5,'22':5,'23':5,'24':5
};

// ============================================================
// SHEETS
// ============================================================
const TABS = {
  Orders: ['orderId','createdAt','name','phone','email','item','itemLabel','basePrice','discount','amount','ckContent','status','paidAt','sepayTxId','granted','emailSent','raw','deduct','deductDetail','received','auth'],
  // Mỗi giao dịch SePay một dòng. NOE xử lý tay những dòng có cột canXuLy = CẦN XEM, xong thì đổi thành ĐÃ XỬ LÝ
  Payments: ['time','txId','amount','content','orderId','ckContent','result','excess','canXuLy','note','raw'],
  Accounts: ['email','phone','name','token','credits','owned','combos','full','createdAt','updatedAt','aiDate','aiCount','profile','creditsOld'],
  Codes: ['email','code','expiresAt','used'],
  Ledger: ['time','email','type','detail','creditsDelta','creditsAfter'],
  // Đánh giá và góp ý của khách. NOE dùng cột xuLy để ghi chú
  GopY: ['time','noi','diem','gopY','email','name','phone','goi','lienHe','trich','xuLy'],
  // Đăng ký 1-1. NOE đổi cột status bằng tay: MỚI → ĐÃ HẸN → HOÀN THÀNH, hoặc HỦY (khách được đăng ký lại)
  Sessions: ['sessionId','createdAt','type','status','name','phone','email','role','topic','slots','price','paid','webinarBuyer','prepKey','prepAt',
    'q1_vai_tro','q2_hoan_canh','q3_tinh_huong','q4_lap_lai','q5_tu_nhin_nhan','q6_da_thu','q7_mong_muon','shareConsent','sharedProfile','note']
};
function tab(name) {
  const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(TABS[name]);
    sh.getRange(1, 1, 1, TABS[name].length).setFontWeight('bold').setBackground('#3A281D').setFontColor('#FFF7EE');
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < TABS[name].length) {
    // Sheet đang chạy thiếu cột mới: chỉ thêm tiêu đề ở cuối, không đụng dữ liệu cũ
    const from = sh.getLastColumn();
    sh.getRange(1, from + 1, 1, TABS[name].length - from).setValues([TABS[name].slice(from)]).setFontWeight('bold');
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
  // Ghi hẳn xuống Sheet trước khi nhả khóa, để lượt kế tiếp đọc được số mới
  try { return fn(); } finally { try { SpreadsheetApp.flush(); } finally { lock.releaseLock(); } }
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
  const d = a.data, A = TABS.Accounts, owned = JSON.parse(d[A.indexOf('owned')] || '{}'), isProfile = d[A.indexOf('profile')] === true || String(d[A.indexOf('profile')]).toUpperCase() === 'TRUE', credits = Number(d[A.indexOf('credits')]) || 0, old = d[A.indexOf('creditsOld')];
  return {
    // Ô trống: tài khoản có từ trước khi thêm cột, toàn bộ số dư là credit cũ
    creditsOld: old === '' || old === undefined || old === null ? credits : Math.max(0, Math.min(credits, Number(old) || 0)),
    email: d[A.indexOf('email')], phone: String(d[A.indexOf('phone')] || ''), name: d[A.indexOf('name')],
    token: d[A.indexOf('token')], credits: Number(d[A.indexOf('credits')]) || 0,
    // Dấu 'profile' chỉ có hiệu lực khi tài khoản còn Communication Profile (NOE tắt cột profile thì quyền này cũng hết)
    owned: Object.keys(owned).reduce(function (o, i) { if (owned[i] !== PROFILE_MARK || isProfile) o[i] = owned[i]; return o; }, {}), combos: JSON.parse(d[A.indexOf('combos')] || '{}'),
    full: d[A.indexOf('full')] === true || String(d[A.indexOf('full')]).toUpperCase() === 'TRUE',
    profile: isProfile
  };
}
// Máy chủ bản cũ không biết cột profile, chỉ đọc cột owned. Ghi thêm năm Quiz cốt lõi vào owned để khi phải quay lại bản cũ,
// khách mua Communication Profile vẫn mở được đủ năm Quiz.
const PROFILE_MARK = 'profile';
function markProfile(v) {
  if (v.profile) { v.owned = v.owned || {}; PROFILE_IDS.forEach(function (i) { if (!v.owned[i]) v.owned[i] = PROFILE_MARK; }); }
  return v;
}
/** Khóa bí mật nằm trong Script Properties, không nằm trong mã nguồn. Tự tạo ở lần chạy đầu. */
function khoaRieng(ten) {
  const P = PropertiesService.getScriptProperties(), k = 'KHOA_' + ten;
  let v = P.getProperty(k);
  if (!v) { v = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); P.setProperty(k, v); }
  return v;
}
/** Xem hai khóa để dán vào SePay và Vercel. Không gửi khóa qua chat, không chụp màn hình phần này. */
function xemKhoa() {
  Logger.log('SePay, phần sau địa chỉ nhận thông báo:\n?key=' + khoaRieng('SEPAY_API_KEY'));
  Logger.log('Vercel, giá trị của NOE_AI_SECRET:\n' + khoaRieng('AI_SECRET'));
}
/** Thay cả hai khóa khi khóa cũ bị lộ. Sau khi chạy phải dán lại vào SePay và Vercel, nếu không NOE không nhận được thông báo thanh toán. */
function doiKhoa() {
  ['SEPAY_API_KEY', 'AI_SECRET'].forEach(function (t) { PropertiesService.getScriptProperties().deleteProperty('KHOA_' + t); });
  xemKhoa();
}
// Chế độ nghiệm thu: chỉ email của NOE (hello.noevn, hello.noevn+...) tạo được đơn. Bật bằng batNghiemThu, mở bán bằng moBan.
function dangNghiemThu() { return !!PropertiesService.getScriptProperties().getProperty('NGHIEM_THU'); }
function emailNghiemThu(email) { return /^hello\.noevn(\+[a-z0-9_-]+)?@gmail\.com$/.test(email); }
function batNghiemThu() { PropertiesService.getScriptProperties().setProperty('NGHIEM_THU', '1'); Logger.log('Đã tạm dừng nhận đơn. Chỉ email hello.noevn của NOE mua được.'); }
function moBan() { PropertiesService.getScriptProperties().deleteProperty('NGHIEM_THU'); Logger.log('Đã mở bán cho mọi khách.'); }
// Tạm ngừng tạo đơn Communication Profile mới: bật bằng chuanBiQuayLai, tắt bằng moDonDaTraConTreo
function profilePaused() { return !!PropertiesService.getScriptProperties().getProperty('PROFILE_PAUSED'); }
/** Chạy tay TRƯỚC khi dán lại bản cũ: ngừng nhận đơn Communication Profile mới và đồng bộ mọi tài khoản đã có gói này.
 *  Chạy nhiều lần không sao, không đổi credit hay quyền khác. */
function chuanBiQuayLai() {
  return withLock(function () {
    if (!profilePaused()) PropertiesService.getScriptProperties().setProperty('PROFILE_PAUSED', new Date().toISOString());
    const data = rows('Accounts'); let n = 0;
    for (let i = 1; i < data.length; i++) {
      const v = accountView({ row: i + 1, data: data[i] });
      if (!v.profile) continue;
      tab('Accounts').getRange(i + 1, col('Accounts', 'owned')).setValue(JSON.stringify(markProfile(v).owned)); n++;
    }
    const O = TABS.Orders, cho = rows('Orders').filter(function (r) { return r[O.indexOf('item')] === 'profile' && ['PENDING', 'UNDERPAID'].indexOf(r[O.indexOf('status')]) >= 0; }).map(function (r) { return r[O.indexOf('ckContent')]; });
    Logger.log('Đã chuẩn bị ' + n + ' tài khoản có Communication Profile. Có thể quay lại bản cũ.');
    if (cho.length) Logger.log('Đơn Communication Profile đang chờ tiền: ' + cho.join(', ') + '. Bản cũ nhận tiền nhưng không mở được gói này. Sau khi lên lại bản mới, chạy moDonDaTraConTreo.');
    return n;
  });
}
/** Chạy tay SAU khi lên lại bản mới:
 *  1. Mở quyền cho đơn đã trả đủ tiền mà chưa được mở, mỗi đơn một lần.
 *  2. Chép các giao dịch nhận trong lúc dùng bản cũ vào tab Payments để đối soát.
 *  3. Liệt kê những trường hợp NOE cần xem bằng tay, rồi nhận lại đơn Communication Profile. */
function moDonDaTraConTreo() {
  const O = TABS.Orders, P = TABS.Payments, g = function (r, f) { return r[O.indexOf(f)]; };
  const since = PropertiesService.getScriptProperties().getProperty('PROFILE_PAUSED');
  let n = 0, copied = 0;
  withLock(function () {
    const seen = {};
    rows('Payments').forEach(function (r) { seen[String(r[P.indexOf('txId')]).replace(/^'/, '')] = true; });
    rows('Orders').forEach(function (r, i) {
      const tx = String(g(r, 'sepayTxId') || '');
      if (!i || !since || !tx || seen[tx] || !(new Date(g(r, 'paidAt')) >= new Date(since))) return;
      let p = {}; try { p = JSON.parse(g(r, 'raw') || '{}'); } catch (e) {}
      const got = Number(p.transferAmount) || 0, over = Math.max(0, got - Number(g(r, 'amount')));
      tab('Payments').appendRow([new Date(g(r, 'paidAt')), "'" + tx, got, cell(p.content, 300), g(r, 'orderId'), g(r, 'ckContent'), g(r, 'status') === 'PAID' ? over ? PAY.OVER : PAY.ENOUGH : PAY.PART, over || '', over ? NEED : '', 'Nhận trong lúc dùng bản cũ', JSON.stringify(p).slice(0, 2000)]);
      seen[tx] = true; copied++;
    });
  });
  rows('Orders').forEach(function (r, i) {
    if (!i || g(r, 'status') !== 'PAID' || g(r, 'granted') || !CATALOG[g(r, 'item')]) return;
    grantOrder(i + 1); n++;
  });
  const wait = [], full = [];
  rows('Orders').forEach(function (r, i) {
    if (!i) return;
    if (g(r, 'status') === 'UNDERPAID') wait.push(g(r, 'ckContent'));
    if (since && g(r, 'item') === 'full' && g(r, 'status') === 'PAID' && new Date(g(r, 'createdAt')) >= new Date(since)) {
      const a = findAccount('email', g(r, 'email'));
      if (a && accountView(a).profile) full.push(g(r, 'ckContent'));
    }
  });
  PropertiesService.getScriptProperties().deleteProperty('PROFILE_PAUSED');
  Logger.log('Đã mở quyền cho ' + n + ' đơn còn treo, chép ' + copied + ' giao dịch vào tab Payments. Đã nhận lại đơn Communication Profile.');
  if (wait.length) Logger.log('Đơn chuyển thiếu, cần đối chiếu sao kê SePay vì bản cũ không ghi khoản chuyển bù: ' + wait.join(', '));
  if (full.length) Logger.log('Khách có Communication Profile đã mua Deep Dive trong lúc dùng bản cũ, bản cũ không trừ khoản đã trả. NOE xem lại phần chênh lệch: ' + full.join(', '));
  return n;
}
function saveAccount(row, v) {
  markProfile(v);
  const sh = tab('Accounts');
  sh.getRange(row, col('Accounts', 'credits')).setValue(v.credits);
  sh.getRange(row, col('Accounts', 'creditsOld')).setValue(v.creditsOld || 0);
  sh.getRange(row, col('Accounts', 'owned')).setValue(JSON.stringify(v.owned || {}));
  sh.getRange(row, col('Accounts', 'combos')).setValue(JSON.stringify(v.combos || {}));
  sh.getRange(row, col('Accounts', 'full')).setValue(!!v.full);
  sh.getRange(row, col('Accounts', 'profile')).setValue(!!v.profile);
  sh.getRange(row, col('Accounts', 'updatedAt')).setValue(new Date());
}
function getOrCreateAccount(email, phone, name) {
  let a = findAccount('email', email);
  if (a) return a;
  tab('Accounts').appendRow([email, phone ? "'" + phone : '', name, newToken(), 0, '{}', '{}', false, new Date(), new Date(), '', 0, false, 0]);
  return findAccount('email', email);
}
/** Khách đăng nhập trước khi mua thì tài khoản chưa có số điện thoại: chép từ đơn đã trả. Không ghi đè số đang có. */
function chepSo(a, phone) {
  const i = TABS.Accounts.indexOf('phone'), p = normPhone(phone); if (!a || !p || String(a.data[i] || '').trim()) return false;
  tab('Accounts').getRange(a.row, i + 1).setValue("'" + p); a.data[i] = p; return true;
}
/** Chạy tay một lần: bổ sung số điện thoại còn thiếu cho những tài khoản đã mua. Chạy lại không sao. */
function boSungSoDienThoai() {
  const O = TABS.Orders; let n = 0;
  withLock(function () { rows('Orders').slice(1).reverse().forEach(function (r) { const a = r[O.indexOf('status')] === 'PAID' && findAccount('email', r[O.indexOf('email')]); if (a && a.data[TABS.Accounts.indexOf('name')] !== '(đã xóa)' && chepSo(a, r[O.indexOf('phone')])) n++; }); });
  Logger.log('Đã bổ sung số điện thoại cho ' + n + ' tài khoản.'); return n;
}
function ledger(email, type, detail, delta, after) { tab('Ledger').appendRow([new Date(), email, type, detail, delta, after]); }
// Bản 19 Quiz (22/12/2026): khách đã mua bài cũ được mở bài gộp tương ứng
const MERGED_FROM = { '02': ['04'], '07': ['06'], '12': ['13'], '18': ['19'], '22': ['23'] };
function unlockedFor(v, quizId) {
  if (QUIZ_CREDITS[quizId] === 0) return true;
  if (v.profile && PROFILE_IDS.indexOf(quizId) >= 0) return true;
  return !!(v.full || v.owned[quizId] || v.combos[QUIZ_PATH[quizId]] || (MERGED_FROM[quizId] || []).some(function (o) { return v.owned[o]; }));
}

/** Thời điểm bật bảng giá mới: ghi một lần duy nhất ở yêu cầu đầu tiên mà bản mới nhận từ website. */
function startNewRate() {
  const P = PropertiesService.getScriptProperties();
  if (!P.getProperty('RATE_FROM')) P.setProperty('RATE_FROM', new Date().toISOString());
}
/** Đơn tạo trước thời điểm đó (kể cả thanh toán sau) được cộng credit cũ. */
function isOldOrder(createdAt) {
  const t = PropertiesService.getScriptProperties().getProperty('RATE_FROM');
  return !t || new Date(createdAt) < new Date(t);
}
function costFor(v, id) { return v.creditsOld > 0 && id in OLD_QUIZ_CREDITS ? OLD_QUIZ_CREDITS[id] : QUIZ_CREDITS[id]; }

// ============================================================
// WEBINAR VOUCHER
// ============================================================
function webinarBuyer(email, phone) {
  if (new Date() > new Date(CONFIG.WEBINAR_VOUCHER_END)) return false;
  return webinarGuest(email, phone);
}
/** Có vé webinar đã thanh toán không. */
function webinarGuest(email, phone) {
  if (!CONFIG.WEBINAR_SHEET_ID || CONFIG.WEBINAR_SHEET_ID.indexOf('__') === 0) return false;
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
  const email = normEmail(d.email), phone = normPhone(d.phone), name = cell(d.name, 120);
  if (!item) return { success: false, error: 'Gói không hợp lệ.' };
  if (NOT_FOR_SALE[d.item]) return { success: false, error: 'Gói này hiện không còn được bán.' };
  if (dangNghiemThu() && !emailNghiemThu(email)) return { success: false, error: 'NOE đang hoàn thiện phiên bản mới nên tạm dừng nhận đơn. Bạn vẫn có thể làm Quiz 02 miễn phí. Quyền truy cập và credit bạn đã mua được giữ nguyên.' };
  if (item.profile && profilePaused()) return { success: false, error: 'NOE đang tạm ngừng nhận đơn Communication Profile mới trong lúc bảo trì hệ thống. Các đơn đã thanh toán vẫn được bảo lưu đầy đủ.' };
  if (!name) return { success: false, error: 'Bạn điền giúp NOE họ và tên nhé.' };
  if (!/^0\d{9,10}$/.test(phone)) return { success: false, error: 'Số điện thoại chưa đúng.' };
  if (!/^[^@\s=+\-'"<>][^@\s'"<>]*@[^@\s'"<>]+\.[^@\s'"<>]+$/.test(email)) return { success: false, error: 'Email chưa đúng.' };
  const isBuyer = webinarBuyer(email, phone);
  return withLock(function () {
    // Khoản đối trừ chỉ tính khi khách đã đăng nhập đúng email mua hàng
    const acc = d.token && findAccount('token', d.token);
    const v = acc ? accountView(acc) : null, mine = !!(v && normEmail(v.email) === email);
    if (mine && alreadyOwns(v, item)) return { success: false, error: 'Tài khoản của bạn đã có quyền này rồi.' };
    const q = mine ? quoteFor(v, d.item) : { deduct: 0, lines: [] };
    const voucher = isBuyer ? Math.round(item.price * CONFIG.WEBINAR_DISCOUNT / 1000) * 1000 : 0;
    // Không cộng dồn ưu đãi webinar với khoản đối trừ: lấy mức có lợi hơn cho khách
    const deduct = q.deduct >= voucher ? q.deduct : 0, discount = deduct ? 0 : voucher;
    const amount = item.price - deduct - discount;
    const orderId = Utilities.getUuid();
    const ck = nextCk();
    tab('Orders').appendRow([orderId, new Date(), name, "'" + phone, email, d.item, item.label, item.price, discount, amount, ck, 'PENDING', '', '', '', '', '', deduct, JSON.stringify(q.lines), '', mine ? 'đã đăng nhập' : '']);
    if (amount <= 0) {
      const o = findOrder('orderId', orderId), sh = tab('Orders');
      sh.getRange(o.row, col('Orders', 'status')).setValue('PAID');
      sh.getRange(o.row, col('Orders', 'paidAt')).setValue(new Date());
      grantRow(o.row);
      return { success: true, free: true, orderId: orderId, amount: 0, basePrice: item.price, deduct: deduct, lines: q.lines, itemLabel: item.label, account: mine ? accountOut(findAccount('email', email)) : undefined };
    }
    return {
      success: true, orderId: orderId, ckContent: ck, amount: amount, basePrice: item.price, discount: discount, deduct: deduct, lines: deduct ? q.lines : [],
      discountLabel: discount ? 'Ưu đãi học viên webinar NOE' : '', itemLabel: item.label
    };
  });
}
// ============================================================
// ĐỐI TRỪ KHOẢN ĐÃ MUA (Profile, Deep Dive)
// ============================================================
/**
 * Dựng lại giá trị khách đã thực trả cho từng Quiz từ tab Ledger và Orders.
 *  - Credit: mỗi credit mang giá trị = số tiền thực trả của đơn / số credit. Dùng trước, trừ trước.
 *    Credit tặng hoặc credit thêm tay không có đơn: giá trị 0đ. Credit chưa dùng không quy ra tiền.
 *  - Combo: chia số tiền thực trả theo giá lẻ của các Quiz trong lộ trình.
 *  - Một Quiz mua hai lần (lẻ rồi combo): chỉ tính lần có giá trị cao hơn.
 *  - Profile: số tiền bù được cộng vào 5 Quiz của Profile, nên tổng vẫn đúng 299.000đ, không trừ lần hai.
 */
function shareOut(ids, amount) {
  const w = ids.map(function (i) { return CREDIT_PRICE[QUIZ_CREDITS[i]] || 0; }), sum = w.reduce(function (a, b) { return a + b; }, 0), out = {};
  let left = amount;
  ids.forEach(function (i, n) {
    if (!w[n]) return;
    const last = !w.slice(n + 1).some(Boolean), x = last ? left : Math.round(amount * w[n] / sum);
    out[i] = x; left -= x;
  });
  return out;
}
function paidValue(email) {
  const O = TABS.Orders, orders = {};
  rows('Orders').forEach(function (r) { orders[String(r[O.indexOf('ckContent')])] = r; });
  const val = {}, lots = [], oldLots = [];
  rows('Ledger').forEach(function (r) {
    if (normEmail(r[1]) !== email) return;
    const type = String(r[2]), detail = String(r[3]);
    if (type === 'purchase') {
      const p = detail.split(' · '), item = CATALOG[p[0]], o = orders[p[1]];
      if (!item) return;
      const paid = o && String(o[O.indexOf('status')]).toUpperCase() === 'PAID' ? Number(o[O.indexOf('amount')]) || 0 : 0;
      if (item.credits) (o && !isOldOrder(o[O.indexOf('createdAt')]) ? lots : oldLots).push({ n: item.credits, unit: paid / item.credits });
      else if (item.combo) {
        const sh = shareOut(LIVE_IDS.filter(function (i) { return QUIZ_PATH[i] === item.combo; }), paid);
        Object.keys(sh).forEach(function (i) { val[i] = Math.max(val[i] || 0, sh[i]); });
      } else if (item.profile || item.full) {
        const sh = shareOut(item.profile ? PROFILE_IDS : LIVE_IDS, paid);
        Object.keys(sh).forEach(function (i) { val[i] = (val[i] || 0) + sh[i]; });
      }
    } else if (type === 'spend') {
      const m = detail.match(/(\d\d)/); if (!m) return;
      let need = -Number(r[4]) || 0, x = 0;
      // Credit cũ được trừ trước nên giá trị cũng lấy từ các gói cũ trước
      while (need > 0 && (oldLots.length || lots.length)) {
        const L = oldLots.length ? oldLots : lots, k = Math.min(need, L[0].n); x += k * L[0].unit; L[0].n -= k; need -= k;
        if (!L[0].n) L.shift();
      }
      const id = MERGED_INTO[m[1]] || m[1];
      val[id] = Math.max(val[id] || 0, Math.round(x));
    }
  });
  return val;
}
function alreadyOwns(v, item) {
  if (v.full && (item.full || item.profile || item.combo)) return true;
  if (item.combo) return !!v.combos[item.combo];
  if (item.profile) return !!v.profile || PROFILE_IDS.every(function (i) { return unlockedFor(v, i); });
  return false;
}
function quoteFor(v, key) {
  const item = CATALOG[key];
  if (!item || !(item.profile || item.full)) return { deduct: 0, lines: [] };
  const val = paidValue(normEmail(v.email)), ids = item.profile ? PROFILE_IDS : LIVE_IDS;
  const lines = [];
  let sum = 0, inProfile = 0;
  ids.forEach(function (i) {
    if (!val[i]) return;
    sum += val[i];
    if (item.full && v.profile && PROFILE_IDS.indexOf(i) >= 0) inProfile += val[i];
    else lines.push({ quiz: i, amount: val[i] });
  });
  if (inProfile) lines.unshift({ label: 'Communication Profile', amount: inProfile });
  return { deduct: Math.min(sum, item.price), lines: lines };
}
function quote(d) {
  const item = CATALOG[d.item], a = d.token && findAccount('token', d.token);
  if (!item || NOT_FOR_SALE[d.item]) return { success: false, error: 'Gói không hợp lệ.' };
  if (!a) return { success: false, error: 'invalid_token' };
  const v = accountView(a), q = quoteFor(v, d.item);
  return { success: true, owned: alreadyOwns(v, item), basePrice: item.price, deduct: q.deduct, lines: q.lines, amount: item.price - q.deduct };
}
function accountOut(a) {
  const v = accountView(a);
  if (v.full) { const x = openSession('dinh-huong', normEmail(v.email), normPhone(v.phone)); v.direction = x ? String(x.v[3]) : ''; }
  return v;
}
function findOrder(by, value) {
  const data = rows('Orders'), c = col('Orders', by) - 1;
  for (let i = 1; i < data.length; i++) if (String(data[i][c]) === String(value)) return { row: i + 1, data: data[i] };
  return null;
}
function getStatus(orderId) {
  const o = findOrder('orderId', orderId);
  if (!o) return { success: false, error: 'not_found' };
  // Chỉ báo PAID khi quyền đã mở xong. Cột status được ghi trước cột granted vài giây: báo sớm thì trang nhận tài khoản chưa có quyền,
  // hoặc tưởng khách mới là khách cũ và bắt nhập mã.
  const st = o.data[col('Orders', 'status') - 1], status = st === 'PAID' && !o.data[col('Orders', 'granted') - 1] ? 'PENDING' : st;
  const out = { success: true, status: status };
  if (status === 'UNDERPAID') {
    const need = Number(o.data[col('Orders', 'amount') - 1]) || 0;
    out.received = Number(o.data[col('Orders', 'received') - 1]) || receivedOf(o.data, rows('Payments'));
    out.remaining = Math.max(0, need - out.received);
  }
  if (status === 'PAID') {
    const a = findAccount('email', o.data[col('Orders', 'email') - 1]);
    // Trả tiền cho một email chưa chứng minh được người trả là chủ email đó. Chỉ đăng nhập luôn khi đơn được đặt lúc đã đăng nhập,
    // hoặc chính đơn này tạo ra tài khoản, trong 7 ngày đầu. Các trường hợp khác: quyền vẫn mở, khách đăng nhập bằng mã gửi qua email.
    const how = String(o.data[col('Orders', 'auth') - 1] || ''), paid = new Date(o.data[col('Orders', 'paidAt') - 1]).getTime();
    if (a && how && Date.now() - paid < 7 * 86400e3) out.account = accountOut(a); else out.login = true;
  }
  return out;
}
/** Mở quyền cho một đơn. Gọi lại nhiều lần vẫn chỉ mở một lần nhờ cột granted. */
function grantOrder(row) { return withLock(function () { return grantRow(row); }); }
function grantRow(row) {
    const sh = tab('Orders');
    const d = sh.getRange(row, 1, 1, TABS.Orders.length).getValues()[0];
    const O = TABS.Orders;
    if (d[O.indexOf('granted')]) return;
    const item = CATALOG[d[O.indexOf('item')]];
    const email = d[O.indexOf('email')];
    if (!findAccount('email', email)) sh.getRange(row, col('Orders', 'auth')).setValue('tạo tài khoản');
    const a = getOrCreateAccount(email, d[O.indexOf('phone')], d[O.indexOf('name')]); chepSo(a, d[O.indexOf('phone')]);
    // Lần trước đã cộng quyền và ghi sổ nhưng bị ngắt trước khi đánh dấu: chỉ đánh dấu, không cộng lần nữa
    const mark = d[O.indexOf('item')] + ' · ' + d[O.indexOf('ckContent')];
    if (rows('Ledger').some(function (r) { return String(r[2]) === 'purchase' && String(r[3]) === mark; })) { sh.getRange(row, col('Orders', 'granted')).setValue(new Date()); return; }
    const v = accountView(a);
    let delta = 0;
    if (item.credits) { v.credits += item.credits; delta = item.credits; if (isOldOrder(d[O.indexOf('createdAt')])) v.creditsOld += item.credits; }
    if (item.combo) v.combos[item.combo] = true;
    if (item.profile) v.profile = true;
    if (item.full) v.full = true;
    saveAccount(a.row, v);
    ledger(email, 'purchase', d[O.indexOf('item')] + ' · ' + d[O.indexOf('ckContent')], delta, v.credits);
    sh.getRange(row, col('Orders', 'granted')).setValue(new Date());
    try {
      sendPaidEmail(email, d[O.indexOf('name')], d[O.indexOf('itemLabel')], d[O.indexOf('amount')], v);
      sh.getRange(row, col('Orders', 'emailSent')).setValue(new Date());
    } catch (err) { sh.getRange(row, col('Orders', 'emailSent')).setValue('ERROR: ' + err); }
}
// ------------------------------------------------------------
// ĐỐI SOÁT GIAO DỊCH
//  - Khóa toàn bộ bước ghi nhận, nên hai webhook tới cùng lúc vẫn chạy lần lượt.
//  - Số đã nhận của một đơn luôn được tính lại từ tab Payments, không cộng tay, nên chạy lại bao nhiêu lần cũng ra một kết quả.
//  - Đơn chưa đủ tiền giữ trạng thái UNDERPAID và nhận tiếp giao dịch cùng mã.
// ------------------------------------------------------------
const PAY = { ENOUGH: 'ĐỦ TIỀN', PART: 'CHƯA ĐỦ', OVER: 'CHUYỂN THỪA', AGAIN: 'ĐƠN ĐÃ TRẢ', CLOSED: 'ĐƠN ĐÃ ĐÓNG', MANY: 'NHIỀU MÃ ĐƠN', NONE: 'KHÔNG CÓ ĐƠN', GUESS: 'THIẾU MÃ ĐƠN' };
const NEED = 'CẦN XEM';
function txKey(p) {
  const id = String(p.id == null ? '' : p.id).trim();
  return id || ['x', p.referenceCode || '', p.transactionDate || '', p.transferAmount, String(p.content || '')].join('|').slice(0, 200);
}
/** Số tiền đã nhận của một đơn: các dòng Payments, cộng giao dịch ghi theo cách cũ (chỉ có trong tab Orders) */
function receivedOf(order, pays) {
  const O = TABS.Orders, P = TABS.Payments, id = String(order[O.indexOf('orderId')]), seen = {};
  let sum = 0;
  pays.forEach(function (r, i) { if (i && String(r[P.indexOf('orderId')]) === id) { sum += Number(r[P.indexOf('amount')]) || 0; seen[String(r[P.indexOf('txId')])] = true; } });
  const old = oldPay(order);
  return old && !seen[txKey(old)] ? sum + (Number(old.transferAmount) || 0) : sum;
}
/** Giao dịch ghi theo cách cũ nằm trong cột raw của đơn */
function oldPay(order) { try { const r = JSON.parse(order[TABS.Orders.indexOf('raw')] || 'null'); return r && r.transferAmount ? r : null; } catch (err) { return null; } }
/** Tính lại một đơn từ các giao dịch đã ghi. Đủ tiền thì chuyển PAID và mở quyền; cột granted bảo đảm chỉ mở một lần. */
function settleOrder(row) {
  const sh = tab('Orders'), O = TABS.Orders, d = sh.getRange(row, 1, 1, O.length).getValues()[0];
  const need = Number(d[O.indexOf('amount')]) || 0, got = receivedOf(d, rows('Payments')), st = String(d[O.indexOf('status')]).toUpperCase().trim();
  sh.getRange(row, col('Orders', 'received')).setValue(got);
  if (st === 'PENDING' || st === 'UNDERPAID') {
    const ok = got >= need;
    if (!d[O.indexOf('paidAt')] || ok) sh.getRange(row, col('Orders', 'paidAt')).setValue(new Date());
    sh.getRange(row, col('Orders', 'status')).setValue(ok ? 'PAID' : 'UNDERPAID');
    if (ok) grantRow(row);
  } else if (st === 'PAID' && !d[O.indexOf('granted')]) grantRow(row);
  return { need: need, got: got };
}
function handleSepay(p) {
  if (p.transferType !== 'in') return { success: true, message: 'skip outgoing' };
  const amount = Number(p.transferAmount || 0), content = String(p.content || '').toUpperCase(), tx = txKey(p);
  if (!(amount > 0)) return { success: true, message: 'skip empty' };
  return withLock(function () {
    const O = TABS.Orders, P = TABS.Payments, orders = rows('Orders'), pays = rows('Payments');
    // 1. SePay gửi lại cùng một giao dịch: không ghi thêm. Chỉ tính lại đơn, phòng khi lần trước bị ngắt giữa chừng.
    for (let i = 1; i < pays.length; i++) if (String(pays[i][P.indexOf('txId')]) === tx) {
      const o = pays[i][P.indexOf('orderId')] && findOrder('orderId', pays[i][P.indexOf('orderId')]);
      if (o) settleOrder(o.row);
      return { success: true, message: 'duplicate' };
    }
    if (orders.some(function (r, i) { return i > 0 && String(r[O.indexOf('sepayTxId')]).split(',').indexOf(tx) !== -1; })) return { success: true, message: 'duplicate' };
    // 2. Tìm đơn theo mã trong nội dung chuyển khoản. Khớp đúng mã, không đoán.
    const hit = [];
    for (let i = 1; i < orders.length; i++) { const ck = String(orders[i][O.indexOf('ckContent')]).toUpperCase(); if (ck && codeIn(content, ck)) hit.push(i); }
    const log = function (orderId, ck, result, excess, note) {
      tab('Payments').appendRow([new Date(), "'" + tx, amount, cell(p.content, 300), orderId, ck, result, excess || '', result === PAY.ENOUGH || result === PAY.PART ? '' : NEED, note || '', JSON.stringify(p).slice(0, 2000)]);
    };
    if (hit.length !== 1) {
      if (!hit.length && content.indexOf(CONFIG.CK_PREFIX) === -1) {
        // Mã của sản phẩm khác (vé webinar): đã có hệ thống riêng ghi nhận, không chép sang đây
        if (CONFIG.OTHER_PREFIX.some(function (x) { return x && content.indexOf(x) !== -1; })) return { success: true, message: 'other product' };
        // Không có mã: luôn lưu lại để đối soát, không bao giờ tự gán cho đơn nào. Số tiền trùng chỉ là gợi ý để NOE dò.
        const near = orders.filter(function (r, i) {
          const st = String(r[O.indexOf('status')]), left = Number(r[O.indexOf('amount')]) - (Number(r[O.indexOf('received')]) || 0);
          return i > 0 && (st === 'PENDING' || st === 'UNDERPAID') && left === amount && Date.now() - new Date(r[O.indexOf('createdAt')]).getTime() < 48 * 3600e3;
        }).map(function (r) { return r[O.indexOf('ckContent')]; });
        log('', '', PAY.GUESS, '', near.length ? 'Gợi ý để dò, chưa gán: Đơn đang chờ cùng số tiền ' + near.slice(0, 5).join(', ') : 'Không có đơn đang chờ cùng số tiền.');
        if (near.length) notifyNoe(PAY.GUESS, amount, p, 'Giao dịch không có mã đơn. Hệ thống không gán cho ai và chưa mở quyền. Đơn đang chờ cùng số tiền: ' + near.slice(0, 5).join(', ') + '. NOE xác nhận với khách trước khi xử lý.');
        return { success: true, message: 'saved for review' };
      }
      const many = hit.map(function (i) { return orders[i][O.indexOf('ckContent')]; }).join(', '), why = hit.length ? PAY.MANY : PAY.NONE;
      log('', '', why, '', hit.length ? 'Nội dung có các mã: ' + many + '. Chưa cộng vào đơn nào.' : 'Có chữ ' + CONFIG.CK_PREFIX + ' nhưng không khớp đơn nào.');
      notifyNoe(why, amount, p, hit.length ? 'Nội dung chuyển khoản có nhiều mã đơn: ' + many + '.' : 'Nội dung giống mã Quiz Lab nhưng không khớp đơn nào.');
      return { success: true, message: 'saved for review' };
    }
    // 3. Đơn nhận tiền từ trước khi có tab Payments: chép giao dịch cũ sang trước, để không mất số đã nhận
    const was = oldPay(orders[hit[0]]);
    if (was && !pays.some(function (r, k) { return k > 0 && String(r[P.indexOf('txId')]) === txKey(was); }))
      tab('Payments').appendRow([new Date(), "'" + txKey(was), Number(was.transferAmount), cell(was.content, 300), orders[hit[0]][O.indexOf('orderId')], orders[hit[0]][O.indexOf('ckContent')], 'GHI TỪ TRƯỚC', '', '', '', JSON.stringify(was).slice(0, 2000)]);
    // 4. Ghi giao dịch trước, rồi tính lại đơn từ các giao dịch đã ghi
    const i = hit[0], row = i + 1, before = orders[i], ck = before[O.indexOf('ckContent')], id = before[O.indexOf('orderId')];
    const st = String(before[O.indexOf('status')]).toUpperCase().trim(), need = Number(before[O.indexOf('amount')]) || 0, had = receivedOf(before, pays), got = had + amount;
    if (st !== 'PENDING' && st !== 'UNDERPAID' && st !== 'PAID') {
      log('', ck, PAY.CLOSED, amount, 'Đơn đang ở trạng thái ' + st + '. Chưa cộng, chưa mở quyền.');
      notifyNoe(PAY.CLOSED, amount, p, 'Đơn ' + ck + ' đang ở trạng thái ' + st + '.');
      return { success: true, message: 'saved for review' };
    }
    const over = Math.max(0, got - Math.max(need, had)), result = over ? (had >= need ? PAY.AGAIN : PAY.OVER) : got >= need ? PAY.ENOUGH : PAY.PART;
    log(id, ck, result, over, over ? 'Thừa ' + vnd(over) + '. NOE liên hệ khách để hoàn lại.' : result === PAY.PART ? (st === 'PAID' ? 'Đơn đã được mở quyền bằng tay.' : 'Còn thiếu ' + vnd(need - got)) : '');
    const sh = tab('Orders'), txs = String(before[O.indexOf('sepayTxId')] || '');
    sh.getRange(row, col('Orders', 'sepayTxId')).setValue(txs ? txs + ',' + tx : tx);
    sh.getRange(row, col('Orders', 'raw')).setValue(JSON.stringify(p));
    settleOrder(row);
    if (over) notifyNoe(result, amount, p, 'Đơn ' + ck + ' (' + before[O.indexOf('email')] + ') cần ' + vnd(need) + ', đã nhận ' + vnd(got) + ', thừa ' + vnd(over) + '. Quyền không mở thêm lần nào.');
    if (result === PAY.PART && st !== 'PAID') sendPartEmail(before, got, need - got);
    return { success: true, message: result === PAY.PART ? 'underpaid' : over ? 'paid, excess' : 'paid' };
  });
}
/** Mã phải đứng trọn vẹn trong nội dung. Dính thêm chữ số phía sau thì có thể là mã của đơn khác, nên để NOE xem. */
function codeIn(content, ck) {
  for (let at = content.indexOf(ck); at !== -1; at = content.indexOf(ck, at + 1)) if (!/\d/.test(content.charAt(at + ck.length))) return true;
  return false;
}
/** Báo cho NOE một khoản cần xử lý tay. Lỗi gửi thư không được làm hỏng việc ghi nhận tiền. */
function notifyNoe(what, amount, p, detail) {
  try {
    MailApp.sendEmail({ to: CONFIG.EMAIL_REPLY_TO, name: CONFIG.EMAIL_SENDER_NAME, subject: 'Cần xem: ' + what + ' · ' + vnd(amount),
      body: detail + '\nNội dung chuyển khoản: ' + String(p.content || '').slice(0, 300) + '\nThời gian: ' + (p.transactionDate || '') + '\nXem tab Payments, cột canXuLy. Xử lý xong, đổi thành ĐÃ XỬ LÝ.' });
  } catch (err) { Logger.log('notifyNoe: ' + err); }
}
/** Khách chuyển thiếu: cho biết đã nhận bao nhiêu, còn bao nhiêu và chuyển tiếp bằng đúng mã nào */
function sendPartEmail(order, got, left) {
  const O = TABS.Orders, email = order[O.indexOf('email')], ck = order[O.indexOf('ckContent')], label = order[O.indexOf('itemLabel')];
  try {
    MailApp.sendEmail({
      to: email, name: CONFIG.EMAIL_SENDER_NAME, replyTo: CONFIG.EMAIL_REPLY_TO, subject: 'NOE Quiz Lab · Đơn ' + ck + ' còn thiếu ' + vnd(left),
      htmlBody: mailWrap('<p>Chào ' + esc(order[O.indexOf('name')]) + ',</p><p>NOE đã nhận <b>' + vnd(got) + '</b> cho <b>' + esc(label) + '</b>. Đơn còn thiếu <b>' + vnd(left) + '</b> nên quyền truy cập chưa được mở.</p>' +
        '<p>Bạn chuyển thêm <b>' + vnd(left) + '</b> vào cùng tài khoản, với đúng nội dung <b>' + esc(ck) + '</b>. Hệ thống sẽ cộng hai lần chuyển và tự mở quyền.</p><p>Nếu bạn muốn nhận lại khoản đã chuyển, bạn trả lời email này hoặc nhắn Zalo ' + CONFIG.ZALO + '.</p>'),
      body: 'NOE đã nhận ' + vnd(got) + ' cho ' + label + '. Đơn còn thiếu ' + vnd(left) + '. Bạn chuyển thêm vào cùng tài khoản với đúng nội dung ' + ck + ', hệ thống sẽ tự mở quyền. Nếu muốn nhận lại khoản đã chuyển, bạn nhắn Zalo ' + CONFIG.ZALO + '.'
    });
  } catch (err) { Logger.log('sendPartEmail: ' + err); }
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
  if (!/^[^@\s=+\-'"<>][^@\s'"<>]*@[^@\s'"<>]+\.[^@\s'"<>]+$/.test(email)) return { success: false, error: 'Email chưa đúng.' };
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
      a = withLock(function () { return getOrCreateAccount(email, '', cell(d.name, 120)); });
      ledger(email, 'register', 'Tạo tài khoản', 0, 0);
    }
    return { success: true, account: accountOut(a) };
  }
  return { success: false, error: 'Mã chưa đúng. Bạn kiểm tra lại email nhé.' };
}
function getAccount(d) {
  const a = d.token && findAccount('token', d.token);
  return a ? { success: true, account: accountOut(a) } : { success: false, error: 'invalid_token' };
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
    const cost = costFor(v, id), fromOld = Math.min(cost, v.creditsOld);
    if (v.credits < cost) return { success: false, error: 'not_enough_credits', account: v };
    v.credits -= cost; v.creditsOld -= fromOld; v.owned[id] = true;
    saveAccount(a.row, v);
    ledger(v.email, 'spend', 'Quiz ' + id + ' · credit cũ ' + fromOld + ', credit mới ' + (cost - fromOld), -cost, v.credits);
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
// LƯU KẾT QUẢ THEO TÀI KHOẢN (27/12/2026)
// Câu trả lời, kết quả, bài viết, phản hồi AI và tiến độ nằm trong một Google Sheet RIÊNG, tách khỏi Sheet đơn hàng.
// ID của Sheet đó cất trong Script Properties, không nằm trong mã nguồn. Không ghi nội dung của khách vào Logger.
// Mỗi dòng: một tài khoản + một mục. rev tăng mỗi lần ghi; máy gửi bản cũ thì máy chủ không ghi đè mà trả bản mới về để ghép.
// ============================================================
const LUU = { COT: ['email', 'muc', 'rev', 'luc', 'p1', 'p2', 'p3', 'p4', 'p5'], O: 45000, MUC: /^(r:\d\d|d:\d\d|m)$/, TOI_DA: 40, TAB: 'KetQua', XOA: 'DaXoa', YC: 'YeuCauXoa', SL: ['Accounts', 'Orders', 'Payments', 'Ledger', 'Sessions'] };
function luuSheet(khoa) { const id = PropertiesService.getScriptProperties().getProperty(khoa || 'DATA_SHEET_ID'); return id ? SpreadsheetApp.openById(id) : null; }
function luuTab(ss, ten, cot) {
  let sh = ss.getSheetByName(ten);
  if (!sh) { sh = ss.insertSheet(ten); sh.appendRow(cot); sh.setFrozenRows(1); }
  return sh;
}
/** Chạy một lần khi cài đặt. Chạy lại nhiều lần không tạo thêm Sheet và không đụng dữ liệu đã có. */
function caiDatLuuTru() {
  const P = PropertiesService.getScriptProperties(), thu = CONFIG.CK_PREFIX === 'NOEQ' ? '' : 'BẢN THỬ · ';
  if (!P.getProperty('DATA_SHEET_ID')) P.setProperty('DATA_SHEET_ID', SpreadsheetApp.create(thu + 'NOE Quiz Lab - Kết quả khách hàng (riêng tư)').getId());
  if (!P.getProperty('BACKUP_SHEET_ID')) P.setProperty('BACKUP_SHEET_ID', SpreadsheetApp.create(thu + 'NOE Quiz Lab - Bản sao lưu (riêng tư)').getId());
  const ss = luuSheet();
  luuTab(ss, LUU.TAB, LUU.COT); luuTab(ss, LUU.XOA, ['luc', 'email', 'soMuc']); luuTab(ss, LUU.YC, ['luc', 'email', 'trangThai']);
  if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'saoLuuHangNgay'; })) ScriptApp.newTrigger('saoLuuHangNgay').timeBased().everyDays(1).atHour(3).create();
  saoLuuHangNgay();
  Logger.log('Đã bật lưu kết quả theo tài khoản và sao lưu hằng ngày. Hai Sheet mới nằm trong Google Drive của tài khoản này. Không chia sẻ hai Sheet đó.');
}
function luuDong(sh) { const n = sh.getLastRow() - 1; return n > 0 ? sh.getRange(2, 1, n, 4).getValues() : []; }
function luuGhep(sh, dong) { return sh.getRange(dong, 5, 1, LUU.COT.length - 4).getValues()[0].map(function (x) { return x === null || x === undefined ? '' : String(x).replace(/^~/, ''); }).join(''); }
function luuGiai(t) { if (!t) return { data: null }; try { return { data: JSON.parse(t) }; } catch (err) { return { data: null, hong: true }; } }
function luuXoaLuc(ss, email) { let t = 0; const sh = luuTab(ss, LUU.XOA, ['luc', 'email', 'soMuc']), n = sh.getLastRow() - 1; if (n > 0) sh.getRange(2, 1, n, 2).getValues().forEach(function (d) { if (d[1] === email) t = Math.max(t, new Date(d[0]).getTime()); }); return t; }
/** Chỉ mã đăng nhập quyết định dữ liệu của ai. Email gửi kèm (nếu có) bị bỏ qua. */
function luuVao(d) {
  const a = d.token && String(d.token).length >= 32 && findAccount('token', String(d.token));
  if (!a) return { loi: { success: false, error: 'invalid_token' } };
  const ss = luuSheet(); if (!ss) return { loi: { success: false, error: 'chua_bat' } };
  const email = String(a.data[0]), c = CacheService.getScriptCache(), k = 'luu_' + email, n = Number(c.get(k) || 0);
  if (n >= 200) return { loi: { success: false, error: 'qua_nhieu' } };
  c.put(k, String(n + 1), 600);
  return { ss: ss, email: email };
}
function luuDoc(d) {
  const v = luuVao(d); if (v.loi) return v.loi;
  const sh = luuTab(v.ss, LUU.TAB, LUU.COT), muc = {}, co = d.rev || {};
  luuDong(sh).forEach(function (x, i) {
    if (x[0] !== v.email) return;
    const rev = Number(x[2]), m = { rev: rev, luc: new Date(x[3]).getTime() };
    // Máy đã có đúng bản này thì không cần gửi lại nội dung
    if (Number(co[x[1]]) !== rev) Object.assign(m, luuGiai(luuGhep(sh, i + 2)));
    muc[x[1]] = m;
  });
  return { success: true, muc: muc, xoaLuc: luuXoaLuc(v.ss, v.email), email: v.email };
}
function luuGhi(d) {
  const v = luuVao(d); if (v.loi) return v.loi;
  const vao = (Array.isArray(d.muc) ? d.muc : []).slice(0, LUU.TOI_DA), ra = {}, dat = [];
  vao.forEach(function (m) {
    const k = String(m && m.k || ''); if (!LUU.MUC.test(k)) return;
    // Máy chủ chỉ nhận xóa bản làm dở. Xóa kết quả phải đi qua luuXoa, để lỗi ở trình duyệt không làm mất kết quả.
    if (m.data === null && k[0] !== 'd') return;
    const t = m.data === null ? '' : JSON.stringify(m.data);
    if (t.length > LUU.O * (LUU.COT.length - 4) - 10) { ra[k] = { loi: 'qua_dai' }; return; }
    dat.push({ k: k, t: t, goc: Number(m.rev) || 0 });
  });
  return withLock(function () {
    const xl = luuXoaLuc(v.ss, v.email);
    if (xl > (Number(d.xoaLuc) || 0) + 1500) return { success: false, error: 'da_xoa', xoaLuc: xl };
    const sh = luuTab(v.ss, LUU.TAB, LUU.COT), ds = luuDong(sh);
    dat.forEach(function (m) {
      let i = -1; for (let j = 0; j < ds.length; j++) if (ds[j][0] === v.email && ds[j][1] === m.k) { i = j; break; }
      const rev = i < 0 ? 0 : Number(ds[i][2]);
      if (rev !== m.goc) { ra[m.k] = Object.assign({ rev: rev, lech: true }, luuGiai(i < 0 ? '' : luuGhep(sh, i + 2))); return; }
      const luc = new Date(), o = [];
      // Mỗi phần có dấu ~ ở đầu, để Google Sheet không hiểu đoạn cắt giữa chừng thành công thức, số hay ngày
      for (let j = 0; j < LUU.COT.length - 4; j++) { const c = m.t.slice(j * LUU.O, (j + 1) * LUU.O); o.push(c ? '~' + c : ''); }
      if (i < 0) { sh.appendRow([v.email, m.k, 0, luc]); i = ds.length; ds.push([v.email, m.k, 0, luc]); }
      sh.getRange(i + 2, 3, 1, 2 + o.length).setValues([[rev + 1, luc].concat(o)]); ds[i][2] = rev + 1;
      ra[m.k] = { rev: rev + 1, luc: luc.getTime() };
    });
    return { success: true, muc: ra };
  });
}
/** Khách tự xóa toàn bộ câu trả lời, kết quả, bài viết và phản hồi. Quyền đã mua giữ nguyên. */
function luuXoa(d) {
  if (d.xacNhan !== 'XOA') return { success: false, error: 'thieu_xac_nhan' };
  const v = luuVao(d); if (v.loi) return v.loi;
  return withLock(function () { return { success: true, xoaLuc: luuXoaEmail(v.ss, v.email) }; });
}
function luuXoaEmail(ss, email) {
  const sh = luuTab(ss, LUU.TAB, LUU.COT), ds = luuDong(sh); let n = 0;
  for (let i = ds.length - 1; i >= 0; i--) if (ds[i][0] === email) { sh.deleteRow(i + 2); n++; }
  const luc = new Date(Math.ceil(Date.now() / 1000) * 1000); luuTab(ss, LUU.XOA, ['luc', 'email', 'soMuc']).appendRow([luc, email, n]);
  return luc.getTime();
}
/** Đánh giá và góp ý. Người đã đăng nhập: lấy email, tên, số điện thoại từ tài khoản, không tin thông tin gửi kèm. */
function gopY(d) {
  const noi = String(d.noi || ''), diem = Math.round(Number(d.diem)) || 0, loi = cell(d.gopY, 2000);
  if (!/^(quiz-\d\d|ho-so|chung)$/.test(noi) || diem < 0 || diem > 5 || (!diem && !loi)) return { success: false, error: 'thieu_noi_dung' };
  const a = d.token && String(d.token).length >= 32 && findAccount('token', String(d.token)), v = a && accountView(a);
  let email = v ? normEmail(v.email) : normEmail(d.email).slice(0, 120); if (!v && !/^[^\s@=+]+[^\s@]*@[^\s@]+\.[^\s@]+$/.test(email)) email = '';
  const c = CacheService.getScriptCache(), dem = function (k, toiDa, giay) { const n = Number(c.get(k) || 0); if (n >= toiDa) return false; c.put(k, String(n + 1), giay); return true; };
  if (!dem(v ? 'gy_' + email : 'gy_khach', v ? 30 : 60, 3600)) return { success: false, error: 'qua_nhieu' };
  const goi = v ? (v.full ? 'Deep Dive' : v.profile ? 'Profile' : Object.keys(v.combos || {}).length ? 'Combo' : v.credits > 0 || Object.keys(v.owned || {}).length ? 'Credit, Quiz lẻ' : 'Chưa mua') : 'Chưa đăng nhập';
  const ten = /^quiz-/.test(noi) ? noi.slice(5) : '', trang = ten ? 'Quiz ' + (/^\d\d$/.test(String(d.so || '')) ? d.so : ten) : noi === 'ho-so' ? 'Hồ sơ' : 'Góp ý chung';
  tab('GopY').appendRow([new Date(), trang, diem || '', loi, cell(email, 120), v ? cell(v.name, 120) : '', v && v.phone ? "'" + String(v.phone).replace(/^'/, '') : '', goi, email && d.lienHe ? 'CÓ' : '', d.trich ? 'CÓ' : '', '']);
  // Chỉ báo thư khi có lời góp ý hoặc điểm thấp, tối đa 15 thư mỗi ngày để dành lượt gửi cho mã đăng nhập
  if ((loi || (diem && diem <= 2)) && dem('gy_thu', 15, 21600)) {
    try { MailApp.sendEmail({ to: CONFIG.EMAIL_REPLY_TO, name: CONFIG.EMAIL_SENDER_NAME, subject: 'Góp ý mới: ' + trang + (diem ? ' · ' + diem + '/5' : ''), body: (loi || '(không viết thêm)') + '\n\nKhách: ' + (email || 'không để lại email') + '\nGói: ' + goi + '\nMuốn được liên hệ: ' + (email && d.lienHe ? 'Có' : 'Không') + '\n\nXem đầy đủ ở tab GopY trong Sheet Orders.' }); } catch (err) { Logger.log(err); }
  }
  return { success: true };
}
/** Yêu cầu xóa cả tài khoản: NOE xử lý tay vì thông tin giao dịch phải giữ theo quy định kế toán. */
function yeuCauXoa(d) {
  if (d.xacNhan !== 'XOA TAI KHOAN') return { success: false, error: 'thieu_xac_nhan' };
  const v = luuVao(d); if (v.loi) return v.loi;
  const c = CacheService.getScriptCache(), k = 'ycx_' + v.email; if (c.get(k)) return { success: true, daCo: true }; c.put(k, '1', 21600);
  luuTab(v.ss, LUU.YC, ['luc', 'email', 'trangThai']).appendRow([new Date(), v.email, 'MỚI']);
  MailApp.sendEmail({ to: CONFIG.EMAIL_REPLY_TO, name: CONFIG.EMAIL_SENDER_NAME, subject: 'Cần xem: Khách yêu cầu xóa tài khoản Quiz Lab', body: 'Tài khoản: ' + v.email + '\nMở Apps Script, chạy hàm xoaTaiKhoanTheoYeuCau sau khi đã xác nhận với khách. Thông tin giao dịch vẫn được giữ theo quy định kế toán.' });
  return { success: true };
}
/** NOE chạy tay: xóa kết quả và vô hiệu đăng nhập của những yêu cầu đang ở trạng thái ĐỒNG Ý (NOE đổi cột trangThai bằng tay). */
function xoaTaiKhoanTheoYeuCau() {
  const ss = luuSheet(), sh = luuTab(ss, LUU.YC, ['luc', 'email', 'trangThai']), n = sh.getLastRow() - 1; if (n < 1) return;
  sh.getRange(2, 1, n, 3).getValues().forEach(function (x, i) {
    if (String(x[2]).trim().toUpperCase() !== 'ĐỒNG Ý') return;
    withLock(function () {
      luuXoaEmail(ss, String(x[1])); const a = findAccount('email', x[1]);
      if (a) { const v = accountView(a); saveAccount(a.row, Object.assign(v, { credits: 0, creditsOld: 0, owned: {}, combos: {}, full: false, profile: false })); tab('Accounts').getRange(a.row, col('Accounts', 'token')).setValue(newToken()); tab('Accounts').getRange(a.row, col('Accounts', 'name')).setValue('(đã xóa)'); tab('Accounts').getRange(a.row, col('Accounts', 'phone')).setValue(''); }
      rows('GopY').forEach(function (r, k) { if (k && r[4] === x[1]) tab('GopY').getRange(k + 1, 5, 1, 3).setValues([['(đã xóa)', '', '']]); });
      ledger(x[1], 'delete', 'Xóa tài khoản theo yêu cầu của khách', 0, 0); sh.getRange(i + 2, 3).setValue('ĐÃ XÓA');
    });
  });
}
/** 3 giờ sáng mỗi ngày: chép kết quả và các bảng quyền lợi sang Sheet sao lưu. Giữ bảy bản, theo thứ trong tuần. */
function saoLuuHangNgay() {
  const bk = luuSheet('BACKUP_SHEET_ID'), ss = luuSheet(); if (!bk || !ss) return;
  const thu = 'T' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'u');
  withLock(function () {
    [[ss, LUU.TAB]].concat(LUU.SL.map(function (n) { return [SpreadsheetApp.openById(CONFIG.SHEET_ID), n]; })).forEach(function (x) {
      const sh = x[0].getSheetByName(x[1]); if (!sh) return;
      const ten = thu + '_' + x[1], moi = sh.copyTo(bk).setName(ten + '_moi'), cu = bk.getSheetByName(ten);
      if (cu) bk.deleteSheet(cu); moi.setName(ten); // chỉ bỏ bản cũ khi bản mới đã chép xong
    });
    PropertiesService.getScriptProperties().setProperty('BACKUP_' + thu, String(Date.now()));
  });
}
/** Khôi phục từ một bản sao lưu, ví dụ khoiPhuc('T1'). Chỉ thêm dòng đang thiếu, không ghi đè dữ liệu mới hơn, không đưa lại dữ liệu khách đã xóa. */
function khoiPhuc(thu) {
  const bk = luuSheet('BACKUP_SHEET_ID'), ss = luuSheet(), luc = Number(PropertiesService.getScriptProperties().getProperty('BACKUP_' + thu)) || 0;
  if (!bk || !luc) throw new Error('Không có bản sao lưu ' + thu);
  const kq = {};
  withLock(function () {
    [[ss, LUU.TAB, [0, 1]], ['', 'Accounts', [0]], ['', 'Orders', [0]], ['', 'Payments', [1]]].forEach(function (x) {
      const cu = bk.getSheetByName(thu + '_' + x[1]); if (!cu) return;
      const sh = x[0] ? x[0].getSheetByName(x[1]) || luuTab(ss, LUU.TAB, LUU.COT) : tab(x[1]), khoa = function (d) { return x[2].map(function (i) { return String(d[i]); }).join('|'); }, co = {}, bo = {};
      sh.getDataRange().getValues().forEach(function (d) { co[khoa(d)] = 1; });
      let n = 0;
      cu.getDataRange().getValues().slice(1).forEach(function (d) {
        if (co[khoa(d)] || !String(d[x[2][0]])) return;
        if (x[1] === LUU.TAB) { if (!(d[0] in bo)) bo[d[0]] = luuXoaLuc(ss, d[0]) > luc; if (bo[d[0]]) return; }
        sh.appendRow(d.map(function (y) { return typeof y === 'string' && /^[=+\-@0]/.test(y) ? "'" + y : y; })); co[khoa(d)] = 1; n++;
      });
      kq[x[1]] = n;
    });
  });
  Logger.log('Đã thêm lại: ' + JSON.stringify(kq)); return kq;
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
  if (v.full) rights.push('Communication Deep Dive: Toàn bộ 19 Quiz', 'Một buổi trao đổi định hướng cá nhân cùng NOE, 30 phút. Bạn đăng ký ở trang Hồ sơ khi muốn sử dụng');
  else if (v.profile) rights.push('Communication Profile: Quiz 01, 02, 03, 07 và 09');
  Object.keys(v.combos).forEach(function (n) { if (v.combos[n]) rights.push('Combo lộ trình ' + n); });
  rights.push('Số credit hiện có: ' + v.credits + (v.creditsOld && v.creditsOld < v.credits ? ' (' + v.creditsOld + ' credit cũ, ' + (v.credits - v.creditsOld) + ' credit mới)' : ''));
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
// ĐĂNG KÝ 1-1
//  - dinh-huong: 30 phút, tặng kèm Deep Dive. Bắt buộc đăng nhập và có quyền Deep Dive; mỗi khách một buổi.
//  - personal-review: 60 phút, 990.000đ. Ai cũng đăng ký được, không cần Quiz. NOE hẹn lịch và hướng dẫn thanh toán bằng tay.
// ============================================================
const REVIEW_PRICE = 990000;
/** Cắt độ dài và chặn công thức khi ghi vào Sheet */
function cell(x, max) { const t = String(x == null ? '' : x).trim().slice(0, max || 300); return /^[=+\-@]/.test(t) ? "'" + t : t; }
function openSession(type, email, phone) {
  const data = rows('Sessions');
  for (let i = data.length - 1; i >= 1; i--) {
    const r = data[i];
    if (r[2] !== type || /^HỦY/i.test(String(r[3]))) continue;
    if (normEmail(r[6]) === email || (type === 'dinh-huong' && phone && normPhone(r[5]) === phone)) return { row: i + 1, v: r };
  }
  return null;
}
function bookSession(d) {
  const type = d.type === 'dinh-huong' ? 'dinh-huong' : d.type === 'personal-review' ? 'personal-review' : '';
  if (!type) return { success: false, error: 'Yêu cầu không hợp lệ.' };
  let email = normEmail(d.email), name = cell(d.name, 120), phone = normPhone(d.phone);
  if (type === 'dinh-huong') {
    const a = d.token && findAccount('token', d.token);
    if (!a) return { success: false, error: 'invalid_token' };
    const v = accountView(a);
    if (!v.full) return { success: false, error: 'not_eligible' };
    email = normEmail(v.email);
  }
  if (!name) return { success: false, error: 'Bạn điền giúp NOE họ và tên nhé.' };
  if (!/^0\d{9,10}$/.test(phone)) return { success: false, error: 'Số điện thoại chưa đúng.' };
  if (!/^[^@\s=+\-'"<>][^@\s'"<>]*@[^@\s'"<>]+\.[^@\s'"<>]+$/.test(email)) return { success: false, error: 'Email chưa đúng.' };
  if (d.agree !== true) return { success: false, error: 'Bạn đánh dấu ô xác nhận giúp NOE nhé.' };
  const res = withLock(function () {
    const old = openSession(type, email, phone);
    if (old && type === 'dinh-huong') return { success: false, error: 'already', status: String(old.v[3]) };
    // Đã có yêu cầu Personal Review chưa xong: không tạo dòng thứ hai, cũng không lộ khóa của yêu cầu cũ
    if (old && !/^HOÀN THÀNH/i.test(String(old.v[3]))) return { success: false, error: 'already', status: String(old.v[3]) };
    const id = (type === 'dinh-huong' ? 'DH' : 'PR') + Date.now().toString(36).toUpperCase(), key = type === 'personal-review' ? newToken().slice(0, 32) : '';
    const row = TABS.Sessions.map(function () { return ''; }), put = function (k, x) { row[TABS.Sessions.indexOf(k)] = x; };
    put('sessionId', id); put('createdAt', new Date()); put('type', type); put('status', 'MỚI'); put('name', name); put('phone', "'" + phone); put('email', email);
    put('role', cell(d.role, 80)); put('topic', cell(d.topic, 1500)); put('slots', cell(d.slots, 200));
    put('price', type === 'personal-review' ? REVIEW_PRICE : 0); put('webinarBuyer', webinarGuest(email, phone) ? 'Có vé webinar: kiểm tra đã dùng buổi 30 phút chưa' : ''); put('prepKey', key);
    tab('Sessions').appendRow(row);
    return { success: true, sessionId: id, key: key };
  });
  if (res.success) { try { sessionEmails(type, name, email, phone, d, res); } catch (err) { Logger.log(err); } }
  return res;
}
function sessionEmails(type, name, email, phone, d, res) {
  const review = type === 'personal-review', title = review ? 'NOE Personal Review' : 'Buổi trao đổi định hướng 30 phút';
  const link = CONFIG.SITE_URL + '/#chuan-bi-' + res.sessionId + '-' + res.key;
  MailApp.sendEmail({
    to: email, name: CONFIG.EMAIL_SENDER_NAME, replyTo: CONFIG.EMAIL_REPLY_TO, subject: 'NOE đã nhận đăng ký · ' + title,
    htmlBody: mailWrap('<p>Chào ' + esc(name) + ',</p><p>NOE đã nhận đăng ký <b>' + esc(title) + '</b> của bạn. NOE sẽ liên hệ qua Zalo hoặc email để hẹn giờ' + (review ? ' và hướng dẫn thanh toán ' + vnd(REVIEW_PRICE) : '') + '.</p>' +
      (review ? '<p>Trước buổi gặp, bạn dành khoảng 10–15 phút trả lời bảng câu hỏi để NOE chuẩn bị:</p><p><a href="' + link + '" style="color:#B84E24">Mở bảng câu hỏi chuẩn bị</a></p><p>Đường dẫn này dành riêng cho bạn, vui lòng không chuyển tiếp.</p>' : '')),
    body: 'NOE đã nhận đăng ký ' + title + '. NOE sẽ liên hệ qua Zalo hoặc email để hẹn giờ.' + (review ? '\nBảng câu hỏi chuẩn bị: ' + link : '')
  });
  MailApp.sendEmail({ to: CONFIG.EMAIL_REPLY_TO, name: CONFIG.EMAIL_SENDER_NAME, subject: 'Đăng ký mới · ' + title + ' · ' + name,
    body: [res.sessionId, name, phone, email, 'Vai trò: ' + (d.role || ''), 'Giờ phù hợp: ' + (d.slots || ''), 'Muốn trao đổi: ' + (d.topic || ''), 'Xem tab Sessions trong Sheet.'].join('\n') });
}
/** Bảng câu hỏi chuẩn bị: chỉ mở được bằng mã và khóa riêng trong email */
function prepSession(d) {
  const id = String(d.sessionId || ''), key = String(d.key || '');
  if (!id || key.length < 32) return { success: false, error: 'invalid_link' };
  return withLock(function () {
    const data = rows('Sessions'), S = TABS.Sessions;
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) !== id || String(data[i][S.indexOf('prepKey')]) !== key) continue;
      if (/^(HỦY|HOÀN THÀNH)/i.test(String(data[i][3]))) return { success: false, error: 'closed' };
      if (d.check) return { success: true, done: !!data[i][S.indexOf('prepAt')] };
      const a = Array.isArray(d.answers) ? d.answers : [], q = S.indexOf('q1_vai_tro'), share = d.shareConsent === true;
      const out = [0, 1, 2, 3, 4, 5, 6].map(function (n) { return cell(a[n], 3000); });
      if (!out[2] || !out[6]) return { success: false, error: 'missing' };
      const sh = tab('Sessions');
      sh.getRange(i + 1, q + 1, 1, 9).setValues([out.concat([share ? 'Đồng ý' : 'Không', share ? cell(d.sharedProfile, 20000) : ''])]);
      sh.getRange(i + 1, S.indexOf('prepAt') + 1).setValue(new Date());
      return { success: true };
    }
    return { success: false, error: 'invalid_link' };
  });
}

// ============================================================
// HTTP
// ============================================================
function doPost(e) {
  try {
    startNewRate();
    const b = JSON.parse((e.postData && e.postData.contents) || '{}');
    if (b.transferAmount !== undefined && b.content !== undefined) {
      if (((e.parameter && e.parameter.key) || '') !== CONFIG.SEPAY_API_KEY) return json({ success: false, error: 'Unauthorized' });
      // SePay không tự gọi lại khi máy chủ báo lỗi, nên NOE phải biết ngay để bấm gửi lại trong nhật ký webhook
      try { return json(handleSepay(b)); }
      catch (err) { notifyNoe('GHI NHẬN LỖI', Number(b.transferAmount) || 0, b, 'Giao dịch chưa ghi nhận xong: ' + err + '. Vào SePay, mục nhật ký webhook, bấm gửi lại giao dịch này.'); throw err; }
    }
    switch (b.action) {
      case 'createOrder': return json(createOrder(b.data || {}));
      case 'quote': return json(quote(b.data || {}));
      case 'bookSession': return json(bookSession(b.data || {}));
      case 'prepSession': return json(prepSession(b.data || {}));
      case 'requestCode': return json(requestCode(b.data || {}));
      case 'verifyCode': return json(verifyCode(b.data || {}));
      case 'account': return json(getAccount(b.data || {}));
      case 'spend': return json(spend(b.data || {}));
      case 'aiCheck': return json(aiCheck(b.data || {}));
      case 'gopY': return json(gopY(b.data || {}));
      case 'luuDoc': return json(luuDoc(b.data || {}));
      case 'luuGhi': return json(luuGhi(b.data || {}));
      case 'luuXoa': return json(luuXoa(b.data || {}));
      case 'yeuCauXoa': return json(yeuCauXoa(b.data || {}));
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
