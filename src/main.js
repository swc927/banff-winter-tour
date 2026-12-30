import {warmPhotos} from './photo-surfaces.js'
import {countryside,landing} from './range.js'
import {yardSync} from './chores.js'
import {farmDesk} from './farm-desk.js'
import {smallholding} from './smallholding.js'
import {harvest} from './harvest.js'
import {crops} from './acreage.js'
import {visitor} from './visit.js'
import {farmLight} from './shine.js'
import {portraitPass} from './focus.js'
import {addFields} from './holdings.js'
import {subjects,newSubjects,closeCamera,outlyingCamera} from './lenses.js'
import * as T from 'three'
import {noiseTexture,land,landscape,clamp,path,sunAt,prepare} from './land.js'
import {plant} from './forest.js'
import {createSpruce} from './spruce.js'
import {addParking} from './parking.js'
import {addFarm} from './farm.js'
import {bindSkins} from './sculpt.js'
import {unpack} from './packed.js'
import {addLife} from './life.js'
import {iceOptics,cabOptics} from './optics.js'
import {gust,travel,windSound} from './wind.js'
import {addTrain} from './train.js'
import {sky,atmosphere} from './weather.js'

const tick=label=>{if(location.search.includes('frame'))console.log(label, Math.round(performance.now()))}
tick('read')
const $=s=>document.querySelector(s)
const surface=$('canvas'), params=new URLSearchParams(location.search)
const capture=params.has('frame')
const initial=params.get('view')==='rail'
prepare(initial)
// Start the first decompression streams before the graphics driver is ready.
function modelSet(train){
  return Promise.all([unpack(train?'valley':'shore'),unpack('animals'),unpack(train?'train':'parking')])
}
const opening=modelSet(initial)
const resources=Promise.all([noiseTexture(),createSpruce(unpack('pines'))])
surface.addEventListener('webglcontextcreationerror',()=>{
  $('#progress').textContent='WebGL 2 is unavailable. Enable graphics acceleration in Chrome.'
})
const renderer=new T.WebGLRenderer({canvas:surface,antialias:true,logarithmicDepthBuffer:true,preserveDrawingBuffer:capture,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const camera=new T.PerspectiveCamera(35,1,.12,47000)
camera.rotation.order='YXZ'
const worlds=[], keys=new Set()
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let world,rail=false,clock=0,busy=true,paused=reduced,explore=false,zoom=1,flurries=true,dusk=0,light=0,steering=null
const breeze=windSound()
let volumeOn=false,windLevel=1,farm=false,farmStart=0,drift=0,windGain=1
const yawPitch=new T.Vector2(),joystick=new T.Vector2()
let site=0,lens=0,lensStart=0,focusPass,guest,walking=''
let country=false,selection=9,specimen=null,closeStart=0,walkZoom=1
let home,desk,returnView,outdoors,working=false,lastLand=[0,0]
const staging=[]
for(const [i,crop] of crops.entries())$('#crop').add(new Option(crop[1],String(i)))
$('#crop').value=String(selection)
const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(resolve))
function loading(stage){
  $('#progress').textContent=stage
}
let dirty=true
function fit(){
  dirty=true
  camera.aspect=innerWidth/innerHeight
  renderer.setPixelRatio(capture?1:Math.min(devicePixelRatio,1.7,Math.sqrt(3100000/(innerWidth*innerHeight))))
  renderer.setSize(innerWidth,innerHeight,false)
  if(home&&!capture)desk.measure()
  camera.updateProjectionMatrix()
}
fit()
addEventListener('resize',fit)

// Only yield between steps when another valley is already playing. A user who
// switches early joins the existing promise instead of rebuilding the valley.
let requested=initial
async function stage(train,label){
  if(requested===train)return loading(label)
  await nextPaint()
}
function entry(train){
  return staging[+train]??=makeWorld(train)
}
async function makeWorld(train){
  const models=train===initial?opening:modelSet(train)
  const landscapeReady=land(train,renderer)
  // The other models can still be loading if the terrain worker fails first.
  landscapeReady.catch(()=>{})
  const [[grain,spruce],[buildings,bodies,vehicles]]=await Promise.all([resources,models])
  tick('models');await stage(train,train?'Assembling the train':'Preparing the farm')
  const scene=new T.Scene()
  scene.fog=new T.FogExp2(0xa8c1d9,.00032)
  const sun=sunAt(train)
  const uniforms={grain:{value:grain},sun:{value:sun},time:{value:0},dusk:{value:0},pixel:{value:800},
    drift:{value:0},wind:{value:1},reflecting:{value:0},hasMirror:{value:0},
    mirror:{value:null},mirrorVP:{value:new T.Matrix4()},
    cabMap:{value:null},cabView:{value:new T.Matrix4()},head:{value:new T.Vector4()}}
  const direct=new T.DirectionalLight(0xffefd7,2.06)
  const bounce=new T.DirectionalLight(0xfff0de,0)
  bounce.position.set(4.8,2.1,4)
  const ambient=new T.HemisphereLight(0xc7ddff,0xa8bcd9,1.68)
  direct.castShadow=true
  direct.shadow.mapSize.set(2048,2048)
  direct.shadow.normalBias=.031
  direct.shadow.bias=-.0001
  const span=train?75:94
  Object.assign(direct.shadow.camera,{near:.5,far:520,left:-span,right:span,top:span,bottom:-span})
  direct.shadow.camera.updateProjectionMatrix()
  scene.add(ambient,direct,direct.target,bounce,bounce.target)
  const vault=sky(scene,uniforms)
  const consist=train?addTrain(scene,path,uniforms,vehicles):null
  const ice=iceOptics(renderer,scene,uniforms,train)
  const cab=train?cabOptics(renderer,scene,uniforms,consist.engine):null
  const settlement=new T.Group()
  scene.add(settlement)
  const houses=addFarm(settlement,train,uniforms,buildings)
  // Start linking the materials and uploading their textures while the
  // worker places trees and draws the high-resolution canopy shadows.
  const split=bodies.length/2
  const actors=bindSkins(train?bodies.slice(split):bodies.slice(0,split),()=>addLife(settlement,train,uniforms))
  if(!train)addParking(scene,vehicles)
  const lamps=farmLight(scene,settlement,train,uniforms)
  const primed=renderer.compileAsync(scene,camera)
  await stage(train,'Growing the forest')
  const holdings=addFields(scene,train,spruce.foliage)
  const portraits=subjects(settlement)
  if(train===initial){
    renderer.initTexture(grain)
    renderer.initTexture(spruce.foliage)
    for(const tex of spruce.cards)renderer.initTexture(tex)
  }
  const shape=await landscapeReady
  settlement.position.copy(shape.yard)
  const trees=plant(scene,shape,spruce,uniforms,train)
  landscape(scene,shape,trees.shade,uniforms,train)
  const weather=atmosphere(scene,uniforms,train,shape.yard)
  await primed
  tick('props');return {harvest:harvest(scene,shape,train,uniforms),lamps,bounce,holdings,portraits,scene,shape,trees,weather,ambient,direct,sun,vault,uniforms,consist,houses,actors,ice,cab}
}
const desired=new T.Vector3(), heading=new T.Vector3(), up=new T.Vector3(0,1,0)
const v=new T.Vector3(), right=new T.Vector3()
// The approach stays outside the pens. At eye height, lead the pail carrier,
// look across to the fork and feeder, then ease back to the wider valley.
const pathThrough=(keys)=>new T.CatmullRomCurve3(keys.map(p=>new T.Vector3(...p)),true,'catmullrom',.45)
const walk=pathThrough([[1.9,3.26,18.8],[-.55,2.18,12.3],[-1.86,1.36,8.1],
  [-.24,1.54,7.05],[2.37,1.64,7.65],[4.64,1.82,8.51],[6.7,2.15,10.88],[6.15,2.77,15.35]])
const look=pathThrough([[-.52,2.08,-1.62],[-1.73,1.49,1.46],[-2.36,.98,2.45],
  [-1.12,1.1,2.72],[1.2,1.12,1.62],[3.01,1.16,.1],[2.46,1.43,-.19],[.84,1.69,.17]])
function holding(){return site?world.holdings[site-1]:null}
function lenses(){
  if(!site)return world.portraits
  const place=holding()
  if(!place.lenses){
    place.prepare()
    place.lenses=newSubjects(place)
  }
  return place.lenses
}
function guided(t,nose){
  let fov
  if(country){
    fov=world.harvest.fly(t-farmStart,camera,desired)
  }else if(farm&&lens){
    fov=closeCamera(lenses()[lens-1],t-lensStart,camera,desired,(holding()?.origin??world.shape.yard).y)
  }else if(farm&&site){
    fov=outlyingCamera(holding().origin,holding().site.id,t-farmStart,camera,desired)
  }else if(farm){
    const s=(t-farmStart)/48,phase=s-Math.floor(s)
    walk.getPoint(phase,camera.position).add(world.shape.yard)
    look.getPoint(phase,desired).add(world.shape.yard)
    // A slight offset lets the warmer valley route favour the feeding trough.
    if(rail)camera.position.x-=1.3
    fov=36+4*Math.cos(phase*2*Math.PI)
  }else if(!rail){
    // Drift backward over the parking clearing while looking up the valley.
    const a=2*Math.PI*t/108
    camera.position.set(2+48*Math.sin(a-.22),88+29*Math.sin(a-.16),547+129*Math.sin(a))
    desired.set(89+26*Math.sin(a),-24,-737)
    fov=38
  }else{
    const lead=path(nose), tangent=path(nose+.1).sub(path(nose-.1)).normalize()
    const a=2*Math.PI*(t%51)/51
    const high=Math.pow(.5-.5*Math.cos(a),1.8)
    const side=-9.4-16*high+1.75*Math.sin(a)
    const forward=21+high*16+1.9*Math.sin(a)
    camera.position.copy(lead).addScaledVector(tangent,forward)
    camera.position.x+=side*tangent.z
    camera.position.z-=side*tangent.x
    camera.position.y=3.05+high*10.5
    desired.copy(lead).addScaledVector(tangent,-4-high*6)
    desired.y=4.25+high*1.79
    fov=28+high*3
  }
  camera.lookAt(desired)
  camera.rotation.y+=yawPitch.x
  camera.rotation.x=clamp(camera.rotation.x+yawPitch.y,-1.47,1.47)
  return fov
}

function draw(dt){
  if(working&&outdoors.showingPhoto)return
  if(working&&outdoors.preview)return outdoors.preview.render(renderer)
  const {scene,sun,shape,trees,vault,ambient,direct,uniforms,weather,consist,ice,cab,actors,houses}=world
  const t=clock, nose=-198+(t%51)*10.5
  light+=(dusk-light)*(1-Math.exp(-dt*3))
  uniforms.dusk.value=light
  windGain=capture?[0,1,1.44][windLevel]:T.MathUtils.lerp(windGain,[0,1,1.44][windLevel],1-Math.exp(-dt*3))
  const strength=windGain*gust(t)
  if(capture)drift=travel(t)*windGain
  else if(!paused)drift+=dt*4.7*strength
  uniforms.time.value=t
  uniforms.wind.value=strength
  uniforms.drift.value=drift
  breeze.set((paused||!volumeOn||document.hidden)?0:strength)
  actors(t,light,strength)
  houses(t,light,strength)
  const active=farm&&!explore?holding():null
  active?.update(t,strength,light,camera.position,true)
  if(consist){
    consist(nose)
    const p=path(nose),tangent=path(nose+.15).sub(path(nose-.15)).normalize()
    uniforms.head.value.set(p.x,p.z,tangent.x,tangent.z)
  }
  if(walking&&!capture&&!specimen&&!(working&&outdoors.map))guest.advance(dt,keys,joystick,!paused)
  let fov
  if(home){
    fov=home.pose(camera,desired,t,dt,strength,keys,joystick)
    if(!capture)desk.proximity()
  }else if(specimen){
    guest.root.visible=false
    fov=world.harvest.inspect(specimen,t-closeStart,camera,desired,yawPitch)
  }else fov=walking?guest.pose(camera,strength,zoom,dt):explore?48:guided(t,nose)
  if(walking&&!capture){walkStatus();if(working)outdoors.update()}
  if(explore){
    heading.set(0,0,-1).applyQuaternion(camera.quaternion)
    right.crossVectors(heading,up).normalize()
    const f=(+keys.has('KeyW')||+keys.has('ArrowUp'))-(+keys.has('KeyS')||+keys.has('ArrowDown'))-joystick.y
    const h=(+keys.has('KeyD')||+keys.has('ArrowRight'))-(+keys.has('KeyA')||+keys.has('ArrowLeft'))+joystick.x
    const y=+keys.has('KeyE')-keys.has('KeyQ')
    v.copy(heading).multiplyScalar(f).addScaledVector(right,h)
    v.y+=y
    if(v.length()>1)v.normalize()
    const p=camera.position
    const speed=(keys.has('ShiftLeft')||keys.has('ShiftRight'))?89:clamp((p.y-shape.ground(p.x,p.z))*.45+5,6,34)
    p.addScaledVector(v,dt*speed)
    p.x=clamp(p.x,-670,670);p.z=clamp(p.z,-690,710)
    p.y=clamp(p.y,shape.ground(p.x,p.z)+1.8,550)
  }
  for(const field of world.holdings)if(field!==active)field.update(t,strength,light,camera.position,false)
  world.bounce.intensity=farm?(rail?.63:1.24)*(lens?1:.73)*(1-.52*light):0
  if(home&&!capture){
    // Fit the camera into the uncovered part of the scene. The rendered
    // background continues behind the translucent controls at full resolution.
    const {top,side,bottom}=desk.insets
    const width=innerWidth-side,height=innerHeight-top-bottom
    const scale=Math.max(innerHeight/height,1.18*innerHeight/width)
    camera.fov=clamp(360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*scale*zoom),16,115)
    camera.setViewOffset(innerWidth,innerHeight,side/2,(bottom-top)/2,innerWidth,innerHeight)
  }else camera.fov=home||walking&&!specimen?fov:clamp(fov*Math.max(1,Math.min(1.93,1.42/camera.aspect))*zoom,14,96)
  camera.updateProjectionMatrix()
  uniforms.pixel.value=surface.height
  direct.color.setRGB(1,.86-.36*light,.7-.43*light)
  ambient.color.setRGB(.52-.20*light,.71-.31*light,1-.28*light)
  ambient.intensity=1.78-.46*light+(farm&&lens?.29:0)
  direct.intensity=(rail?2.66:2.45)-light*.36
  const p=camera.position
  const yard=holding()?.origin??shape.yard
  const focus=home||specimen||country&&!walking&&!explore?desired:walking?guest.root.position:(!explore&&(!rail||farm))?yard:p
  direct.shadow.normalBias=home?.008:specimen?.0025:.031
  const shadowRange=home?(desk.section==='bed'?6:15):specimen?3.8:walking?15:country&&!explore?204:farm&&!explore?(lens?12:site?26:42):rail?79:104
  const lightCam=direct.shadow.camera
  if(lightCam.right!==shadowRange){
    Object.assign(lightCam,{left:-shadowRange,right:shadowRange,bottom:-shadowRange,top:shadowRange})
    lightCam.updateProjectionMatrix()
  }
  direct.target.position.set(Math.round(focus.x*8)/8,shape.ground(focus.x,focus.z),Math.round(focus.z*8)/8)
  direct.position.copy(direct.target.position).addScaledVector(sun,235)
  vault.position.copy(p)
  trees.update(p)
  world.harvest.update(camera,t,strength,country||!!home,specimen)
  weather(t,nose,flurries,p,yard)
  world.lamps.render(renderer,world,p,light,farm&&!site,guest?.root)
  if(!home&&(!farm&&(!country||!walking)||explore)){
    ice(camera,t,dirty&&!capture)
    if(cab&&(!explore||camera.position.y<45))cab(camera,t,dirty&&!capture)
  }
  if((home||farm||country&&walking)&&!explore){
    focusPass??=portraitPass(renderer)
    focusPass(scene,camera,lens||specimen||home&&desk.section==='person'?desired:null)
  }else renderer.render(scene,camera)
}
let last=0
function loop(now){
  requestAnimationFrame(loop)
  const dt=clamp((now-last)/1000,0,.12)
  last=now
  if(!world||busy||capture||document.hidden)return
  if(!paused&&!(working&&outdoors.preview))clock+=dt
  if(paused&&!dirty&&!home&&!explore&&!walking&&Math.abs(light-dusk)<.001&&Math.abs(windGain-[0,1,1.44][windLevel])<.001)return
  draw(dt);dirty=false
}

let hideTimer
function wake(){
  document.body.classList.remove('idle')
  clearTimeout(hideTimer)
  hideTimer=setTimeout(()=>{
    const hovering=matchMedia('(hover:hover)').matches&&$('#ui button:hover')
    if(!working&&!home&&!busy&&!paused&&!explore&&!walking&&!$('dialog').open&&!hovering&&!$('button:focus-visible'))document.body.classList.add('idle')
  },6500)
}
function toggle(id,yes){$(id).setAttribute('aria-pressed',String(yes))}
function walkStatus(){
  const status=walking?guest.state():{}
  const attr=document.body.dataset
  const data={walk:String(!!walking),inside:status.inside||'',eye:String(!!status.eye),auto:String(!!status.auto)}
  for(const [k,value] of Object.entries(data))if(attr[k]!==value)attr[k]=value
  if(!walking)return
  if(walking==='rows'){
    const action=status.auto?'Stop':status.entered?'Walk back':'Walk along'
    if($('#rowGo').textContent!==action)$('#rowGo').textContent=action
    const mode=status.eye?'Third person':'First person'
    if($('#rowEye').textContent!==mode)$('#rowEye').textContent=mode
    return
  }
  const label=status.auto?'Stop':status.entered?'Walk out':site?'Enter pen':walking==='yard'?'Cross yard':'Go inside'
  if($('#enter').textContent!==label)$('#enter').textContent=label
  const cam=status.eye?'Third person':'First person'
  if($('#eye').textContent!==cam)$('#eye').textContent=cam
  const place=status.inside||(!site?({garden:'Kitchen garden',house:'Farmhouse',yard:'Farmyard',barn:'Stable yard'}[walking]):holding().site.name)
  if($('#place').textContent!==place)$('#place').textContent=place
}
function ui(){
  $('#homestead span').textContent=walking&&!specimen?'Tend':'My farm'
  $('#homestead').title=walking&&!specimen?'Work here (E)':'Plant seeds and raise a family (M)'
  toggle('#lake',!rail);toggle('#rail',rail);toggle('#fly',explore)
  toggle('#farm',farm);toggle('#wind',windLevel>0);toggle('#audio',volumeOn)
  $('#wind').dataset.level=String(windLevel)
  $('#wind').title='Wind · '+['Calm','Breeze','Gusts'][windLevel]
  $('#wind').setAttribute('aria-label',$('#wind').title)
  $('#audio').title=volumeOn?'Mute wind':'Hear the wind'
  $('#audio').setAttribute('aria-label',$('#audio').title)
  toggle('#snow',flurries);toggle('#light',!!dusk)
  $('#play').setAttribute('aria-label',paused?'Play':'Pause')
  $('#play').title=paused?'Play':'Pause'
  $('#play use').setAttribute('href',paused?'#resume':'#pause')
  const place=farm?holding()?.site:null
  const name=place?.name??(rail?'Valley Farm':'Lakeside Farm')
  $('#place').textContent=farm?name:rail?'Bow Valley':'Two Jack Lake'
  $('#subtitle').textContent=farm?((place?.crop??'Farm')+'   /   '+(rail?'Bow Valley':'Two Jack Lake')).toUpperCase():rail?'02   /   THE WINTER TRAIN':'01   /   LAKE FLYOVER'
  $('#fieldNav').hidden=!country||explore
  document.body.dataset.fields=!country?'':walking?'rows':'air'
  document.body.classList.toggle('fields',country&&!explore)
  toggle('#fields',country)
  toggle('#inspect',!!specimen)
  document.body.dataset.specimen=String(!!specimen)
  $('#inspect').textContent=specimen?'Back':'Close-up'
  if(country){
    const {plots,area}=world.harvest.estate
    $('#trail').hidden=!walking
    $('#crop').value=String(selection)
    $('#rowWalk').textContent=walking?'Flyover':'Walk rows'
    $('#place').textContent=walking?crops[selection][1]:(rail?'Valley fields':'Lakeside fields')
    $('#subtitle').textContent=plots.length+' PLOTS   /   '+(area/1e4).toFixed(1)+' HA   /   '+crops.length+' CROPS'
  }
  document.body.classList.toggle('farming',farm&&!explore)
  $('#stops').hidden=!farm||explore
  if(farm){
    for(let k=0;k<3;k++){
      if(k)$('#site'+k).textContent=world.holdings[k-1].site.crop
      toggle('#site'+k,k===site)
    }
    toggle('#closeup',!!lens)
    $('#portraits').hidden=!lens
    if(lens)$('#subject').textContent=lenses()[lens-1].label
  }
  $('#ramble').hidden=!farm||explore||!!lens
  $('#walk').textContent=walking?'End walk':'Walk'
  $('#garden').hidden=!!site
  $('#barn').hidden=!!site
  $('#house').hidden=!!site
  $('#enter').hidden=!walking
  $('#eye').hidden=!walking
  $('#journey').hidden=!walking
  toggle('#house',walking==='house');toggle('#garden',walking==='garden');toggle('#barn',walking==='barn')
  document.body.classList.toggle('walking',!!walking)
  walkStatus()
  $('#fly span').textContent=explore?'Follow':'Explore'
  document.body.classList.toggle('explore',explore)
  dirty=true;wake()
}
function free(value){
  specimen=null
  if(walking){walking='';guest.stop()}
  explore=value
  keys.clear();joystick.set(0,0)
  yawPitch.set(0,0);zoom=1;ui()
}
async function change(which){
  if(busy&&world)return
  busy=true
  const firstView=!world
  requested=which
  $('#status').textContent=which?'Bow Valley':'Two Jack Lake'
  $('#veil').classList.toggle('train',which)
  $('#veil').hidden=false
  try{
    if(!worlds[+which])$('#progress').textContent='Mapping the mountains'
    world=worlds[+which]??=await entry(which)
    rail=which
    if(!capture){
      let saved=false
      try{saved=!!localStorage.getItem('banff.farm.v1')}catch{}
      if(desk||saved){
        initDesk()
        syncLand(desk.game)
      }
    }
    country=firstView&&!capture&&(params.get('view')??document.documentElement.dataset.open)==='fields'
    clock=0;farm=false;site=0;lens=0;farmStart=0;drift=0
    free(false)
    if(!world.visited)loading('Lighting the valley')
    tick('ready');draw(0);world.visited=true
    await new Promise(r=>requestAnimationFrame(r))
    busy=false
    $('#veil').hidden=true
    tick('draw');document.body.dataset.ready=which?'rail':'lake'
    wake()
  }catch(e){
    $('#progress').textContent=typeof DecompressionStream==='undefined'
      ?'Open this file in a current version of Chrome to unpack the 3D models.'
      :'Reload this file in Chrome with graphics acceleration enabled.'
    console.error(e)
    throw e
  }
}

function play(){paused=!paused;if(paused)breeze.set(0);ui()}
function tour(k){
  if(!world||busy)return
  country=false;farm=true;site=k;lens=0;farmStart=clock
  free(false)
}
function beginWalk(place,plot){
  if(!world||busy)return
  specimen=null
  country=place==='rows'
  if(!farm||place!=='yard')site=0
  farm=!country;lens=0;explore=false
  keys.clear();joystick.set(0,0);yawPitch.set(0,0);zoom=1
  walking=place
  guest??=visitor()
  guest.start(world,rail,holding(),walking,country?(plot??world.harvest.estate.stops[selection]):null)
  ui()
}
function fields(on){
  if(!world||busy)return
  country=on;farm=false;site=lens=0;farmStart=clock
  free(false)
}
function pickCrop(index){
  const detail=!!specimen
  selection=(index+crops.length)%crops.length
  beginWalk('rows')
  if(detail)inspectCrop()
}
function inspectCrop(zone){
  if(busy||walking!=='rows')return
  if(guest.state().auto)guest.go()
  if(!specimen)walkZoom=zoom
  specimen=specimen?null:world.harvest.specimen(selection,guest.state(),zone)
  keys.clear();joystick.set(0,0);yawPitch.set(0,0);zoom=specimen?1:walkZoom
  closeStart=clock
  ui()
}
$('#inspect').onclick=inspectCrop
function switchWalk(){
  if(country){if(walking)fields(true);else beginWalk('rows')}
  else if(walking)tour(site)
  else beginWalk('yard')
}
$('#fields').onclick=()=>fields(!country)
$('#rowWalk').onclick=switchWalk
$('#rowEye').onclick=switchEye
$('#rowGo').onclick=enter
$('#rowPrev').onclick=()=>pickCrop(selection-1)
$('#rowNext').onclick=()=>pickCrop(selection+1)
$('#crop').onchange=e=>{pickCrop(Number(e.target.value));e.target.blur()}
function switchEye(){if(specimen)inspectCrop();if(walking){guest.switchEye();ui()}}
function enter(target){
  if(!walking)return
  if(specimen)inspectCrop()
  guest.go(target==='garden'?'garden':undefined)
  if(guest.state().auto)paused=false
  ui()
}
$('#walk').onclick=switchWalk
$('#barn').onclick=()=>beginWalk('barn')
$('#garden').onclick=()=>beginWalk('garden')
$('#house').onclick=()=>beginWalk('house')
$('#enter').onclick=enter
$('#eye').onclick=switchEye
function visitFarm(){
  if(!farm)return tour(0)
  farm=false;site=0;lens=0;free(false)
}
function portrait(step=0){
  if(!world||busy)return
  if(!farm)tour(0)
  const count=lenses().length
  lens=step?(lens-1+step+count)%count+1:lens?0:1
  lensStart=clock
  if(!lens)farmStart=clock
  free(false)
}
for(let i=0;i<3;i++)$('#site'+i).onclick=()=>tour(i)
$('#closeup').onclick=()=>portrait()
$('#prev').onclick=()=>portrait(-1)
$('#next').onclick=()=>portrait(1)
let tipTimer
function tip(label){
  clearTimeout(tipTimer)
  $('#notice').textContent=label
  $('#notice').hidden=false
  tipTimer=setTimeout(()=>$('#notice').hidden=true,2000)
}
// A valley owns its models. The day, family and wallet live in one desk.
function releaseHome(){
  if(!home)return
  home.root.visible=false
  home=null
  camera.clearViewOffset()
  keys.clear();joystick.set(0,0);steering=null;zoom=1
}
function exitHome(){
  releaseHome()
  desk.hide()
  if(returnView==='fields')fields(true)
  else if(returnView==='farm')tour(0)
  else free(false)
  $('#homestead').focus({preventScroll:true})
}
function syncLand(game){
  world.harvest.sync(game)
  yardSync(world,rail,game)
  dirty=true
}
function resetInput(){
  keys.clear();joystick.set(0,0);zoom=1;steering=null
  $('#stick i').style.transform=''
}
function initDesk(){
  desk??=farmDesk({
    exit:exitHome,changed:syncLand,travel:()=>workAt(lastLand[+rail]),
    switchValley:async()=>{
      releaseHome()
      await change(!rail)
      if(!busy)mountHome()
    },
    reset:resetInput
  })
}
function openHome(){
  if(busy||capture||home)return
  returnView=country?'fields':farm?'farm':'tour'
  country=farm=false;site=lens=0
  free(false)
  initDesk()
  mountHome()
}
function finishWork(){
  if(!working)return
  outdoors.stop()
  working=false
  resetInput()
  if(specimen)inspectCrop()
}
function backToTours(){
  finishWork()
  if(guest.state().auto)guest.go()
  ui()
}
function workAt(location){
  if(capture||busy)return
  initDesk()
  if(home){releaseHome();desk.hide()}
  if(working)finishWork()
  if(typeof location==='number'){
    lastLand[+rail]=location
    const {plot,x,z,yaw}=landing(+rail,location)
    selection=plot.key
    beginWalk('rows',plot)
    guest.position(x,z,yaw)
  }else if(location){
    const neighbour=location.startsWith('site')
    tour(neighbour?Number(location.slice(4)):0)
    beginWalk(neighbour?'yard':location)
    if(neighbour){
      const [x,z]=rail?(site===1?[-1.33,4.31]:[0,2.23]):site===1?[0,2.38]:[-1.65,2.88]
      guest.position(x,z,0)
    }
    if(location==='garden')guest.position(10.2,4.26,0)
    if(location==='yard')guest.position(0,4.81,0)
  }
  if(!walking)return
  if(guest.state().auto)guest.go()
  resetInput()
  outdoors??=countryside({
    desk,travel:workAt,leave:backToTours,eye:switchEye,go:enter,clear:resetInput,
    visitHome:tab=>{
      if(walking==='rows'&&$('#range').dataset.target)lastLand[+rail]=+$('#range').dataset.target
      finishWork()
      openHome()
      if(tab)desk.visit(tab)
    },
    inspect:id=>{inspectCrop(id);return !!specimen},
    swap:async()=>{
      finishWork()
      await change(!rail)
      workAt(lastLand[+rail])
      outdoors.openMap()
    }
  })
  working=true
  outdoors.start(world,rail,site,walking==='rows',guest)
  ui()
}
function mountHome(){
  home=world.home??=smallholding(world,rail)
  home.root.visible=true
  desk.show(home,+rail)
  dirty=true
}
$('#homestead').onclick=()=>walking&&!specimen?workAt():openHome()
$('#farm').onclick=visitFarm
$('#wind').onclick=()=>{
  windLevel=(windLevel+1)%3
  ui();tip($('#wind').title)
}
$('#audio').onclick=async()=>{
  if(!volumeOn){
    try{await breeze.start()}catch{tip('Audio unavailable in this browser');return}
    if(!windLevel)windLevel=1
  }
  volumeOn=!volumeOn
  if(!volumeOn)breeze.set(0)
  ui();tip(volumeOn?(paused?'Play to hear the wind':'Wind sound on'):'Wind sound off')
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)breeze.set(0);dirty=true})
$('#lake').onclick=()=>change(false)
$('#rail').onclick=()=>change(true)
$('#play').onclick=play
$('#fly').onclick=()=>free(!explore)
$('#snow').onclick=()=>{flurries=!flurries;ui()}
$('#light').onclick=()=>{dusk=1-dusk;ui()}
$('#restart').onclick=()=>{
  clock=0;drift=0;farmStart=0;lensStart=0
  if(walking)beginWalk(walking)
  else free(false)
}
$('#help').onclick=()=>{$('dialog').showModal();wake()}
$('#full').onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen()
  else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
}
if(!document.fullscreenEnabled)$('#full').hidden=true
document.addEventListener('fullscreenchange',()=>toggle('#full',!!document.fullscreenElement))
$('dialog').addEventListener('close',wake)
addEventListener('keydown',e=>{
  if($('dialog').open||e.ctrlKey||e.metaKey||e.altKey||busy)return
  if(e.target.matches('select,input')&&e.code!=='Escape')return
  if(working){
    if(e.code==='Enter'&&e.target.matches('button:focus-visible'))return
    if(!e.repeat){
      if(!outdoors.map){
        if(e.code==='KeyG')$('#wind').click()
        if(e.code==='Space'&&!e.target.matches('button')){e.preventDefault();play()}
      }
      outdoors.key(e.code)
    }
    if(working&&!outdoors.map&&!specimen&&/^(Key[WASD]|Arrow\w+|ShiftLeft|ShiftRight)$/.test(e.code)){
      if(e.code.startsWith('Arrow'))e.preventDefault()
      keys.add(e.code)
    }
    return
  }
  if(walking&&!specimen&&e.code==='KeyE'){
    if(!e.repeat)workAt()
    return
  }
  if(home){
    if(!e.repeat){
      if(e.code==='KeyG')desk.weather('wind')
      if(e.code==='KeyM'||e.code==='Escape')desk.back()
      if(e.code==='KeyV')desk.eye()
      if(e.code==='KeyH')desk.hideControls()
      if(e.code==='KeyE'&&desk.section==='walk')desk.interact()
      if(e.code==='Space'&&!e.target.matches('button')){e.preventDefault();play();desk.weather()}
    }
    if(desk.section==='walk'&&/^(Key[WASD]|Arrow\w+|ShiftLeft|ShiftRight)$/.test(e.code)){
      if(e.code.startsWith('Arrow'))e.preventDefault()
      keys.add(e.code)
    }
    return
  }
  if(e.code==='KeyM'){if(!e.repeat)openHome();return}
  if((e.code==='Enter'||e.code==='Space')&&e.target.matches('button')&&e.target.matches(':focus-visible'))return
  if(e.repeat)return
  if(e.code==='Space'){e.preventDefault();play()}
  if(e.code==='Digit1')change(false)
  if(e.code==='Digit2')change(true)
  if(e.code==='Digit3')visitFarm()
  if(e.code==='Digit8')fields(!country)
  if(country&&e.code==='BracketLeft')pickCrop(selection-1)
  if(country&&e.code==='BracketRight')pickCrop(selection+1)
  if(e.code==='Digit4')tour(1)
  if(e.code==='Digit5')tour(2)
  if(e.code==='KeyC')walking==='rows'?inspectCrop():portrait()
  if(lens&&e.code==='BracketLeft')portrait(-1)
  if(lens&&e.code==='BracketRight')portrait(1)
  if(e.code==='KeyG')$('#wind').click()
  if(e.code==='KeyF')free(!explore)
  if(e.code==='KeyR')$('#restart').click()
  if(e.code==='KeyK')switchWalk()
  if(e.code==='Digit6')beginWalk('garden')
  if(e.code==='Digit7')beginWalk('house')
  if(e.code==='KeyB')beginWalk('barn')
  if(e.code==='KeyV')switchEye()
  if(walking&&e.code==='Enter'){e.preventDefault();enter()}
  if(e.code==='KeyH')document.body.classList.toggle('idle')
  if(e.code==='Escape'){if(specimen)inspectCrop();else if(country)fields(!!walking||explore);else if(walking)tour(site);else free(false)}
  if(/^(Key[WASDQE]|Arrow\w+)$/.test(e.code)&&!explore&&!walking)free(true)
  if(specimen&&/^(Key[WASD]|Arrow\w+)$/.test(e.code))inspectCrop()
  keys.add(e.code);dirty=true
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{keys.clear();steering=null;joystick.set(0,0)})
addEventListener('pointermove',wake)
addEventListener('pointerdown',wake)
surface.onpointerdown=e=>{
  if(busy)return
  surface.setPointerCapture(e.pointerId)
  steering=[e.clientX,e.clientY]
}
surface.onlostpointercapture=()=>steering=null
surface.onpointermove=e=>{
  if(!steering)return
  const sx=(e.clientX-steering[0])*camera.fov*.000066,sy=(e.clientY-steering[1])*camera.fov*.000066
  steering=[e.clientX,e.clientY]
  if(home)home.steer(sx,sy)
  else if(specimen){
    yawPitch.x=clamp(yawPitch.x-sx,-1.03,1.03)
    yawPitch.y=clamp(yawPitch.y+sy,-.62,.79)
  }else if(walking)guest.steer(sx,sy)
  else if(explore){
    camera.rotation.y-=sx
    camera.rotation.x=clamp(camera.rotation.x-sy,-1.52,1.52)
  }else{
    yawPitch.x-=sx
    yawPitch.y=clamp(yawPitch.y-sy,-1.48,1.48)
  }
  dirty=true
}
surface.onwheel=e=>{
  e.preventDefault()
  zoom=clamp(zoom*Math.exp(.0009*e.deltaY),.5,1.68);dirty=true;wake()
}
const stick=$('#stick')
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
stick.onpointermove=e=>{
  if(!stick.hasPointerCapture(e.pointerId))return
  const rc=stick.getBoundingClientRect()
  joystick.set((e.clientX-rc.left-rc.width/2)/32,(e.clientY-rc.top-rc.height/2)/32)
  if(joystick.length()>1)joystick.normalize()
  stick.firstElementChild.style.transform='translate('+joystick.x*28+'px,'+joystick.y*28+'px)'
}
stick.onlostpointercapture=()=>{joystick.set(0,0);stick.firstElementChild.style.transform=''}
if(capture){
  // Include the landscape and depth-of-field pass in frame statistics.
  renderer.info.autoReset=false
  document.body.classList.add('clean')
  window.frameAt=async(name,t,evening=0,snow=false,yard=false,wind=1,cameraTime=t,stop=0,portrait=0,foot='',first=false)=>{
    await warmPhotos(renderer)
    if(home&&(foot!=='home'||(name==='rail')!==rail))releaseHome()
    if((name==='rail')!==rail)await change(!rail)
    specimen=null
    country=foot==='air'||foot==='rows'
    if(foot==='home'){
      if(walking)free(false)
      home=world.home??=smallholding(world,rail)
      home.root.visible=true
      const snapshot=JSON.stringify(first.state)
      if(!desk||desk.section!==first.section||desk.stop!==stop||desk.current!==world||desk.snapshot!==snapshot){
        desk={section:first.section,stop,current:world,snapshot}
        home.sync(first.state)
        home.focus(first.section,stop)
      }
      stop=0
    }else if(foot==='rows'){
      if(walking!=='rows'||selection!==stop)pickCrop(stop)
      guest.shot('rows',first==='plant'?0:cameraTime,first)
      if(first==='plant'){
        specimen=world.harvest.specimen(selection,guest.state())
        closeStart=t-cameraTime
      }
    }else if(foot&&foot!=='air'){
      if(walking!==foot)beginWalk(foot)
      guest.shot(foot,cameraTime,first)
    }else if(walking)free(false)
    farm=yard&&!country;site=country?0:stop;lens=portrait;lensStart=farmStart=t-cameraTime;windLevel=wind
    clock=t;light=dusk=evening;flurries=snow
    renderer.info.reset()
    draw(0)
    return {position:camera.position.toArray(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,trees:world.trees.total}
  }
}
change(initial).then(()=>{
  requestAnimationFrame(loop)
  const launch=params.get('view')??document.documentElement.dataset.open
  if(!capture&&launch==='home')openHome()
  if(!capture&&launch==='land')workAt(lastLand[+rail])
  // Start the second valley once the first full-resolution frame is on screen.
  const later=!initial
  function preload(){
    entry(later).then(other=>{
      if(capture)return
      const queue=[...worlds[+initial].holdings,...other.holdings]
      function warm(){
        if(queue.some(field=>field.idle())||worlds[+initial].lamps.idle()||other.lamps.idle())defer(warm)
        else guest??=visitor()
      }
      defer(warm)
    }).catch(e=>{
      staging[+later]=null
      console.warn('Will retry the second valley when selected',e.message)
    })
  }
  const defer=task=>'requestIdleCallback' in window?requestIdleCallback(task,{timeout:900}):setTimeout(task,100)
  // Give the fully rendered image time to reach the screen before the next
  // valley decodes its model buffers and starts two more background jobs.
  requestAnimationFrame(()=>{
    if('requestIdleCallback' in window)requestIdleCallback(preload,{timeout:600})
    else setTimeout(preload,350)
    if(!capture)warmPhotos(renderer,defer).then(()=>{dirty=true}).catch(e=>console.warn('Crop photos',e.message))
  })
})
