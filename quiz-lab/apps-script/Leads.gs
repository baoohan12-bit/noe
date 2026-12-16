// ============================================================
// NOE Quiz Lab · Thu email, nguồn khách và gửi chuỗi email sau Quiz 02
// Dự án Apps Script riêng, không đụng tới backend thanh toán.
// Ghi vào Sheet "NOE Quiz Lab - Orders": tab Leads, OrderNguon, EmailQuizLog. Nội dung email đọc từ tab EmailMau.
// Triển khai: Deploy → New deployment → Web app · Execute as: Me · Who has access: Anyone
// ============================================================
var SHEET_ID = '1ND4rFQg7IQZXv7UZ-ROSim4dESfqnkxpTDzWk9aYGiE';
var UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
var TABS = {
  Leads: ['time', 'email', 'name', 'marketing', 'quiz'].concat(UTM, ['lastSeen', 'token', 'consentAt', 'unsubAt']),
  EmailQuizLog: ['time', 'email', 'code', 'status'],
  OrderNguon: ['time', 'orderId', 'item'].concat(UTM)
};

function tab(name) {
  var ss = SpreadsheetApp.openById(SHEET_ID), sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name); sh.appendRow(TABS[name]); sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, TABS[name].length).setFontWeight('bold').setBackground('#3A281D').setFontColor('#FFF7EE');
  }
  return sh;
}
function clean(v, n) { v = String(v == null ? '' : v).trim().slice(0, n || 120); return /^[=+\-@]/.test(v) ? "'" + v : v; }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function createLead(d) {
  var email = String(d.email || '').trim().toLowerCase();
  if (email.length > 160 || !/^[^@\s=+][^@\s]*@[^@\s]+\.[^@\s]+$/.test(email)) return { success: false, error: 'Email chưa đúng.' };
  var sh = tab('Leads'), T = TABS.Leads, data = sh.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][1]).toLowerCase() !== email) continue;
    // Đã có email này: chỉ cập nhật lần ghé gần nhất và lựa chọn nhận tin nếu khách vừa đồng ý
    sh.getRange(i + 1, T.indexOf('lastSeen') + 1).setValue(new Date());
    if (d.marketing === true) {
      var moi = data[i][T.indexOf('marketing')] !== true || data[i][T.indexOf('unsubAt')];
      sh.getRange(i + 1, T.indexOf('marketing') + 1).setValue(true);
      if (moi) { sh.getRange(i + 1, T.indexOf('consentAt') + 1).setValue(new Date()); sh.getRange(i + 1, T.indexOf('unsubAt') + 1).setValue(''); }
    }
    return { success: true, repeat: true };
  }
  sh.appendRow([new Date(), email, clean(d.name), d.marketing === true, "'" + clean(d.quiz, 4)].concat(UTM.map(function (k) { return clean(d[k]); }), [new Date(), Utilities.getUuid(), d.marketing === true ? new Date() : '', '']));
  return { success: true };
}
function logOrder(d) {
  if (!/^[0-9a-f-]{36}$/.test(String(d.orderId || ''))) return { success: false, error: 'bad order' };
  tab('OrderNguon').appendRow([new Date(), d.orderId, clean(d.item, 20)].concat(UTM.map(function (k) { return clean(d[k]); })));
  return { success: true };
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var b = JSON.parse((e.postData && e.postData.contents) || '{}'), fn = { createLead: createLead, logOrder: logOrder }[b.action];
    if (!fn) return out({ success: false, error: 'unknown action' });
    lock.waitLock(15000);
    return out(fn(b.data || {}));
  } catch (err) { return out({ success: false, error: String(err) }); }
  finally { lock.releaseLock(); }
}
// ---------- Chuỗi email sau Quiz 02 ----------
// Chỉ gửi cho người đã đánh dấu đồng ý (marketing = TRUE) và chưa ngừng nhận.
var TZ = 'Asia/Ho_Chi_Minh', GIO_GUI = 20, GIO_DUNG = 22;   // email 2–5 gửi trong khung 20:00–22:00
var CHUA_LAI = 25;                                          // chừa hạn mức gửi trong ngày cho email xác nhận đơn và mã đăng nhập
var WEB_URL = 'https://script.google.com/macros/s/AKfycbwgpU4BCGt-phq9NgfPgmMeWUr4MjdGN_42_aA08bMgohgajKBokFEvnAEaEIBfZ3z3/exec';   // ghi cố định: getUrl() trả về địa chỉ /dev mà khách không mở được
var WEBINAR_SHEET = '1nHxRhjGGh8lXkZH4v5vcB4DlCaQ6zYVJh45QGkQ2ZKE';   // để bỏ qua người đã mua vé 9–10/12 ở email mời webinar

function ngayVN(d) { return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function soNgay(tu, den) { return Math.round((Date.parse(ngayVN(den)) - Date.parse(ngayVN(tu))) / 864e5) + 1; }   // ngày đồng ý là ngày 1
function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

// Cách viết trong tab EmailMau: mỗi đoạn cách nhau một dòng trống; dòng bắt đầu bằng "- " là gạch đầu dòng; [[Chữ trên nút|link]] là nút; **chữ** là in đậm
function dungEmail(mau, ten, token) {
  var chao = function (t) { return String(t).split('{TÊN}').join(String(ten || '').trim() || 'bạn'); };
  var huy = WEB_URL + '?huy=' + token, inline = function (t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>'); };
  var than = chao(mau.body).trim().split(/\n\s*\n/).map(function (p) {
    var nut = p.match(/^\[\[(.+?)\|(.+?)\]\]$/);
    if (nut) return '<p style="margin:26px 0"><a href="' + esc(nut[2]) + '" style="display:inline-block;background:#b84e24;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:6px;font-family:Arial,sans-serif;font-size:15px;font-weight:bold">' + esc(nut[1]) + '</a></p>';
    if (/^- /.test(p)) return '<ul style="padding-left:22px">' + p.split('\n').map(function (l) { return '<li style="margin:8px 0">' + inline(l.replace(/^- /, '')) + '</li>'; }).join('') + '</ul>';
    return '<p>' + inline(p) + '</p>';
  }).join('');
  return {
    subject: chao(mau.subject),
    html: '<div style="font-family:Georgia,\'Times New Roman\',serif;font-size:16px;line-height:1.65;color:#3a281d;max-width:560px"><div style="display:none;font-size:1px;color:#ffffff;max-height:0;overflow:hidden">' + esc(mau.preview) + '</div>' + than +
      '<hr style="border:none;border-top:1px solid #e7d8cb;margin:24px 0"><p style="font-size:13px;color:#8a7262">Bạn nhận được email này vì đã đồng ý nhận thư từ NOE khi làm Quiz 02. Nếu không muốn tiếp tục nhận thư, bạn có thể chọn <a href="' + huy + '" style="color:#b84e24">Ngừng nhận email</a>.<br><br>NOE · hello.noevn@gmail.com · Zalo 0342 580 741</p></div>',
    text: chao(mau.body).replace(/\[\[(.+?)\|(.+?)\]\]/g, '$1: $2').replace(/\*\*/g, '') + '\n\n---\nNgừng nhận email: ' + huy
  };
}
function docMau() {
  var sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName('EmailMau'), d = sh ? sh.getDataRange().getValues() : [];
  return d.slice(1).filter(function (r) { return r[0]; }).map(function (r) { return { code: String(r[0]), active: r[1] === true || String(r[1]).toUpperCase() === 'TRUE', day: Number(r[2]) || 0, subject: String(r[3]), preview: String(r[4]), body: String(r[5]) }; });
}
function daMuaVe() {
  var d = SpreadsheetApp.openById(WEBINAR_SHEET).getSheetByName('Orders').getDataRange().getValues(), e = d[0].indexOf('email'), st = d[0].indexOf('status'), o = {};
  d.slice(1).forEach(function (r) { if (r[st] === 'PAID') o[String(r[e]).trim().toLowerCase()] = 1; });
  return o;
}
// Chọn email đến lượt. Mỗi người tối đa 1 email trong 20 giờ, gửi đúng thứ tự, không gửi lại email đã gửi.
function chonEmail(mau, lead, log, now, veCu) {
  var gio = Number(Utilities.formatDate(now, TZ, 'H')), trongKhung = gio >= GIO_GUI && gio < GIO_DUNG, gui = {}, loi = {}, cuoi = 0;
  log.forEach(function (l) { if (l[3] === 'sending' || l[3] === 'sent') { gui[l[2]] = 1; cuoi = Math.max(cuoi, new Date(l[0]).getTime()); } else loi[l[2]] = (loi[l[2]] || 0) + 1; });
  var duoc = function (m) { return m.active && !gui[m.code] && (loi[m.code] || 0) < 3 && !/\[NGÀY/.test(m.subject + m.preview + m.body); };
  var chuoi = mau.filter(function (m) { return m.day > 0; }).sort(function (a, b) { return a.day - b.day; }), dau = chuoi[0];
  if (dau && !gui[dau.code]) return duoc(dau) ? dau : null;
  if (!trongKhung || now.getTime() - cuoi < 20 * 36e5) return null;
  var moi = mau.filter(function (m) { return !m.day && duoc(m); })[0];
  if (moi && !veCu()[lead.email]) return moi;
  for (var i = 1; i < chuoi.length; i++) { if (!chuoi[i].active || gui[chuoi[i].code]) continue; return duoc(chuoi[i]) && soNgay(lead.consentAt, now) >= chuoi[i].day ? chuoi[i] : null; }
  return null;
}
// Chạy tự động 30 phút một lần (setup() tạo lịch)
function guiEmailQuiz() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(1000)) return;
  try {
    var now = new Date(), mau = docMau(), T = TABS.Leads, leads = tab('Leads').getDataRange().getValues().slice(1), lg = tab('EmailQuizLog'), logs = {}, ve = null;
    lg.getDataRange().getValues().slice(1).forEach(function (l) { (logs[l[1]] = logs[l[1]] || []).push(l); });
    var veCu = function () { return ve || (ve = daMuaVe()); }, g = function (r, c) { return r[T.indexOf(c)]; };
    for (var i = 0; i < leads.length; i++) {
      var r = leads[i], lead = { email: String(g(r, 'email')).toLowerCase(), name: g(r, 'name'), token: g(r, 'token'), consentAt: g(r, 'consentAt') };
      if (g(r, 'marketing') !== true || g(r, 'unsubAt') || !lead.token || !lead.consentAt) continue;
      var m = chonEmail(mau, lead, logs[lead.email] || [], now, veCu); if (!m) continue;
      if (MailApp.getRemainingDailyQuota() <= CHUA_LAI) return;
      lg.appendRow([new Date(), lead.email, m.code, 'sending']); SpreadsheetApp.flush();
      var dong = lg.getLastRow(), kq = 'sent';
      try { var e = dungEmail(m, lead.name, lead.token); MailApp.sendEmail({ to: lead.email, subject: e.subject, body: e.text, htmlBody: e.html, name: 'NOE', replyTo: 'hello.noevn@gmail.com' }); } catch (err) { kq = 'error: ' + String(err).slice(0, 120); }
      lg.getRange(dong, 4).setValue(kq);
    }
  } finally { lock.releaseLock(); }
}
// Gửi thử cả bộ về hộp thư NOE để xem trước, kể cả email đang tắt
function guiThu() { docMau().forEach(function (m) { var e = dungEmail(m, 'Han', 'thu'); MailApp.sendEmail({ to: 'hello.noevn@gmail.com', subject: '[THỬ ' + m.code + '] ' + e.subject, body: e.text, htmlBody: e.html, name: 'NOE' }); }); }

// Trang ngừng nhận email: khách bấm nút mới ngừng, để bộ quét link của hộp thư không tự hủy thay khách
function ngungNhan(token) {
  var sh = tab('Leads'), T = TABS.Leads, d = sh.getDataRange().getValues();
  if (!/^[0-9a-f-]{36}$/.test(String(token))) return false;
  for (var i = 1; i < d.length; i++) if (d[i][T.indexOf('token')] === token) {
    sh.getRange(i + 1, T.indexOf('marketing') + 1).setValue(false); sh.getRange(i + 1, T.indexOf('unsubAt') + 1).setValue(new Date()); return true;
  }
  return false;
}
function trangHuy(token) {
  token = String(token).replace(/[^0-9a-z-]/g, '').slice(0, 40);
  return HtmlService.createHtmlOutput('<div style="font:17px/1.7 Georgia,serif;color:#3a281d;max-width:480px;margin:12vh auto;padding:0 24px;text-align:center"><h1 style="font-size:28px;font-weight:600">Ngừng nhận email từ NOE</h1><p id="t">Bạn sẽ không nhận thêm thư chia sẻ và lời mời chương trình từ NOE nữa.</p><button id="b" style="background:#b84e24;color:#fff;border:0;border-radius:6px;padding:13px 24px;font:bold 15px Arial;cursor:pointer">Ngừng nhận email</button></div>' +
    '<script>var b=document.getElementById("b"),t=document.getElementById("t");b.onclick=function(){b.disabled=true;google.script.run.withSuccessHandler(function(ok){b.style.display="none";t.textContent=ok?"NOE đã ghi nhận. Cảm ơn bạn đã dành thời gian cùng NOE.":"Liên kết này không còn hiệu lực. Bạn nhắn NOE qua hello.noevn@gmail.com để được hỗ trợ."}).withFailureHandler(function(){b.disabled=false;t.textContent="Chưa ghi nhận được, bạn thử lại giúp NOE nhé."}).ngungNhan("' + token + '")}</script>')
    .setTitle('Ngừng nhận email · NOE').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function doGet(e) {
  if (e && e.parameter && e.parameter.huy) return trangHuy(e.parameter.huy);
  return out({ success: true, message: 'NOE Quiz Lab leads backend running', v: 2 });
}

// Chạy một lần sau khi dán code: cập nhật cột, tạo tab và lịch gửi tự động
function setup() {
  var sh = tab('Leads'); sh.getRange(1, 1, 1, TABS.Leads.length).setValues([TABS.Leads]).setFontWeight('bold').setBackground('#3A281D').setFontColor('#FFF7EE');
  tab('OrderNguon'); tab('EmailQuizLog');
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'guiEmailQuiz') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('guiEmailQuiz').timeBased().everyMinutes(30).create();
  Logger.log('Đã sẵn sàng. Số mẫu email: ' + docMau().length);
}
