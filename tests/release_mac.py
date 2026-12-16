import tempfile,zipfile,subprocess,os,json,time,sqlite3,sys
from pathlib import Path
from urllib.request import Request,urlopen
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as folder,zipfile.ZipFile(sys.argv[1]) as z:
 assert not z.testzip()
 assert not any('/data/' in n or '.sqlite' in n or '/.env' in n or '/.git/' in n for n in z.namelist())
 for n in ['Tempo/bin/tempo','Tempo/Start Tempo.command']:
  assert z.getinfo(n).external_attr>>16 & 0o111
 z.extractall(folder)
 root=Path(folder)/'Tempo'
 os.chdir(root)
 exe=root/'bin/tempo'
 exe.chmod(0o700)
 env=dict(os.environ,TEMPO_BIND='127.0.0.1:4329',TEMPO_DB=str(root/'data/test.db'),TEMPO_WEB=str(root/'web/dist'))
 for k in ['TELEGRAM_CHAT_ID','TELEGRAM_BOT_TOKEN','TEMPO_TOKEN']:env.pop(k,None)
 def cli(*args):return subprocess.check_output([exe,*args],env=env).decode().strip()
 assert cli('--version')=='Tempo 1.0.0'
 assert json.loads(cli('export'))==[]
 base='http://127.0.0.1:4329'
 def call(path,body=None,mime="application/json"):
  return urlopen(Request(base+'/api/'+path,headers={'X-Tempo':'1','Content-Type':mime},data=body),timeout=4).read()
 server=subprocess.Popen([exe,'serve'],env=env)
 try:
  time.sleep(.6)
  assert server.poll() is None
  media=json.loads(call('media',b'voice-test','audio/webm'))['id']
  journal=json.loads(call('items',json.dumps(dict(kind='journal',title='Test',date='2026-12-16',data=dict(body='Reflection',media=[media]))).encode()))
  with sync_playwright() as w:
   browser=w.chromium.launch(channel='chrome',headless=True)
   p=browser.new_page()
   p.set_default_timeout(4500)
   p.goto(base)
   q=p.get_by_label("Quick task",exact=True)
   q.fill("Package check today at 9am")
   q.press("Enter")
   p.get_by_text("Package check",exact=True).first.wait_for()
   for name in ["Today","Tasks","Inbox"]:
    p.get_by_role("button",name=name,exact=True).first.click()
    p.get_by_label("Filter and sort",exact=True).wait_for()
    assert not p.get_by_text("Schedule",exact=True).count()
   p.keyboard.press("Meta+f")
   p.get_by_label("Search titles").fill("Package check")
   p.get_by_role("option").first.click()
   p.get_by_label("Schedule task",exact=True).click()
   p.get_by_text("Date",exact=True).first.wait_for()
   p.keyboard.press("Escape")
   p.get_by_label("Close editor",exact=True).first.click()
   for name in ["Calendar","Journal","Habits","Focus","Activity","Insights","Settings"]:
    p.get_by_role("button",name=name,exact=True).first.click()
    p.wait_for_function("name=>document.title.startsWith(name)",arg=name)
   p.set_viewport_size(dict(width=390,height=820))
   assert p.evaluate("document.documentElement.scrollWidth<=390")
   browser.close()
  cli("backup","copy.db")
  original=json.loads(cli("export"))
  assert len(original)==2
  env["TEMPO_DB"]=str(root/'copy.db')
  assert json.loads(cli('export'))==original
  with sqlite3.connect("copy.db") as db:
   assert db.execute("pragma integrity_check").fetchone()==("ok",)
   assert db.execute("select content from media where id=?",[media]).fetchone()==(b'voice-test',)
  print("Packaged release passed browser, CLI, backup, restoration and attachment checks")
 finally:
  server.terminate()
  server.wait()
