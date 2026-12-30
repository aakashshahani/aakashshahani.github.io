"""pull.py <what> <threads> <sheet>... : what = shape (the .gltf and .bin of buildings, bridges, ground, water) or tiles:<level> (one level of the scan).
Reads single files out of the zips on the server over a few lasting connections. Can be stopped and run again. Never prints a link."""
import sys,os,re,struct,zlib,time,http.client,threading,urllib.parse,concurrent.futures as c
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); os.environ['SHEETS']='docs/sheets.json'
import rz
own=threading.local()
def part(url,a,b):
    if a<2**31<=b: return part(url,a,2**31-1)+part(url,2**31,b) # the server refuses a piece that lies across two gigabytes
    u=urllib.parse.urlsplit(url)
    for i in range(6):
        try:
            if not getattr(own,'h',None): own.h=http.client.HTTPSConnection(u.netloc,timeout=90)
            own.h.request('GET',u.path+'?'+u.query,headers={'User-Agent':'Mozilla/5.0','Range':f'bytes={a}-{b}'}); r=own.h.getresponse(); d=r.read()
            if r.status==206 and (len(d)==b-a+1 or len(d)==int(r.headers.get('Content-Range','bytes 0-0/0').split('-')[1].split('/')[0])-a+1): return d # the last file of all: the answer ends with the zip
            if r.status==206: pass
        except Exception: pass
        own.h=None; time.sleep(1+3*i)
    raise RuntimeError('no answer')
def fetch(s,kind,e,end):
    _,how,packed,_,at=e
    if not packed: return b''
    url=rz.link(s,kind); d=part(url,at,min(end-1,at+30+len(e[0].encode())+200+packed)); n,x=struct.unpack('<HH',d[26:30]); d=d[30+n+x:30+n+x+packed]
    if len(d)<packed: raise RuntimeError('short')
    return zlib.decompress(d,-15) if how==8 else d
what,n=sys.argv[1],int(sys.argv[2]); kind='gltf' if what=='shape' else 'tiles'; L=what.split(':')[1] if ':' in what else ''
KEEP=('BUILDING/','INFRASTRUCTURE/','INFRASTRUCTURE(TB)/','TERRAIN(TB)/','WATERBODY/')
t=time.time(); got=[0,0]; jobs=[]
for s in sys.argv[3:]:
    try: l=rz.listing(s,kind)
    except Exception as x: print(s,'no list',repr(x)[:60],flush=True); continue
    ends=max(e[4]+e[2]+400 for e in l)+50000
    pick=[e for e in l if e[0].startswith(KEEP) and e[0].endswith(('.gltf','.bin'))] if kind=='gltf' else [e for e in l if re.search(rf'_L{L}[_.]',e[0]) and e[0].endswith('.b3dm')]+[e for e in l if e[0].endswith('tileset.json')]
    for e in pick:
        p=f'raw/{s}.{kind}/'+e[0]
        if os.path.exists(p) and os.path.getsize(p)==e[3]: continue
        q=next((q for q in (f'../{h}/raw/{s}.{kind}/'+e[0] for h in ('hk','hk-east','hk-join')) if os.path.exists(q) and os.path.getsize(q)==e[3]),None)
        if q: os.makedirs(os.path.dirname(p),exist_ok=True); os.link(q,p); continue
        jobs.append((s,e,p,ends))
print(len(jobs),'files',round(sum(j[1][2] for j in jobs)/1e6),'MB',flush=True)
def one(j):
    s,e,p,ends=j
    try: d=fetch(s,kind,e,ends)
    except Exception as x: print('failed',s,e[0],repr(x)[:60],flush=True); return
    os.makedirs(os.path.dirname(p),exist_ok=True); open(p+'.part','wb').write(d); os.replace(p+'.part',p); got[0]+=1; got[1]+=e[2]
    if got[0]%500==0: print(got[0],round(got[1]/1e6),'MB',round(got[1]/1e3/(time.time()-t)),'KB/s',flush=True)
with c.ThreadPoolExecutor(n) as x: list(x.map(one,jobs))
print('DONE',got[0],round(got[1]/1e6),'MB',round(time.time()-t),'s',flush=True)
