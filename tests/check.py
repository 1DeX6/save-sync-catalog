"""Offline UI and ZIP integration checks using local fixtures. Set CHROMIUM if needed."""
import io,os,tempfile,zipfile,urllib.parse as u
from pathlib import Path
from playwright.sync_api import sync_playwright
docs=Path(__file__).resolve().parents[1]/'docs'
records=['A.m3u','A.m3u','B.chd','C.zip']
def xml():
 return ('<gameList>'+''.join('<game><path>./'+v+'</path><name>'+v+'</name><genre>Action</genre>'+('<hidden>true</hidden>' if v=='B.chd' else '')+'</game>' for v in records)+'</gameList>').encode()
files={'A.m3u':b'\xef\xbb\xbfB.chd\n','B.chd':b'test','C.zip':b'fixture','game.cue':b'FILE "game.bin" BINARY'}
def fake(r):
 url=u.urlsplit(r.request.url)
 def send(**kw):r.fulfill(headers={'Access-Control-Allow-Origin':'*'},**kw)
 if url.hostname=='example.github.io':return r.fulfill(path=docs/url.path.split('/')[-1])
 if url.hostname=='cloud-api.yandex.net':
  if url.path.endswith('/download'):return send(json={'href':'https://data.test'+u.parse_qs(url.query)['path'][0]})
  items=[dict(name=k,type='file',size=len(v)) for k,v in dict(files,**{'gamelist.xml':xml()}).items()]
  return send(json={'_embedded':{'items':items,'total':len(items)}})
 if url.hostname=='data.test':
  return send(body=xml() if url.path.endswith('.xml') else files[url.path[1:]],content_type='application/octet-stream')
 r.abort()
with sync_playwright() as pw,tempfile.TemporaryDirectory() as d:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 for width in [390,820,1500]:
  p=b.new_page(viewport={'width':width,'height':850},locale='ru-RU')
  errors=[]
  p.on('pageerror',lambda e: errors.append(str(e)))
  p.route('**/*',fake);p.set_default_timeout(5000)
  p.add_init_script('delete window.showSaveFilePicker')
  p.goto('https://example.github.io/docs/index.html')
  def click(action):p.click('[data-a="'+action+'"]')
  def fits():assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  fits()
  for i in range(5):p.click('h1')
  p.wait_for_selector('.ss-rider-preview')
  p.locator('.ss-rider-tabs button').last.click()
  p.locator('.ss-rider-control input').first.fill('65')
  assert p.evaluate("JSON.parse(localStorage['saveSync.riderPreferences.v1']).values.dark.tao[0]")==65
  p.keyboard.press('Escape')
  click('theme');click('lang');click('lang')
  p.fill('#url','https://disk.yandex.ru/d/test');p.click('form .primary')
  p.wait_for_selector('.game')
  assert p.locator('.game').count()==2
  fits();click('save');click('list');fits();click('grid')
  p.fill('#q','A.m3u');assert p.locator('.game').count()==1
  click('game:0');click('toggle');click('download')
  with p.expect_download() as grab:click('zip')
  with zipfile.ZipFile(grab.value.path()) as z:
   assert z.testzip() is None and set(z.namelist())=={'gamelist.xml','A.m3u','B.chd'}
   assert z.read('gamelist.xml').count(b'<game>')==1
  click('back');p.wait_for_selector('#url');p.reload()
  records.append('D.zip');files['D.zip']=b'D'
  click('saved:0');p.wait_for_selector('.game em');click('seen')
  assert p.locator('.game em').count()==0
  del files['B.chd']
  click('game:0');click('single');click('files')
  p.wait_for_selector('dialog p:has-text("B.chd")')
  click('close');click('back');p.wait_for_selector('#url')
  click('edit:0');p.fill('#rename','Console');click('rename');p.wait_for_selector('.savedMain:has-text("Console")')
  p.on('dialog',lambda a:a.accept());click('edit:0');click('delete');p.wait_for_selector('.empty')
  assert not errors,errors
  p.close();records.pop();del files['D.zip'];files['B.chd']=b'test'
  print(width,'PASS',flush=True)
 b.close()
