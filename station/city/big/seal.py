"""seal.py near|far: painted squares to vertex rows, then seal.mjs packs them. Out: raw rows in rows/<id>.bin"""
import sys,os,glob,json,struct,numpy as np
TWICE={**{k:1 for k in json.load(open('doubled.json'))['quay']},**{k:2 for k in json.load(open('doubled.json'))['east']}}
from tsee import uvof
def rows(kind,f):
    d=np.load(f); near=kind=='near'; S=250. if near else 500.; name=os.path.basename(f)[1:-4]; cx,cz=map(int,name.split('_')); PW,PH=d['page']; V=d['V'].astype(np.float64); own=np.repeat(np.arange(len(d['vn'])),d['vn']); M=300.
    ox,oz=cx*S-M,cz*S-M; s=(S+2*M)/65535; p=np.stack([(V[:,0]-ox)/s,(V[:,1]+20)/(640/65535),(V[:,2]-oz)/s],1).round().clip(0,65535).astype(np.uint16)
    uv=uvof(d); uv=(uv/np.array([PW,PH])*65535).round().clip(0,65535).astype(np.uint16); k=np.where(d['up']&(d['k']==0),3,d['k']); what=(k+d['dice']*256).astype(np.uint16)[own]; n=d['n'].copy(); n=(n/np.linalg.norm(n,axis=1,keepdims=True)*127).round().astype(np.int8)
    g=d['grid']; wall=~d['up']&(d['k']==0); w=d['sz'][:,0]; h=d['sz'][:,1]
    fl=np.where(g[:,4]>.12,g[:,0],3.1); bay=np.where(g[:,5]>.12,g[:,2],0)
    if near:
        # windows: along a wall and up it, counted from the square's corner and the sea, with the direction as the page will read it
        c=np.maximum(1,np.round(w/3.1)); made=bay==0; bay=np.round(np.where(made,np.clip(w/c,1.5,7.5),bay)*32)/32; fl=np.clip(np.round((fl-2.5)*50)/50+2.5,2.5,5.04); m=n/127.; al=np.stack([m[:,2],-m[:,0]],1); al/=np.linalg.norm(al,axis=1,keepdims=True)+1e-9
        first=np.r_[0,np.cumsum(d['vn'])[:-1]]; pq=p.astype(float)*np.array([s,640/65535,s]); left=np.array([(pq[i:i+k][:,[0,2]]@a).min() for i,k,a in zip(first,d['vn'],al)])
        dark=left+np.where(made,0.5*bay,g[:,3]); px=((dark/bay-.5)%1); py=np.where(g[:,4]>.12,((-g[:,1]/fl)-.5)%1,0)
        q=lambda v,k:(np.clip(np.round(v*k),0,255)).astype(np.uint8); what=(np.where(d['small'],4,k)+d['dice']*256).astype(np.uint16)[own]
        dt=np.dtype([('p','<u2',3),('w','<u2'),('uv','<u2',2),('n','i1',3),('f','u1'),('b','u1'),('x','u1'),('y','u1'),('c','u1')]); r=np.zeros(len(V),dt); r['p']=p; r['w']=what; r['uv']=uv; r['n']=n[own]; r['f']=q(fl-2.5,50)[own]; r['b']=q(bay,32)[own]; r['x']=q(px,255)[own]; r['y']=q(py,255)[own]; r['c']=(q(np.minimum(g[:,4],1),15)*16+q(np.minimum(g[:,5],1),15))[own]
    else:
        dt=np.dtype([('p','<u2',3),('w','<u2'),('uv','<u2',2),('n','i1',3),('f','u1')]); r=np.zeros(len(V),dt); r['p']=p; r['w']=what; r['uv']=uv; r['n']=n[own]; r['f']=0
    # in order: the quarter of the square (far), then what is drawn in detail elsewhere
    flag=np.array([TWICE.get(str(v),0) for v in d['name']]); child=np.zeros(len(own),int); names,inv=np.unique(d['name'],return_inverse=True); T=d['T'].astype(np.int64)
    if not near:
        lo=np.full((len(names),3),1e9); hi=-lo; ho=inv[own]; road=(d['k']==2)[own]
        for a in range(3): np.minimum.at(lo[:,a],ho,V[:,a]); np.maximum.at(hi[:,a],ho,V[:,a])
        mid=(lo+hi)/2; m=V[T].mean(1); q=np.where(road[T[:,0]][:,None],m[:,[0,2]],mid[ho[T[:,0]]][:,[0,2]]); ch=(q[:,0]-cx*S>=S/2).astype(int)+2*(q[:,1]-cz*S>=S/2).astype(int)
    else: ch=np.zeros(len(T),int)
    key=ch*4+flag[own[T[:,0]]]; o=np.argsort(key,kind='stable'); T=T[o]; key=key[o]; u,at,cnt=np.unique(key,return_index=True,return_counts=True); parts=[[int(k//4),int(k%4),int(a)*3,int(c)*3] for k,a,c in zip(u,at,cnt)]
    return dict(g=parts,id=kind[0]+name,o=[ox,oz],s=s,nv=len(V),ni=len(d['T'])*3,stride=dt.itemsize,lo=V.min(0).round(1).tolist(),hi=V.max(0).round(1).tolist(),page=[int(PW),int(PH)]),r.tobytes(),T.astype('<u4').tobytes()
if __name__=='__main__':
    kind=sys.argv[1]; os.makedirs('rows',exist_ok=True); idx=[]
    for f in sorted(glob.glob(f'baked/{kind[0]}-*.npz')+glob.glob(f'baked/{kind[0]}[0-9]*.npz')):
        h,v,i=rows(kind,f); open(f'rows/{h["id"]}.bin','wb').write(v+i); idx.append(h)
    json.dump(idx,open(f'rows/{kind}.json','w')); print(kind,len(idx),'squares',sum(h['ni']//3 for h in idx),'triangles',sum(h['nv'] for h in idx),'corners')
