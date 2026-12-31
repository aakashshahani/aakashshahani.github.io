"""net.py <squares> <ways.gz> [NAME]: every road of the map as cars, people and paint need it. Run in the folder with network.json, buses.gml and stops.xml;
<squares> is the folder tiles.py wrote.
Which way a road goes, what lies on a bridge, where there are lights and where only buses go is the Transport Department's (road network, second generation;
bus stops: public transport routes). Not in it, and worked out here from the road surface in the squares: how wide a road is, where its middle lies, and
where it opens into the junction, which is where people cross and what cars stop before. What a file holds is told in src/station/city/big/plan.ts.
network.json is made from the Department's CENTERLINE and TRAFFIC_FEATURES: { roads: [[number, name, level, TRAVEL_DIRECTION, [[x, z], ...]], ...], features: [[type, [x, z]], ...] }
in metres of this map (x = east - 835700, z = 817300 - north); buses.gml is its BUS_ONLY_LANE, stops.xml its list of bus stops."""
import sys,json,gzip,glob,os,re,struct,collections,numpy as np; from scipy.spatial import cKDTree; from scipy import ndimage as nd
N=256; X0,Z0,W,D=-3500,-3100,7000,6100; STEP=.5; S,O=sys.argv[1:3]
names=[tuple(map(int,os.path.basename(f)[:-3].split('_'))) for f in glob.glob(S+'/*.gz')]
road=np.zeros((D*2,W*2),bool); shut=np.ones((D*2,W*2),bool); low=np.full((D,W),200,np.uint16); deck=np.zeros((D,W),np.uint16)
def put(a,b,tx,tz,k):
    j,i=(tz*N-Z0)*k,(tx*N-X0)*k; j0,i0=max(0,-j),max(0,-i); h,w=min(b.shape[0]-j0,a.shape[0]-j-j0),min(b.shape[1]-i0,a.shape[1]-i-i0)
    if h>0 and w>0: a[j+j0:j+j0+h,i+i0:i+i0+w]=b[j0:j0+h,i0:i0+w]
import numba as nb
@nb.njit(cache=True)
def back(r,n):
    o=np.zeros((n,n),np.int64)
    for z in range(n):
        for x in range(n):
            l=o[z,x-1] if x else 0; u=o[z-1,x] if z else 0; c=o[z-1,x-1] if x and z else 0; hi=max(l,u); lo=min(l,u); o[z,x]=(r[z,x]+(lo if c>=hi else hi if c<=lo else l+u-c))&65535
    return o
def deep(b,at):
    v=np.frombuffer(b,np.uint8,N*N,at).astype(np.int64)|(np.frombuffer(b,np.uint8,N*N,at+N*N).astype(np.int64)<<8); return back(np.where(v&1,-((v+1)>>1),v>>1).reshape(N,N),N).astype(np.uint16)
for tx,tz in names:
    b=gzip.open(f'{S}/{tx}_{tz}.gz').read(); at=12+N*N*4+(2*N)**2//8; a=np.bitwise_xor.accumulate(np.frombuffer(b,np.uint8,560*70,at).reshape(560,70),0); put(road,np.unpackbits(a,axis=1,bitorder='little')[24:-24,24:-24]>0,tx,tz,2); put(low,deep(b,12),tx,tz,1)
    a=np.bitwise_xor.accumulate(np.frombuffer(b,np.uint8,(2*N)**2//8,12+N*N*4).reshape(2*N,N//4),0); put(shut,np.unpackbits(a,axis=1,bitorder='little')>0,tx,tz,2)
    if b[8]&1: put(deck,deep(b,at+39200*2+128*128*3),tx,tz,1)
def even(p,step=STEP):
    p=np.asarray(p,float); l=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; k=np.r_[True,np.diff(l)>1e-6]; p,l=p[k],l[k]; s=np.linspace(0,l[-1],max(2,int(round(l[-1]/step))+1)); return np.c_[np.interp(s,l,p[:,0]),np.interp(s,l,p[:,1])],l[-1]
def along(p): t=np.gradient(p,axis=0); return t/np.maximum(np.hypot(*t.T),1e-9)[:,None]
net=json.load(open('network.json',encoding='utf-8')); buses={int(v) for v in re.findall(r'ROAD_ROUTE_ID">\s*<gen:value>(\d+)',open('buses.gml',encoding='utf-8').read())}; R=[]
for num,name,lev,way,p in net['roads']:
    if len(p)<2 or int(lev)<0: continue
    q,l=even(p); inside=(q[:,0]>X0+4)&(q[:,0]<X0+W-4)&(q[:,1]>Z0+4)&(q[:,1]<Z0+D-4)
    if inside.sum()<4: continue
    f=np.flatnonzero(inside); q=q[f[0]:f[-1]+1]; R.append({'name':name,'lev':int(lev),'both':int(way)==1,'p':q,'long':len(q)*STEP,'bus':num in buses})
# a road that is called the street but lies on top of a building (the forecourt of a station) is a bridge; one that lies inside of one is left out
def cut(r):
    if r['lev']: return True
    p=r['p']; j,i=((p[:,1]-Z0)*2).astype(int).clip(0,D*2-1),((p[:,0]-X0)*2).astype(int).clip(0,W*2-1); up=shut[j,i]&(deck[j>>1,i>>1]>0)
    if up.mean()>.5: r['lev']=1; return True
    t=along(p); u=np.arange(-3,3.1,.5); q=((p[:,1,None]+t[:,0,None]*u-Z0)*2).astype(int).clip(0,D*2-1),((p[:,0,None]-t[:,1,None]*u-X0)*2).astype(int).clip(0,W*2-1); no=(shut[q]&(deck[q[0]>>1,q[1]>>1]==0)).all(1)
    return no.mean()<.6 or no.sum()*STEP<25 or 'HARBOUR' in r['name'] # but the ways down to the tunnels
n=len(R); R=[r for r in R if cut(r)]; print(n-len(R),'inside of buildings or past the edge of the model')
print(len(R),'lines',round(sum(r['long'] for r in R)/1000),'km, both ways',sum(r['both'] for r in R))
# which surface belongs to which line, and how far to its right the middle of that lies
own=np.array([(i,k) for i,r in enumerate(R) for k in range(0,len(r['p']),4)]); P=np.array([R[i]['p'][k] for i,k in own]); T=np.concatenate([along(r['p'])[::4] for r in R]); tree=cKDTree(P); lev=np.array([r['lev'] for r in R])
whose=np.full(road.shape,-1,np.int16); n=np.zeros(len(P)); s=np.zeros(len(P))
for j0 in range(0,D*2,256):
    j,i=np.nonzero(road[j0:j0+256]); 
    if not len(j): continue
    dots=np.c_[i/2+X0+.25,(j+j0)/2+Z0+.25]; far,w=tree.query(dots,distance_upper_bound=16,workers=3); ok=np.isfinite(far); j,i,w,dots=j[ok],i[ok],w[ok],dots[ok]; whose[j+j0,i]=own[w,0]; d=dots-P[w]; n+=np.bincount(w,minlength=len(P)); s+=np.bincount(w,-d[:,0]*T[w,1]+d[:,1]*T[w,0],len(P))
at=0; good=lambda r:r['w'][min(6,len(r['w'])//3):max(1,len(r['w'])-min(6,len(r['w'])//3))]
for r in R: k=len(r['p'][::4]); r['w'],r['m']=n[at:at+k]*.25/2,s[at:at+k]/np.maximum(n[at:at+k],1); at+=k; w=good(r); w=w[w>2]; r['wide']=float(np.median(w)) if len(w)>=3 else 0.
# where lines meet: ends within a metre and a half, and then whole junctions, the pieces of road inside which are nobody's
ends=np.array([e for r in R for e in (r['p'][0],r['p'][-1])]); up=np.repeat(lev,2); t=cKDTree(ends); par=np.arange(len(ends))
def find(a):
    while par[a]!=a: par[a]=par[par[a]]; a=par[a]
    return a
for a,b in t.query_pairs(1.5): par[find(a)]=find(b)
members=collections.defaultdict(list); [members[find(a)].append(a) for a in range(len(ends))]
deg=lambda c:len(members[c])
for r,i in sorted(((r,i) for i,r in enumerate(R) if r['long']<16),key=lambda q:q[0]['long']):
    a,b=find(2*i),find(2*i+1)
    if a==b or r['lev']!=0 or max(deg(a),deg(b))<3: continue
    m=members[a]+members[b]
    if np.hypot(*np.ptp(ends[m],axis=0))<24: par[a]=b; members[b]=m; del members[a]
for i,r in enumerate(R): r['a'],r['b']=find(2*i),find(2*i+1)
R=[r for r in R if not (r['a']==r['b'] and r['long']<40)]
def touching():
    o=collections.defaultdict(list)
    for i,r in enumerate(R):
        if r: o[r['a']].append(i); o[r['b']].append(i)
    return o
for _ in range(4): # a short piece is as wide as what it goes on from
    touch=touching()
    for r in R:
        if not r['wide'] or r['long']<16:
            q=[R[k]['wide'] for e in (r['a'],r['b']) for k in touch[e] if R[k] is not r and R[k]['wide'] and R[k]['name']==r['name'] and R[k]['both']==r['both'] and R[k]['lev']==r['lev'] and R[k]['long']>r['long']]
            if q: r['wide']=float(np.median(q))
for r in R: r['wide']=r['wide'] or (7. if r['both'] else 4.)
touch=touching()
for r in R: # into the middle of its own surface, evened out
    p=r['p']; k=len(p); w=r['wide']; g=(r['w']>w*.7)&(r['w']<w*1.35)
    if g.any(): f=np.interp(np.arange(k),np.flatnonzero(g)*4,r['m'][g]); f=nd.uniform_filter1d(np.clip(f,-6,6),21,mode='nearest'); e=np.arange(k)*STEP/12; one=lambda c:len(touch[c])==2; f*=np.clip(np.minimum(e if one(r['a']) else 1,e[::-1] if one(r['b']) else 1),0,1); t=along(p); p=p+np.c_[-t[:,1],t[:,0]]*f[:,None]
    r['p']=p
# lights that are on the Lands Department's pictures and not in the list: up the wide road from the harbour
SEEN=[[91.5,-207.8],[68.8,-542.9],[65.9,-640.3],[57.2,-651.6]]
signs=np.array([f[1] for f in net['features'] if f[0]=='2']+SEEN,float); near=cKDTree(signs)
light=lambda c:bool((near.query(ends[members[c]])[0]<14).any())
# a line that only changes its number goes on as one
again=True
while again:
    again=False; touch=touching()
    for c,l in touch.items():
        if len(l)!=2 or l[0]==l[1] or light(c): continue
        a,b=R[l[0]],R[l[1]]
        if a is None or b is None or a['both']!=b['both'] or a['bus']!=b['bus'] or (a['lev']>0)!=(b['lev']>0) or abs(a['wide']-b['wide'])>1.7 or a['long']+b['long']>450: continue
        if not a['both'] and not ((a['b']==c)!=(b['b']==c)): continue
        if a['b']!=c:
            if a['both']: a['p']=a['p'][::-1]; a['a'],a['b']=a['b'],a['a']
            else: a,b,l=b,a,l[::-1]
        if b['a']!=c: b['p']=b['p'][::-1]; b['a'],b['b']=b['b'],b['a']
        if a['a']==b['b']: continue
        q=even(np.r_[a['p'],b['p']])[0]; a.update(p=q,b=b['b'],wide=(a['wide']*a['long']+b['wide']*b['long'])/(a['long']+b['long']),long=len(q)*STEP); R[l[1]]=None; again=True; touch[a['b']]=[l[0] if k==l[1] else k for k in touch[a['b']]]
    R=[r for r in R if r]
def ease(p,half):
    # no bend so tight that a car on the outer lane would have to jump round it
    for _ in range(14):
        n=len(p); g=lambda v,m:nd.gaussian_filter1d(np.concatenate([2*v[:1]-v[m:0:-1],v,2*v[-1:]-v[-2:-m-2:-1]]),m/4,axis=0)[m:-m]
        if n<40: return p
        t=along(g(p,8)); turn=np.abs(np.arctan2(t[1:-1,0]*t[2:,1]-t[1:-1,1]*t[2:,0],(t[1:-1]*t[2:]).sum(1)))/STEP; bad=np.r_[0,turn,0]*half>.6
        if not bad.any(): return p
        m=nd.gaussian_filter1d(nd.binary_dilation(bad,iterations=12).astype(float),4)[:,None]; q=g(p,24); q[0],q[-1]=p[0],p[-1]; p=even(p*(1-m)+q*m)[0]
    return p
for r in R: r['p']=ease(r['p'],r['wide']/2)
touch=touching(); nodes=sorted(touch); C={c:ends[members[c]].mean(0) for c in nodes}; lit={c for c in nodes if light(c)}
# how far from the middle of a junction a road begins: from there on both its kerbs run as they do further along
heads=[along(r['p']) for r in R]
grid=lambda q:(((q[1]-Z0)*2).astype(int).clip(0,D*2-1),((q[0]-X0)*2).astype(int).clip(0,W*2-1)); Tw=np.stack([np.bincount(own[:,0],T[:,k],len(lev)) for k in (0,1)],1)
Tw/=np.maximum(np.hypot(*Tw.T),1e-9)[:,None]; U=np.arange(.25,24,.5)
def open_(r,t,end):
    c=C[r['b'] if end else r['a']]; p,t=(r['p'][::-1],t[::-1]) if end else (r['p'],t); m=min(len(p),int(46/STEP)); p,t=p[:m],t[:m]; far=np.hypot(*(p-c).T); w=[]
    for e in (-1,1):
        q=grid((p[:,0,None]-t[:,1,None]*U*e,p[:,1,None]+t[:,0,None]*U*e)); on=road[q]; o=whose[q]; other=(o>=0)&(np.abs(Tw[o][...,0]*t[:,0,None]+Tw[o][...,1]*t[:,1,None])>.9)&(U>r['wide']*.5+.6); on&=~other; w.append(np.where(on.all(1),24,np.argmin(on,axis=1)*.5))
    w=np.array(w); calm=np.stack([np.lib.stride_tricks.sliding_window_view(np.pad(v,(0,24),mode='edge'),24).min(1)[:m] for v in w]); fine=(w<=calm+.9).all(0)&(w.sum(0)<r['wide']*1.7+2)&(w.sum(0)>1); fine=np.lib.stride_tricks.sliding_window_view(np.pad(fine,(0,5),mode='edge'),6).all(1)[:m]
    k=np.flatnonzero(fine&(far>1)); return float(k[0]*STEP) if len(k) else min(12.,r['long']*.4)
for r,t in zip(R,heads): r['open']=[open_(r,t,e) if r['lev']==0 and len(touch[r['b' if e else 'a']])>2 else 0. for e in (0,1)]
def height(p,lev):
    j,i=(p[:,1]-Z0).astype(int).clip(0,D-1),(p[:,0]-X0).astype(int).clip(0,W-1); g=low[j,i]/100.-5; d=deck[j,i]; y=np.where(d>0,d/100.-5,np.nan) if lev>0 else g
    if not lev: y=np.where(shut[j*2,i*2]&(d>0),d/100.-5,y)
    if lev>0: ok=~np.isnan(y); y=np.where(ok,y,g); y=nd.median_filter(y,9,mode='nearest')
    return nd.uniform_filter1d(y,7,mode='nearest')
def rdp(p,e):
    keep=[0,len(p)-1]; todo=[(0,len(p)-1)]
    while todo:
        a,b=todo.pop()
        if b-a<2: continue
        v=p[b]-p[a]; l=np.dot(v[:2],v[:2]); q=p[a+1:b]-p[a]; f=np.clip(q[:,:2]@v[:2]/l,0,1) if l>1e-9 else np.zeros(len(q)); h=np.abs(q-f[:,None]*v)@np.array([1,1,.8]); m=int(h.argmax())
        if h[m]>e: keep.append(a+1+m); todo+=[(a,a+1+m),(a+1+m,b)]
    return sorted(keep)
out=[]; idx={c:i for i,c in enumerate(nodes)}
for r in R:
    p,ends_=r['p'],[]; y=height(p,r['lev']); q=np.c_[p,y]
    for e,c in ((0,C[r['a']]),(1,C[r['b']])): # the ends come together in the middle of the junction, and what happens before the opening is only that
        far=np.hypot(*(p[-1 if e else 0]-c)); ends_.append(far)
    k0,k1=[min(int(v/STEP),len(p)//3) if far>.8 else 0 for v,far in zip(r['open'],ends_)]; q=q[k0:len(q)-k1 if k1 else None]
    if k0 or ends_[0]>.8: q=np.r_[[[*C[r['a']],q[0,2]]],q]
    if k1 or ends_[1]>.8: q=np.r_[q,[[*C[r['b']],q[-1,2]]]]
    e=.16; k=rdp(q,e)
    while len(k)>250: e*=1.5; k=rdp(q,e)
    q=q[k]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(q[:,:2],axis=0).T))]; shift=[np.hypot(*(p[k0]-C[r['a']]))-k0*STEP if k0 or ends_[0]>.8 else 0,np.hypot(*(p[-1-k1]-C[r['b']]))-k1*STEP if k1 or ends_[1]>.8 else 0]
    r['q'],r['s']=q,s; r['rim']=[max(0.,min(o+f,s[-1]*.48)) for o,f in zip(r['open'],shift)]
# bus stops: on the left of whoever drives there
x=open('stops.xml',encoding='utf-8').read(); B=np.array(re.findall(r'<X>(\d+)</X>\s*<Y>(\d+)</Y>',x),float); B=np.c_[B[:,0]-835700+.5,817300-B[:,1]+.5]; B=B[(B[:,0]>X0)&(B[:,0]<X0+W)&(B[:,1]>Z0)&(B[:,1]<Z0+D)]; own2=np.array([(i,k) for i,r in enumerate(R) for k in range(0,len(r['p']),4)]); t2=cKDTree(np.array([R[i]['p'][k] for i,k in own2])); H=[along(r['p']) for r in R]; stops=collections.defaultdict(list); lost=0
for b in B:
    best=None
    for w in t2.query_ball_point(b,14):
        i,k=own2[w]; r=R[i]
        if r['lev']!=0: continue
        d=b-r['p'][k]; side=d[0]*H[i][k][1]-d[1]*H[i][k][0]; far=np.hypot(*d) # to the left more than nothing
        if not r['both'] and side<0: far+=6
        if best is None or far-r['wide']/2<best[0]: best=(far-r['wide']/2,i,k,1 if (not r['both'] or side>0) else 2)
    if best is None or best[0]>5: lost+=1; continue
    _,i,k,way=best; r=R[i]; s=float(np.interp(k*STEP,[0,r['long']],[0,r['s'][-1]])); stops[i,way].append(s)
bays=[]
for (i,way),l in sorted(stops.items()):
    l.sort(); g=[[l[0]]]; [g[-1].append(v) if v-g[-1][-1]<9 else g.append([v]) for v in l[1:]]; bays+=[(i,round(np.mean(v)*8),way|min(len(v),7)<<2) for v in g]
V=np.concatenate([r['q'] for r in R]); v=np.stack([(V[:,0]-X0)*8,(V[:,1]-Z0)*8,(V[:,2]+10)*50]).round().clip(0,65535).astype(np.int32); dlt=np.diff(v,axis=1,prepend=0).astype(np.uint16)
b=struct.pack('<III',len(nodes),len(R),len(V))+b''.join(struct.pack('<HHBBBB',idx[r['a']],idx[r['b']],0 if r['both'] else 1,int(r['lev']>0),min(255,round(r['wide']*5)),len(r['q'])) for r in R)+np.stack([dlt&255,dlt>>8]).astype(np.uint8).tobytes()
b+=b''.join(struct.pack('<BBB',*[min(255,round(v*4)) for v in r['rim']],int(r['bus'])) for r in R)+np.packbits([c in lit for c in nodes],bitorder='little').tobytes()+struct.pack('<H',len(bays))+b''.join(struct.pack('<HHB',*q) for q in bays)
z=gzip.compress(b,9,mtime=0); open(O,'wb').write(z)
print(len(R),'roads',round(sum(r['s'][-1] for r in R)/1000),'km',len(nodes),'meetings',len(lit),'with lights,',sum(len(touch[c])==2 for c in lit),'of them between two junctions;',len(V),'points',len(bays),'bus stops',lost,'left out',len(b)//1000,'KB',len(z)//1000,'KB packed')
if len(sys.argv)>3:
    for r in R:
        if sys.argv[3] in r['name']: print(r['name'],r['lev'],'both' if r['both'] else 'one','wide',round(r['wide'],1),r['q'][0,:2].round(),r['q'][-1,:2].round(),'rim',np.round(r['rim'],1),'lit',r['a'] in lit,r['b'] in lit,len(touch[r['a']]),len(touch[r['b']]))
