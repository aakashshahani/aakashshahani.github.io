import json,numpy as np,os
T={5126:np.float32,5123:np.uint16,5125:np.uint32,5121:np.uint8,5122:np.int16,5120:np.int8}; W={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
E0,N0=835700.,817300.
def load(f):
    """every primitive of a model: positions in metres (x east, y up, z south), uv, triangles, picture path"""
    j=json.load(open(f)); b=open(f[:-4]+'bin','rb').read(); d=os.path.dirname(f)
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; t=T[a['componentType']]; w=W[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); s=v.get('byteStride') or t().nbytes*w
        r=np.ndarray((a['count'],w),t,b,o,(s,t().nbytes)); r=np.array(r)
        if a.get('normalized'): r=r.astype(np.float32)/np.iinfo(t).max
        return r
    out=[]
    def walk(i,M):
        n=j['nodes'][i]; m=np.eye(4)
        if 'matrix' in n: m=np.array(n['matrix'],np.float64).reshape(4,4).T
        elif 'translation' in n: m[:3,3]=n['translation']
        M=M@m
        if 'mesh' in n:
            for p in j['meshes'][n['mesh']]['primitives']:
                P=acc(p['attributes']['POSITION']).astype(np.float64)@M[:3,:3].T+M[:3,3]; P[:,0]-=E0; P[:,2]+=N0
                I=acc(p['indices']).reshape(-1,3).astype(np.int64) if 'indices' in p else np.arange(len(P)).reshape(-1,3)
                if np.linalg.det(M[:3,:3])<0: I=I[:,::-1]
                U=acc(p['attributes']['TEXCOORD_0']).astype(np.float64) if 'TEXCOORD_0' in p['attributes'] else None
                mt=j['materials'][p['material']] if 'material' in p else {}; q=mt.get('pbrMetallicRoughness',{}); tx=q.get('baseColorTexture'); im=None
                if tx:
                    t=j.get('textures',[]); k=t[tx['index']]['source'] if tx['index']<len(t) else 1e9 # some files name a picture that is not in them
                    if k<len(j.get('images',[])): im=os.path.join(d,j['images'][k]['uri'])
                out.append((P,U,I,im,q.get('baseColorFactor',[1,1,1,1]),mt.get('alphaMode','OPAQUE')))
        for c in n.get('children',[]): walk(c,M)
    for r in j['scenes'][j.get('scene',0)]['nodes']: walk(r,np.eye(4))
    return out
