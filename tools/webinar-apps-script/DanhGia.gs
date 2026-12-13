// ============================================================
// NOE · Nhận đánh giá webinar (trang /danh-gia)
// Ghi mỗi lượt gửi thành một dòng ở tab "DanhGia" của Sheet webinar.
// Đây là một dự án Apps Script riêng, không đụng tới backend bán vé / tư vấn.
// ============================================================
var SHEET_ID = '1nHxRhjGGh8lXkZH4v5vcB4DlCaQ6zYVJh45QGkQ2ZKE';
var TAB = 'DanhGia';
var COLS = ['time', 'rid', 'overall', 'useful', 'delivery', 'tools', 'best', 'improve', 'consult', 'name', 'contact', 'utm'];

function doPost(e) {
  try {
    var b = JSON.parse(e.postData.contents || '{}');
    if (b.action !== 'createFeedback') return out({ success: false, error: 'unknown action' });
    var d = b.data || {};
    var sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(TAB);
    if (!sh) { sh = SpreadsheetApp.openById(SHEET_ID).insertSheet(TAB); sh.appendRow(COLS); sh.setFrozenRows(1); }
    var row = COLS.map(function (k) {
      if (k === 'time') return new Date();
      var v = String(d[k] == null ? '' : d[k]).slice(0, 2000);
      return /^[=+\-@]/.test(v) ? "'" + v : v; // chặn chèn công thức
    });
    var lock = LockService.getScriptLock(); lock.waitLock(10000);
    try { sh.appendRow(row); } finally { lock.releaseLock(); }
    return out({ success: true, id: d.rid || '' });
  } catch (err) {
    return out({ success: false, error: String(err) });
  }
}

function doGet() { return out({ success: true, message: 'NOE feedback backend running' }); }

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
