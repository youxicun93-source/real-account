"""Recreate the offline asset list and the optional single file copy (Python 3)."""
import base64, hashlib, json, mimetypes, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parents[1]/'v2'
files = {p.relative_to(root).as_posix(): p.read_bytes() for p in sorted(root.rglob('*')) if p.is_file() and p.suffix in {'.html','.css','.js','.png','.webp','.txt','.mp3','.webmanifest'} and p.name!='sw.js'}
version = hashlib.sha256(b''.join(name.encode()+data for name,data in files.items())).hexdigest()[:16]
sw = """'use strict';
const prefix='ra2-offline-'+self.registration.scope+'-';
const cacheName=prefix+'%s';
const shell=%s;
const url=path=>new URL(path,self.registration.scope).href;
const allowed=new Set(shell.map(url));
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(shell.map(p=>new Request(url(p),{cache:'reload'})));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cacheName)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||req.headers.has('Authorization'))return;
 const u=new URL(req.url);
 if(u.origin!==location.origin)return;
 u.search='';u.hash='';
 const file=u.href===url('./')?url('index.html'):u.href;
 if(!allowed.has(file))return;
 event.respondWith((async()=>{
   const hit=await (await caches.open(cacheName)).match(file);
   return hit||fetch(req);
 })());
});
""" % (version, json.dumps(list(files),ensure_ascii=False,indent=1))
(root/'sw.js').write_text(sw)
print(len(files),'offline files',version)

# Optional, all-in-one local copy. Only public resources in the PWA shell can be embedded.
if len(sys.argv) < 2:
    sys.exit(0)
output = pathlib.Path(sys.argv[1])
assert output.suffix == '.html' and root not in output.resolve().parents
def data(name):
    mime = mimetypes.guess_type(name)[0]
    return 'data:'+mime+';base64,'+base64.b64encode(files[name]).decode()
def src(name):
    return files[name].decode()
def bundlejs(match):
    js=src(match[1])
    js=js.replace("fetch('assets/sound/'+name+'.mp3')","fetch(raMedia['assets/sound/'+name+'.mp3'])")
    js=js.replace("url(assets/hero'+s.growth.job+'.png)", "url('+raMedia['assets/hero'+s.growth.job+'.png']+')")
    js=js.replace('url(assets/${who}${id}.png)', "url(${raMedia['assets/'+who+id+'.png']})")
    js=js.replace("url('assets/hero${i}.png')", "url(${raMedia['assets/hero'+i+'.png']})")
    js=js.replace('src="assets/ally${f.art}.webp"', 'src="${raMedia[\'assets/ally\'+f.art+\'.webp\']}"')
    js=js.replace("if('serviceWorker' in navigator&&", "if(false&&")
    assert '</script' not in js
    return '<script>\n'+js+'\n</script>'
jsdata={name:data(name) for name in files if name.startswith(('assets/hero','assets/boss','assets/ally')) or name.endswith('.mp3')}
head='<script>const raMedia='+json.dumps(jsdata)+';window.raCredits='+json.dumps(src('assets/sound/CREDITS.txt'))+';</script>'
page=src('index.html')
page=re.sub(r'<link rel="(?:manifest|apple-touch-icon|icon)"[^>]*>', '', page)
css='\n'.join(src(f) for f in re.findall('<link rel="stylesheet" href="(.*?)">', page))
images={}
def shared_image(match):
    name=match[1]
    images.setdefault(name,'--image'+str(len(images)))
    return 'var('+images[name]+')'
css=re.sub(r'url\([\'"]?(assets/[^\'")]+)[\'"]?\)',shared_image,css)
css=':root{'+''.join(prop+':url('+data(name)+');' for name,prop in images.items())+'}'+css
page=re.sub('<link rel="stylesheet"[^>]*>', '', page)
page=re.sub('<script src="(.*?)"></script>',bundlejs,page)
page=page.replace('</head>',head+'<style>'+css+'</style></head>')
output.write_text(page)
print(output,output.stat().st_size)
