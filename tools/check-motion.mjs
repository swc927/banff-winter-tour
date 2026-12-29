// Exercise the real, assembled farm without a browser. Metres, Y up.
// Sample past the longest (29 second) hoof cycle, including its wrap.
import assert from 'node:assert/strict'
import {Box3,Group,Vector3} from 'three'
import {addLife} from '../src/life.js'

const fps=60,frames=30*fps,epsilon=1e-6,plantHeight=1e-7
const world=(node,x=0,y=0,z=0)=>new Vector3(x,y,z).applyMatrix4(node.matrixWorld)
function named(parent,name){
  const node=parent.getObjectByName(name)
  assert(node,'Missing rig part '+name)
  return node
}

// Boots have ankle pivots. Animal foot pivots are directly on the ground.
function step(node,ankle=0,stationary=false){
  const label=node.parent.name+' '+(node.name||'hoof')
  const mesh=node.children.find(c=>c.isMesh&&!c.material.transparent),bounds=new Box3()
  let previous,planted=0,highest=0
  return {
    sample(){
      const p=world(node)
      p.y-=ankle
      // Also check the lowest vertex as a toe rolls off the snow.
      const sole=bounds.setFromObject(mesh,true).min.y
      assert(sole>-.001,label+' penetrated ground')
      if(p.y<plantHeight)assert(sole<.003,label+' floated above ground')
      assert(p.y>=-epsilon&&p.y<.12,label+' outside step height')
      if(previous){
        const distance=p.distanceTo(previous)
        assert(distance<.085,label+' teleported')
        if(p.y<plantHeight&&previous.y<plantHeight){
          assert(distance<epsilon,label+' slid while planted')
          planted++
        }
      }
      highest=Math.max(highest,p.y)
      previous=p
    },
    check(){
      assert(planted>frames*.25,label+' did not hold ground contact')
      assert(stationary?highest<epsilon:highest>.04,label+' unexpected lift')
    }
  }
}

function feeding(animal){
  // The first forward joint of the chest is the neck, followed by the skull.
  const ewe=animal.name==='Feeding ewe'
  const forward=node=>node.children.find(c=>c.isGroup&&c.position.x>0)
  const skull=forward(forward(ewe?animal:animal.children[0]))
  let low=Infinity,high=-Infinity
  return {
    sample(){
      const p=ewe?world(skull,.217,-.03):world(skull,.41,-.2)
      low=Math.min(low,p.y)
      high=Math.max(high,p.y)
    },
    check(){
      assert(low>.15&&high-low>.30,animal.name+' muzzle range')
      if(ewe)assert(low<.32,'Ewe missed the hay')
      if(animal.name==='cow')assert(low<.83,'Cow missed the trough')
    }
  }
}

for(const rail of [false,true]){
  const scene=new Group(),update=addLife(scene,rail,{})
  const yard=named(scene,'Winter feeding'),checks=[]
  const dog=named(yard,'Border collie')
  const paws=dog.children.filter(o=>o.name.endsWith(' paw'))
  assert.equal(paws.length,4)
  for(const paw of paws)checks.push(step(paw))

  for(const [kind,count] of [['horse',1],['cow',2],['Feeding ewe',4]]){
    const herd=yard.children.filter(o=>o.name===kind)
    assert.equal(herd.length,count)
    for(const animal of herd){
      checks.push(feeding(animal))
      if(kind==='Feeding ewe')continue
      // Each hoof has an opaque shoe, distinct from its transparent contact patch.
      const feet=animal.children.filter(c=>c.isGroup&&c.children.length===1&&c.children[0].material?.transparent===false)
      assert.equal(feet.length,4)
      for(const foot of feet)checks.push(step(foot))
    }
  }

  const carrier=named(yard,'Pail carrier'),worker=named(yard,'Feeding worker')
  const pail=named(carrier,'Pail'),fork=named(worker,'Fork')
  const grips=[[carrier,pail,1,0],[worker,fork,1,0],[worker,fork,-1,.422]]
    .map(([who,tool,side,x])=>[named(who,'Glove '+side),tool,x])
  for(const person of [carrier,worker])for(const side of [-1,1]){
    checks.push(step(named(person,'Boot '+side),.095,person===worker))
  }

  let scoops=0,inHay=false
  for(let i=0;i<=frames;i++){
    update(i/fps,0,1)
    scene.updateMatrixWorld()
    scene.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite),'Invalid transform on '+o.name))
    for(const check of checks)check.sample()
    for(const [hand,tool,x] of grips)assert(world(hand).distanceTo(world(tool,x))<epsilon,'Lost grip on '+tool.name)
    const base=world(pail,0,-.414)
    assert(base.y>.30&&base.y<.45,'Pail height')
    assert(base.distanceTo(world(dog,0,.35))>.55,'Pail too close to collie')

    // The large trough in life.js is centred at (3.483, -.47).
    const tip=world(fork,1.476,.09)
    assert(tip.x>3.17&&tip.x<3.78&&tip.z>-2.38&&tip.z<1.44&&tip.y>.56,'Fork outside trough')
    if(tip.y<.73)inHay=true
    if(inHay&&tip.y>1.1){inHay=false;scoops++}
  }
  assert(scoops>=4,'Incomplete feeding cycles')
  for(const check of checks)check.check()
  console.log(rail?'Valley':'Lakeside',frames+1,'samples passed,',scoops,'complete fork lifts')
}
