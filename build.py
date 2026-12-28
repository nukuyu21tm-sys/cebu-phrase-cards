"""src/를 고친 뒤 실행하면 루트의 index.html과 sw.js를 다시 만듭니다. 필요: pip install fonttools brotli"""
import base64,hashlib,json,pathlib,subprocess
R=pathlib.Path(__file__).parent;S=R/'src';O=R
html=(S/'index.html').read_text();data=json.loads((S/'data.json').read_text())
js=json.dumps(data,ensure_ascii=False).replace('</','<\\/').replace('], [','],\n[')
(R/'chars.txt').write_text(html+js)
subprocess.run(['pyftsubset',S/'fonts/DoHyeon.ttf',f'--text-file={R/"chars.txt"}','--flavor=woff2',f'--output-file={R/"s.woff2"}'],check=True)
b=lambda p:base64.b64encode(p.read_bytes()).decode()
html=html.replace('%%DOHYEON%%',b(R/'s.woff2')).replace('%%FIGTREE%%',b(S/'fonts/figtree.woff2')).replace('%%DATA%%',js)
(R/'chars.txt').unlink();(R/'s.woff2').unlink()
(O/'index.html').write_text(html)
(O/'sw.js').write_text((S/'sw.js').read_text().replace('%%VER%%',hashlib.sha1(html.encode()).hexdigest()[:8]))
