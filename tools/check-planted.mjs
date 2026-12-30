// Exercise the actual draw instances and the shader's per-quarter data.
import assert from 'node:assert/strict'
import * as T from 'three'
import {harvest} from '../src/harvest.js'
import {seeds} from '../src/homestead.js'
import {cropPlan} from '../src/tilth.js'

for(const rail of [false,true]){
  const maps=cropPlan(rail),surface=(x,z)=>.04*x-.012*z
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const fields=harvest(scene,{surface,maps},rail,{})
  const {plots}=fields.estate,texture=maps.cultivated.value
  const beds={},game={fields:rail?[{},beds]:[beds,{}]}
  const count=plots.length*4
  assert.equal(texture.image.data.length,count*4)
  function frame(x,z,detail){
    camera.position.set(x,surface(x,z)+1.7,z)
    fields.update(camera,1,1,true,detail)
    // The first set holds the grass on the aisle edge and stays in place.
    const sets=scene.children[0].children.slice(1).filter(s=>s.visible)
    for(const s of sets)assert(s.count<=s.instanceMatrix.count)
    return sets
  }
  function locate(p,q){
    const v=q&2?6:-6
    return {x:p.x+(p.turn?v:0),z:p.z+(p.turn?0:v)}
  }
  function findRoot(sets,root){
    for(const s of sets){
      if(!s.castShadow)continue
      const m=s.instanceMatrix.array
      for(let k=12;k<s.count*16;k+=16){
        if(Math.abs(m[k]-root.x)+Math.abs(m[k+2]-root.z)>.0001)continue
        assert(Math.abs(m[k+1]-root.y)<.0001)
        return true
      }
    }
    return false
  }
  for(const p of plots){
    for(let q=0;q<4;q++){
      const id=p.index*4+q
      assert.equal(fields.specimen(p.key,locate(p,q),id).key,p.key)
      beds[id]=null
    }
  }
  fields.sync(game)
  for(const p of plots){
    assert.equal(frame(p.x,p.z).length,0)
    assert.equal(fields.specimen(p.key,p),null)
  }
  assert(texture.image.data.every(n=>n===0))

  for(const stage of ['shoot','growing','ripe']){
    for(let id=0;id<count;id++){
      const crop=(id*7+3)%seeds.length,days=seeds[crop].days
      beds[id]={crop,growth:stage==='shoot'?0:stage==='growing'?days-1:days,watered:false}
    }
    fields.sync(game)
    for(const p of plots){
      const sets=frame(p.x,p.z)
      assert(sets.some(s=>s.castShadow)&&sets.some(s=>!s.castShadow))
      for(let q=0;q<4;q++){
        const id=p.index*4+q,bed=beds[id]
        const root=fields.specimen(p.key,locate(p,q),id)
        assert.equal(root.key,bed.crop)
        assert.equal(Boolean(root.shoot),!bed.growth)
        assert.equal(root.zoneId,id)
        assert.equal(root.side,q&1?1:-1)
        assert(root.height>0&&findRoot(sets,root),'Missing root '+id+' '+stage)
        const rgba=texture.image.data.slice(4*id,4*id+4)
        assert.equal(rgba[0],bed.crop+1)
        assert.equal(rgba[1],Math.round(255*bed.growth/seeds[bed.crop].days))
      }
    }
    const version=texture.version
    fields.sync(game)
    assert.equal(texture.version,version)
    if(stage!=='ripe'){
      for(let id=1;id<count;id+=2)beds[id].watered=true
      fields.sync(game)
      assert.equal(texture.version,version+1)
      for(let id=0;id<count;id++)assert.equal(texture.image.data[4*id+2],id%2?255:0)
    }
  }

  // Alternating harvest leaves the other three quarters untouched. Test
  // cache invalidation with a stationary camera and the same crop index.
  for(const p of plots){
    const q=p.index%4,id=p.index*4+q,visitor=locate(p,q)
    const root=fields.specimen(p.key,visitor,id)
    assert(findRoot(frame(p.x,p.z,root),root))
    beds[id]=null
    fields.sync(game)
    assert.equal(fields.specimen(p.key,visitor,id),null)
    const sets=frame(p.x,p.z,root)
    assert(!findRoot(sets,root))
    for(let j=0;j<4;j++)if(j!==q)
      assert(findRoot(sets,fields.specimen(p.key,locate(p,j),p.index*4+j)))
  }
  fields.sync({fields:[{},{}]})
  for(const p of plots)
    assert.equal(fields.specimen(p.key,locate(p,0),p.index*4).key,p.key)
  console.log(rail?'rail':'lake',count,'quarters, bare ground, seedlings, growth, irrigation, inspection and harvest passed')
}
