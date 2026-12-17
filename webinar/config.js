// ============================================================
// NOE · Cấu hình cổng thanh toán
// ============================================================
window.NOE_PAY = {
  // false = đang đóng đăng ký, trang thanh toán chuyển về /dang-ky. Khi mở đợt mới: đổi thành true và khôi phục
  // index.html, dang-ky.html từ commit c065c41 rồi sửa ngày
  REG_OPEN: false,
  // Link Web app của Apps Script (đã điền sẵn)
  GAS_URL: 'https://script.google.com/macros/s/AKfycbwBfRmvRIbr6ALtu-PM2gRlD1OS0YApLhk_vhPaEGc8hJbs15h87WmVxQi2-UBqzrc/exec',
  // Số VA của Sepay (bắt đầu bằng VQRQ...) — dùng để tạo mã QR
  VA_NUMBER: 'VQRQALHKI2554',
  // Số tài khoản MB Bank chính — hiện cho khách chuyển khoản thủ công
  ACCOUNT_NUMBER: '881122289',
  // Tên chủ tài khoản, viết in hoa không dấu như trên app ngân hàng
  ACCOUNT_HOLDER: 'HO KINH DOANH NOE',

  BANK_CODE: 'MBBank',
  BANK_NAME: 'MB Bank',
  PRICE: 99000,
  ZALO: '0342 580 741',
  ZALO_URL: 'https://zalo.me/0342580741',
  // Trang đặt lịch 1-1 của Google Calendar. Để trống thì NOE tự liên hệ hẹn giờ như cũ
  BOOKING_URL: 'https://calendar.app.google/AA68tDwgjzCjbjXw9',
  // Nhóm Zalo dành cho người đã mua vé webinar 9–10/12
  ZALO_GROUP: 'https://zalo.me/g/yqpqwmptxcjmqfnyyrl1',
  // Meta Pixel "NOE Workshop" (TKQC 2) — ghi nhận lượt xem, đăng ký và mua vé
  PIXEL_ID: '2483114602153995',
  // Web app Apps Script nhận đánh giá webinar (trang /danh-gia) — xem tools/webinar-apps-script/DanhGia.gs
  FEEDBACK_URL: 'https://script.google.com/macros/s/AKfycbzXq0CiWbCbi8LAQXgDlhoX93SDrDZQUCqnEhEtzR3Tdyh2ibJI1N_yHggcfwZWyUMd/exec'
};
