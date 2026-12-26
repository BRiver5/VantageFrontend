"""Рисунки паков для боевых карт (src/scene/battles): поиск, листы-превью и локальная библиотека вместо боевого API.

  python scripts/battles/library.py find  <пак> <что>                 имена файлов: find "Dungeondraft" "bed_|bigbed"
  python scripts/battles/library.py sheet <пак> <что> <куда.png>      картинки с именами и размером в клетках
  python scripts/battles/library.py serve <папка кэша> [порт 5192]    библиотека только для чтения на 127.0.0.1

<пак> и <что> — регулярные выражения. Паки лежат в vantageserver/data/dd-packs и dd-packs-next, в git их нет.
Запускать из venv313 с PYTHONUTF8=1. Базы и сети не трогает. Корень проекта: VANTAGE_ROOT, иначе D:/Programering/Vantage.
"""
import importlib.util, io, json, os, re, sys, threading, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

ROOT = Path(os.environ.get('VANTAGE_ROOT', 'D:/Programering/Vantage'))
SRV = ROOT / 'vantageserver'
sys.path.insert(0, str(SRV))
sys.dont_write_bytecode = True
from scripts.assets.private_packs import *  # noqa: E402,F403  чтение паков — то же, что у импорта


def files(pack='.'):
    return [f for d in (SRV / 'data/dd-packs', ROOT / 'dd-packs-next') for f in dd_files(d) if re.search(pack, f.stem, re.I)]


def found(pack, what):
    for f in files(pack):
        p = read_dd_pack(f)
        yield f, p, [r for r in sorted(p.entries) if re.search(what, r, re.I) and r.endswith(('.png', '.webp', '.jpg'))]


def find(pack, what):
    for f, _, rels in found(pack, what):
        if rels:
            print('##', f.name, len(rels))
            print(' | '.join(re.sub(r'^textures/(objects/)?|\.\w+$', '', r) for r in rels[:300]))


def sheet(pack, what, out):
    from PIL import Image, ImageDraw
    f, p, rels = next(x for x in found(pack, what) if x[2])
    rels, cols, t = rels[:96], 12, 150
    page = Image.new('RGB', (cols * t, -(-len(rels) // cols) * (t + 14)), '#9a9488')
    draw = ImageDraw.Draw(page)
    for k, r in enumerate(rels):
        im = Image.open(io.BytesIO(p.read(r))).convert('RGBA')
        w, h = im.size
        im.thumbnail((t - 6, t - 6))
        x, y = k % cols * t, k // cols * (t + 14)
        page.paste(im, (x + 3, y + 3), im)
        draw.text((x + 2, y + t - 2), f'{Path(r).stem[:16]} {w / 256:.1f}x{h / 256:.1f}', fill='#000')
    page.save(out)
    print(f.name, len(rels), '→', out)


def serve(cache_dir, port='5192'):
    cache = Path(cache_dir)
    cache.mkdir(parents=True, exist_ok=True)
    spec = importlib.util.spec_from_file_location('bio', SRV / 'app/assets/biomes.py')
    bio = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(bio)
    NS=uuid.UUID('12345678-1234-5678-1234-567812345678')
    packs=[];items={};by_pack={}
    raw=[read_dd_pack(f) for f in files()]; ids={}
    for p in raw: ids.setdefault(str(p.meta.get('id')),set()).add(dd_name(p))
    for p in raw:
        s=dd_spec(p,len(ids[str(p.meta.get('id'))])>1); pid=str(uuid.uuid5(NS,s['slug'])); its=[]
        for it in dd_items(p):
            i=str(uuid.uuid5(NS,s['slug']+it.rel)); items[i]=(it,s); its.append(i)
        by_pack[pid]=its; packs.append({'id':pid,'slug':s['slug'],'title':s['title'],'assets_count':len(its),'style':s['style']})
    lock=threading.Lock(); dims={}
    def size_of(it):
        with it.load() as im: return im.size
    def view(i):
        it,s=items[i]
        if i not in dims: dims[i]=size_of(it)
        w0,h0=dims[i]; k=min(1,1024/max(w0,h0)) if it.tileable else min(1,200/it.src_ppc); w,h=max(1,round(w0*k)),max(1,round(h0*k))
        return {'id':i,'kind':it.kind,'title':titles(item_stem(it.rel)),'tags':make_tags(it.rel,it.category),'category':it.category,'style':s['style'],
         'urls':{'original':f'/media/assets/{i}.webp'},'mime':'image/webp','width_px':w,'height_px':h,'footprint':{'w_cells':round(w0/it.src_ppc,3),'h_cells':round(h0/it.src_ppc,3)},
         'anchor':{'x':.5,'y':.5},'rotation_snap':15,'height_ft':0,'climbable':False,'cover':'none','blocks_move':False,'blocks_sight':False,'walkable_top':False,'license':{'id':'PRIVATE_PACK'},
         'data':{**it.data,**scene_data(it,w,h),'source':it.rel,'src_px':[w0,h0],'ppc':round(w*it.src_ppc/w0,1)}}
    def blob(i):
        f=cache/f'{i}.webp'
        if not f.exists():
            b=encode(items[i][0],200,80)[0]; t=f.with_suffix(f'.{threading.get_ident()}'); t.write_bytes(b); t.replace(f)
        return f.read_bytes()
    class H(BaseHTTPRequestHandler):
        protocol_version='HTTP/1.1'
        def log_message(self,*a): pass
        def out(self,b,ct='application/json',code=200):
            self.send_response(code); self.send_header('Content-Type',ct); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
        def js(self,o,code=200): self.out(json.dumps(o,ensure_ascii=False).encode(),code=code)
        def do_GET(self):
            u=urlparse(self.path); p=unquote(u.path); q={k:v[0] for k,v in parse_qs(u.query).items()}
            m=re.fullmatch(r'/media/assets/([0-9a-f-]{36})\.webp',p)
            if m and m[1] in items: return self.out(blob(m[1]),'image/webp')
            if p=='/api/asset-packs': return self.js({'items':packs})
            if p in('/api/assets/biomes',): return self.js({'items':[{'id':x['slug'],'pack_id':x['id'],'title':x['title'],**bio.biome_info(x['title']),'assets_count':x['assets_count']} for x in packs if bio.biome_info(x['title'])]})
            m=re.fullmatch(r'/api/assets/biomes/(.+)',p)
            if m:
                x=next((x for x in packs if x['slug']==m[1]),None)
                if not x: return self.js({'detail':'нет'},404)
                a={}
                for i in by_pack[x['id']]:
                    v=view(i); a[bio.biome_key(v['data']['source'])]={**v,'w':v['width_px'],'h':v['height_px']}
                return self.js({'id':x['slug'],'title':x['title'],**bio.biome_info(x['title']),'ground':bio.default_ground(set(a)),'assets':a})
            m=re.fullmatch(r'/api/assets/([0-9a-f-]{36})',p)
            if m and m[1] in items: return self.js(view(m[1]))
            if p=='/api/assets':
                pool=by_pack.get(q['pack'],[]) if q.get('pack') else list(items)
                t=q.get('q','').lower(); r=[]
                for i in pool:
                    it,s=items[i]
                    if q.get('kind') and it.kind!=q['kind']: continue
                    if q.get('category') and not it.category.startswith(q['category']): continue
                    if q.get('style') and s['style']!=q['style']: continue
                    if t:
                        n=titles(item_stem(it.rel))
                        if t not in ' '.join([n['en'],n['ru'],it.category,*make_tags(it.rel,it.category)]).lower(): continue
                    r.append(i)
                o=int(q.get('offset',0)); l=int(q.get('limit',60))
                return self.js({'total':len(r),'items':[view(i) for i in r[o:o+l]]})
            if p.startswith('/api/'): return self.js({'detail':'только ассеты'},401 if 'auth' in p else 404)
            self.js({},404)
        def do_POST(self): self.js({'detail':'только чтение'},405)
        do_PUT=do_PATCH=do_DELETE=do_POST
    # сайт просит сотню картинок разом, очередь по умолчанию — пять соединений
    ThreadingHTTPServer.request_queue_size = 256
    ThreadingHTTPServer.daemon_threads = True
    print('паков', len(packs), 'ассетов', len(items), flush=True)
    ThreadingHTTPServer(('127.0.0.1', int(port)), H).serve_forever()


if __name__ == '__main__':
    commands = {'find': find, 'sheet': sheet, 'serve': serve}
    if len(sys.argv) < 3 or sys.argv[1] not in commands:
        sys.exit(__doc__)
    commands[sys.argv[1]](*sys.argv[2:])
