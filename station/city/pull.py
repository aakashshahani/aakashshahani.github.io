# pull.py <kind> <threads> <sheet>... : every file of a sheet, smallest models first; can be stopped and run again
import rz,sys,os,time,concurrent.futures as c
kind,n=sys.argv[1],int(sys.argv[2])
for s in sys.argv[3:]:
    l=[e for e in rz.listing(s,kind) if not e[0].endswith('/')]; pre=['TERRAIN','B355151718701','B3547','WATER','B3574','B3584']
    l.sort(key=lambda e:(0 if 'TERRAIN' in e[0] else 1 if 'B355151718701' in e[0] else 2 if e[0].endswith(('.gltf','.bin')) else 3,e[2])); t=time.time(); got=[0,0]
    def one(e):
        p=f'raw/{s}.{kind}/'+e[0]
        if os.path.exists(p) and os.path.getsize(p)==e[3]: return
        try: d=rz.fetch(s,kind,e)
        except Exception as x: print('failed',e[0],flush=True); return
        os.makedirs(os.path.dirname(p),exist_ok=True); open(p+'.part','wb').write(d); os.replace(p+'.part',p); got[0]+=1; got[1]+=e[2]
        if got[0]%40==0: print(s,got[0],'of',len(l),round(got[1]/1e6),'MB',round(got[1]/1e3/(time.time()-t)),'KB/s',flush=True)
    with c.ThreadPoolExecutor(n) as x: list(x.map(one,l))
    print('DONE',s,got[0],round(got[1]/1e6),'MB',round(time.time()-t),'s',flush=True)
