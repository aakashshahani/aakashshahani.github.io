# which sheets touch the wanted box, and what their parts weigh
import json,sys,re,os,concurrent.futures as c
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); os.environ['SHEETS']='docs/sheets.json'
import rz
E0,N0=835700,817300
def corner(s): # south-west corner of a 750 x 600 m sheet, in our metres: x0,z0 is its north-west
    m=re.match(r'11-(NW|NE|SW|SE)-(\d+)([ABCD])',s); q,n,l=m[1],int(m[2])-1,m[3]; E=830000+(7500 if q[1]=='E' else 0)+(n%5)*1500+(750 if l in 'BD' else 0); N=(824000 if q[0]=='N' else 818000)-(n//5)*1200-(600 if l in 'CD' else 0); return E-E0,N0-N
if __name__=='__main__':
    X0,X1,Z0,Z1=map(float,sys.argv[1:5]); S=[s for s in json.load(open('docs/sheets.json')) if (lambda a:a[0]<X1 and a[0]+750>X0 and a[1]<Z1 and a[1]+600>Z0)(corner(s))]
    S.sort(key=lambda s:(corner(s)[1],corner(s)[0]))
    def one(s):
        try: return s,rz.listing(s,'gltf')
        except Exception as e: return s,repr(e)[:80]
    T={}
    with c.ThreadPoolExecutor(4) as x:
        for s,l in x.map(one,S):
            if isinstance(l,str): print(s,l); continue
            d={}
            for e in l:
                g=e[0].endswith(('.gltf','.bin')); k=e[0].split('/')[0]; 
                if g: d[k]=d.get(k,0)+e[2]/1e6; T[k]=T.get(k,0)+e[2]/1e6
            print(s,corner(s),'files',len(l),{k[:9]+k[-4:]:round(v,1) for k,v in d.items()},flush=True)
    print(len(S),{k:round(v) for k,v in T.items()})
