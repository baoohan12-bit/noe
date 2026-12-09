#!/usr/bin/env python3
"""Build the three NOE webinar gift PDFs from one shared design system."""
import base64, html, sys
from pathlib import Path

HERE = Path(__file__).parent
LOGO = base64.b64encode((HERE / 'logo.png').read_bytes()).decode()
E = html.escape

CSS = r"""
@font-face{font-family:'Lora';src:url('file:///usr/share/fonts/truetype/google-fonts/Lora-Variable.ttf');font-weight:400 700;font-style:normal}
@font-face{font-family:'Lora';src:url('file:///usr/share/fonts/truetype/google-fonts/Lora-Italic-Variable.ttf');font-weight:400 700;font-style:italic}
@page{size:A4;margin:0}
:root{--ink:#3A281D;--body:#4A372B;--muted:#8A7262;--rust:#B84E24;--clay:#C8743F;--paper:#FDFBF6;--cream:#F5EFE4;--card:#F4EDE2;--line:#E7D8CB;--rule:#D9CBBE;--dark:#3A281D}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#ddd}
body{font-family:'Lora',serif;color:var(--body);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:210mm;height:297mm;position:relative;overflow:hidden;background:var(--paper);padding:24mm 20mm 26mm;display:flex;flex-direction:column;page-break-after:always}
.page:last-child{page-break-after:auto}
.sans{font-family:'Inter',sans-serif}
.eyebrow{font-family:'Inter',sans-serif;font-size:7.6pt;font-weight:600;letter-spacing:.22em;text-transform:uppercase;color:var(--rust)}
h1{font-size:34pt;line-height:1.08;font-weight:600;color:var(--ink);letter-spacing:-.01em}
h2{font-size:20pt;line-height:1.2;font-weight:600;color:var(--ink);margin-top:2.2mm}
h3{font-family:'Inter',sans-serif;font-size:10.5pt;font-weight:600;color:var(--ink);letter-spacing:.01em}
.lead{font-size:11.6pt;line-height:1.6;color:var(--body);margin-top:5mm}
.note{font-size:9.6pt;line-height:1.55;color:var(--muted)}
p{font-size:10.6pt;line-height:1.62}
.sub{font-family:'Inter',sans-serif;font-size:8.6pt;font-weight:600;color:var(--ink);letter-spacing:.03em;margin:7mm 0 3mm}
.foot{position:absolute;left:20mm;right:20mm;bottom:13mm;border-top:.6pt solid var(--line);padding-top:3.2mm;display:flex;justify-content:space-between;font-family:'Inter',sans-serif;font-size:7.4pt;color:var(--muted)}
/* cover */
.cover{background:var(--cream);padding:28mm 22mm 0}
.cover .logo{width:52mm}
.cover .mid{margin-top:auto;margin-bottom:auto}
.cover h1{margin-top:6mm}
.cover .tag{font-size:14pt;color:var(--muted);margin-top:6mm}
.cover .intro{font-size:11.4pt;line-height:1.7;color:var(--muted);margin-top:8mm;max-width:140mm}
.cover .cfoot{border-top:.6pt solid var(--rule);padding:3.5mm 0 12mm;display:flex;justify-content:space-between;font-family:'Inter',sans-serif;font-size:7.8pt;color:var(--muted)}
.cover .band{position:absolute;left:0;right:0;bottom:0;height:8mm;background:var(--rust)}
/* numbered list */
ol.steps{list-style:none;display:flex;flex-direction:column;gap:3.4mm}
ol.steps li{display:flex;gap:3.6mm;align-items:flex-start;font-size:10.6pt;line-height:1.6}
.num{flex:0 0 6mm;height:6mm;border-radius:50%;background:var(--rust);color:#fff;font-family:'Inter',sans-serif;font-size:7.6pt;font-weight:600;display:flex;align-items:center;justify-content:center;margin-top:.5mm}
ol.steps li b{color:var(--ink);font-weight:600}
/* boxes */
.box{background:var(--card);border-radius:3mm;padding:4.6mm 5.4mm}
.box .lbl,.lbl{font-style:normal;font-family:'Inter',sans-serif;font-size:7pt;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin-bottom:1.6mm}
.box p{font-size:10.2pt;line-height:1.58}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:4mm}
.remind p+p{margin-top:2.6mm}
.remind{border-left:2.4pt solid var(--rust)}
/* field cards */
.field{border:.8pt solid var(--line);border-radius:3mm;padding:3mm 5mm .6mm;background:#fff}
.page.form{padding-top:19mm}
.page.form .field .ln{height:6.8mm}
.page.form .fields{gap:2.6mm}
.field .ft{font-family:'Inter',sans-serif;font-size:8.6pt;font-weight:600;color:var(--rust)}
.field .hint{font-size:9.4pt;font-style:italic;color:var(--muted);margin-top:1.2mm;line-height:1.45}
.field .ln{border-bottom:.6pt solid var(--rule);height:7.4mm}
.fields{display:flex;flex-direction:column;gap:3mm;flex:1;min-height:0}
.fields.fill .field{flex:1;display:flex;flex-direction:column}
.fields.fill .field .lines{flex:1;margin:1mm 0 2.4mm;background:repeating-linear-gradient(to top,var(--rule) 0,var(--rule) .6pt,transparent .6pt,transparent 7.4mm);background-position:left bottom}
.fields.fill .field .ln{border:0}
.page.form .fields.fill .field .lines{background-image:repeating-linear-gradient(to top,var(--rule) 0,var(--rule) .6pt,transparent .6pt,transparent 6.8mm);background-position:left bottom}
.tpl{margin-top:8mm}
.msg p{font-size:10.4pt}.mail p{font-size:10.2pt}
.checks{display:flex;gap:5mm;flex-wrap:wrap;margin-top:2mm}
.checks span{display:flex;align-items:center;gap:2mm;font-size:10pt;color:var(--ink)}
.checks i{width:3.6mm;height:3.6mm;border:.8pt solid var(--muted);border-radius:.8mm;display:inline-block}
.headrow{display:flex;gap:6mm;align-items:flex-end;margin:3mm 0 5mm}
.headrow b{font-size:12pt;font-weight:600;color:var(--ink);white-space:nowrap}
.headrow .u{border-bottom:.8pt solid var(--muted);height:6mm}
/* example sheet */
.ex{display:flex;flex-direction:column;gap:2.6mm;margin-top:5mm}
.ex .box{padding:3.4mm 5mm}
.ex .box p{font-size:10.2pt}
/* say it */
.cols{display:grid;grid-template-columns:1fr 1fr;gap:8mm;margin-top:6mm}
.quotes{display:flex;flex-direction:column;gap:2.6mm}
.quotes div{border-left:1.6pt solid var(--rust);padding:.6mm 0 .6mm 4mm;font-size:10.2pt;line-height:1.5;color:var(--ink)}
.ctx{display:grid;grid-template-columns:24mm 1fr;gap:3mm;margin-top:5mm;font-size:10pt;line-height:1.58}
.ctx .k{font-family:'Inter',sans-serif;font-size:7.8pt;font-weight:600;color:var(--rust);padding-top:.8mm}
.quote-ex p{font-size:10.6pt;color:var(--ink);font-style:italic}
/* follow-up */
.tpl{margin-top:6mm}
.tpl:first-of-type{margin-top:5mm}
.tpl h3{font-size:11pt}
.tpl .when{font-size:9.6pt;color:var(--muted);margin-top:1.2mm;line-height:1.5}
.msg{display:grid;grid-template-columns:20mm 1fr;gap:2mm;border-left:2pt solid var(--rust);padding:1mm 0 1mm 4.5mm;margin-top:3.2mm}
.msg .k{font-family:'Inter',sans-serif;font-size:7.4pt;font-weight:600;color:var(--rust);padding-top:1mm;letter-spacing:.04em}
.msg p{font-size:10.2pt;line-height:1.56;color:var(--ink)}
.mail{margin-top:3mm}
.mail p{font-size:10pt;line-height:1.56}
.mail p+p{margin-top:1.6mm}
.toc{display:flex;flex-direction:column;gap:2mm}
.toc div{display:flex;gap:3mm;align-items:center;font-size:10.4pt;color:var(--ink)}
.toc em{font-style:normal;font-family:'Inter',sans-serif;font-size:7pt;font-weight:600;color:var(--rust);background:#F6DFD1;border-radius:3mm;padding:.8mm 2.4mm;min-width:13mm;text-align:center}
.bank{display:grid;grid-template-columns:1fr 1fr;gap:3mm 7mm}
.bank .quotes div{font-size:9.8pt}
/* dark closing page */
.dark{background:var(--dark);color:#F3E7DC}
.dark .eyebrow{color:#E8A17A}
.dark h2{color:#FBF3EC}
.dark p{color:#E9DCD0}
.dark .offer{border:.8pt solid #7A6252;border-radius:3mm;padding:5.5mm 6mm;margin-top:7mm}
.dark .offer b{display:block;font-size:11.4pt;font-weight:600;color:#FBF3EC;margin-bottom:2mm}
.dark .cta{display:inline-block;margin-top:4.5mm;background:var(--rust);color:#fff;font-family:'Inter',sans-serif;font-size:9.4pt;font-weight:600;padding:2.6mm 5mm;border-radius:2mm;text-decoration:none;letter-spacing:.02em}
.dark .contact{font-size:9.8pt;margin-top:7mm}
.dark .legal{font-size:8.4pt;color:#A8968A;margin-top:3mm;line-height:1.55}
.dark .foot{border-color:#5A463A;color:#A8968A}
"""

def page(inner, title, n, cls=''):
    return f'<section class="page {cls}">{inner}<div class="foot"><span>NOE · {E(title)}</span><span>{n}</span></div></section>'

def cover(no, title, tag, intro):
    t = '' if tag is None else f'<p class="tag">{E(tag)}</p>'
    return f'''<section class="page cover"><img class="logo" src="data:image/png;base64,{LOGO}">
<div class="mid"><p class="eyebrow">Quà tặng {no} · Webinar Khám phá trải nghiệm giao tiếp của bạn</p>
<h1>{title}</h1>{t}<p class="intro">{E(intro)}</p></div>
<div class="cfoot"><span>Dành riêng cho người tham dự webinar 9–10/12/2026</span><span>noe.com.vn</span></div><div class="band"></div></section>'''

def head(eyebrow, h2, lead=None):
    l = f'<p class="lead">{E(lead)}</p>' if lead else ''
    return f'<p class="eyebrow">{E(eyebrow)}</p><h2>{E(h2)}</h2>{l}'

def steps(items):
    return '<ol class="steps">' + ''.join(f'<li><span class="num">{i}</span><span>{t}</span></li>' for i, t in enumerate(items, 1)) + '</ol>'

def field(title, hint=None, lines=2, extra=''):
    h = f'<p class="hint">{E(hint)}</p>' if hint else ''
    ln = ''.join('<div class="ln"></div>' for _ in range(lines))
    return f'<div class="field"><p class="ft">{E(title)}</p>{extra}{h}<div class="lines">{ln}</div></div>'

def closing(title, n, para1, para2_quiz):
    return page(f'''{head('Bước tiếp theo', para1[0])}
<p style="margin-top:8mm">{E(para1[1])}</p>
<p style="margin-top:4mm">{E(para2_quiz)}</p>
<div class="offer"><b>Ưu đãi dành riêng cho người tham dự webinar</b>
<p>NOE đã gửi mã ưu đãi gắn với email hoặc số điện thoại bạn dùng khi mua vé. Bạn xem chi tiết trong email từ hello.noevn@gmail.com hoặc trong nhóm Zalo của webinar.</p>
<a class="cta" href="https://quiz.noe.com.vn">quiz.noe.com.vn →</a></div>
<p class="contact">Cần hỗ trợ, bạn nhắn NOE qua Zalo 0342 580 741 hoặc email hello.noevn@gmail.com.</p>
<p class="legal">Ghi chú: Tài liệu thuộc bản quyền của NOE, dành cho người tham dự webinar. Vui lòng không chia sẻ lại khi chưa có sự đồng ý của NOE.</p>''', title, n, 'dark')

QUIZ = 'NOE Quiz Lab được xây dựng để giúp bạn tìm hiểu những câu hỏi ấy. Mỗi Quiz giúp bạn nhìn lại một khía cạnh trong cách giao tiếp ở công việc và các mối quan hệ, từ đó lựa chọn cách thực hành phù hợp hơn với mình.'
TOOLKIT = ('Hiểu rõ hơn cách mình giao tiếp', 'Bộ công cụ này giúp bạn thực hành trong hoàn cảnh đã chọn ở buổi 2. Qua mỗi lần thử, bạn có thể hiểu thêm điều gì khiến mình chần chừ, đâu là thế mạnh của mình và mình muốn cải thiện điều gì tiếp theo.')

# ---------------------------------------------------------------- Planner
def planner():
    T = '5-Minute Speak-up Planner'
    p = [cover('01', '5-Minute Speak-up<br>Planner', '5 phút chuẩn bị trước khi lên tiếng',
               'Trước một cuộc họp, buổi thảo luận hay lần trao đổi với cấp trên, hãy dành 5 phút để xác định điều mình muốn nói, chọn thời điểm và chuẩn bị câu mở lời. Phiếu này giúp bạn thực hành điều đã chọn trong Action Card ở buổi 2.')]
    p.append(page(head('Cách dùng', 'Dành 5 phút để chuẩn bị',
        'Ở buổi 2, bạn đã chọn một tình huống giao tiếp muốn cải thiện và một việc cụ thể để thử. Giờ đây, hãy dùng phiếu này để chuẩn bị cho một cuộc trao đổi sắp tới và thực hiện điều mình đã chọn.') +
        '<div style="margin-top:7mm"></div>' + steps([
        'Chọn một cuộc trao đổi trong tuần này: Một cuộc họp, buổi thảo luận hay cuộc gặp riêng thuộc tình huống bạn muốn cải thiện. Mỗi phiếu dành cho một lần lên tiếng.',
        'Dành khoảng 5 phút để điền phiếu. Bạn chỉ cần viết ngắn gọn, nhất là điều mình muốn nói và câu đầu tiên mình sẽ dùng để bắt đầu.',
        'Mang phiếu theo hoặc đọc lại trước khi bắt đầu. Khi đến lượt mình nói, bạn sẽ dễ nhớ điều đã chuẩn bị hơn.',
        'Trong vòng 24 giờ, hãy ghi lại điều đã diễn ra. Sau vài lần thực hành, bạn có thể nhận ra điều gì giúp mình dễ lên tiếng hơn.']) +
        '<p class="sub" style="margin-top:10mm">Ba điều nên nhớ</p><div class="box remind" style="border-radius:0 3mm 3mm 0;padding-left:6mm">' +
        '<p>Bạn không cần cố nói nhiều hơn. Đôi khi, chỉ một ý kiến rõ ràng, có lý do và được nói đúng lúc cũng đã là một đóng góp có giá trị.</p>'
        '<p>Câu mở lời đã chuẩn bị giúp bạn dễ bắt đầu. Bạn không cần nói y nguyên câu ấy; hãy linh hoạt theo cuộc trao đổi và giữ lại điều chính mình muốn chia sẻ.</p>'
        '<p>Nếu lần này bạn vẫn chưa lên tiếng, hãy thử nhìn lại điều khiến mình chần chừ. Hiểu được điều đó cũng giúp bạn chuẩn bị tốt hơn cho lần sau.</p></div>', T, 2))
    ex = [('1 · Hoàn cảnh', 'Họp tiến độ dự án sáng thứ Hai. Có 6 người tham dự, trong đó có trưởng phòng.'),
          ('2 · Điều chính mình muốn nói', 'Mình muốn đề xuất lùi ngày ra mắt một tuần để kiểm tra lại số liệu thử nghiệm.'),
          ('3 · Lý do mình muốn chia sẻ', 'Tỷ lệ lỗi tuần trước cao gấp đôi tuần trước đó. Nếu ra mắt ngay, đội hỗ trợ khách hàng có thể phải xử lý nhiều vấn đề hơn.'),
          ('4 · Câu mở lời của mình', '“Trước khi chốt ngày ra mắt, em muốn chia sẻ một điểm đáng lưu ý trong số liệu thử nghiệm tuần trước.”'),
          ('5 · Câu hỏi có thể gặp và cách trả lời', '“Lùi một tuần có ảnh hưởng đến kế hoạch truyền thông không?” Có một bài đăng cần dời sang tuần sau, nội dung vẫn giữ nguyên.'),
          ('6 · Thời điểm mình sẽ lên tiếng', 'Khi trưởng phòng hỏi về ngày ra mắt, trước khi cả nhóm đưa ra quyết định.'),
          ('7 · Nhìn lại sau cuộc trao đổi', 'Mình đã nói được điều muốn nói, dù hơi nhanh. Câu mở lời giúp mình dễ bắt đầu. Lần sau, mình sẽ dừng một chút sau khi nêu số liệu.')]
    p.append(page(head('Ví dụ đã điền', 'Trước cuộc họp dự án sáng thứ Hai',
        'Một chuyên viên phân tích dữ liệu muốn đề xuất lùi ngày ra mắt một tính năng. Bạn có thể tham khảo cách điền dưới đây và áp dụng vào tình huống của mình.') +
        '<div class="ex">' + ''.join(f'<div class="box"><p class="lbl">{E(a)}</p><p>{E(b)}</p></div>' for a, b in ex) + '</div>', T, 3))
    chk = '<div class="checks">' + ''.join(f'<span><i></i>{x}</span>' for x in ['Trò chuyện riêng', 'Thảo luận nhóm', 'Cuộc họp', 'Nói trước nhiều người']) + '</div>'
    for n in (4, 5, 6):
        p.append(page('<p class="eyebrow">Phiếu chuẩn bị · Lần lên tiếng số ____</p>'
            '<div class="headrow"><b>Ngày</b><div class="u" style="width:32mm"></div><b>Cuộc trao đổi</b><div class="u" style="flex:1"></div></div>'
            '<div class="fields fill">' +
            field('1 · Hoàn cảnh', 'Mình sẽ trao đổi với ai? Mình có vai trò gì trong cuộc trao đổi này?', 1, chk) +
            field('2 · Điều chính mình muốn nói', 'Gói gọn trong một câu: Mình muốn người nghe hiểu hoặc làm gì?', 2) +
            field('3 · Lý do mình muốn chia sẻ', 'Ghi lại 1–2 lý do, thông tin hoặc trải nghiệm giúp làm rõ ý mình.', 2) +
            field('4 · Câu mở lời của mình', 'Mình sẽ bắt đầu bằng câu nào? Viết theo cách mình thường nói.', 2) +
            field('5 · Câu hỏi có thể gặp và cách trả lời', 'Người nghe có thể hỏi gì? Mình sẽ trả lời ngắn gọn ra sao?', 2) +
            field('6 · Thời điểm mình sẽ lên tiếng', 'Ví dụ: Khi nhóm bàn về vấn đề này, trước khi đưa ra quyết định.', 1) +
            field('7 · Nhìn lại sau cuộc trao đổi', 'Mình đã nói chưa? Điều gì giúp mình hoặc khiến mình chần chừ? Lần sau mình muốn thử gì?', 2) +
            '</div>', T, n, 'form'))
    p.append(closing(T, 7, ('Hiểu thêm về cách mình giao tiếp',
        'Sau vài lần sử dụng phiếu, bạn có thể nhận ra mình dễ lên tiếng hơn trong một số tình huống, nhưng vẫn còn chần chừ ở những tình huống khác. Điều gì khiến bạn cảm thấy như vậy? Bạn đang có những thế mạnh nào và nên bắt đầu rèn luyện từ đâu?'), QUIZ))
    return T, p

# ---------------------------------------------------------------- Say It Your Way
def sayit():
    T = 'Say It Your Way'
    p = [cover('02', 'Say It Your Way', 'Gợi ý diễn đạt cho 4 cách lên tiếng trong công việc',
               'Đôi khi bạn đã biết mình muốn nói gì, chỉ là chưa tìm được cách mở lời. Bộ gợi ý giúp bạn sắp xếp ý và diễn đạt tự nhiên hơn khi đóng góp ý kiến, đặt câu hỏi, trình bày quan điểm hoặc phản biện.')]
    four = [('Đóng góp ý kiến', 'Chia sẻ thêm một góc nhìn, thông tin hoặc kinh nghiệm mà mọi người chưa nhắc tới.'),
            ('Đặt câu hỏi', 'Hỏi để hiểu rõ hơn hoặc giúp cả nhóm cân nhắc thêm một vấn đề.'),
            ('Trình bày quan điểm', 'Nói rõ bạn lựa chọn hướng nào và lý do vì sao.'),
            ('Phản biện', 'Nêu điều bạn còn băn khoăn và cùng tìm cách giải quyết.')]
    p.append(page(head('Trước khi dùng', 'Bạn muốn nói điều gì trong cuộc trò chuyện?',
        'Có lúc bạn chần chừ vì chưa biết nên bắt đầu từ đâu. Hãy thử xác định mình muốn góp thêm ý kiến, hỏi cho rõ, nêu quan điểm hay góp ý về một điều chưa hợp lý. Khi biết mình muốn làm gì, bạn sẽ dễ tìm được cách nói hơn.') +
        '<div class="grid2" style="margin-top:7mm">' + ''.join(f'<div class="box"><p class="lbl" style="color:var(--rust)">{i}/4 · {E(a)}</p><p>{E(b)}</p></div>' for i, (a, b) in enumerate(four, 1)) + '</div>'
        '<p class="sub" style="margin-top:10mm">Cách dùng bộ gợi ý</p>' + steps([
        'Chọn cách nói phù hợp với điều bạn muốn chia sẻ trong cuộc trao đổi sắp tới.',
        'Đọc các bước và ví dụ để hình dung cách nói. Bạn không cần học thuộc từng câu.',
        'Thử viết lại câu mở lời bằng từ ngữ và cách xưng hô bạn vẫn dùng. Bạn có thể viết ở cuối mỗi trang.',
        'Nếu dùng cùng 5-Minute Speak-up Planner, hãy điền câu mở lời này vào mục 4 của phiếu.']), T, 2))
    ways = [
        ('Đóng góp ý kiến', 'Khi bạn có thêm thông tin, kinh nghiệm hoặc một góc nhìn chưa được nhắc đến, hãy thử chia sẻ điều đó. Bạn có thể bắt đầu bằng một ý ngắn, nhất là khi còn ngại lên tiếng.',
         ['Nhắc đến ý vừa được chia sẻ có liên quan đến điều bạn muốn nói.', 'Nêu ý bạn muốn bổ sung.', 'Giải thích ngắn bằng một lý do hoặc ví dụ cụ thể.'],
         ['“Về ý anh vừa chia sẻ, em muốn bổ sung thêm…”', '“Có một điểm mình chưa bàn đến là…”', '“Từ kinh nghiệm ở dự án trước, em nghĩ mình có thể…”', '“Em muốn góp thêm một ý…”'],
         'Cuộc họp lên kế hoạch quý', '“Về phần kênh bán hàng chị Lan vừa trình bày, em có thêm một ý. Quý trước, phần lớn khách quay lại mua hàng qua email nhắc đơn. Em nghĩ mình nên giữ ngân sách cho kênh này.”',
         'Trong thảo luận nhóm, bạn có thể nối tiếp một ý vừa được chia sẻ. Khi họp với cấp trên, hãy nêu điều mình muốn bổ sung trước rồi giải thích lý do.'),
        ('Đặt câu hỏi', 'Khi còn điều chưa hiểu hoặc muốn cả nhóm cân nhắc thêm, bạn có thể đặt câu hỏi. Một câu hỏi rõ ràng cũng là cách đóng góp vào cuộc trao đổi, ngay cả khi bạn chưa có sẵn câu trả lời.',
         ['Nói ngắn gọn vì sao bạn muốn hỏi, nếu cần.', 'Hỏi rõ từng điều một.', 'Cho biết câu trả lời sẽ giúp bạn hoặc nhóm làm gì.'],
         ['“Để em hiểu rõ hơn, mình đang ưu tiên… hay… ạ?”', '“Trước khi chốt, em muốn hỏi thêm về…”', '“Nếu… xảy ra thì mình sẽ xử lý thế nào?”', '“Anh có thể chia sẻ thêm về… không ạ?”'],
         'Thảo luận về quy trình mới', '“Trước khi áp dụng quy trình này, em muốn hỏi thêm một điểm. Nếu khách gửi yêu cầu ngoài giờ làm việc thì ai sẽ tiếp nhận ạ? Em hỏi để bộ phận em sắp xếp ca làm cho phù hợp.”',
         'Khi trao đổi riêng với cấp trên, bạn có thể hỏi để hiểu kỳ vọng trước khi nêu ý kiến. Khi có nhiều người, hãy hỏi ngắn gọn và nói rõ mình muốn hỏi ai.'),
        ('Trình bày quan điểm', 'Khi có nhiều phương án và bạn đã có lựa chọn của mình, hãy chia sẻ rõ bạn nghiêng về hướng nào và vì sao. Người khác có thể hiểu quan điểm của bạn dù chưa đồng ý.',
         ['Nói trước phương án bạn lựa chọn.', 'Nêu một hoặc hai lý do quan trọng nhất.', 'Nêu điều cần cân nhắc và mời mọi người góp ý.'],
         ['“Em nghiêng về phương án… vì…”', '“Theo em, mình nên… vì…”', '“Em nghĩ… Mọi người có góc nhìn nào khác không?”', '“Nếu cần chọn lúc này, em sẽ chọn…”'],
         'Cuộc họp chọn nhà cung cấp', '“Em nghiêng về nhà cung cấp B vì hai lý do: Giao hàng ổn định hơn trong sáu tháng qua và điều khoản đổi trả rõ ràng hơn. Giá cao hơn khoảng 5%, nên em đề xuất mình thương lượng lại trước khi ký.”',
         'Trong cuộc họp, hãy nêu lựa chọn ngay từ đầu để người nghe dễ nắm ý. Khi trình bày trước nhiều người, bạn có thể chuẩn bị lý do quan trọng nhất trước, rồi bổ sung khi được hỏi.'),
        ('Phản biện', 'Khi thấy một rủi ro hoặc một điểm chưa hợp lý, bạn có thể nói ra điều mình băn khoăn. Hãy tập trung vào vấn đề và cùng tìm cách xử lý, thay vì cố chứng minh ai đúng, ai sai.',
         ['Ghi nhận điểm bạn thực sự đồng ý, nếu có.', 'Nêu điều bạn băn khoăn và lý do cụ thể.', 'Đề xuất cách xử lý hoặc một câu hỏi để cùng làm rõ.'],
         ['“Em đồng ý với hướng chung. Em còn băn khoăn về…”', '“Em thấy bước… có thể có rủi ro. Mình kiểm tra thêm… được không?”', '“Nếu giả định… không đúng thì kết quả có thể…”', '“Mình thử… trước khi triển khai rộng được không ạ?”'],
         'Phản hồi một đề xuất của đồng nghiệp', '“Em đồng ý mình cần rút ngắn thời gian xử lý đơn. Em lo nếu bỏ bước kiểm tra cuối, tỉ lệ giao sai có thể tăng như hồi tháng Tám. Mình thử với một nhóm đơn nhỏ trong hai tuần rồi xem số liệu được không ạ?”',
         'Nếu vấn đề nhạy cảm, bạn có thể đặt câu hỏi trong cuộc họp rồi trao đổi riêng để nói rõ hơn. Bộ Follow-up With Clarity có các mẫu để bạn tham khảo.')]
    for i, (h, lead, st, qs, exk, ex, ctx) in enumerate(ways, 1):
        p.append(page(head(f'Cách lên tiếng {i} / 4', h, lead) +
            '<div class="cols"><div><p class="sub" style="margin-top:0">Trình tự sắp xếp ý</p>' + steps(st) + '</div>'
            '<div><p class="sub" style="margin-top:0">Câu mở lời gợi ý</p><div class="quotes">' + ''.join(f'<div>{E(q)}</div>' for q in qs) + '</div></div></div>'
            f'<div class="box quote-ex" style="margin-top:7mm"><p class="lbl">Ví dụ · {E(exk)}</p><p>{E(ex)}</p></div>'
            f'<div class="ctx"><span class="k">Theo hoàn cảnh</span><span>{E(ctx)}</span></div>'
            '<div class="fields fill" style="margin-top:7mm">' + field('Câu của riêng tôi', 'Thử viết một câu bạn có thể nói trong cuộc trao đổi sắp tới.', 3) + '</div>', T, i + 2))
    qs = [('Mình có thường nói như vậy không?', 'Chọn cách xưng hô và từ ngữ phù hợp với người bạn đang nói chuyện.'),
          ('Câu này có giúp mình vào thẳng ý chính không?', 'Bỏ bớt những lời rào đón không cần thiết để người nghe dễ hiểu ý bạn.'),
          ('Mình có thấy thoải mái khi nói câu này trong tình huống sắp tới không?', 'Thử đọc thành tiếng. Nếu thấy chưa tự nhiên, bạn có thể nói ngắn hơn.')]
    p.append(page(head('Biến gợi ý thành giọng của bạn', 'Ba câu hỏi trước khi dùng một câu mở lời',
        'Những câu gợi ý chỉ là để bạn tham khảo. Trước khi sử dụng, hãy tự hỏi ba điều dưới đây và chỉnh lại cho đến khi câu nói trở nên tự nhiên với mình.') +
        '<div class="fields" style="margin-top:6mm;flex:none">' + ''.join(field(a, b, 2) for a, b in qs) + '</div>'
        '<p class="sub" style="margin-top:8mm">Bảng câu mở lời của tôi</p>'
        '<div class="grid2" style="flex:1;grid-auto-rows:1fr">' + ''.join(f'<div class="field" style="display:flex;flex-direction:column"><p class="ft">{x}</p><div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;padding-bottom:1.6mm">' + '<div class="ln"></div>' * 3 + '</div></div>' for x in ['Đóng góp ý kiến', 'Đặt câu hỏi', 'Trình bày quan điểm', 'Phản biện']) + '</div>', T, 7))
    p.append(closing(T, 8, TOOLKIT, QUIZ))
    return T, p

# ---------------------------------------------------------------- Follow-up
TPL = [
 ('Bổ sung và làm rõ', [
  ('Bổ sung một ý chưa kịp nói', 'Khi cuộc họp đã chuyển sang chủ đề khác, hoặc bạn mới nghĩ ra ý muốn góp sau khi họp xong.',
   '“Chị ơi, em có thêm một ý về ngân sách quảng cáo trong cuộc họp sáng nay. Quý trước, phần lớn khách quay lại mua hàng qua email nhắc đơn. Em nghĩ mình nên giữ ngân sách cho kênh này. Em gửi chị số liệu để mình xem trước cuộc họp thứ Sáu ạ.”',
   'Bổ sung ý về ngân sách kênh email sau họp kế hoạch quý', ['Chào chị Lan,', 'Em muốn bổ sung một ý về ngân sách kênh bán hàng sau cuộc họp sáng nay. Quý trước, phần lớn khách quay lại mua hàng qua email nhắc đơn, nên em đề xuất giữ ngân sách cho kênh này thay vì cắt giảm. Em đính kèm số liệu ba tháng gần nhất. Mình có thể trao đổi thêm trong cuộc họp thứ Sáu được không ạ?', 'Em cảm ơn chị.']),
  ('Làm rõ một đề xuất đã nói nhưng chưa trọn vẹn', 'Khi bạn đã chia sẻ ý kiến nhưng chưa nói rõ, hoặc nhận ra người nghe chưa hiểu đúng ý mình.',
   '“Anh ơi, em muốn làm rõ đề xuất lùi ngày ra mắt lúc chiều. Em đề xuất lùi một tuần để kiểm tra lại số liệu thử nghiệm, các hạng mục khác vẫn theo lịch cũ. Em gửi anh hai điểm chính để anh tiện xem ạ.”',
   'Làm rõ đề xuất lùi mốc ra mắt một tuần', ['Chào anh Minh,', 'Em muốn làm rõ đề xuất trong cuộc họp tiến độ chiều nay. Em đề xuất lùi ngày ra mắt một tuần để kiểm tra lại số liệu thử nghiệm; lịch thiết kế và truyền thông vẫn giữ nguyên. Tỉ lệ lỗi tuần trước cao gấp đôi tuần trước đó. Nếu cần, em có thể trình bày thêm trong 10 phút ở cuộc họp ngày mai ạ.']),
  ('Đặt câu hỏi chưa kịp hỏi', 'Khi bạn còn điều chưa rõ nhưng chưa có dịp hỏi trong buổi thảo luận.',
   '“Anh Phong ơi, em còn một câu hỏi về kế hoạch triển khai hôm nay. Mình sẽ thử nghiệm ở cả hai chi nhánh hay bắt đầu từ Hà Nội trước ạ? Em hỏi để sắp xếp nhân sự cho phù hợp.”',
   'Câu hỏi về phạm vi giai đoạn thử nghiệm', ['Chào anh Phong,', 'Cảm ơn anh đã chia sẻ kế hoạch triển khai chiều nay. Em muốn hỏi thêm về phạm vi thử nghiệm: Mình sẽ triển khai đồng thời ở hai chi nhánh hay bắt đầu từ Hà Nội trước ạ? Thông tin này sẽ giúp bộ phận em lên lịch nhân sự tháng tới.', 'Em cảm ơn anh.']),
  ('Điều chỉnh một thông tin mình đã nói', 'Khi bạn phát hiện một số liệu hoặc thông tin mình chia sẻ trong cuộc họp chưa chính xác.',
   '“Mọi người ơi, em xin cập nhật lại một số liệu trong cuộc họp sáng nay. Tỉ lệ khách quay lại quý trước là 32%, không phải 38% như em đã nói. Kết luận chung vẫn giữ nguyên. Mọi người dùng giúp em số liệu đã cập nhật nhé.”',
   'Điều chỉnh số liệu tỉ lệ khách quay lại', ['Chào cả nhóm,', 'Em xin cập nhật số liệu trong cuộc họp sáng nay: Tỉ lệ khách quay lại quý trước là 32%, không phải 38%. Em đã sửa slide trong thư mục chung. Đề xuất tăng ngân sách chăm sóc khách cũ vẫn giữ nguyên vì 32% vẫn cao hơn mức trung bình cả năm.', 'Em cảm ơn mọi người.'])]),
 ('Tiếp nối và chủ động', [
  ('Tiếp tục một cuộc trao đổi bị dừng giữa chừng', 'Khi cuộc trao đổi phải dừng lại trước khi mọi người thống nhất được phương án.',
   '“Chị ơi, hôm nay mình chưa kịp chốt phần phân công dự án mới. Sáng mai mình trao đổi thêm khoảng 15 phút được không ạ? Em sẽ chuẩn bị hai phương án để mình cùng xem.”',
   'Tiếp tục trao đổi về phân công dự án mới', ['Chào chị Hà,', 'Hôm nay mình chưa kịp thống nhất phần phân công dự án mới. Để giữ đúng tiến độ, em đề xuất trao đổi thêm 15 phút vào 9 giờ sáng mai. Em gửi kèm hai phương án phân công để chị xem trước. Nếu khung giờ này chưa tiện, chị cho em biết giờ nào phù hợp hơn ạ.']),
  ('Nhận một phần việc mình chưa kịp đăng ký', 'Khi bạn muốn phụ trách một phần việc được nhắc đến trong cuộc họp nhưng chưa kịp đăng ký.',
   '“Anh ơi, em muốn phụ trách phần khảo sát khách hàng anh nhắc trong cuộc họp. Em từng làm khảo sát tương tự năm ngoái nên có sẵn bộ câu hỏi để điều chỉnh. Nếu anh đồng ý, em gửi kế hoạch sơ bộ trong tuần này ạ.”',
   'Đăng ký phụ trách phần khảo sát khách hàng', ['Chào anh Quân,', 'Trong cuộc họp sáng nay, anh có nhắc đến việc cần người phụ trách khảo sát khách hàng cho sản phẩm mới. Em muốn đảm nhận phần này. Em từng thực hiện khảo sát tương tự năm ngoái và đã có bộ câu hỏi, quy trình tổng hợp để tham khảo. Nếu anh đồng ý, em sẽ gửi kế hoạch sơ bộ và mốc thời gian trước thứ Năm.']),
  ('Xin phản hồi về một đề xuất đã trình bày', 'Khi bạn muốn biết người nghe nghĩ gì về đề xuất của mình và cần cải thiện thêm điều gì.',
   '“Chị ơi, chị thấy đề xuất thử nghiệm gói dịch vụ mới em trình bày hôm thứ Hai thế nào ạ? Em muốn nghe góp ý của chị để chỉnh lại trước khi trình anh Khoa.”',
   'Xin ý kiến về đề xuất thử nghiệm gói dịch vụ mới', ['Chào chị Ngọc,', 'Em muốn xin ý kiến của chị về đề xuất thử nghiệm gói dịch vụ mới em trình bày hôm thứ Hai, nhất là phần chi phí và cách đo kết quả. Em sẽ điều chỉnh những điểm cần thiết trước khi trình anh Khoa tuần sau. Chị có thể trao đổi với em khoảng 10 phút hoặc góp ý qua email đều được ạ.']),
  ('Nhắc nhẹ khi chưa nhận được phản hồi', 'Khi bạn đã gửi đề xuất hoặc câu hỏi nhưng sau vài ngày vẫn chưa nhận được phản hồi.',
   '“Anh ơi, anh đã có dịp xem đề xuất lịch bảo trì em gửi hôm thứ Ba chưa ạ? Nếu tiện, em có thể tóm tắt ba điểm chính trong 5 phút để mình trao đổi nhanh.”',
   'Nhắc lại: Đề xuất lịch bảo trì hệ thống', ['Chào anh Dũng,', 'Em muốn hỏi thêm về đề xuất lịch bảo trì hệ thống em gửi hôm thứ Ba. Lịch cần chốt trước ngày 15 để thông báo cho các phòng ban, nên em mong nhận được ý kiến của anh trong tuần này. Em tóm tắt ba điểm chính bên dưới để anh tiện xem. Nếu cần trao đổi trực tiếp, mình có thể thống nhất một khung giờ phù hợp ạ.'])]),
 ('Góp ý và khác quan điểm', [
  ('Nêu một băn khoăn sau cuộc họp', 'Khi bạn còn băn khoăn về một quyết định và muốn trao đổi riêng sau cuộc họp.',
   '“Chị ơi, em còn băn khoăn về việc bỏ bước kiểm tra cuối trong quy trình giao hàng. Hồi tháng Tám, khi bỏ bước này, tỉ lệ giao sai đã tăng khá rõ. Mình có thể thử với một nhóm đơn nhỏ trước được không ạ?”',
   'Một băn khoăn về việc bỏ bước kiểm tra cuối', ['Chào chị Thảo,', 'Em đồng ý với mục tiêu rút ngắn thời gian xử lý đơn mà nhóm thống nhất hôm nay. Tuy nhiên, em còn băn khoăn về việc bỏ bước kiểm tra cuối vì tỉ lệ giao sai đã tăng khi mình thử bỏ bước này hồi tháng Tám. Em đề xuất thử với một nhóm đơn nhỏ trong hai tuần rồi xem số liệu trước khi áp dụng rộng. Em gửi kèm số liệu tháng Tám để chị tham khảo.']),
  ('Ghi nhận ý của đồng nghiệp và nối thêm ý mình', 'Khi bạn muốn ghi nhận một ý tưởng của đồng nghiệp và chia sẻ thêm cách phát triển ý tưởng đó.',
   '“Hải ơi, mình thấy ý tưởng làm video ngắn hướng dẫn khách hàng của bạn rất thực tế. Mình nghĩ có thể thêm phụ đề cho những khách xem không bật tiếng. Nếu bạn thấy phù hợp, mình hỗ trợ phần kịch bản nhé.”',
   'Góp thêm ý cho đề xuất video hướng dẫn khách hàng', ['Chào Hải,', 'Mình thấy ý tưởng làm video ngắn hướng dẫn khách hàng của bạn trong buổi thảo luận chiều nay rất hữu ích. Mình muốn góp thêm một ý: Làm phụ đề để những khách xem không bật tiếng vẫn theo dõi được. Nếu bạn thấy phù hợp, mình có thể phụ trách kịch bản cho ba video đầu tiên. Mình trao đổi thêm khi bạn có thời gian nhé.'])]),
 ('Với cấp trên và sau khi trình bày', [
  ('Xin trao đổi riêng với cấp trên', 'Khi vấn đề cần trao đổi riêng hoặc bạn cần thêm thời gian để trình bày đầy đủ với cấp trên.',
   '“Anh ơi, em có một vài quan sát về quy trình duyệt hồ sơ mới từ phía bộ phận em, muốn trao đổi riêng với anh. Tuần này anh có khoảng 20 phút nào thuận tiện không ạ?”',
   'Xin 20 phút trao đổi về quy trình duyệt hồ sơ mới', ['Chào anh Tuấn,', 'Sau buổi giới thiệu quy trình duyệt hồ sơ mới, em có một vài quan sát từ thực tế làm việc ở bộ phận em, nhất là thời gian xử lý ở bước thứ ba. Em muốn trao đổi riêng để trình bày rõ hơn. Anh có thể dành khoảng 20 phút trong tuần này không ạ? Em sẽ chuẩn bị một số ví dụ cụ thể.']),
  ('Chốt lại kỳ vọng sau buổi trao đổi riêng', 'Khi bạn muốn xác nhận lại mục tiêu và những việc cần ưu tiên sau buổi trao đổi riêng với cấp trên.',
   '“Chị ơi, em tóm tắt lại buổi trao đổi chiều nay để chắc mình hiểu đúng. Quý tới em ưu tiên hoàn thiện báo cáo khách hàng lớn, còn đào tạo nhân viên mới lùi sang tháng Hai. Nếu có điểm nào chưa đúng, chị góp ý giúp em ạ.”',
   'Tóm tắt ưu tiên công việc quý tới sau buổi trao đổi', ['Chào chị Vân,', 'Cảm ơn chị đã dành thời gian trao đổi chiều nay. Em xin xác nhận lại các ưu tiên: Quý tới em hoàn thiện báo cáo nhóm khách hàng lớn trước ngày 20 hằng tháng; kế hoạch đào tạo nhân viên mới lùi sang tháng Hai. Em sẽ cập nhật tiến độ vào thứ Sáu cuối mỗi tháng. Nếu có điểm nào em hiểu chưa đúng, chị góp ý giúp em ạ.']),
  ('Sau một bài trình bày trước nhiều người', 'Khi bạn muốn gửi tài liệu sau buổi thuyết trình, bổ sung ý hoặc trả lời câu hỏi chưa kịp giải đáp.',
   '“Cảm ơn mọi người đã lắng nghe phần trình bày sáng nay. Em đã gửi slide vào thư mục chung. Về câu hỏi của chị Hương liên quan đến chi phí vận hành, em sẽ bổ sung câu trả lời qua email chiều nay ạ.”',
   'Tài liệu và phần bổ sung sau buổi trình bày kế hoạch', ['Chào mọi người,', 'Cảm ơn mọi người đã tham dự buổi trình bày kế hoạch mở rộng kênh bán hàng sáng nay. Em gửi kèm slide và bảng số liệu chi tiết. Về câu hỏi của chị Hương, chi phí vận hành tăng chủ yếu trong ba tháng đầu do phí thiết lập; từ tháng thứ tư dự kiến ổn định ở mức tương đương hiện tại. Nếu còn câu hỏi, mọi người có thể phản hồi trực tiếp email này.']),
  ('Tóm tắt điều đã thống nhất', 'Khi bạn muốn mọi người cùng hiểu rõ kết luận và phần việc đã thống nhất sau cuộc họp.',
   '“Em tóm tắt lại cuộc họp sáng nay nhé: Mình chọn nhà cung cấp B. Em thương lượng lại giá trước thứ Tư, chị Mai chuẩn bị hợp đồng. Nếu còn thiếu nội dung nào, mọi người bổ sung giúp em nhé.”',
   'Tóm tắt kết luận cuộc họp chọn nhà cung cấp', ['Chào cả nhóm,', 'Em tóm tắt lại kết luận cuộc họp sáng nay để cả nhóm cùng theo dõi. Mình thống nhất chọn nhà cung cấp B. Em phụ trách thương lượng lại giá và báo kết quả trước thứ Tư. Chị Mai chuẩn bị hợp đồng sau khi có giá cuối cùng. Nếu có nội dung nào còn thiếu hoặc chưa đúng, mọi người phản hồi giúp em trong hôm nay nhé.'])])]

def tpl_html(n, t):
    h, when, msg, subj, mail = t
    return (f'<div class="tpl"><h3>{n} · {E(h)}</h3><p class="when">{E(when)}</p>'
            f'<div class="msg"><span class="k">TIN NHẮN</span><p>{E(msg)}</p></div>'
            f'<div class="box mail"><p class="lbl">Email · Tiêu đề: {E(subj)}</p>' + ''.join(f'<p>{E(x)}</p>' for x in mail) + '</div></div>')

def followup():
    T = 'Follow-up With Clarity'
    p = [cover('03', 'Follow-up With Clarity', 'Mẫu tin nhắn và email tiếp nối cuộc trò chuyện',
               'Có những điều bạn chỉ nghĩ ra sau khi cuộc họp đã kết thúc. Bộ mẫu tin nhắn và email này giúp bạn chủ động chia sẻ thêm ý kiến, làm rõ điều mình đã nói hoặc tiếp tục một cuộc trao đổi còn dang dở.')]
    p.append(page(head('Vì sao cần follow-up', 'Bạn vẫn có thể lên tiếng sau cuộc họp',
        'Không phải lúc nào bạn cũng nghĩ ra ngay điều mình muốn nói. Nếu cần thêm thời gian suy nghĩ, một tin nhắn hoặc email sau cuộc họp có thể giúp bạn chia sẻ ý kiến rõ ràng hơn, khi đã sẵn sàng.') +
        '<p class="sub">Cấu trúc 4 phần cho mọi follow-up</p>' + steps([
        '<b>Nhắc lại bối cảnh.</b> Nói ngắn gọn bạn đang muốn trao đổi tiếp về nội dung nào, trong cuộc họp nào.',
        '<b>Nêu điều bạn muốn chia sẻ.</b> Viết ý chính trong một hoặc hai câu.',
        '<b>Giải thích vì sao.</b> Nêu một lý do, ví dụ hoặc thông tin cụ thể.',
        '<b>Đề xuất bước tiếp theo.</b> Chẳng hạn: Xem thêm tài liệu, hẹn trao đổi 15 phút hoặc đưa ý kiến vào cuộc họp tới.']) +
        '<p class="sub" style="margin-top:9mm">Thời điểm và kênh</p><div class="grid2">'
        '<div class="box"><p class="lbl" style="color:var(--rust)">Thời điểm</p><p>Nên gửi trong vòng 24 giờ, khi người nhận vẫn nhớ cuộc trao đổi. Nếu việc gấp, hãy gửi ngay trong ngày.</p></div>'
        '<div class="box"><p class="lbl" style="color:var(--rust)">Tin nhắn hay email</p><p>Tin nhắn phù hợp với ý ngắn, cần phản hồi nhanh. Email phù hợp khi cần gửi dữ liệu, lưu lại hoặc gửi nhiều người.</p></div></div>'
        '<p class="note" style="margin-top:7mm">Các mẫu sử dụng cách xưng hô em/anh/chị. Bạn có thể điều chỉnh từ ngữ và cách xưng hô cho phù hợp với người nhận và môi trường làm việc của mình.</p>', T, 2))
    toc, k = '', 0
    for grp, items in TPL:
        toc += f'<p class="sub" style="margin:6mm 0 2.6mm">{E(grp)}</p><div class="toc">'
        for it in items:
            k += 1
            toc += f'<div><em>Mẫu {k}</em>{E(it[0])}</div>'
        toc += '</div>'
    p.append(page(head('Danh mục', '14 tình huống, mỗi tình huống có tin nhắn và email',
        'Chọn tình huống gần với trải nghiệm của bạn. Tham khảo cả mẫu tin nhắn và email để chọn cách phù hợp với người nhận.') + toc, T, 3))
    flat = [(g, t) for g, its in TPL for t in its]
    n = 4
    for i in range(0, 14, 2):
        g = flat[i][0]
        p.append(page(f'<p class="eyebrow">Mẫu {i+1} và {i+2} · {E(g)}</p>' + tpl_html(i + 1, flat[i][1]) + tpl_html(i + 2, flat[i + 1][1]), T, n))
        n += 1
    ql = lambda xs: '<div class="quotes">' + ''.join(f'<div>{E(x)}</div>' for x in xs) + '</div>'
    p.append(page(head('Ngân hàng câu', 'Câu mở đầu và câu kết để tự ghép',
        'Nếu chưa tìm được mẫu phù hợp, hãy chọn một câu mở đầu, viết điều bạn muốn chia sẻ và thêm một câu kết. Sau đó chỉnh lại theo cách nói của mình.') +
        '<div class="bank" style="margin-top:6mm"><p class="sub" style="margin:0">Mở đầu tin nhắn</p><p class="sub" style="margin:0">Mở đầu email</p>' +
        ql(['“Em có thêm một ý về… trong cuộc họp sáng nay.”', '“Em muốn làm rõ thêm ý em chia sẻ lúc chiều.”', '“Em muốn hỏi thêm về…”', '“Em xin cập nhật lại thông tin về…”', '“Mình chưa kịp chốt phần…, em đề xuất…”', '“Em muốn nhận phụ trách phần…”']) +
        ql(['“Sau cuộc họp… sáng nay, em có thêm một ý về…”', '“Em xin làm rõ đề xuất em nêu trong buổi…”', '“Cảm ơn anh/chị đã dành thời gian trao đổi. Em muốn xác nhận lại…”', '“Anh/chị đã xem đề xuất em gửi hôm… chưa ạ?”', '“Em đồng ý với mục tiêu… Em có một băn khoăn về…”', '“Em gửi kèm tài liệu và phần bổ sung cho câu hỏi về…”']) +
        '</div><p class="sub">Câu kết đề xuất bước tiếp theo</p><div class="bank">' +
        ql(['“Nếu anh/chị thấy phù hợp, mình đưa vào cuộc họp tới được không ạ?”', '“Anh/chị có 10 phút nào trong tuần này để mình trao đổi thêm không ạ?”', '“Nếu em hiểu chưa đúng, anh/chị điều chỉnh giúp em ạ.”']) +
        ql(['“Em sẽ gửi bản chi tiết trước thứ…”', '“Mọi người phản hồi giúp em trong hôm nay nhé.”', '“Mình có thể thống nhất một khung giờ phù hợp để trao đổi thêm ạ.”']) +
        '</div><p class="sub">Trước khi bấm gửi</p>' + steps([
        'Người nhận có hiểu ngay bạn đang muốn nói về việc gì không?', 'Bạn đã nêu rõ ý chính trong một hoặc hai câu chưa?',
        'Người nhận có biết bạn mong muốn bước tiếp theo là gì không?', 'Cách diễn đạt có tự nhiên và phù hợp với người nhận không?']), T, n))
    n += 1
    p.append(page(head('Soạn follow-up của tôi', 'Cuộc trao đổi mình muốn tiếp tục',
        'Sau một cuộc trao đổi thuộc hoàn cảnh đã chọn ở buổi 2, bạn có thể dùng phiếu này cùng phần nhìn lại (mục 7) của 5-Minute Speak-up Planner.') +
        '<div class="fields fill" style="margin-top:6mm">' +
        field('Mình sẽ gửi cho ai, qua kênh nào và khi nào?', None, 1) +
        field('1 · Nhắc lại bối cảnh', 'Mình muốn trao đổi tiếp về việc gì?', 2) +
        field('2 · Điều mình muốn chia sẻ', 'Viết ý chính trong một hoặc hai câu.', 2) +
        field('3 · Vì sao mình muốn chia sẻ điều này?', 'Một lý do, ví dụ hoặc thông tin cụ thể.', 2) +
        field('4 · Bước tiếp theo mình đề xuất', 'Mình muốn người nhận làm gì, vào lúc nào?', 2) +
        field('Sau khi gửi', 'Người nhận phản hồi ra sao? Lần sau mình muốn thử nói điều này ngay trong cuộc trao đổi không?', 2) +
        '</div>', T, n))
    n += 1
    p.append(closing(T, n, TOOLKIT, QUIZ))
    return T, p

def build(name, fn):
    T, pages = fn()
    doc = f'<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>NOE · {E(T)}</title><style>{CSS}</style></head><body>{"".join(pages)}</body></html>'
    (HERE / f'{name}.html').write_text(doc, encoding='utf-8')
    return len(pages)

if __name__ == '__main__':
    for name, fn in [('NOE-5-Minute-Speak-up-Planner', planner), ('NOE-Say-It-Your-Way', sayit), ('NOE-Follow-up-With-Clarity', followup)]:
        print(name, build(name, fn))
