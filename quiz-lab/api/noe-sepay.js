// NOE Quiz Lab · Nhận thông báo từ SePay rồi chuyển cho Apps Script.
// Apps Script luôn trả 302 nên SePay ghi thất bại dù đơn đã xử lý. Tệp này trả 200 khi NOE đã ghi nhận xong, và 5xx khi chưa.
// Khóa đi kèm đường dẫn (?key=) được chuyển nguyên sang Apps Script để kiểm tra. Không ghi khóa hay nội dung giao dịch vào nhật ký.
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ success: false });
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}, key = String((req.query || {}).key || '');
    if (!key) return res.status(401).json({ success: false });
    if (b.transferAmount === undefined || b.content === undefined) return res.status(400).json({ success: false });
    const r = await fetch(process.env.NOE_GAS_URL + '?key=' + encodeURIComponent(key), {
      method: 'POST', body: JSON.stringify(b), redirect: 'follow', signal: AbortSignal.timeout(50000)
    });
    const j = await r.json();
    if (j && j.success) return res.status(200).json({ success: true });
    return res.status(j && j.error === 'Unauthorized' ? 401 : 502).json({ success: false });
  } catch (e) {
    console.error('noe-sepay', e && e.name);
    return res.status(502).json({ success: false });
  }
};
