// Verify actual contact after transforming the working glove into world
// space, including the hardware-independent reduced-motion clock.
import assert from 'node:assert/strict'
import {Object3D,Scene,PerspectiveCamera,Vector3} from 'three'
import {visitor} from '../src/visit.js'
import {estates} from '../src/acreage.js'
import {pickingMotion} from '../src/reach.js'
import {makeWalker} from '../src/walker.js'

const actor=visitor(),camera=new PerspectiveCamera(),dt=1/80
const keys=new Set(),stick={x:0,y:0}
function frame(){
  actor.advance(dt,keys,stick,false)
  actor.pose(camera,1,1,dt)
}
const hand=actor.root.getObjectByName('Glove 1')
const point=new Vector3(),elbow=new Vector3(),item=new Vector3()
let worst=0,high=0,near=0
for(const [v,estate] of estates.entries()){
  const surface=(x,z)=>.08*x-.036*z
  const world={scene:new Scene(),shape:{yard:new Vector3(),surface},harvest:{estate}}
  const plot=estate.plots[0]
  for(const [angle,grip] of [[.1,.08],[1.42,.54],[2.72,1.5]]){
    actor.start(world,!!v,null,'rows',plot)
    assert(actor.position(plot.x,plot.z,angle+1.75))
    const x=plot.x-Math.sin(angle)*1.51,z=plot.z-Math.cos(angle)*1.51
    const model=new Object3D(),y=surface(x,z)
    const pull=grip>1?-.07:.07
    let count=0,lift=-1,finish=0,raised=-1,carried=0,approach=0
    const target={x,z,y,grip,pull,model,kind:grip>1?'fruit':'field',
      lift(n){lift=n},commit(){count++;assert.equal(lift,1)},
      finish(ok){assert(ok);finish++}}
    assert(actor.pick(target))
    assert(!actor.pick(target))
    for(let j=0;j<520&&actor.picking();j++){
      const p=actor.state(),previous=count
      frame()
      const a=actor.state(),d=Math.hypot(a.x-p.x,a.z-p.z)
      assert(d<=1.51*dt+1e-6,'teleport')
      approach+=d
      const arm=actor.root.getObjectByName('Upper arm 1')
      assert(arm.scale.x<1.01,'overreach')
      const joint=actor.root.getObjectByName('Forearm 1')
      if(j>0)high=Math.max(high,joint.position.distanceTo(elbow))
      elbow.copy(joint.position)
      hand.getWorldPosition(point)
      if(!previous&&lift>=0){
        worst=Math.max(worst,point.distanceTo(item.set(x,y+grip+pull*lift,z)))
        near++
      }
      if(model.parent){
        raised=Math.max(raised,point.y-y)
        if(model.getWorldPosition(item).distanceTo(point)<.001)carried++
      }
    }
    assert(approach>1)
    assert.equal(count,1)
    assert.equal(finish,1)
    assert(raised>1.15&&carried>60)
    assert(!model.parent)
    for(const interrupt of ['approach','pull','carry']){
      let committed=0,done=0,progress=0
      assert(actor.pick({...target,lift(n){progress=n},commit(){committed++},finish(ok){
        assert.equal(ok,interrupt==='carry');done++
      }}))
      for(let i=0;i<260&&interrupt!=='approach'&&!(interrupt==='pull'?progress>.05:committed);i++)frame()
      keys.add('KeyW');frame();keys.clear()
      actor.cancelPick()
      assert.equal(done,1)
      assert.equal(committed,interrupt==='carry'?1:0)
      if(!committed)assert.equal(progress,0)
      assert(!actor.picking()&&!model.parent)
    }
    actor.stop()
  }
}
console.log('Grip samples',near,'maximum contact error (m)',worst,'elbow step (m)',high)
assert(worst<.002)
assert(high<.07)

const worker=makeWalker(),motion=pickingMotion(worker,()=>true,()=>0)
let cancelled=false
assert(motion.pick({x:1,y:.5,z:0,commit(){assert.fail('unreachable')},finish(ok){cancelled=!ok}}))
assert.equal(motion.step(dt,0,0,0,false),undefined)
assert(cancelled&&!motion.picking())
console.log('PASS collision, interruption, reduced-motion, grip, carry and detachment')

// Walk the same narrow passages around all four solid raised beds. Both
// the two-column squash and three-column leafy layouts must be reachable.
const {bedPath}=await import('../src/smallholding.js')
const {beds}=await import('../src/market.js')
const blocked=(u,v)=>Math.abs(u)>5.55||beds.some(([x,z])=>Math.abs(u-x)<1.452&&Math.abs(v-z)<1.382)
const guide=pickingMotion(worker,blocked,()=>0)
let bedsPicked=0
for(const bed of beds)for(const cols of [2,3]){
  const [cx,cz]=bed
  let x=cx+1.5,z=cz+1.425,face=0
  for(const side of [1,-1])for(let j=0;j<cols;j++){
    const stem={x:cx+(j-(cols-1)/2)*(cols===2?1:.663),z:cz+side*.655,y:.385}
    const path=bedPath({x,z},bed,stem,blocked)
    assert(path)
    let complete=0,lift=0
    assert(guide.pick({...path,...stem,kind:'bed',grip:.11,
      lift(n){lift=n},commit(){complete++},finish(ok){assert(ok)}}))
    for(let i=0;i<320&&guide.picking();i++){
      const step=guide.step(.04,x,z,face,false)
      assert(step)
      x+=step.dx;z+=step.dz;face=step.face
      assert(!blocked(x,z))
      worker.root.position.set(x,0,z)
      worker.root.rotation.y=face
      worker.update(i*.04,0,0)
      if(lift>0&&lift<1){
        worker.root.getObjectByName('Glove 1').getWorldPosition(point)
        assert(point.distanceTo(item.set(stem.x,stem.y+.11+.07*lift,stem.z))<.002)
      }
    }
    assert.equal(complete,1)
    assert(!guide.picking())
    bedsPicked++
  }
}
console.log('PASS',bedsPicked,'raised-bed approaches and grips')
