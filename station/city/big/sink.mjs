// sink.mjs <houses> <squares of ground> <out>: the roads of bridges are in the models of the houses as well, a hand's breadth higher or lower than the
// one that is driven on, and stick out of it in patches. Here they go down out of its way, 40 cm under it. TOOLS: where meshoptimizer is.
import fs from 'fs'; import zlib from 'zlib'; import {createRequire} from 'module'; import {read} from '../../../src/station/city/land-tile.ts'
const {MeshoptEncoder:E,MeshoptDecoder:D}=createRequire(process.env.TOOLS+'/gt/x.js')('meshoptimizer'); await E.ready; await D.ready
const [,,from,land,out]=process.argv, near=JSON.parse(fs.readFileSync(`${from}/near.json`)), SY=640/65535, OY=20, squares=new Map(); fs.mkdirSync(out,{recursive:true})
const square=(x,z)=>{ const n=`${x}_${z}`; if(!squares.has(n)){ const f=`${land}/${n}.gz`; squares.set(n,fs.existsSync(f)?read(zlib.gunzipSync(fs.readFileSync(f))).deck:null) } return squares.get(n) }
const deck=(x,z)=>{ const i=Math.floor(x), j=Math.floor(z), d=square(i>>8,j>>8), v=d?d[(j&255)*256+(i&255)]:0; return v?v/100-5:-99 }
// the nearest road of a bridge no more than two and a half metres off
const AROUND=[]; for(let j=-2;j<3;j++) for(let i=-2;i<3;i++) AROUND.push([i,j]); AROUND.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b)); const at=(x,z)=>{ for(const [i,j] of AROUND){ const y=deck(x+i,z+j); if(y>-90) return y } return -99 }
let files=0, many=0
for(const q of near){ const raw=fs.readFileSync(`${from}/${q.id}.hk`), d=raw[0]===0x1f?zlib.gunzipSync(raw):raw, S=q.stride, v=new Uint8Array(q.nv*S), i=new Uint8Array(q.ni*4), a=q.v+(-q.v&3); D.decodeVertexBuffer(v,q.nv,S,d.subarray(0,q.v)); D.decodeIndexBuffer(i,q.ni,4,d.subarray(a,a+q.i))
  const W=new Uint16Array(v.buffer), I=new Uint32Array(i.buffer), T=S/2, P=k=>[W[k*T]*q.s+q.o[0],W[k*T+1]*SY-OY,W[k*T+2]*q.s+q.o[1]], flat=new Set()
  for(let t=0;t<I.length;t+=3){ const [A,B,C]=[0,1,2].map(k=>P(I[t+k])), u=B.map((n,k)=>n-A[k]), w=C.map((n,k)=>n-A[k]), n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]], l=Math.hypot(...n); if(l&&Math.abs(n[1])/l>0.85) for(let k=0;k<3;k++) flat.add(I[t+k]) }
  let c=0; for(const k of flat){ const [x,y,z]=P(k), h=at(x,z); if(h>-90&&y>h-0.35&&y<h+0.7){ W[k*T+1]=Math.max(0,Math.round((h-0.4+OY)/SY)); c++ } }
  if(!c) continue; const V=E.encodeVertexBuffer(v,q.nv,S), pad=-V.length&3; q.v=V.length; fs.writeFileSync(`${out}/${q.id}.hk`,zlib.gzipSync(Buffer.concat([V,Buffer.alloc(pad),d.subarray(a,a+q.i)]),{level:9})); files++; many+=c }
fs.writeFileSync(`${out}/near.json`,JSON.stringify(near)); console.log(files,'squares,',many,'corners')
