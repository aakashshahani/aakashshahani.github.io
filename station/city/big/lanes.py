"""Every road of the map as the traffic needs it: which way it goes, how many lanes, where it stops for the lights.
python lanes.py <squares> <out.json>    in the folder of network.json; <squares> is the folder tiles.py wrote
The way and the level are the Transport Department's (road network, second generation), and so are the junctions with lights. The lanes are not
in it: they are counted from the width of the road surface that belongs to each line. So is where the line lies: it is moved into the middle of
that surface. The stop line is put where the road opens into the junction, less the width of a crossing.
{ nodes: [x, z, lights 0/1 ...], ways: [[from, to, both ways 0/1, lanes one way, level, stop at its end, stop at its start, [x, z, ...]], ...] }
All lengths in tenths of a metre; a stop is how far before that end, or -1. Along a way that goes both ways the points are the middle of the
whole road, and cars keep left of it. level: 0 the street, 1 and 2 a bridge, -1 and -2 a tunnel."""
import sys,json,gzip,glob,os,struct,collections,numpy as np; from scipy.spatial import cKDTree
N=256; S,O=sys.argv[1:3]; STEP=2.
names=[tuple(map(int,os.path.basename(f)[:-3].split('_'))) for f in glob.glob(S+'/*.gz')]; X,Z=[min(n[k] for n in names)*N for k in (0,1)]; W,D=[(max(n[k] for n in names)+1)*N-o for k,o in ((0,X),(1,Z))]
road=np.zeros((D*2,W*2),bool)
for tx,tz in names:
    b=gzip.open(f'{S}/{tx}_{tz}.gz').read(); at=12+N*N*4+(2*N)**2//8; a=np.bitwise_xor.accumulate(np.frombuffer(b,np.uint8,560*70,at).reshape(560,70),0); m=np.unpackbits(a,axis=1,bitorder='little')[24:-24,24:-24]; j,i=(tz*N-Z)*2,(tx*N-X)*2; road[j:j+512,i:i+512]=m
is_road=lambda x,z:(lambda i,j:(i>=0)&(j>=0)&(i<W*2)&(j<D*2)&road[np.clip(j,0,D*2-1),np.clip(i,0,W*2-1)])(np.floor((x-X)*2).astype(int),np.floor((z-Z)*2).astype(int))
def even(p,step=STEP):
    p=np.asarray(p,float); l=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; k=np.r_[True,np.diff(l)>1e-6]; p,l=p[k],l[k]; s=np.linspace(0,l[-1],max(2,int(round(l[-1]/step))+1)); return np.c_[np.interp(s,l,p[:,0]),np.interp(s,l,p[:,1])],l[-1]
net=json.load(open('network.json',encoding='utf-8')); R=[]
for _,name,lev,way,p in net['roads']:
    q=np.array(p,float); inside=(q[:,0]>X)&(q[:,0]<X+W)&(q[:,1]>Z)&(q[:,1]<Z+D)
    if inside.mean()<.5 or len(q)<2: continue
    p,l=even(q)
    if l>1: R.append({'name':name,'lev':int(lev),'both':way=='1','p':p,'long':l})
# what surface belongs to which line
own=[(i,k) for i,r in enumerate(R) if r['lev']>=0 for k in range(len(r['p']))]; P=np.array([R[i]['p'][k] for i,k in own]); own=np.array(own); tree=cKDTree(P)
j,i=np.nonzero(road); dots=np.c_[i/2+X+.25,j/2+Z+.25]; far,who=tree.query(dots,distance_upper_bound=16,workers=3); ok=np.isfinite(far); dots,who=dots[ok],who[ok]
T=np.concatenate([np.gradient(R[i]['p'],axis=0) for i in sorted(set(own[:,0].tolist()))]); T/=np.maximum(np.hypot(*T.T),1e-9)[:,None]; d=dots-P[who]; side=-d[:,0]*T[who,1]+d[:,1]*T[who,0] # to the right of the way it goes
n=np.bincount(who,minlength=len(P)); mean=np.bincount(who,side,len(P))/np.maximum(n,1); wide=n*.25/STEP; at=np.cumsum(np.r_[0,[len(R[i]['p']) for i in sorted(set(own[:,0].tolist()))]]); 
for k,i in enumerate(sorted(set(own[:,0].tolist()))): R[i]['w'],R[i]['m']=wide[at[k]:at[k+1]],mean[at[k]:at[k+1]]
# where lines meet
ends=np.array([e for r in R for e in (r['p'][0],r['p'][-1])]); t=cKDTree(ends); mark=np.full(len(ends),-1); nodes=[]
for i in range(len(ends)):
    if mark[i]<0: near=[q for q in t.query_ball_point(ends[i],1.5) if mark[q]<0]; mark[near]=len(nodes); nodes.append(ends[near].mean(0))
nodes=np.array(nodes); lights=np.array([f[1] for f in net['features'] if f[0]=='2'],float); lit=np.zeros(len(nodes),bool); touch=collections.defaultdict(list)
for i in range(len(R)): R[i]['a'],R[i]['b']=int(mark[2*i]),int(mark[2*i+1]); touch[R[i]['a']].append(i); touch[R[i]['b']].append(i)
if len(lights): lit=(cKDTree(lights).query(nodes)[0]<28)&np.array([len(touch[k])>2 for k in range(len(nodes))])
def middle(r):
    k=len(r['p']); e=min(int(12/STEP),max(0,(k-3)//2)); w=r['w'][e:k-e]; return w[w>2]
for r in R:
    w=middle(r) if 'w' in r else []; r['wide']=float(np.median(w)) if len(w)>=3 else 0.
for _ in range(4): # a short piece is as wide as what it goes on from
    for r in R:
        if not r['wide'] or r['long']<16:
            q=[R[k]['wide'] for e in (r['a'],r['b']) for k in touch[e] if R[k] is not r and R[k]['wide'] and R[k]['name']==r['name'] and R[k]['both']==r['both'] and R[k]['lev']==r['lev'] and R[k]['long']>r['long']]
            if q: r['wide']=float(np.median(q))
def ray(p,t,s): # metres of road to that side
    o=0.
    for d in np.arange(.5,22,.5):
        if not is_road(np.array([p[0]-t[1]*d*s]),np.array([p[1]+t[0]*d*s]))[0]: break
        o=d
    return o
ways=[]; tally=collections.Counter()
for i,r in enumerate(R):
    w=r['wide'] or (7. if r['both'] else 4.); lanes=max(1,round((w-.4)/(2 if r['both'] else 1)/3.2)); p=r['p'].copy(); k=len(p); T=np.gradient(p,axis=0); T/=np.maximum(np.hypot(*T.T),1e-9)[:,None]
    if 'm' in r: # into the middle of its own surface, evened out, and at its ends where the others are
        good=(r['w']>w*.7)&(r['w']<w*1.35); off=np.interp(np.arange(k),np.nonzero(good)[0],r['m'][good]) if good.any() else np.zeros(k); g=np.ones(7)/7; off=np.convolve(np.pad(off,3,'edge'),g,'valid')*np.clip(np.minimum(np.arange(k),np.arange(k)[::-1])*STEP/12,0,1); off=np.clip(off,-6,6); p+=np.c_[-T[:,1],T[:,0]]*off[:,None]
    def stop(end):
        node=r['b'] if end else r['a']
        if not lit[node] or r['lev']!=0 or r['long']<14: return -1
        order=list(range(k-1,-1,-1) if end else range(k)); sides=np.array([[ray(p[s],T[s],e) for e in (-1,1)] for s in order]); usual=np.median(sides[len(order)//4:],axis=0) if len(order)>8 else np.array([w/2,w/2])
        shut=np.nonzero((sides<usual+3).all(1))[0]; q=shut[0]*STEP if len(shut) and shut[0]*STEP<40 else 10. # as far back as both kerbs are where they are all along it
        q+=5.; return round(q*10) if q<r['long']-4 else -1
    keep=[0]; # fewer points: none that lies within 10 cm of the line without it
    def thin(a,b):
        if b-a<2: return
        v=p[b]-p[a]; l=np.hypot(*v) or 1; e=np.abs((p[a+1:b]-p[a])@np.array([-v[1],v[0]])/l); m=int(e.argmax())
        if e[m]>.12: thin(a,a+1+m); keep.append(a+1+m); thin(a+1+m,b)
    thin(0,k-1); keep=sorted(set(keep+[k-1])); ways.append([r['a'],r['b'],int(r['both']),lanes,r['lev'],stop(True),stop(False) if r['both'] else -1,[round(float(v)*10) for v in p[keep].ravel()]]); tally[lanes]+=1; r['lanes']=lanes
o={'nodes':[v for (x,z),l in zip(nodes,lit) for v in (round(float(x)*10),round(float(z)*10),int(l))],'ways':ways}; s=json.dumps(o,separators=(',',':')); open(O,'w').write(s)
print(len(R),'ways',round(sum(r['long'] for r in R)/1000,1),'km',len(nodes),'meetings',int(lit.sum()),'with lights',sum(w[5]>=0 for w in ways)+sum(w[6]>=0 for w in ways),'stop lines','lanes',dict(tally),len(s)//1000,'KB',len(gzip.compress(s.encode(),9))//1000,'KB packed')
if len(sys.argv)>3:
    for r,w in zip(R,ways):
        if sys.argv[3] in r['name']: print(r['name'],'both' if r['both'] else 'one',r['lev'],'wide',round(r['wide'],1),'lanes',w[3],'from',w[7][:2],'to',w[7][-2:],'stops',w[5],w[6])
