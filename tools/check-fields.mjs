// Run with node tools/check-fields.mjs. No renderer, DOM or network needed.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {Box3,Group,Matrix4,Vector3} from 'three'
import {addFields,herd} from '../src/holdings.js'
import {animal} from '../src/menagerie.js'
import {bindSkins} from '../src/sculpt.js'

const scene=new Group(),templates=new Map(),frames=161
const sites=[...addFields(scene,false),...addFields(scene,true)]
assert.deepEqual(sites.map(s=>s.site.id).sort(),Object.keys(herd).sort())
const far=new Vector3(800,500,800),near=new Vector3()
let checks=0
function compare(root,row){
  const [kind,,,,,phase]=row
  assert.equal(root.name,kind)
  const key=kind+(Math.sin(phase*2.67+.15)<0?1:0)
  const control=new Group()
  bindSkins(null,()=>animal(control,...row))
  // Traverse both rigs in scene order, independent of the mesh assembly order.
  const parts=o=>{
    const out=[]
    o.traverse(m=>{if(m.isMesh&&!m.material.transparent)out.push(m)})
    return out
  }
  const solid=parts(root),fresh=parts(control).map(m=>m.geometry),cached=solid.map(m=>m.geometry)
  assert.equal(cached.length,fresh.length)
  for(const [i,geo] of cached.entries()){
    if(templates.has(key))assert(geo===templates.get(key)[i],key+' lost mesh reuse')
    for(const name of ['position','color','normal']){
      assert(isDeepStrictEqual(geo.attributes[name].array,fresh[i].attributes[name].array),key+' '+name)
    }
    assert(isDeepStrictEqual(geo.index.array,fresh[i].index.array),key+' index')
  }
  templates.set(key,cached)
  const head=root.getObjectByName('Head')
  assert.ok(head,kind+' needs a head for the close camera')
  return {solid,head,body:new Box3(),face:new Box3(),travel:new Box3()}
}
// Measure in the town's metre frame. Only solid instanced parts count as
// obstacles. Exclude loose bedding, contact shade and distant structures.
function fixtures(town){
  const bounds=[],matrix=new Matrix4()
  for(const m of town.children)if(m.isInstancedMesh){
    m.geometry.computeBoundingBox()
    for(let i=0;i<m.count;i++){
      m.getMatrixAt(i,matrix)
      const b=m.geometry.boundingBox.clone().applyMatrix4(matrix)
      if(b.max.z>-4&&b.min.z<4&&b.max.x>-5&&b.min.x<5&&b.min.y<2)bounds.push(b)
    }
  }
  return bounds
}

for(const {site,detail,idle,update} of sites){
  const rows=herd[site.id],town=detail.parent
  town.position.set(0,0,0)
  update(0,1,0,far,false)
  assert.equal(detail.visible,false)
  assert.equal(detail.children.length,0)
  assert.equal(idle(),true)
  assert.equal(detail.children.length,1)
  update(0,1,0,near,false)
  assert.equal(detail.visible,true)
  assert.equal(detail.children.length,rows.length)
  assert.equal(idle(),false)
  const actors=detail.children.map((obj,i)=>compare(obj,rows[i]))
  const obstacles=fixtures(town),warnings=new Set()
  let lowest=Infinity,nose=Infinity
  for(let j=0;j<frames;j++){
    const t=j/10
    update(t,1+Math.sin(2*t),j/frames,near,false)
    town.updateMatrixWorld(true)
    for(const [i,{solid,head,body,face,travel}] of actors.entries()){
      // Contact patches are wider than the feet and can overlap without collision.
      body.makeEmpty()
      for(const mesh of solid)body.expandByObject(mesh,true)
      face.setFromObject(head,true)
      travel.expandByPoint(face.getCenter(new Vector3()))
      assert(Number.isFinite(body.max.lengthSq()+body.min.lengthSq()),site.id+' invalid pose')
      lowest=Math.min(lowest,body.min.y);nose=Math.min(nose,face.min.y)
      assert(body.min.y>=0&&body.min.y<.01,site.id+' '+i+' ground at '+t+'s '+body.min.y)
      if(obstacles.some(b=>body.intersectsBox(b)))warnings.add('fixture near '+i)
      for(let k=0;k<i;k++)if(body.intersectsBox(actors[k].body)){
        warnings.add('animals '+k+' and '+i)
      }
      checks++
    }
  }
  for(const {travel} of actors)assert(travel.getSize(new Vector3()).length()>.02,site.id+' static head')
  // Boxes include empty space, so these are review candidates, not proof of contact.
  console.log(site.id,actors.length,'animals, min height',lowest.toFixed(4),'m, min head',nose.toFixed(4),'m')
  if(warnings.size)console.warn('Check overlapping bounds in '+site.id,[...warnings])
}
console.log(checks,'poses and',templates.size,'geometry variants checked')
