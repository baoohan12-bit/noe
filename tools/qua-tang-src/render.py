import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg=b.new_page()
    for n in sys.argv[1:]:
        pg.goto(f'file:///home/claude/gifts/{n}.html'); pg.wait_for_timeout(500)
        pg.evaluate("document.fonts.ready")
        # overflow check
        bad=pg.evaluate("""[...document.querySelectorAll('.page')].map((s,i)=>{const f=s.querySelector('.foot');if(!f)return null;const r=f.getBoundingClientRect();let m=0;s.querySelectorAll('*').forEach(e=>{if(e.closest('.foot'))return;const q=e.getBoundingClientRect();if(q.height)m=Math.max(m,q.bottom)});return m>r.top-2?i+1:null}).filter(x=>x)""")
        print(n,'overflow pages:',bad)
        pg.pdf(path=f'out/{n}.pdf',format='A4',print_background=True,prefer_css_page_size=True)
    b.close()
