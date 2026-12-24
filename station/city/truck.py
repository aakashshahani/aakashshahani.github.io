"""truck.py <folder> <out>: the truck of splatforge's "truck" scene, cut out of its surroundings and packed for the page.
The folder holds truck.gz (scene.sfg.gz) and truck.json (manifest.json) from https://splatforge3d.vercel.app/scenes/truck/."""
import sys,gzip,struct,json,numpy as np
from PIL import Image
D=sys.argv[1]; b=gzip.open(f'{D}/truck.gz').read(); v,n,nc,deg,k=struct.unpack_from('<5I',b,4); rd=3*((deg+1)**2-1); cb=np.frombuffer(b,'<f2',k*rd,24).reshape(k,rd).astype(np.float32); off=24+k*rd*2; off+=-off%4
raw=np.frombuffer(b,np.uint8,nc*(72+256*20),off).reshape(nc,-1); H=raw[:,:72].copy().view('<f4'); W=raw[:,72:].copy().view('<u4').reshape(nc,256,5)
u=lambda x,lo,hi,l:lo[:,None]+x/l*(hi-lo)[:,None]
w=W.astype(np.int64); P=u(np.stack([w[...,1]&65535,w[...,1]>>16,w[...,2]&65535],-1),H[:,0:3],H[:,3:6],65535).reshape(-1,3)
S=np.exp(u(np.stack([w[...,3]&255,w[...,3]>>8&255,w[...,3]>>16&255],-1),H[:,6:9],H[:,9:12],255).reshape(-1,3)); A=(w[...,3]>>24&255).reshape(-1)/255; C=u(np.stack([w[...,4]&255,w[...,4]>>8&255,w[...,4]>>16&255],-1),H[:,12:15],H[:,15:18],255).reshape(-1,3)
q=w[...,0].reshape(-1); idx=q>>30; r=(np.stack([q>>20&1023,q>>10&1023,q&1023],1)/1023-.5)*2/2**.5; big=np.sqrt(np.clip(1-(r**2).sum(1),0,1)); Q=np.zeros((len(q),4))
for i in range(4):
    m=idx==i; Q[np.ix_(m,[c for c in range(4) if c!=i])]=r[m]; Q[m,i]=big[m]
sh=(w[...,2]>>16).reshape(-1); R1=cb[sh]
m=json.load(open(f'{D}/truck.json')); up=np.array(m['up']); up/=np.linalg.norm(up)
# where the cameras look
L=np.zeros((3,3)); y=np.zeros(3); cen=[]
for c in m['cameras']:
    R=np.array(c['R']).reshape(3,3); t=np.array(c['t']); o=-R.T@t if True else t; cen.append((o,t)); d=R.T@np.array([0,0,1.]); M=np.eye(3)-np.outer(d,d); L+=M; y+=M@o
f=np.linalg.solve(L,y); O=np.array([c[0] for c in cen]); print('focus',f,'cams',O.min(0),O.max(0),'up',up,'dist',np.median(np.linalg.norm(O-f,axis=1)))
fw=np.cross(up,[1,0,0]); fw/=np.linalg.norm(fw); rt=np.cross(up,fw); B=np.stack([rt,up,fw]) # rows: x,y,z
if np.linalg.det(B)<0: B[0]*=-1
np.savez(f'{D}/dec.npz',P=(P-f)@B.T,S=S,A=A,C=C,Q=Q,sh=R1.astype(np.float16),B=B,O=(O-f)@B.T)
X=(P-f)@B.T

import sys,gzip,json,numpy as np
out=sys.argv[2]; z=np.load(f'{D}/dec.npz'); X,S,A,C,Q,B=[z[k].astype(np.float64) for k in ('P','S','A','C','Q','B')]
# the ground under it, as a plane
g=(np.abs(X[:,0])<4)&(np.abs(X[:,2])<4)&((np.abs(X[:,2])>1.6)|(np.abs(X[:,0])>3.3))&(A>.6)&(X[:,1]<-.2)&(X[:,1]>-1.6); G=X[g]; c=np.zeros(3)
for _ in range(12):
    M=np.c_[G[:,0],G[:,2],np.ones(len(G))]; c=np.linalg.lstsq(M,G[:,1],rcond=None)[0]; e=np.abs(M@c-G[:,1]); G=G[e<max(.02,np.percentile(e,75))]
print('plane',c,len(G)); n=np.array([-c[0],1,-c[1]]); n/=np.linalg.norm(n); ax=np.array([1,0,0])-n*n[0]; ax/=np.linalg.norm(ax); T=np.stack([ax,n,np.cross(ax,n)])
Y=(X-[0,c[2],0])@T.T; R=T@B
k=(Y[:,0]>-2.75)&(Y[:,0]<3.0)&(np.abs(Y[:,2]+.0)<1.12)&(Y[:,1]>.012)&(Y[:,1]<1.72)&(A>.04); big=S.max(1)<.35; k&=big
# loose bits in the air next to it
from scipy.spatial import cKDTree
p=Y[k]; d,_=cKDTree(p[A[k]>.2]).query(p,k=9); far=d[:,-1]>.045; i=np.flatnonzero(k)[~far]
low=(Y[i,1]<.05); x=Y[i,0]; # keep the tyres' feet only
tyre=((np.abs(x+1.0)<.42)|(np.abs(x-2.05)<.42)); i=i[~low|tyre]
print('kept',len(i),'of',len(X)); lo,hi=Y[i].min(0),Y[i].max(0); print('box',lo,hi)
imp=A[i]*np.sort(S[i],1)[:,1:].prod(1)**.5; cap=300000; 
if len(i)>cap: i=i[np.argsort(-imp)[:cap]]
sc=6.9/(hi[0]-lo[0]); P=(Y[i]-[(lo[0]+hi[0])/2,0,(lo[2]+hi[2])/2])*sc; s=S[i]*sc
def m2(q): w,x,y,z=q.T; return np.stack([1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)],1).reshape(-1,3,3)
q=Q[i]/np.linalg.norm(Q[i],axis=1)[:,None]; M=R@m2(q); V=np.einsum('nij,nj,nkj->nik',M,s**2,M) # covariance
o=np.lexsort((np.floor(P[:,2]*4),np.floor(P[:,1]*4),np.floor(P[:,0]*4))); P,s,a,col=P[o],s[o],A[i][o],np.clip(C[i][o],0,1); M=M[o]
from scipy.spatial.transform import Rotation as Ro
q=Ro.from_matrix(M).as_quat(); big=np.abs(q).argmax(1); q*=np.sign(q[np.arange(len(q)),big])[:,None]; rest=np.stack([q[np.arange(len(q)),(big+j)%4] for j in (1,2,3)],1); v=np.clip(np.round((rest*2**.5*.5+.5)*1023),0,1023).astype(np.uint32); rot=(big.astype(np.uint32)<<30|v[:,0]<<20|v[:,1]<<10|v[:,2]).astype('<u4')
box=np.array([P.min(0),P.max(0)]); u=np.round((P-box[0])/(box[1]-box[0])*65535).astype('<u2'); ls=np.clip(np.round((np.log(s)+9)/9*255),0,255).astype(np.uint8); rgba=np.round(np.c_[col,a]*255).astype(np.uint8)
body=b''.join(x.T.tobytes() for x in (u.view(np.uint8).reshape(-1,3,2).transpose(0,2,1).reshape(-1,6),rot.view(np.uint8).reshape(-1,4),ls,rgba)); head=np.array([len(P)],'<u4').tobytes()+box.astype('<f4').tobytes()
z=gzip.compress(head+body,9); open(out,'wb').write(z); print(len(P),'splats',len(z)/1e6,'MB',box)
