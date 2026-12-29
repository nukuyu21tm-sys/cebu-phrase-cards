"""src/finance/를 고친 뒤 실행하면 finance/의 index.html과 sw.js를 다시 만듭니다. 필요: pip install fonttools brotli"""
import base64,hashlib,pathlib,subprocess,tempfile
R=pathlib.Path(__file__).parent;S=R/'src';O=R/'finance'
html=(S/'finance/index.html').read_text()
for tag,name in(('/*%%EXTCSS%%*/','schedule.css'),('/*%%EXT%%*/','schedule.js')):
    f=S/'finance'/name;html=html.replace(tag,f.read_text() if f.exists() else '')
with tempfile.TemporaryDirectory() as t:
    t=pathlib.Path(t);(t/'c.txt').write_text(html)
    subprocess.run(['pyftsubset',S/'fonts/DoHyeon.ttf',f'--text-file={t/"c.txt"}','--flavor=woff2',f'--output-file={t/"s.woff2"}'],check=True)
    html=html.replace('%%DOHYEON%%',base64.b64encode((t/'s.woff2').read_bytes()).decode())
(O/'index.html').write_text(html)
(O/'sw.js').write_text((S/'finance/sw.js').read_text().replace('%%VER%%',hashlib.sha1(html.encode()).hexdigest()[:8]))
