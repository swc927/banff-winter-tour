// Exercise all tree families without a renderer. Use the packaged tour
// and check-order.mjs for the matching live and reflected WebGL passes.
import assert from 'node:assert/strict'
import {Group,Matrix4,Vector3} from 'three'
import {grow} from '../src/conifers.js'
import {fieldBorders} from '../src/borders.js'
import {estates} from '../src/acreage.js'
import {addFields} from '../src/holdings.js'

function check(g){
  const {position,normal}=g.attributes
  assert.equal(normal.count,position.count)
  for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite))
  assert(g.index.array.every(i=>i<position.count))
  assert(g.index.count%3===0)
}
let triangles=0
const silhouettes=new Set()
for(let i=0;i<8;i++){
  const g=grow(i)
  check(g)
  const {normal,uv,color}=g.attributes
  assert(normal.normalized&&uv.normalized&&color.normalized)
  const n=new Vector3(),parts=new Set()
  for(let j=0;j<uv.count;j++){
    assert(Math.abs(n.fromBufferAttribute(normal,j).length()-1)<.0001)
    const x=Math.round(1536*uv.getX(j)),y=Math.round(1024*(1-uv.getY(j)))
    assert(x>0&&x<1536&&y>0&&y<1024)
    if(x>=1206)parts.add('wood')
    else if(y<=688)parts.add(x<600?'needles':'powder')
    else if(x>950)parts.add('tip')
    else parts.add('snow')
  }
  assert.equal(parts.size,5)
  const {min,max}=g.boundingBox
  assert(min.x>-.25&&max.x<.25&&min.z>-.25&&max.z<.25,'portrait clipped')
  assert(min.y<=0&&max.y>=.99&&max.y<=1.01)
  silhouettes.add(min.x.toFixed(4))
  triangles+=g.index.count/3
}
assert.equal(silhouettes.size,8)
console.log('Eight trees with bark, needle, frost, tip and snow UVs,',triangles,'triangles')

for(const [valley,e] of estates.entries()){
  const group=new Group(),m=new Matrix4()
  const total=fieldBorders(group,e,()=>0)
  assert.equal(total,valley?818:801)
  const species=group.children.filter(o=>o.isInstancedMesh)
  assert.deepEqual(species.map(o=>o.count),valley?[249,127,65,377]:[227,129,74,371])
  for(const o of species){
    check(o.geometry)
    assert(o.customDepthMaterial,'missing wind-matched depth material')
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,m)
      assert(m.elements.every(Number.isFinite)&&m.determinant()>0)
    }
  }
  console.log(valley?'Rail':'Lake',total,'windbreak trees and shrubs')
}

const group=new Group()
addFields(group,true)
const orchard=group.getObjectByName('Frost Orchard')
const apples=orchard.userData.apples,spurs=orchard.getObjectByName('Fruiting spurs')
assert.equal(apples.length,20)
assert.equal(spurs.count,19)
const stems=orchard.children.filter(o=>o.name==='Winter apple wood')
assert.equal(stems.reduce((n,o)=>n+o.count,0),spurs.count)
for(const o of [...stems,spurs])check(o.geometry)
const m=new Matrix4()
for(let j=0;j<spurs.count;j++){
  spurs.getMatrixAt(j,m)
  const [x,h,z]=apples[j+1],root=new Vector3().setFromMatrixPosition(m)
  assert(Math.abs(Math.abs(x-root.x)-.79)<.0001&&Math.abs(z-root.z)<.0001&&h===1.49)
}
console.log('All 19 low branches and the crate accounted for')
