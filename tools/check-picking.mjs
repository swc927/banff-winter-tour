// Check the renderer's instance buffers without loading Chrome or a save file.
import assert from 'node:assert/strict'
import {Group,Scene,PerspectiveCamera} from 'three'
import {cropPlan} from '../src/tilth.js'
import {harvest} from '../src/harvest.js'
import {seeds} from '../src/homestead.js'
import {grid,hash,pickCount,pickOne,subtractPicks,isPicked} from '../src/picking.js'
import {tendGarden} from '../src/garden.js'
import {gardenBeds,gardenTotal} from '../src/yard-ids.js'

const close=(a,b)=>Math.abs(a-b)<.0001
const batches=group=>group.children.flatMap(m=>m.name.startsWith('Garden · ')?[m,...m.children]:[m])
function matrix(group,x,z){
  for(const mesh of batches(group)){
    if(!mesh.visible||!mesh.isInstancedMesh)continue
    const m=mesh.instanceMatrix.array
    for(let k=0;k<mesh.count*16;k+=16){
      if(close(m[k+12],x)&&close(m[k+14],z))return m.slice(k,k+16)
    }
  }
}
const count=group=>batches(group).reduce((n,m)=>n+(m.visible&&m.isInstancedMesh?m.count:0),0)

for(const rail of [false,true]){
  const v=+rail,maps=cropPlan(rail),scene=new Scene(),cam=new PerspectiveCamera()
  const surface=(x,z)=>x*.021+z*.015
  const h=harvest(scene,{surface,maps},rail,{}),group=scene.children[0]
  const game={fields:[{},{}],picks:[{},{}],infill:[{},{}]}
  const picks=game.picks[v],infill=game.infill[v]
  function frame(r,height=1.6,detail){
    cam.position.set(r.x,surface(r.x,r.z)+height,r.z)
    h.update(cam,1,.6,true,detail)
    return matrix(group,r.x,r.z)
  }
  assert.equal(maps.clearedRows.value,null)
  let total=0,min=null
  for(const p of h.estate.plots)for(let q=0;q<4;q++){
    const id=p.index*4+q,key=p.key
    // The same two packed masks must fit after changing to any crop.
    for(const variety of seeds.keys()){
      const {span,rows}=grid(p,q,variety)
      assert(span<256&&rows*span<=8168)
    }
    const {span}=grid(p,q,key)
    const info=pickCount(v,id,key)
    total+=info.total
    if(!min||info.total<min.total)min={id,key,p,...info}
    const root=h.nearest(id,p.x,p.z,0)
    assert(root&&root.key===key&&root.zoneId===id)
    assert(!h.nearestGap(id,p.x,p.z))
    const original=frame(root)
    assert(original&&close(original[13],root.y)&&close(original[5],root.size))
    const before=count(group)
    h.lift(root,.6)
    assert(!matrix(group,root.x,root.z))
    h.lift(null,0)
    assert.deepEqual(matrix(group,root.x,root.z),original)
    const pick=pickOne(v,id,key,undefined,root.slot)
    assert(pick&&pick.picked===1&&pick.remaining===info.total-1)
    assert(isPicked(v,id,key,pick.bits,root.slot))
    assert.equal(pickOne(v,id,key,pick.bits,root.slot),null)
    assert.throws(()=>pickCount(v,id,key,pick.bits+'='))
    picks[id]=pick.bits
    h.lift(root,1)
    h.sync(JSON.parse(JSON.stringify(game)))
    assert(!frame(root))
    assert.equal(count(group),before-1)
    assert(!frame(root,36))
    assert(!frame(root,1.4,root))
    assert.notEqual(h.specimen(key,root,id).slot,root.slot)
    assert.notEqual(h.nearest(id,root.x,root.z).slot,root.slot)
    assert.equal(h.nearestGap(id,p.x,p.z).slot,root.slot)
    const data=maps.clearedRows.value.image.data
    const k=id*2048+(root.slot>>3),flag=1<<(root.slot&7)
    assert.equal(data[id*2048],span)
    assert(data[k+3]&flag)
    infill[id]={bits:pick.bits,growth:0,watered:true}
    h.sync(game)
    assert(frame(root))
    assert(data[k+1024]&flag)
    assert.equal(data[id*2048+2],255)
    assert.equal(h.nearestGap(id,p.x,p.z),null)
    assert.notEqual(h.nearest(id,root.x,root.z).slot,root.slot)
    if(seeds[key].days>1){
      infill[id].growth=1
      h.sync(game)
      assert(frame(root)[5]<original[5])
    }
    const next=pickOne(v,id,key,pick.bits)
    const kept=subtractPicks(v,id,key,next.bits,pick.bits)
    assert.equal(kept.picked,1)
    assert(isPicked(v,id,key,kept.bits,next.slot))
    assert.throws(()=>subtractPicks(v,id,key,pick.bits,kept.bits))
    delete infill[id]
    delete picks[id]
    h.sync(game)
    assert.deepEqual(frame(root),original)
    assert.equal(data[k+3]|data[k+1024],0)
  }
  // Exhaust the smallest section including every signed slot. The seeded
  // omissions in the rows must remain absent even after a corrupted save.
  const {id,key,p}=min,{span,rows}=grid(p,id%4,key)
  let bits
  for(let n=0;n<min.total;n++){
    const pick=pickOne(v,id,key,bits)
    assert(pick&&pick.picked===n+1)
    bits=pick.bits
  }
  assert.equal(pickOne(v,id,key,bits),null)
  for(let i=0;i<rows;i++)for(let n=0;n<span;n++){
    const valid=hash((i+1)*(id&1?1:-1),id&2?n:-n-1,p.index)>=.018
    assert.equal(isPicked(v,id,key,bits,i*span+n),valid)
  }
  assert.throws(()=>pickCount(v,id,key,btoa('\xff'.repeat(atob(bits).length))))
  picks[id]=bits
  h.sync(game)
  assert.equal(h.nearest(id,p.x,p.z),null)
  assert.equal(h.specimen(key,p,id),null)

  const patch=new Group(),garden=tendGarden(patch,rail,()=>{})
  const vines=patch.children.filter(m=>m.children.some(c=>c.name.startsWith('Ripe · ')))
  assert.equal(vines.length,4)
  const fixed=vines.map(m=>m.instanceMatrix.array.slice())
  for(let variety=-1;variety<seeds.length;variety++){
    const beds={},masks={}
    for(const b of gardenBeds)if(variety!==-1){
      beds[b.id]={crop:variety,growth:seeds[variety].days,watered:false}
    }
    garden(beds,masks)
    if(variety===-1)assert.equal(count(patch),154)
    for(const b of gardenBeds){
      const n=gardenTotal(b.id,variety,variety===-1)
      for(let i=0;i<n;i++){
        const r=garden.nearest(b.id,10.2,b.z-1.8)
        assert(r&&r.slot<n&&!(masks[b.id]&(1<<r.slot)))
        const x=r.rootX-10.2,z=r.rootZ+1.8,m=matrix(patch,x,z)
        assert(m)
        garden.lift(r,.68)
        if(variety===-1&&['tomatoes','peppers'].includes(b.id)){
          assert.equal(n,24)
          assert(close(r.y+r.grip,m[13]),'Tool misses ripe fruit')
          vines.forEach((v,i)=>assert.deepEqual(v.instanceMatrix.array,fixed[i]))
        }
        assert(!matrix(patch,x,z))
        garden.lift(null,0)
        assert.deepEqual(matrix(patch,x,z),m)
        const before=count(patch)
        masks[b.id]|=1<<r.slot
        if(i===n-1){
          beds[b.id]=null
          delete masks[b.id]
        }
        garden(beds,masks)
        const clearVines=variety===-1&&i===n-1&&['tomatoes','peppers'].includes(b.id)
        assert.equal(count(patch),before-1-(clearVines?8:0))
        assert(!matrix(patch,x,z))
      }
      assert.equal(garden.nearest(b.id,10.2,b.z-1.8),null)
    }
    assert.equal(count(patch),0)
    for(const vine of vines)assert(!vine.visible)
  }
  console.log(rail?'rail':'lake',total,'field plants,',4*h.estate.plots.length,
    'sections. Lift, restore, gaps, regrowth, inspection, distant rows and all garden slots passed')
}
