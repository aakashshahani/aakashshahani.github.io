// undraco.mjs <sheet>...: tiles kept as Draco and KTX2 to plain numbers and PNG, next to the original: <tile>.geo, <tile>_<n>.png
import fs from 'fs'; import {createRequire} from 'module'; import {execFile} from 'child_process'; import {promisify} from 'util'; 
const {MeshoptSimplifier:S}=await import(`file:///${process.env.TOOLS}/gt/node_modules/meshoptimizer/index.js`); await S.ready
const req=createRequire(process.env.TOOLS+'/gt/x.js'), D=await req('draco3dgltf').createDecoderModule(), run=promisify(execFile), KTX=process.env.TOOLS+'/ktx/app/bin/ktx.exe', jobs=[]; const t=Date.now()
for(const s of process.argv.slice(2)) for(const d of fs.readdirSync(`raw/${s}.tiles`)) if(fs.statSync(`raw/${s}.tiles/${d}`).isDirectory()) for(const f of fs.readdirSync(`raw/${s}.tiles/${d}`)) if(/_L17.*\.b3dm$/.test(f)){
  const p=`raw/${s}.tiles/${d}/${f.slice(0,-5)}`; if(fs.existsSync(p+'.geo')&&!process.env.AGAIN) continue
  const b=fs.readFileSync(p+'.b3dm'), [fj,fb,bj,bb]=[12,16,20,24].map(o=>b.readUInt32LE(o)), feat=JSON.parse(b.subarray(28,28+fj).toString()), g=b.subarray(28+fj+fb+bj+bb), n=g.readUInt32LE(12), j=JSON.parse(g.subarray(20,20+n).toString()), B=g.subarray(20+n+8), view=i=>{const v=j.bufferViews[i]; return B.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength)}
  const node=j.nodes.find(q=>q.mesh!==undefined), M=node.matrix??[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1], parts=[], head={c:feat.RTC_CENTER??j.extensions?.CESIUM_RTC?.center,prims:[]}
  j.meshes[node.mesh].primitives.forEach((q,k)=>{
    const x=q.extensions.KHR_draco_mesh_compression, raw=view(x.bufferView), dec=new D.Decoder(), buf=new D.DecoderBuffer(); buf.Init(new Int8Array(raw),raw.length); const m=new D.Mesh(), st=dec.DecodeBufferToMesh(buf,m); if(!st.ok()) throw new Error(p+st.error_msg())
    const N=m.num_points(), F=m.num_faces(), get=(id,c)=>{const a=dec.GetAttributeByUniqueId(m,id), z=N*c*4, o=D._malloc(z); dec.GetAttributeDataArrayForAllPoints(m,a,D.DT_FLOAT32,z,o); const r=new Float32Array(D.HEAPF32.buffer,o,N*c).slice(); D._free(o); return r}
    const P=get(x.attributes.POSITION,3), U=get(x.attributes.TEXCOORD_0,2), z=F*12, o=D._malloc(z); dec.GetTrianglesUInt32Array(m,z,o); const I=new Uint32Array(D.HEAPU32.buffer,o,F*3).slice(); D._free(o); D.destroy(m); D.destroy(buf); D.destroy(dec)
    for(let i=0;i<N;i++){const [a,b2,c]=[P[i*3],P[i*3+1],P[i*3+2]]; for(let r=0;r<3;r++) P[i*3+r]=M[r]*a+M[4+r]*b2+M[8+r]*c+M[12+r]}
    // far more than can be told apart from across the harbour
    const goal=Math.max(3,Math.floor(I.length*0.10/3)*3), [J]=I.length>600?S.simplifyWithAttributes(I,P,3,U,2,[8,8],null,goal,1.2,['ErrorAbsolute']):[I], map=new Int32Array(N).fill(-1); let nv=0; for(const i of J) if(map[i]<0) map[i]=nv++
    const p2=new Float32Array(nv*3), u2=new Float32Array(nv*2); for(let i=0;i<N;i++) if(map[i]>=0){p2.set(P.subarray(i*3,i*3+3),map[i]*3); u2.set(U.subarray(i*2,i*2+2),map[i]*2)}
    parts.push(p2,u2,Uint32Array.from(J,i=>map[i])); head.prims.push({nv,nt:J.length/3}); const mt=j.materials[q.material].pbrMetallicRoughness.baseColorTexture.index, tx=j.textures[mt], im=j.images[tx.extensions?.KHR_texture_basisu?.source??tx.source]; if(im.mimeType!=='image/ktx2') fs.writeFileSync(`${p}_${k}.png`,view(im.bufferView)); else { const kt=`${p}_${k}.ktx2`; fs.writeFileSync(kt,view(im.bufferView)); jobs.push([kt,`${p}_${k}.png`]) }
  })
  const h=Buffer.from(JSON.stringify(head)), pad=Buffer.alloc(-h.length&3,32), l=Buffer.alloc(4); l.writeUInt32LE(h.length+pad.length); fs.writeFileSync(p+'.geo',Buffer.concat([l,h,pad,...parts.map(a=>Buffer.from(a.buffer))]))
}
console.log('geometry',Math.round((Date.now()-t)/1000),'s',jobs.length,'pictures'); let k=0
await Promise.all(Array.from({length:7},async()=>{while(k<jobs.length){const [a,b]=jobs[k++]; if(!fs.existsSync(b)) await run(KTX,['extract','--transcode','rgba8',a,b]); fs.unlinkSync(a)}})); console.log('done',Math.round((Date.now()-t)/1000),'s')
