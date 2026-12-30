// Small reusable harvest models. Load colour and mesh on demand so the
// opening tours never have to upload a stand full of fruit to the GPU.
import * as T from 'three'
import {Plant,growers,gardenFinish} from './crops.js'
import {plantLibrary} from './field-plants.js'

const library=new Map()
function scan(type,data){
  const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  const count=new DataView(bytes.buffer).getUint16(0,true)
  const geometry=new T.BufferGeometry()
  const values=new T.InterleavedBuffer(new Int16Array(bytes.buffer,2,8*count),8)
  for(const [attr,n,start] of [['position',3,0],['normal',3,3],['uv',2,6]])
    geometry.setAttribute(attr,new T.InterleavedBufferAttribute(values,n,start,true))
  geometry.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,2+16*count),1))
  const map=new T.TextureLoader().load(globalThis.__atlas['pick-'+type+'.webp'])
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const material=new T.MeshStandardMaterial({map,roughness:type==='apple'?.37:type==='squash'?.47:.79})
  // The scan is a striped cultivar. Keep the ridges and mottling while
  // matching the warm orange skins of the fruit still on the vines.
  if(type==='squash')material.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float pigment=dot(diffuseColor.rgb,vec3(.32,.57,.11));
      diffuseColor.rgb=mix(vec3(.48,.089,.005),vec3(1.,.32,.033),sqrt(pigment));
    `)
  }
  const model=new T.Mesh(geometry,material)
  if(type==='squash')model.scale.setScalar(1.29)
  return model
}

function picked(type){
  const data=globalThis.__atlas?.[type+'.mesh']
  if(data)return scan(type,data)
  if(type==='apple'||type==='tomato'||type==='pepper'||type==='gold'||type==='plum'||type==='basil'){
    const p=new Plant(314,true,false,type)
    if(type==='basil')growers.basil(p)
    else{
      const pepper=type==='pepper'||type==='gold',h=pepper?.078:type==='plum'?.061:.048
      p.bulb([0,-h*.46,0],pepper?.059:.051,h,type==='gold'?0xf2a527:0xd73513,pepper?4:7,pepper?.18:.04,18,26)
      p.stick([0,h*.4,0],[.012,h*.94,0],.009,0x4a6820,.004)
      for(let i=0;i<6;i++)p.leaf([0,h*.46,0],i*1.047,.035,-.009,.009,0x496d20,.01,.02,.12,4,3,0)
    }
    return new T.Mesh(p.geometry(),gardenFinish(true))
  }
  const {geometry,material}=plantLibrary(4)[type]
  const model=new T.Mesh(geometry,material)
  // Put the grip at the base of the bunch, or under the cabbage heart.
  const height={sunflower:.62,grain:.37,leek:.4,lavender:.35}[type]??.26
  const bounds=geometry.boundingBox
  model.scale.setScalar(Math.min(height/bounds.max.y,.38/(bounds.max.x-bounds.min.x)))
  model.position.y=-height*.3
  const bunch=new T.Group()
  bunch.add(model)
  return bunch
}
export function produceMesh(type){
  if(!library.has(type)){
    const model=picked(type)
    model.name='Picked '+type
    model.traverse(obj=>{obj.castShadow=obj.receiveShadow=true})
    library.set(type,model)
  }
  return library.get(type).clone()
}
