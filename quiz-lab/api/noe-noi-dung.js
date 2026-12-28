// NOE Quiz Lab · Gửi nội dung diễn giải theo đúng quyền của tài khoản.
// Chỉ nhận mã các Quiz. Không nhận câu trả lời, điểm hay bài viết của khách.
const KHO = require('./_kho');

function allowed(a, id) {
  const m = KHO.meta[id]; if (!m || !a) return false;
  const own = a.owned || {}, combo = a.combos || {};
  return m[0] === 0 || !!(a.full || (a.profile && KHO.prof.includes(id)) || own[id] || combo[m[1]] || (KHO.from[id] || []).some(o => own[o]));
}
const asm = (t, O) => t.map(p => typeof p === 'string' ? p : p.r.every(i => O.includes(i)) ? asm(p.p, O) : p.x).join('');
/** Bộ phân tích hồ sơ: 'deep' cần quyền cả 19 Quiz, 'core' cần quyền năm Quiz nền tảng. */
function level(a) {
  const all = Object.keys(KHO.q).concat('02').filter(i => KHO.meta[i]), ok = i => allowed(a, i);
  return all.every(ok) ? 'deep' : KHO.prof.every(ok) ? 'core' : '';
}
/** Chỉ ghép những đoạn mà mọi Quiz liên quan đều nằm trong danh sách đã được phép. */
function pack(ids, hs) {
  ids = ids.filter(i => i !== 'hs');
  const O = ids.concat('02'), q = {};
  // Phần nối giữa các lộ trình trong hồ sơ: cần ít nhất một Quiz trả phí ngoài năm Quiz nền tảng
  if (ids.some(i => KHO.meta[i] && KHO.meta[i][0] > 0 && !KHO.prof.includes(i))) O.push('dd');
  ids.forEach(i => { if (KHO.q[i]) q[i] = KHO.q[i]; });
  const code = KHO.code.filter(d => d.w ? O.includes(d.w) : d.r.some(i => O.includes(i)))
    .map(d => d.n + '=' + asm(d.t, O) + ';').join('\n');
  return hs ? { ids: ids.concat('hs'), q, code: code + '\n' + KHO.hs[hs] } : { ids, q, code };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const want = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(String))].filter(i => KHO.q[i] || i === 'mau' || i === 'hs').slice(0, 40);
    // Bản xem trước: chế độ thử và hồ sơ mẫu để NOE duyệt. Không bao giờ mở trên website đang bán.
    const thu = String(req.headers['x-noe-thu'] || '') === '1' && process.env.VERCEL_ENV === 'preview';
    if (thu) return res.status(200).json(pack(want, want.includes('hs') ? 'deep' : ''));
    const token = String(req.headers['x-noe-preview-code'] || '');
    if (!token) return res.status(401).json({ error: 'login' });
    const r = await fetch(process.env.NOE_GAS_URL, { method: 'POST', body: JSON.stringify({ action: 'account', data: { token } }), redirect: 'follow' });
    const j = await r.json();
    if (!j || !j.success || !j.account) return j && j.error === 'invalid_token' ? res.status(401).json({ error: 'login' }) : res.status(502).json({ error: 'fail' });
    return res.status(200).json(pack(want.filter(i => i !== 'mau' && allowed(j.account, i)), want.includes('hs') ? level(j.account) : ''));
  } catch (e) { console.error('noe-noi-dung', e && e.message); return res.status(502).json({ error: 'fail' }); }
};
module.exports.pack = pack; module.exports.allowed = allowed; module.exports.level = level;
