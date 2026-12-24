// seal.mjs <sheet> <outdir>: baked blocks to the files the site streams. <block>.hk holds two meshes, near and far; pictures are .ktx2, full and a quarter size
import fs from 'fs'; import {createRequire} from 'module'; import {execFile} from 'child_process'; import {promisify} from 'util'; import {createHash} from 'crypto'
const req=createRequire(process.env.TOOLS + '/gt/x.js'), {MeshoptEncoder:E,MeshoptSimplifier:S}=req('meshoptimizer'), run=promisify(execFile), KTX=process.env.TOOLS + '/ktx/app/bin/ktx.exe'
await E.ready; await S.ready; const [,,list,out]=process.argv, sheets=list.split(','); fs.mkdirSync(out,{recursive:true}); for(const f of fs.readdirSync(out)) if(/\.(hk|ktx2)$/.test(f)&&!process.env.KEEP) fs.rmSync(out+'/'+f)
const SY=560/65535, OY=40, raws=sheets.flatMap((s,i)=>fs.readdirSync(`baked/${s}`).filter(f=>f.endsWith('.raw')).map(f=>['abcdef'[i],`baked/${s}/`,f])), index=[], far=new Set(); const tex=[]
for(const [tag,dir,f] of raws){
  const b=fs.readFileSync(dir+f), n=b.readUInt32LE(0), h=JSON.parse(b.subarray(4,4+n).toString()); let o=4+n; const take=(T,c)=>{const r=new T(b.buffer.slice(b.byteOffset+o,b.byteOffset+o+c*T.BYTES_PER_ELEMENT)); o+=c*T.BYTES_PER_ELEMENT; return r}
  const C=h.cell||125, OX=C===125?140:260, SX=(C+2*OX)/65535; const P=take(Float32Array,h.nv*3), U=take(Float32Array,h.nv*2), K=take(Uint8Array,h.nv*4), T=take(Uint32Array,h.nt*3), id=`${tag}${h.cx}_${h.cz}`, streams=[[],[]], ats=[0,0], meta={cx:h.cx,cz:h.cz,lod:[[],[]]}; let lo=[1e9,1e9,1e9], hi=[-1e9,-1e9,-1e9]
  const put=(u,L)=>{const s=[ats[L],u.length]; streams[L].push(u); ats[L]+=u.length; const pad=-ats[L]&3; if(pad){streams[L].push(new Uint8Array(pad)); ats[L]+=pad} return s}
  for(let i=0;i<P.length;i++){const a=i%3; if(P[i]<lo[a])lo[a]=P[i]; if(P[i]>hi[a])hi[a]=P[i]}
  let from=0; for(let q=0;q<h.pages.length;q++){
    const idx=T.slice(from*3,(from+h.pages[q])*3); from+=h.pages[q]; if(!idx.length) continue
    for(const L of h.cell?[0]:[0,1]){
      let ix=idx
      if(L){ // far off: a quarter of the triangles
        const at=new Float32Array(h.nv*2); for(let i=0;i<h.nv*2;i++) at[i]=U[i]; const goal=Math.max(3,Math.floor(idx.length*0.22/3)*3); ix=S.simplifyWithAttributes(idx,P,3,at,2,[6,6],null,goal,0.02,['ErrorAbsolute'].slice(0,0))[0]
        if(ix.length>idx.length*0.5){ // loose pieces that will not join: leave out the smallest
          const big=[]; for(let i=0;i<ix.length;i+=3){const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3, x1=P[b]-P[a],y1=P[b+1]-P[a+1],z1=P[b+2]-P[a+2],x2=P[c]-P[a],y2=P[c+1]-P[a+1],z2=P[c+2]-P[a+2]; big.push([Math.hypot(y1*z2-z1*y2,z1*x2-x1*z2,x1*y2-y1*x2),i])} big.sort((a,b)=>b[0]-a[0]); const keep=big.slice(0,Math.ceil(big.length*0.5)).map(k=>k[1]).sort((a,b)=>a-b); const r=new Uint32Array(keep.length*3); keep.forEach((k,j)=>r.set(ix.subarray(k,k+3),j*3)); ix=r }
      }
      ix=new Uint32Array(ix); const [map,nv]=E.reorderMesh(ix,true,true); const V=new Uint16Array(nv*6), H=1
      for(let i=0;i<h.nv;i++){const j=map[i]; if(j===0xffffffff) continue; V[j*6]=Math.min(65535,Math.max(0,Math.round((P[i*3]-h.cx*C+OX)/SX))); V[j*6+1]=Math.min(65535,Math.max(0,Math.round((P[i*3+1]+OY)/SY))); V[j*6+2]=Math.min(65535,Math.max(0,Math.round((P[i*3+2]-h.cz*C+OX)/SX))); V[j*6+3]=K[i*4]|(K[i*4+1]<<8); V[j*6+4]=Math.round(U[i*2]*65535); V[j*6+5]=Math.round(U[i*2+1]*65535)}
      const vb=E.encodeVertexBuffer(new Uint8Array(V.buffer),nv,12), ib=E.encodeIndexBuffer(new Uint8Array(ix.buffer),ix.length,4); meta.lod[L].push({q,nv,ni:ix.length,v:put(vb,L),i:put(ib,L)})
    }
  }
  if(h.cell) far.add(id); meta.lo=lo.map(v=>+v.toFixed(2)); meta.hi=hi.map(v=>+v.toFixed(2)); for(const L of h.cell?[0]:[0,1]){ const j=Buffer.from(JSON.stringify({parts:meta.lod[L]})), pad=Buffer.alloc(-j.length&3,32), len=Buffer.alloc(4); len.writeUInt32LE(j.length+pad.length)
  fs.writeFileSync(`${out}/${id}${L?'s':''}.hk`,Buffer.concat([len,j,pad,...streams[L].map(s=>Buffer.from(s.buffer,s.byteOffset,s.length))])) } index.push({id,o:[h.cx*C-OX,h.cz*C-OX],s:SX,p:h.pages.length,lo:meta.lo,hi:meta.hi,t:meta.lod.map((_,L)=>meta.lod[L].reduce((a,b)=>a+b.ni/3,0))})
  for(let q=0;q<h.pages.length;q++) tex.push([id,q,h.h[q],`${dir}${h.cx}_${h.cz}_${q}.png`])
}
fs.mkdirSync('cache',{recursive:true}); let k=0; const work=async()=>{ while(k<tex.length){ const [id,q,H,src]=tex[k++]; for(const [s,w] of far.has(id)?[['',2048]]:[['',2048],['s',512]]){ const t='cache/'+createHash('sha1').update(fs.readFileSync(src)).digest('hex')+s+'.ktx2'; if(!fs.existsSync(t)){ await run(KTX,['create','--format','R8G8B8_SRGB','--assign-tf','srgb','--assign-primaries','bt709','--encode','basis-lz','--clevel','1','--qlevel','150','--threads','2','--generate-mipmap',...(s?['--width',String(w),'--height',String(Math.max(64,H/4))]:[]),src,t+'.part']); fs.renameSync(t+'.part',t) } fs.copyFileSync(t,`${out}/${id}_${q}${s}.ktx2`) } } }
if(!process.env.NOGROUND) for(const f of fs.readdirSync('baked/ground').filter(f=>/^-?\d+_-?\d+\.png$/.test(f))) tex.push(['g'+f.slice(0,-4),0,2048,'baked/ground/'+f])
await Promise.all([1,2,3,4,5].map(work)); fs.writeFileSync(`${out}/index.json`,JSON.stringify(index)); const sz=fs.readdirSync(out).reduce((a,f)=>{const e=f.endsWith('s.ktx2')?'far pictures':f.split('.').pop(); a[e]=(a[e]||0)+fs.statSync(out+'/'+f).size/1e6; return a},{}); console.log(list,index.length,'blocks',tex.length,'pages',JSON.stringify(sz),index.map(i=>i.t).slice(0,3))
