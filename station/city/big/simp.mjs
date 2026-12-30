// simp.mjs <in.bin> <out.bin> <error>...: each shape made simpler, for every error in metres. In: count, then per shape nv, nt, xyz float32, triangles uint32. Out: per shape and error nt, triangles (into the same points)
import fs from 'fs'; import {createRequire} from 'module'; const req=createRequire(import.meta.url), {MeshoptSimplifier:S}=req('meshoptimizer'); await S.ready
S.useExperimentalFeatures=true
const [,,a,b,...E]=process.argv, buf=fs.readFileSync(a), dv=new DataView(buf.buffer,buf.byteOffset); let o=4; const n=dv.getUint32(0,true), out=[]
const take=(T,c)=>{const r=new T(buf.buffer.slice(buf.byteOffset+o,buf.byteOffset+o+c*4)); o+=c*4; return r}
for(let k=0;k<n;k++){ const [nv,nt]=take(Uint32Array,2), P=take(Float32Array,nv*3), I=take(Uint32Array,nt*3)
  let J=I; for(const e of E.map(Number)){ if(J.length) J=S.simplify(J,P,3,0,Math.abs(e),['ErrorAbsolute','Prune'])[0]
    if(e<0&&J.length>240*3){ const [q]=S.simplify(J,P,3,240*3,Math.abs(e)*2.2,['ErrorAbsolute','Prune']); J=q }
    out.push(Buffer.from(new Uint32Array([J.length/3]).buffer),Buffer.from(new Uint32Array(J).buffer)) } }
fs.writeFileSync(b,Buffer.concat(out))
