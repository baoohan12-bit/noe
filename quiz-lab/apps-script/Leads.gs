// ============================================================
// NOE Quiz Lab · Thu email và nguồn khách
// Dự án Apps Script riêng, không đụng tới backend thanh toán.
// Ghi vào Sheet "NOE Quiz Lab - Orders": tab Leads và tab OrderNguon.
// Triển khai: Deploy → New deployment → Web app · Execute as: Me · Who has access: Anyone
// ============================================================
var SHEET_ID = '1ND4rFQg7IQZXv7UZ-ROSim4dESfqnkxpTDzWk9aYGiE';
var UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
var TABS = {
  Leads: ['time', 'email', 'name', 'marketing', 'quiz'].concat(UTM, ['lastSeen']),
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
    if (d.marketing === true) sh.getRange(i + 1, T.indexOf('marketing') + 1).setValue(true);
    return { success: true, repeat: true };
  }
  sh.appendRow([new Date(), email, clean(d.name), d.marketing === true, "'" + clean(d.quiz, 4)].concat(UTM.map(function (k) { return clean(d[k]); }), [new Date()]));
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
function doGet() { return out({ success: true, message: 'NOE Quiz Lab leads backend running' }); }

// Chạy một lần sau khi dán code: tạo 2 tab và cấp quyền
function setup() { tab('Leads'); tab('OrderNguon'); Logger.log('Đã sẵn sàng'); }
