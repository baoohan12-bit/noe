// NOE Quiz Lab · cấu hình công khai (không chứa khóa bí mật)
window.NOE_QL = {
  TAM_DUNG: true, // chế độ nghiệm thu: hiện thông báo tạm dừng nhận đơn. Mở bán: đổi thành false và chạy moBan trong Apps Script
  GAS_URL: 'https://script.google.com/macros/s/AKfycbyp9Xj2JpWn2qOjTzPkPdqCk4AfaWMwrB3TnzMNqPTUm6Xpn1NH0xjwDYUQPGWNqF4z/exec',                         // URL Web app của Apps Script "NOE Quiz Lab Backend"
  VA_NUMBER: 'VQRQALHKI2554',
  ACCOUNT_NUMBER: '881122289',
  ACCOUNT_HOLDER: 'HO KINH DOANH NOE',
  BANK_CODE: 'MBBank',
  BANK_NAME: 'MB Bank',
  ZALO: '0342 580 741',
  ZALO_URL: 'https://zalo.me/0342580741',
  PIXEL_ID: '2483114602153995',            // Meta Pixel dùng chung với trang vé webinar
  // Apps Script "NOE Quiz Lab Leads" (apps-script/Leads.gs). Để trống thì kết quả Quiz 02 mở đầy đủ như cũ.
  LEAD_URL: 'https://script.google.com/macros/s/AKfycbwgpU4BCGt-phq9NgfPgmMeWUr4MjdGN_42_aA08bMgohgajKBokFEvnAEaEIBfZ3z3/exec',
  GATE_FROM: '2026-12-17T07:45:00.000Z'    // 14:45 ngày 17/12 giờ VN; kết quả hoàn thành trước mốc này luôn xem được đầy đủ
};

// Bản xem trước tách khỏi website đang bán. Trên mọi địa chỉ ngoài tên miền chính thức:
//  - có THU.GAS_URL: đơn, tài khoản, email và danh sách đăng ký đều đi vào hệ thống thử
//  - chưa có: không tạo đơn, không đặt lịch, không gửi danh sách đăng ký vào hệ thống đang bán
window.NOE_QL_THU = {
  GAS_URL: 'https://script.google.com/macros/s/AKfycby3E6FfpCkXY1qgaJiqbpvQKdT1WiFymi5qoi-SnVnp90F7gFTKTGQhIMALIECNDLk/exec', // URL Web app của Apps Script "NOE Quiz Lab BẢN THỬ"
  VA_NUMBER: ''       // để trống thì dùng tài khoản hiện có; đơn thử nhận ra nhờ mã NOETHU
};
(function () {
  if (/(^|\.)noe\.com\.vn$/.test(location.hostname)) return;
  var C = window.NOE_QL, T = window.NOE_QL_THU;
  C.THU = true;
  if (T.GAS_URL) { C.GAS_URL = T.GAS_URL; C.LEAD_URL = T.GAS_URL; if (T.VA_NUMBER) C.VA_NUMBER = T.VA_NUMBER; }
  else { C.LEAD_URL = ''; C.KHOA_GHI = true; }
})();
