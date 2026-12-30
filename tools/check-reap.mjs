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

// Test every picking technique through the full handoff, with a fresh
// prop and the same reused pair of gloves for every pass.
const {cropGrip,method,tempo}=await import('../src/grips.js')
const palms=[1,-1].map(side=>worker.root.getObjectByName('Glove '+side))
const elbows=[1,-1].map(side=>worker.root.getObjectByName('Forearm '+side))
const crops=['squash','savoy','red','lettuce','carrot','beet','leek','tomato',
  'apple','pepper','basil','kale','chard','sunflower','grain','lavender']
for(const crop of crops){
  const kind=crop==='apple'?'fruit':'field',style=method(crop,kind)
  const offset=style==='cradle'?0:style==='cut'?.062:.17
  const point=new Vector3(Math.sqrt(.49**2-offset**2),cropGrip(crop),offset)
  const model=new Object3D(),pull=kind==='fruit'?-.07:.15
  let progress=0,hits=0,done=0,recoil=false,opening
  worker.act('harvest',kind,{crop,point,pull,kind,model,lift(n){
    if(n<progress)recoil=true
    progress=n
  },commit(){assert.equal(progress,1);hits++},finish(ok){assert(ok);done++}})
  for(let i=0;i<250&&!done;i++){
    const prev=elbows.map(m=>m.position.clone())
    worker.update(i*dt,0,0)
    if(i)elbows.forEach((e,j)=>assert(e.position.distanceTo(prev[j])<.065,crop))
    const age=i*dt/tempo(crop,kind)
    if(style==='twist'&&age>1.04&&age<1.79){
      // The fruit stays in the hand, beyond the end of the blue sleeve.
      const h=crop==='pepper'?.036:crop==='tomato'?.022:0
      item.set(0,-h,0).applyQuaternion(model.quaternion).add(model.position)
      assert(item.distanceTo(palms[0].position)<.002,crop+' slipped out of grasp')
      const sleeve=elbows[0]
      const end=new Vector3(.307*sleeve.scale.x,0,0).applyQuaternion(sleeve.quaternion).add(sleeve.position)
      assert(end.distanceTo(item)>.065,crop+' intersects sleeve')
      assert(worker.root.getObjectByName('Picking cuff').visible)
    }
    if(age>.69&&age<.9){
      const goal=point.clone()
      goal.y+=pull*progress
      item.copy(palms[0].position)
      if(style==='cradle'){
        assert(item.z-palms[1].position.z>.16)
        item.lerp(palms[1].position,.5)
        item.y+=.022
      }
      assert(item.distanceTo(goal)<.002,crop)
      const glove=worker.root.getObjectByName('Leather work glove 1')
      assert(glove.morphTargetInfluences[style==='pinch'?1:0]>.4)
      if(style==='cut'){
        const spread=worker.root.getObjectByName('Harvest blade 1').rotation.y-
          worker.root.getObjectByName('Harvest blade -1').rotation.y
        opening??=spread
        if(age>.81)assert(opening>.75&&spread<0)
      }
    }
  }
  assert.equal(recoil,style==='root')
  assert.equal(hits,1);assert.equal(done,1)
  assert(!model.parent)
  assert(!worker.root.getObjectByName('Leather work glove 1').visible)
  assert(!worker.root.getObjectByName('Picking cuff')?.visible)
}
console.log('PASS',crops.length,'crop grips, two-hand alignment, shear stroke, resisted pull and cleanup')
