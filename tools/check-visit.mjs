// Exercise the same visitor and camera as the interactive walk, without WebGL.
import assert from 'node:assert/strict'
import * as T from 'three'
import {destinations,visitor} from '../src/visit.js'

const guest=visitor(),camera=new T.PerspectiveCamera(55,16/9,.025,250)
const keys=new Set(),stick=new T.Vector2(),dt=1/60
const places={barn:'Barn',house:'Farmhouse',garden:'Greenhouse'}
let frames=0
for(const rail of [false,true]){
  const world={scene:new T.Scene(),shape:{yard:new T.Vector3(31,4,-26)}}
  for(const [key,room] of Object.entries(places)){
    const site=destinations(rail)[key],label=(rail?'Rail':'Lake')+' '+room
    function tick(){
      guest.advance(dt,keys,stick,true)
      camera.fov=guest.pose(camera,1,1,dt)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      world.scene.updateMatrixWorld()
      for(const m of [camera.projectionMatrix,camera.matrixWorld,camera.matrixWorldInverse])
        assert(m.elements.every(Number.isFinite),label+' invalid camera')
      guest.root.traverse(o=>{
        assert(o.matrixWorld.elements.every(Number.isFinite),label+' invalid pose '+o.name)
      })
      frames++
      return guest.state()
    }
    function atRest(inside,v){
      const s=tick()
      assert.equal(s.auto,false,label+' still walking')
      assert.equal(s.inside,inside,label)
      assert.equal(s.entered,Boolean(inside),label+' doorway')
      const [u,z]=site.local(s.x,s.z)
      assert(Math.hypot(u,z-v)<.01,label+' stopped off target at '+[u,z])
      for(let i=0;i<30;i++)assert.deepEqual(tick(),s,label+' drifted after stopping')
    }
    guest.start(world,rail,null,key)
    atRest('',site.start)
    guest.go()
    for(let i=0;i<90;i++)assert(tick().auto,label+' stopped early')
    const {x,z}=guest.state(),mid=site.local(x,z)[1]
    assert(mid<site.start-1&&mid>site.door,label+' did not approach door')
    guest.go() // Stop part way, then resume from here.
    atRest('',mid)
    for(const inward of [true,false]){
      if(!inward){
        // Look around from the side of the aisle. Walk out should return
        // to the centre before heading to the exit without a position jump.
        keys.add('KeyD')
        for(let i=0;i<20;i++)tick()
        keys.clear()
        assert(site.local(guest.state().x,guest.state().z)[0]>.43)
      }
      const before=guest.state()
      guest.go()
      assert.equal(before.x,guest.state().x)
      assert.equal(before.z,guest.state().z)
      assert(guest.state().auto,label+' did not start')
      const transitions=[guest.state().inside]
      for(let i=0;i<60*15&&guest.state().auto;i++){
        const {inside}=tick()
        if(inside!==transitions.at(-1))transitions.push(inside)
      }
      assert.deepEqual(transitions,inward?['',room]:[room,''],label+' doorway transitions')
      atRest(inward?room:'',inward?site.end:site.start)
    }
    guest.stop()
    assert.equal(guest.root.parent,null,label+' visitor still attached')
    console.log(label,'round trip and mid-walk stop passed')
  }
}
console.log(frames,'frames checked at 60 Hz')
