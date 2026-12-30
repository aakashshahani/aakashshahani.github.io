"""pick.py <from> <to> <MB for near squares>: the finished map: everything of the far look, and as many near squares as fit, those by the water first"""
import sys,os,json,shutil
from paintall import rank
a,b,most=sys.argv[1],sys.argv[2],float(sys.argv[3])*1e6; os.makedirs(b,exist_ok=True); near=json.load(open(a+'/near.json')); keep=[]; n=0
size=lambda i:os.path.getsize(f'{a}/{i}.hk')+os.path.getsize(f'{a}/{i}.ktx2')
for q in sorted(near,key=lambda q:rank(*[int(v)*250+125 for v in q['id'][1:].split('_')])):
    if n+size(q['id'])>most: break
    n+=size(q['id']); keep.append(q)
json.dump(keep,open(b+'/near.json','w'),separators=(',',':')); json.dump(json.load(open(a+'/far.json')),open(b+'/far.json','w'),separators=(',',':'))
for f in ['high.gz','roof.gz','road.gz','shore.gz','tree.gz','ways.gz','sheets.json','ground.ktx2']+[f'g{s}.ktx2' for s in json.load(open(a+'/sheets.json'))]+[f'{q["id"]}.{e}' for q in keep+json.load(open(a+'/far.json')) for e in ('hk','ktx2')]: shutil.copy(f'{a}/{f}',f'{b}/{f}')
print(len(keep),'near squares',round(n/1e6,1),'MB; in all',round(sum(os.path.getsize(b+'/'+f) for f in os.listdir(b))/1e6,1),'MB')
