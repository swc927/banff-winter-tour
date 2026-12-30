// Yard actions use the same local X/Z frame as the visitor. A group can be
// tended from the closest animal, even when the pen contains several breeds.
import {Vector3} from 'three'
import {gardenBeds,yardIds} from './yard-ids.js'
import {destinations} from './visit.js'
import {herd} from './holdings.js'
import {fields} from './fields.js'
import {Skin,cos,sin} from './sculpt.js'

const breeds={pigs:'pig',rabbits:'rabbit',goats:'goat',hens:'hen',rooster:'rooster',geese:'goose'}
const actors={carrier:'Pail carrier',handler:'Feeding worker',collie:'Border collie'}
const appleTrees=[[-1.87,-1.26]]
for(const x of [-5.8,-3.8,5.8])for(const z of [-3.3,1.1,5.44])appleTrees.push([x+.22,z])
for(const x of [8.7,12.45])for(let i=0;i<5;i++)appleTrees.push([x,-10.9+i*4.27])

function anchors(rail){
  const {garden,barn}=destinations(rail)
  const spots={
    horse:[[-4.15,1.05],[-2.89,1.39]],cattle:[[4.35,.62],[4.4,-1.72]],
    sheep:[[-1.45,-.24],[.06,-.61],[-1.23,-1.52],[-.67,-2.12]],
    'barn-left':[barn.at(-1.95,.24)],'barn-right':[barn.at(1.95,-3.36)],
    apples:appleTrees
  }
  for(const b of gardenBeds)spots[b.id]=[garden.at(b.x-b.side*b.width/2,b.z)]
  for(const t of yardIds(rail))if(t.site&&t.kind==='feed'){
    const rows=herd[fields[+rail][t.site-1].id]
    spots[t.id]=rows.filter(([kind])=>breeds[t.id]===kind).map(([,x,z])=>[x,z])
  }
  return {spots,garden,barn}
}
const maps=[anchors(false),anchors(true)]
const reaches={horse:2.64,cattle:2.85,sheep:2.54,collie:2.39,carrier:2.84,
  handler:2.65,'barn-left':2.95,'barn-right':2.95,apples:2.26}
const positions=new WeakMap()
function moving(world){
  let result=positions.get(world)
  if(!result){
    const yard=world.lamps.yard
    result=Object.fromEntries(Object.entries(actors).map(([k,name])=>[k,yard.getObjectByName(name).position]))
    positions.set(world,result)
  }
  return result
}
export function yardTargets(world,rail,site,visitor,all=false){
  const {x,z}=visitor,{spots,barn,garden}=maps[+rail]
  const [gx,gz]=garden.local(x,z),[bx,bz]=barn.local(x,z)
  const glass=Math.abs(gx)<1.04&&gz>=-3.2&&gz<4.1
  const stalls=Math.abs(bx)<1.96&&bz>=-4.8&&bz<6.08
  const targets=[]
  for(const t of yardIds(rail)){
    if(t.site!==site)continue
    const id=t.id
    let px,pz,d=Infinity,open=true,radius=reaches[id]??2.35
    if(actors[id]){
      const a=moving(world)[id]
      px=a.x;pz=a.z;d=Math.hypot(x-px,z-pz)
    }else{
      for(const [u,v] of spots[id]){
        const dist=Math.hypot(x-u,z-v)
        if(dist<d){d=dist;px=u;pz=v}
      }
      if(t.kind==='garden'){
        const outside=id.startsWith('kale-')
        open=outside?gz>=4.1:glass
        radius=outside?2.54:2.03
      }else if(id.startsWith('barn-'))open=stalls
    }
    const inRange=open&&d<=radius
    if(all||inRange){
      const target={...t,x:px,z:pz,distance:d,inRange}
      if(inRange&&(t.kind==='talk'||t.kind==='feed'))target.response=()=>respond(world,target)
      targets.push(target)
    }
  }
  return targets.sort((a,b)=>a.distance-b.distance)
}

// Apply a short glance over the freshly sampled pose. The actor rigs reset
// all three angles each frame. Never steer the walking path or the tool hand.
function respond(world,{id,kind,site,x,z}){
  const {lamps,holdings}=world
  const talk=kind==='talk'
  let head
  if(talk)head=lamps.yard.getObjectByName(id==='carrier'?'Carrier head':'Feeder head')
  else if(id.startsWith('barn-')){
    const name=id==='barn-left'?'Middle stall horse':'Rear stall horse'
    head=lamps.yard.getObjectByName(name)?.getObjectByName('Head')
  }else{
    const group=site?holdings[site-1].detail:lamps.yard.getObjectByName('Winter feeding')
    const name=breeds[id]??({horse:'horse',cattle:'cow',sheep:'Feeding ewe',collie:'Border collie'})[id]
    const distance=n=>Math.hypot(n.position.x-x,n.position.z-z)
    const animal=group.children.filter(n=>n.name===name).sort((a,b)=>distance(a)-distance(b))[0]
    head=animal?.getObjectByName('Head')
  }
  if(!head)return
  const start=performance.now(),end=talk?2.9:1.88
  const local=new Vector3()
  const fade=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)}
  let previous=0,yaw=0
  lamps.reaction=(walker,now=performance.now())=>{
    const t=(now-start)/1000
    if(t>=end||!walker?.parent){lamps.reaction=null;return}
    head.parent.worldToLocal(local.copy(walker.position)).sub(head.position)
    if(local.lengthSq()>49){lamps.reaction=null;return}
    const reach=talk?.95:.38,weight=fade(t/.37)*fade((end-t)/.47)
    const angle=Math.atan2(-local.z,local.x)
    const aim=Math.max(-reach,Math.min(reach,angle))
    yaw+=(aim-yaw)*(1-Math.exp(-8*(t-previous)))
    previous=t
    head.rotation.y+=weight*(yaw-head.rotation.y)*(talk?.9:.62)
    const incline=talk?-.038+.117*sin(7.4*t)+.026*sin(13*t):.088+.076*sin(6.7*t)
    head.rotation.z+=weight*(incline-(talk?head.rotation.z:0))
  }
}

// A filled trug persists near each feeding rail until morning. These positions
// are clear of the doors, the walking aisle and the centre of each herd.
function supplies(rail){
  const {barn}=maps[+rail]
  return {
    horse:[-2.52,1.64,1.04],sheep:[-.69,.48,.82],cattle:[3.94,1.53,1.09],
    collie:[-3.45,4.63,.68],'barn-left':[...barn.at(-2.14,.36),1,.055],
    'barn-right':[...barn.at(2.14,-3.25),1,.055],
    goats:[-.22,1.31,.94],hens:[-1.16,1.1,.62],rooster:[-.25,1.53,.59],
    geese:[1.62,1.15,.74],pigs:[.11,1.24,1.04],rabbits:[.13,1.07,.65],
    apples:[-2.86,-1.24,1.29]
  }
}
const trays=[supplies(false),supplies(true)]
const baskets=new WeakMap()
function basket(group,id){
  const skin=new Skin()
  const apple=id==='apples',greens=id==='rabbits'||id==='goats',dog=id==='collie'
  const rim=dog?0x828d88:0xb87c43
  skin.y([[0,.002,.002],[.006,.179,.179],[.02,.185,.185],
    [.167,.221,.221],[.174,.222,.222],[.177,.2,.2],[.13,.193,.193],[.13,.001,.001]],
    (x,y,z,q)=>y>.165?rim:dog?0x406b64:cos(q*16)>.65?0x7c4221:0xad6939,32)
  for(const y of [.037,.145])skin.y([[y,.192+.244*y,.192+.244*y],
    [y+.01,.195+.244*y,.195+.244*y]],0x48443c,32)
  skin.ell(0,.156,0,.201,.051,.201,dog?0x713724:0xb48938,0,0,16)
  const n=apple?11:greens?24:72
  for(let i=0;i<n;i++){
    const a=i*2.399,r=.18*Math.sqrt(i/n),x=r*cos(a),z=r*sin(a),y=.21-.041*i/n
    if(apple){
      skin.ell(x,y+.036,z,.052,.05,.051,i%3?0xb73c27:0xec902c,0,0,10)
      skin.rod([x,y+.072,z],[x+.009,y+.103,z],.005,0x4e3d22,.003,5)
    }else if(greens){
      skin.ell(x,y+.025,z,.041,.078,.026,i%3?0x79953c:0xeb7821,a,sin(a),7)
    }else{
      const col=dog?(i%3?0x944921:0xb2714a):(i%3?0xebc05e:0xc99433)
      skin.ell(x,y,z,.018,.012,.015,col,a,0,6)
    }
  }
  const mesh=skin.build(group)
  mesh.name='Daily basket · '+id
  return mesh
}
export function yardSync(world,rail,game){
  const data=game.yards[+rail]
  world.orchard?.sync(game)
  world.lamps.garden(data,game.bedPicks?.[+rail])
  let list=baskets.get(world)
  if(!list){list=new Map();baskets.set(world,list)}
  for(const {id,site,kind} of yardIds(rail)){
    if(kind!=='feed'&&kind!=='fruit')continue
    let mesh=list.get(id)
    if(!mesh&&data[id]){
      const group=site?world.holdings[site-1].detail.parent:world.lamps.yard
      mesh=basket(group,id)
      const [x,z,size,y=0]=trays[+rail][id]
      mesh.position.set(x,y,z)
      mesh.scale.setScalar(size)
      list.set(id,mesh)
    }
    if(mesh)mesh.visible=!!data[id]
  }
}
