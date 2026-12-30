// Exercise the actual walking controller and collision bounds on both terrain meshes.
import {smallholding} from '../src/smallholding.js'
import {createGame,animals} from '../src/homestead.js'
import {addLife} from '../src/life.js'
import * as T from 'three'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PNG} from 'pngjs'
import {district,field,groundReader,terrain} from '../src/elevation.js'
for(const rail of [false,true]){
  const scene=new T.Scene(),animate=addLife(scene,rail,{})
  const name=rail?'rail':'lake',grid=(suffix,pitch)=>field(PNG.sync.read(readFileSync('art/'+name+suffix+'.png')).data,pitch)
  const shape=district(rail,grid('',32),grid('-detail',2)),surface=groundReader(rail,terrain(rail,shape).attributes.position.array)
  const cam=new T.PerspectiveCamera(45,1,.12,47000),aim=new T.Vector3()
  const home=smallholding({scene,shape:{surface}},rail)
  const game=createGame(),farm=game.farms[+rail]
  home.sync(game)
  home.root.visible=true
  const dt=.04
  let time=0
  function render(keys=[]){
    time+=dt
    animate(time,0,1)
    cam.fov=home.pose(cam,aim,time,dt,1,new Set(keys),new T.Vector2())
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    home.root.updateMatrixWorld()
    assert([...cam.matrixWorld.elements,...aim].every(Number.isFinite))
  }
  farm.animals=animals.map((a,i)=>({growth:a.days,ready:true,fed:false}))
  game.pet.fed=true
  home.sync(game)
  home.focus('walk')
  assert.equal(home.eye(false),false)
  assert.equal(home.eye(),true)
  render()
  const px=()=>aim.x-home.root.position.x,pz=()=>aim.z-home.root.position.z
  const turn=(a,b)=>home.steer(cam.rotation.y-Math.atan2(px()-a,pz()-b),0)
  const approach=(a,b)=>{
    turn(a,b)
    render()
    for(let t=0;t<360;t++){
      if(Math.hypot(a-px(),b-pz())<.04)return
      render(['KeyW'])
    }
    throw Error('Stuck at '+[px(),pz()]+' trying to reach '+[a,b])
  }
  const face=(a,b,section,index=0)=>{
    turn(a,b);render()
    const found=home.nearest()
    assert.equal(found?.section,section)
    if(section!=='family')assert.equal(found.index,index)
    const old=cam.position.clone()
    home.focus(found.section,found.index)
    home.steer(-.19,.1);render()
    home.focus('walk');render()
    assert(old.distanceTo(cam.position)<.01)
  }
  approach(-4.4,7.95);face(-4.48,5.46,'bed',0)
  approach(-1.48,7.85);face(-1.46,5.46,'bed',1)
  approach(.73,7.8);approach(.7,4.45);approach(1.61,4.45);face(3.26,4.11,'dog')
  approach(.72,4.43);approach(.72,3.79);approach(-4.4,3.79);face(-4.48,2.08,'bed',2)
  approach(-1.46,3.79);face(-1.46,2.08,'bed',3)
  approach(.68,3.79)
  for(let i=0;i<3;i++){const b=.64-i*3.36;approach(.98,Math.max(-5.74,b));face(3.9,b,'animal',i)}
  approach(.68,-3.55)
  for(let i=3;i>=0;i--){const a=-1.97+(i-1.5)*1.438;approach(a,-3.62);face(a,-4.85,'person',i)}
  approach(-1.97,-3.62);approach(-1.97,-5.77);face(-1.97,-6.2,'market')
  approach(-1.97,-3.62);approach(.73,-3.62);approach(.73,-.05);approach(-3,-.05);face(-3,-1.86,'family')
  home.eye(false);render()
  for(let j=0;j<6;j++){
    home.steer(.337,j%2?3:-3)
    render()
    assert(cam.position.y-surface(cam.position.x,cam.position.z)>.24)
  }
  console.log('14 stops, return and camera checks passed',name)
}
