"""Combine the prebuilt static site for a local preview."""
from pathlib import Path
root=Path(__file__).parent/'docs'
def read(name):return (root/name).read_text(encoding='utf8')
html=read('index.html').replace('<link rel="icon" href="logo.svg">','').replace('<img src="logo.svg" alt="">',read('logo.svg'))
for css in ('app.css','sky.css'):
 html=html.replace(f'<link rel="stylesheet" href="{css}">','<style>'+read(css)+'</style>')
for js in ('fflate.js','app.js','sky.js'):
 html=html.replace(f'<script src="{js}"></script>','<script>'+read(js).replace('</script>',r'<\/script>')+'</script>')
html=html.replace('h1 img{','h1 svg{')
(root.parent/'SaveSync_Catalog.html').write_text(html,encoding='utf8')
out=root.parent/'SaveSync_Catalog.html'
out.write_text(html+'\n<!--\n'+read('fflate-LICENSE.txt')+'\n'+read('lucide-LICENSE.txt')+'\n-->\n',encoding='utf8')
