// Match all three seeded plants to their macro and middle-distance forms.
import assert from 'node:assert/strict'
import {plantLibrary} from '../src/field-plants.js'
import {clump} from '../src/mid-plants.js'
import {crops} from '../src/acreage.js'

function inspect(mesh,height){
  mesh.computeBoundingBox()
  const {min,max}=mesh.boundingBox
  assert(Math.abs(height-max.y)<.0001&&min.y<.025,'Check plant scale or root')
  for(const attr of Object.values(mesh.attributes))assert(attr.array.every(Number.isFinite))
  const n=mesh.attributes.normal.array
  for(let i=0;i<n.length;i+=3)assert(Math.hypot(n[i],n[i+1],n[i+2])>.99,'Invalid plant normal')
  assert(mesh.index.array.every(v=>v<mesh.attributes.position.count))
  return [min.x,max.x,min.z,max.z]
}
for(const [type,,tint,h] of crops){
  const mid=inspect(clump(type,tint,h),h)
  const boxes=[]
  for(let v=0;v<3;v++){
    const leaf=plantLibrary(v)[type].geometry,macro=plantLibrary(v+4)[type].geometry
    assert.equal(leaf,plantLibrary(v)[type].geometry)
    assert(macro.index.count>leaf.index.count)
    const near=inspect(leaf,h),detail=inspect(macro,h)
    assert(near.every((x,i)=>Math.abs(detail[i]-x)<.05),type+' changed footprint in close-up')
    boxes.push(near)
  }
  assert.notDeepEqual(boxes[0],boxes[1],type+' lacks growth variation')
  assert(mid.every((x,i)=>Math.abs(x-boxes.reduce((sum,b)=>sum+b[i]/3,0))<.09),
    type+' changed footprint at middle distance')
  console.log(type,'three walking and close-up pairs plus one mid-distance mesh')
}
