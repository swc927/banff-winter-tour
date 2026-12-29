import * as T from 'three'
const v=new T.Vector3(),n=new T.Vector3()
const portrait=(label,root,feature,at,offset,fov)=>({label,root,feature,at,offset,fov})
export function subjects(yard){
  const head=(key)=>yard.getObjectByName(key)?.getObjectByName('Head')
  return [
    portrait('Feeding hay',null,yard.getObjectByName('Feeder head'),[.067,.09,0],[.96,.038,1.04],28),
    portrait('Pail carrier',yard.getObjectByName('Pail carrier'),yard.getObjectByName('Carrier head'),[.06,.09,0],[.21,.021,1.55],28),
    portrait('Horse',null,head('horse'),[.197,.012,0],[1.05,.16,1.57],37),
    portrait('Border collie',null,head('Border collie'),[.064,.004,0],[.72,.105,.79],33),
    portrait('Dairy cow',null,head('cow'),[.213,-.041,0],[-1.07,.147,1.48],36),
    portrait('Sheep',null,head('Feeding ewe'),[.081,.01,0],[.762,.301,.918],34)
  ]
}
const near={
 goat:['Goat',[.101,.104,0],[-.09,.19,1.54],36],
 hen:['Hen',[.022,.018,0],[-.04,.11,.86],34],
 rooster:['Rooster',[.027,.022,0],[.12,.14,.93],35],
 goose:['Goose',[.043,0,0],[-.12,.155,.989],37],
 pig:['Pig',[.14,-.04,0],[-.21,.29,1.61],36],
 rabbit:['Rabbit',[.05,.089,0],[-.058,.153,.904],36]
}
export function newSubjects(holding){
  const count=holding.site.id==='poultry'?3:2
  return holding.detail.children.slice(0,count).map((root,i)=>{
    const [name,at,position,field]=near[root.name]
    const label=i===1&&name==='Pig'?'Piglet':(name==='Goat'||name==='Rabbit')?name+' '+(i+1):name
    const scale=Math.min(1,root.scale.x)+(label==='Piglet'?.24:0)
    const offset=position.map((x,k)=>k===0&&i===1?-x*scale:x*scale)
    return portrait(label,root,root.getObjectByName('Head')||root,at,offset,field)
  })
}
export function closeCamera(lens,elapsed,camera,aim,floor){
  const {feature,at,offset}=lens
  if(!feature)throw Error('Missing portrait subject '+lens.label)
  feature.localToWorld(aim.fromArray(at))
  const a=.144*Math.sin(elapsed*.44)
  v.fromArray(offset).applyAxisAngle(n.set(0,1,0),a)
  // Keep a small amount of natural breathing in the frame.
  const y=aim.y
  if(lens.root?.name==='Pail carrier'){
    lens.root.getWorldPosition(n)
    aim.y=.37*y+.63*(n.y+1.5)
    // Lead the carrier from the outside of the bend, including his pause.
    v.x+=.43*Math.cos(elapsed*.39)
  }else if(lens.root){
    // Retain a fixed portion of the frame as small animals dip to feed.
    const rest={goat:1.01,pig:.46,hen:.36,goose:.58,rooster:.51,rabbit:.18}
    aim.y=.76*y+.24*(floor+rest[lens.root.name]*lens.root.scale.x)
  }
  camera.position.copy(aim).add(v)
  camera.position.y=Math.max(floor+.215,camera.position.y+.023*Math.cos(.743*elapsed))
  return lens.fov+1.04*Math.cos(.4*elapsed)
}
export function outlyingCamera(origin,kind,elapsed,camera,aim){
  const a=elapsed*Math.PI/16
  const far=.5+.5*Math.cos(a+.64)
  const little=kind==='orchard'||kind==='poultry'
  const distance=kind==='orchard'?2.23:little?3.3:4.85
  const height=kind==='dairy'?.856:little?.34:.53
  camera.position.set((1.11+far*2.2)*Math.sin(a+.38),height+.33+far*far*3.55,distance+far*far*11.3).add(origin)
  aim.set(.23+1.14*Math.sin(a-1.2),height+far*1.016,.366-1.78*far).add(origin)
  return 32+far*8
}
