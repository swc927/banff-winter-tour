import * as T from 'three'

// Each section is independently inflated and cached. All arrays view the
// decoded buffer directly. Only meshes belonging to a visited world reach GL.
const pending=new Map()
const arrayTypes={Float32Array,Int16Array,Uint32Array,Uint16Array,Uint8Array}
async function inflate([index,base64]){
  const packed=Uint8Array.fromBase64?Uint8Array.fromBase64(base64):fromString(atob(base64))
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
  const bytes=await new Response(stream).arrayBuffer()
  return index.map(([ball,attributes])=>{
    const geometry=new T.BufferGeometry()
    for(const [key,type,offset,length,size,normalised] of attributes){
      const array=new arrayTypes[type](bytes,offset,length)
      const item=new T.BufferAttribute(array,size,normalised)
      if(key==='@')geometry.setIndex(item)
      else geometry.setAttribute(key,item)
    }
    if(ball)geometry.boundingSphere=new T.Sphere(new T.Vector3(...ball),ball[3])
    return geometry
  })
}
function fromString(s){
  const bytes=new Uint8Array(s.length)
  for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i)
  return bytes
}
export function unpack(name){
  if(!pending.has(name)){
    const data=window.__meshes[name]
    pending.set(name,inflate(data).then(meshes=>{
      delete window.__meshes[name]
      return meshes
    },error=>{
      pending.delete(name)
      throw error
    }))
  }
  return pending.get(name)
}
