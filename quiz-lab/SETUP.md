# NOE Quiz Lab · Hướng dẫn đưa lên quiz.noe.com.vn

Thời gian: khoảng 30–40 phút. Làm theo đúng thứ tự.

## Bước 1 · Google Sheet + Apps Script (backend)

1. Tạo Google Sheet mới tên **NOE Quiz Lab - Orders**. Copy phần ID trong URL (`/d/<ID>/edit`).
2. Mở Sheet webinar (đơn mua vé webinar), copy ID của Sheet đó.
3. Trong Sheet Quiz Lab: **Extensions → Apps Script**, xóa code mặc định, dán toàn bộ `apps-script/Code.gs`.
4. Sửa phần `CONFIG` ở đầu file:
   - `SHEET_ID`: ID Sheet Quiz Lab
   - `SEPAY_API_KEY`: API key Sepay (có thể dùng lại key của webinar)
   - `AI_SECRET`: một chuỗi ngẫu nhiên dài (ví dụ 40 ký tự), sẽ dán lại ở Vercel
   - `WEBINAR_SHEET_ID`: ID Sheet webinar; `WEBINAR_TAB`: tên tab chứa đơn webinar
5. Ctrl+S. Chọn hàm `setupSheets` → Run → cấp quyền (Advanced → Go to … → Allow).
6. Chọn `testWebinarVoucher` → Run để kiểm tra đọc được Sheet webinar.
7. **Deploy → New deployment → Web app**, Execute as: **Me**, Who has access: **Anyone** → Deploy → copy URL `.../exec`.
8. Biểu tượng đồng hồ (Triggers) → Add Trigger → hàm `onSheetEdit`, From spreadsheet, On edit → Save.

## Bước 2 · Webhook Sepay thứ hai

my.sepay.vn → Webhooks → Thêm webhook:
- URL: `<URL Web app ở bước 1.7>?key=<SEPAY_API_KEY>`
- Kiểu: tiền vào, cùng tài khoản MB Bank đang dùng cho webinar, Content-Type `application/json`.

Webhook webinar cũ giữ nguyên. Mỗi giao dịch sẽ được gửi tới cả hai; mỗi backend chỉ xử lý đơn của mình.

## Bước 3 · Điền `config.js`

Mở `quiz-lab/config.js`, dán URL Web app vào `GAS_URL`, commit lên GitHub.

## Bước 4 · Vercel

1. vercel.com → Add New → Project → chọn repo `noe` → **Root Directory: `quiz-lab`** → Framework: Other → Deploy.
2. Settings → Environment Variables (Production):
   - `ANTHROPIC_API_KEY` = key Anthropic của NOE
   - `NOE_GAS_URL` = URL Web app ở bước 1.7
   - `NOE_AI_SECRET` = chuỗi `AI_SECRET` ở bước 1.4
   Sau đó Deployments → Redeploy.
3. Settings → Domains → thêm `quiz.noe.com.vn`. Tại iNET, thêm bản ghi **CNAME** `quiz` → `cname.vercel-dns.com`.

## Bước 5 · Kiểm tra

1. Mở quiz.noe.com.vn trong cửa sổ ẩn danh, làm Quiz 01 đến cuối → chọn gói 5 credit → chuyển khoản thật.
2. Trong ~30 giây trang báo đã nhận thanh toán, Sheet có dòng PAID, email xác nhận đến hộp thư.
3. Mở kết quả bằng credit, kiểm tra credit giảm 1 trong tab Accounts.
4. Mở trình duyệt khác → Đăng nhập → nhận mã 6 số qua email → credit hiện đúng.
5. Làm một Quiz có phần viết (Quiz 14) → gửi bài → nhận phản hồi AI.

Xác nhận tay (khách chuyển sai nội dung): trong tab Orders, đổi cột `status` của đơn thành `PAID`, hệ thống tự mở quyền và gửi email.
