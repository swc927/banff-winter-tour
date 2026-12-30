// Exercise the same meshes used on foot without a render loop. Sample the
// actual soles after IK, including both sides of an angled ridge.
import assert from 'node:assert/strict'
import {Vector3,ShaderLib,Matrix4} from 'three'
import {makeWalker} from '../src/walker.js'
import {neighbour} from '../src/residents.js'

const actor=makeWalker(),root=actor.root,dt=1/80
const object=name=>root.getObjectByName(name)
const feet=[-1,1].map(side=>object('Boot '+side).children[0])
const vertex=new Vector3(),matrix=new Matrix4()
const ground=(x,z)=>.036*x-.112*Math.abs(z+.91)
let worstPenetration=0,airborne=0,samples=0
function contact(){
  root.updateMatrixWorld()
  let gap=Infinity
  for(const shoe of feet){
    const pos=shoe.geometry.attributes.position
    for(let j=0;j<pos.count;j++){
      vertex.fromBufferAttribute(pos,j).applyMatrix4(shoe.matrixWorld)
      gap=Math.min(gap,vertex.y-ground(vertex.x,vertex.z))
    }
  }
  worstPenetration=Math.min(gap,worstPenetration)
  airborne=Math.max(gap,airborne)
  samples++
}
for(const speed of [1.54,2.25])for(const facing of [0,Math.PI,.61]){
  const fixed=new Vector3()
  let drift=0
  for(let i=0;i<280;i++){
    const distance=speed*i*dt
    const x=-Math.sin(facing)*(distance-1.8),z=-Math.cos(facing)*(distance-1.8)
    root.position.set(x,ground(x,z),z)
    root.rotation.y=facing
    actor.update(i*dt,distance,speed,.82,ground)
    contact()
    // Flat part of the planted foot between heel strike and toe-off.
    if(facing===0&&distance/1.24<.43&&distance/1.24>.14){
      vertex.set(0,-.095,0).applyMatrix4(feet[1].matrixWorld)
      if(!fixed.lengthSq())fixed.copy(vertex)
      drift=Math.max(drift,Math.hypot(vertex.x-fixed.x,vertex.z-fixed.z))
    }
  }
  assert(drift<.002,'drift across a planted step '+drift)
}
assert(!actor.act('missing'))
for(const [action,zone] of [['sow'],['water'],['harvest'],['feed'],['talk'],['gift'],['care'],
  ['plant'],['pet'],['harvest','fruit'],['harvest','bed']]){
  root.position.set(0,ground(0,0),0)
  root.rotation.y=0
  assert(actor.act(action,zone))
  const elbow=new Vector3()
  let lowest=2,highest=0,count=0,minDrop=2,maxTip=0
  for(let i=0;i<=148;i++){
    actor.update(2+i*dt,0,0,.67,ground)
    contact()
    root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite),o.name))
    const point=object('Forearm 1').position
    if(i)assert(point.distanceTo(elbow)<.065,'elbow snap '+action+' '+zone+' '+i)
    elbow.copy(point)
    assert(object('Upper arm 1').scale.x<1.009,action+' overreach')
    const palm=object('Glove 1')
    lowest=Math.min(lowest,palm.position.y)
    highest=Math.max(highest,palm.position.y)
    const can=object('Watering can')
    if(can?.visible){
      assert.equal(action,'water')
      assert(can.position.distanceTo(palm.position)<1e-6)
      maxTip=Math.max(maxTip,-can.rotation.z)
    }
    const drops=object('Pour and scatter')
    if(drops?.visible){
      count=Math.max(drops.count,count)
      for(let j=0;j<drops.count;j++){
        drops.getMatrixAt(j,matrix)
        assert(matrix.elements.every(Number.isFinite))
        minDrop=Math.min(minDrop,matrix.elements[13])
      }
    }
  }
  assert(!actor.busy())
  assert(highest-lowest>.085,action+' gesture')
  if(['water','sow','feed','pet','plant'].includes(action)){
    assert(count>9)
    assert(minDrop>.01&&minDrop<.05)
  }
  if(action==='water')assert(maxTip>.9)
  if(zone==='fruit')assert(highest>1.66)
  else if(zone==='bed')assert(lowest>.47&&lowest<.58)
  else if(action==='harvest')assert(lowest<.12&&lowest>.06)
}
actor.act('water')
actor.update(4,0,0)
actor.update(4.81,0,0)
actor.act(null)
assert(!actor.busy()&&!object('Watering can').visible&&!object('Pour and scatter').visible)
assert(worstPenetration>-.001&&airborne<.003,'support '+worstPenetration+' '+airborne)
console.log(samples,'whole-sole samples at 80 Hz, support gaps',worstPenetration,airborne)

for(let i=0;i<6;i++){
  const a=neighbour(i),b=neighbour(i)
  const skin=a.head.children[0],skinB=b.head.children[0]
  assert.equal(skin.geometry,skinB.geometry)
  assert.notEqual(skin.material,skinB.material)
  const shader={...ShaderLib.lambert,uniforms:{}}
  skin.material.onBeforeCompile(shader)
  assert(shader.vertexShader.includes('float corners='))
  assert(shader.fragmentShader.includes('mood.y'))
  let blink=1,smile=0,peak=0
  for(let j=0;j<560;j++){
    if(j===30)a.greet()
    a.update(j*dt,.85,false)
    a.root.updateMatrixWorld()
    a.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
    const {mood,expression}=shader.uniforms
    assert([...mood.value,...expression.value].every(Number.isFinite))
    blink=Math.min(blink,expression.value.x)
    peak=Math.max(peak,mood.value.y)
    smile=Math.max(smile,mood.value.x)
  }
  assert(blink<.1&&peak>.65&&smile>.8)
  assert.equal(shader.uniforms.mood.value.x,0)
}
console.log('Pass for gestures, interruptions, independent greetings, face controls and shared geometry')
