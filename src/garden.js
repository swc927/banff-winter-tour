// A heated market garden on each main farm. Local y=0 is the snow surface.
// Keep the central aisle and both the frame and the doorway at human scale.
import * as T from 'three'
import {cropGrip} from './grips.js'
import {randomSource} from './elevation.js'
import {timberGrain} from './farm.js'
import {Plant,plantCrops} from './crops.js'
import {plantLibrary} from './field-plants.js'
import {gardenBeds,gardenTotal} from './yard-ids.js'
import {crops} from './acreage.js'
import {seeds} from './homestead.js'
const {sin,cos,atan2,hypot,PI}=Math
const iron=0x354e4d,wood=0xb67c50,snow=0xeff6ff
const plane=new T.PlaneGeometry(1,1),cube=new T.BoxGeometry()
const pot=new T.CylinderGeometry(.93,.73,1,18),rod=new T.CylinderGeometry(1,1,1,12)
const fruit=new T.SphereGeometry(1,12,8)
const up=new T.Vector3(0,1,0)
const crumb=new T.IcosahedronGeometry(1),icicle=new T.ConeGeometry(1,1,7)
const names=['Tomato','Plum tomato','Red pepper','Gold pepper','Savoy','Red cabbage','Lettuce','Carrot','Basil','Kale']
const swatches=['#983a24','#a54032','#b04a24','#c48b23','#6a8438','#7e334c','#72914c','#cd7426','#3b6943','#476d60']
const varieties=['Kale','Savoy','Red cabbage','Lettuce','Carrot','Leek','Beetroot','Chard','Pumpkin','Sunflower','Wheat','Lavender']
for(const name of [...varieties,'To sow'])if(!names.includes(name))names.push(name)
const findBed=(x,z)=>gardenBeds[(z>4?6:z>=1.54?4:z>=-.24?2:0)+(x>0?1:0)]
let ink
function nurserySigns(group,tags){
  // All printed faces sample a single print sheet, shared by the two valleys.
  if(!ink){
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=2048
    const c=canvas.getContext('2d')
    c.fillStyle='#f3e6bf';c.fillRect(0,0,1024,2048)
    c.textAlign='center';c.textBaseline='middle'
    names.forEach((name,i)=>{
      const x=(i%2)*512,y=Math.floor(i/2)*200
      c.fillStyle=swatches[i]??(name==='To sow'?'#876842':'#506f38');c.fillRect(x+14,y+11,484,18)
      c.fillStyle='#251e14';c.font='bold 86px Arial, sans-serif'
      c.fillText(name,x+256,y+111,451)
      for(const end of [28,484]){
        c.beginPath();c.arc(x+end,y+170,6,0,2*PI);c.fill()
      }
    })
    const sheet=new T.CanvasTexture(canvas)
    sheet.colorSpace=T.SRGBColorSpace;sheet.anisotropy=8
    ink=new T.MeshLambertMaterial({map:sheet})
  }
  const pos=[],uv=[],index=[]
  const v=new T.Vector3()
  function print(name,a,b){
    const k=names.indexOf(name)
    if(k<0)throw Error('Unknown crop on plant label')
    return [(512*(k%2)+256+a*249)/1024,1-(200*Math.floor(k/2)+100-b*96)/2048]
  }
  for(const {x,y,z,q,name} of tags){
    const base=pos.length/3
    for(const a of [-1,1])for(const b of [-1,1]){
      v.set(.129*a,.049*b,.009).applyQuaternion(q)
      pos.push(x+v.x,y+v.y,z+v.z)
      uv.push(...print(name,a,b))
    }
    index.push(base,base+2,base+1,base+2,base+3,base+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  const cards=new T.Mesh(g,ink)
  cards.name='Kitchen garden · plant labels'
  cards.receiveShadow=true
  group.add(cards)
  return beds=>{
    let slot=0
    for(const {x,z,name} of tags){
      const bed=beds[findBed(x,z).id]
      const label=bed===undefined?name:bed?varieties[bed.crop]:'To sow'
      for(const a of [-1,1])for(const b of [-1,1])g.attributes.uv.setXY(slot++,...print(label,a,b))
    }
    g.attributes.uv.needsUpdate=true
  }
}
function snowLip(group,wall,mat){
  // The lower surface follows the glazing. Meltwater rolls the outside
  // edge over the gutter, leaving a thin, broken line of hanging ice.
  const pos=[],colors=[],index=[]
  for(const s of [-1,1]){
    const base=pos.length/3
    for(let i=0;i<=112;i++){
      const z=8.25*(i/112-.5),w=.24+.056*sin(2*z+s)+.036*sin(5.22*z)+.021*sin(24*z)
      const h=.095+.021*sin(3*z-s)+.009*sin(17*z)+.007*sin(32*z)
      const rim=.084+.022*sin(4*z)+.009*sin(32*z+s)
      const profile=[[-w,.007,.78],[-w*.88,.43*h,.95],[-w*.33,.94*h,1.03],
        [.014,1.1*h,1],[rim*.82,.83*h,.97],[rim,.38*h,.94],
        [rim*.89,-.13*h,.83],[.045,-.41*h,.73],[-.026,.006,.69]]
      const n=profile.length
      for(const [j,[u,y,shade]] of profile.entries()){
        pos.push(s*(3.1+u),wall-.413*u+y,z)
        colors.push(.88*shade,.92*shade,shade)
        if(i>0){
          const a=base+(i-1)*n+j,b=base+(i-1)*n+(j+1)%n
          if(s>0)index.push(a,a+n,b,b,a+n,b+n)
          else index.push(a,b,a+n,b,b+n,a+n)
        }
      }
      if(i===0||i===112){
        const a=base+i*n
        for(let k=1;k<n-1;k++)index.push(...(s*(i-56)<0?[a,a+k,a+k+1]:[a,a+k+1,a+k]))
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(index);geometry.computeVertexNormals()
  const lip=new T.Mesh(geometry,mat)
  lip.castShadow=lip.receiveShadow=true
  group.add(lip)
}
function batches(group){
  const dummy=new T.Object3D(),sets=[]
  function add(geo,mat,shadow=true){
    const rows=[]
    sets.push({geo,mat,shadow,rows})
    return (x,y,z,w,h,d,tint,a=0,b=0,c=0)=>{
      dummy.position.set(x,y,z)
      dummy.scale.set(w,h,d)
      if(a.isQuaternion)dummy.quaternion.copy(a)
      else dummy.rotation.set(a,b,c,'YXZ')
      dummy.updateMatrix()
      rows.push([dummy.matrix.clone(),new T.Color(tint)])
    }
  }
  function finish(){
    for(const {geo,mat,shadow,rows} of sets){
      if(!rows.length)continue
      const mesh=new T.InstancedMesh(geo,mat,rows.length)
      rows.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c)})
      mesh.castShadow=mesh.receiveShadow=shadow
      if(mat.transparent)mesh.renderOrder=2
      group.add(mesh)
    }
  }
  return {add,finish}
}
export function garden(yard,rail,glass){
  const patch=new T.Group()
  patch.name='Winter kitchen garden'
  patch.position.set(10.2,0,-1.8);yard.add(patch)
  const r=randomSource(rail?2216:9231)
  const {add,finish}=batches(patch)
  const tags=[],drip=add(icicle,new T.MeshStandardMaterial({roughness:.16,metalness:.08}))
  const grit=add(crumb,new T.MeshLambertMaterial({flatShading:true}))
  const paint=new T.MeshStandardMaterial({metalness:.31,roughness:.34})
  const matte=new T.MeshLambertMaterial()
  const box=add(cube,paint),railWood=add(cube,new T.MeshLambertMaterial({map:timberGrain()}))
  const metal=add(rod,paint),clay=add(pot,matte),bulb=add(rod,new T.MeshBasicMaterial(),false)
  const ball=add(fruit,matte),pane=add(plane,glass,false)
  const pipe=(a,b,w,col=iron)=>{
    const v=new T.Vector3().fromArray(b).sub(new T.Vector3(...a))
    metal((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,v.length(),w,col,
      new T.Quaternion().setFromUnitVectors(up,v.normalize()))
  }
  const green=rail?0x35524a:0x485d59
  const rise=1.28,wall=2.61,peak=wall+rise
  snowLip(patch,wall,new T.MeshLambertMaterial({vertexColors:true}))
  for(let j=0;j<36;j++){
    const z=-4.03+.225*j
    railWood(0,.018,z,.058,2.16,.218,[0x83614e,0x967459,0x9b795f,0x95694d][j%4],0,0,PI/2)
    for(const x of [-.84,.84])metal(x,.048,z,.009,.004,.009,0x45352b)
  }
  const sides=[-1,1]
  for(const s of sides){
    // Pitch the pane across its width after laying it along the ridge.
    const roof=new T.Quaternion().setFromEuler(new T.Euler(-PI/2,0,-s*atan2(rise,3.1),'ZXY'))
    for(let j=0;j<=8;j++){
      const z=-4.1+j*1.025
      box(3.1*s,wall/2,z,.066,wall,.066,green)
      pipe([s*3.22,wall-.05,z],[0,peak,z],.042,green)
      if(j===8)break
      pane(3.1*s,1.54,z+.5125,1.025,2.113,1,0xffffff,0,s*PI/2)
      pane(1.55*s,(peak+wall)/2,z+.5125,hypot(3.1,rise),1.03,1,0xffffff,roof)
      // Broken snow lip along the eave, with hanging ice on the colder side.
      for(let k=0;k<4;k++){
        const u=z+.135+k*.255
        const len=.057+r()*.19,w=.009+r()*.012
        if(r()<.54)drip(3.162*s,wall-.02-len/2,u,w,len,w,0xc0d7dd,PI)
      }
    }
    for(const y of [.53,1.6,2.6])box(s*3.1,y,0,.085,.063,8.36,green)
    for(const f of [.36,.68])box(s*3.1*f,peak-rise*f,0,.052,.05,8.38,green)
    for(let k=0;k<4;k++)railWood(s*3.1,.064+.131*k,0,.11,.126,8.24,wood)
    for(let j=0;j<3;j++)pipe([s*3.1,wall-.56,-4+j*4],[s*2.22,wall+.36,-4+j*4],.029)
    // Suspended lighting, irrigation and radiator runs.
    for(const y of [.29,.44,.56])metal(s*2.87,y,0,.041,8,.041,0x632d1e,PI/2)
    for(const z of [-2.39,.24,2.89]){
      for(const end of [-1,1])pipe([s*1.65,2.41,z+end*.85],[s*1.65,3.18,z+end*.85],.009)
      box(s*1.65,2.488,z,.214,.089,2.03,iron)
      bulb(s*1.65,2.421,z,.035,1.92,.035,0xffedbc,PI/2)
    }
    // Glazed front with a permanently clear double entrance.
    for(const f of [-1,1]){
      for(const x of [1.01,2.05,3.1])box(x*s,wall/2,4.1*f,.08,wall,.089,green)
      for(const y of [.5,1.54,wall])box(2.06*s,y,4.1*f,2.08,.07,.082,green)
      pane(2.065*s,1.56,4.1*f,2.05,2.1,1,0xffffff,0,f===1?0:PI)
      for(let k=0;k<4;k++)railWood(s*2.05,.064+.131*k,4.1*f,2.08,.125,.095,wood)
      for(let j=0;j<8;j++){
        const x=.3875*(j+.5),h=rise*(1-x/3.1)
        pane(s*x,wall+h*.5,4.1*f,.394,h,1,0xffffff,0,f===1?0:PI)
        if(j%2===0)box(s*(x-.19375),wall+h*.5+.04,4.1*f,.038,h+.088,.051,iron)
      }
    }
    for(const x of [1.04,2.07])box(s*x,1.19,4.203,.074,2.38,.065,green)
    for(const y of [.08,.54,1.52,2.33])box(s*1.56,y,4.203,1.074,.065,.088,green)
    box(s*1.143,1.11,4.344,.036,.33,.045,0xbe995e)
    for(const h of [.96,1.26])box(s*1.143,h,4.291,.035,.033,.128,iron)
    for(const z of [-1.75,.97,3.61])pipe([s*3.1,1.61,z],[s*3.1,2.6,z-1.87],.015)
  }
  box(0,peak,0,.136,.105,8.48,iron)
  box(0,2.48,4.19,4.48,.12,.121,iron)
  box(0,2.605,4.17,6.52,.108,.133,green)
  pane(0,1.325,-4.1,2.12,2.65,1,0xffffff,0,PI)
  box(0,1.32,-4.1,.087,2.64,.079,green)
  box(0,2.62,-4.1,6.48,.124,.094,green)
  for(const z of [-3.98,-1.86,.17,2.2,4.07])box(0,wall,z,6.25,.056,.064,iron)
  // Faces tilt up toward eye height. The list follows the nearest row in
  // crops.js, including the alternating cabbage varieties in the two yards.
  function stake(x,y,z,name,yaw){
    railWood(x,y+.056,z,.034,.282,.025,0xd0b284,0,yaw)
    const q=new T.Quaternion().setFromEuler(new T.Euler(-.34,yaw,0,'YXZ'))
    const a=x+.024*sin(yaw),b=z+.024*cos(yaw)
    railWood(a,y+.179,b,.269,.107,.016,0xe8cd94,q)
    tags.push({x:a,y:y+.179,z:b,name,q})
  }
  function bed(x,z,w,d,y,out){
    const s=x<0?-1:1,board=[0x905938,0xad7149,0xa56840,0xbd8153,0xa7673e]
    railWood(x,y*.5,z,w*2,y,d*2,0x37251c)
    for(const side of sides){
      for(let j=0;j<4;j++){
        const h=(j+.5)*(y+.06)/4
        // Turn local Y along the board so the grain spans the long face.
        railWood(x+side*w,h,z,.065,2*d,y/4+.008,board[j+(s>0?1:0)],PI/2)
        railWood(x,h,z+side*d,y/4+.008,2*w+.08,.064,board[4-j],0,0,PI/2)
        if(j<3)railWood(x+side*w,h+(y+.06)/8,z,.057,2*d,.008,0x402d20,PI/2)
        for(const end of sides)metal(x+end*(w-.049),h,z+side*(d+.033),.009,.007,.009,0x584534,PI/2)
      }
      const posts=out?[-d+.06,d-.06]:[-d+.06,-1.405,1.569,d-.06]
      for(const k of posts){
        const a=x+side*(w+.033)
        railWood(a,y*.51,z+k,.082,y+.122,.093,0x835334)
        for(let j=0;j<4;j++){
          const h=(j+.5)*(y+.06)/4
          metal(a+side*.042,h,z+k,.013,.004,.013,0x574739,0,0,PI/2)
          metal(a+side*.046,h,z+k,.008,.006,.008,0xb3a984,0,0,PI/2)
        }
      }
      if(out)for(let j=0;j<12;j++)ball(x+side*w,y+.056,z+.2*j-1.12,.097,.04,.16,snow)
      metal(x+side*w*.44,y+.009,z,.011,2*d,.011,0x24211c,PI/2)
    }
    if(out)stake(x,y,z+d+.045,'Kale',0)
    else{
      const row=s<0?['Tomato','Plum tomato','Tomato','Plum tomato']:['Red pepper','Gold pepper','Red pepper','Gold pepper']
      const list=row.map((name,i)=>[-2.67+.731*i,name])
      if(s<0)list.push([.02,rail?'Red cabbage':'Savoy'],[.53,rail?'Savoy':'Red cabbage'],[2.1,'Lettuce'])
      else list.push([.23,'Carrot'],[1.07,'Carrot'],[2.01,'Basil'],[3.03,'Basil'])
      for(const [k,name] of list)stake(x-s*(w+.042),y,k,name,-s*(PI/2-.29))
    }
    // Angular bark, pebbles and pale grit vary in size and depth.
    const mix=[0x4d3321,0x523725,0x312419,0x291e16,0x805333,0x39261c]
    for(let j=0;j<d*398;j++){
      const size=.005+.041*r()**2,pale=j%11===0
      grit(x+(r()-.5)*1.91*w,y+.001,z+(r()-.5)*1.92*d,
        pale?.007:size,.004+.009*r(),pale?.005:.007+.016*r(),
        pale?0xb29265:mix[j%mix.length],.25*r(),6.28*r(),.34*r())
    }
  }
  for(const s of sides){bed(1.93*s,.21,.81,3.4,.79,false);bed(2.26*s,6.06,.76,1.16,.48,true)}
  // Worktop with pots and a watering can at the closed end.
  for(const x of [-.89,.89])railWood(x,.436,-3.75,.082,.872,.082,iron)
  railWood(0,.916,-3.75,2.39,.094,.59,wood)
  for(let i=0;i<6;i++){
    const x=-.947+.241*i
    for(let j=0;j<1+i%3;j++){
      clay(x,1.046+j*.056,-3.73,.113,.174,.113,0xa55331)
      metal(x,1.117+j*.056,-3.73,.118,.037,.118,0xc66a43)
      metal(x,1.139+j*.056,-3.73,.097,.012,.097,0x3e251a)
    }
  }
  metal(.732,1.112,-3.79,.164,.29,.164,0x628587)
  pipe([.82,1.005,-3.79],[1.19,1.34,-3.79],.032,0x638081)
  for(let i=0;i<9;i++){
    const point=n=>[.73+.184*cos(n*PI/9),1.207+.25*sin(n*PI/9),-3.79]
    pipe(point(i),point(i+1),.013,0x729b98)
  }
  // A potting fork with a wooden grip rests between the pots and the can.
  railWood(.316,.987,-3.89,.04,.17,.041,0xc58b50,PI/2)
  metal(.316,.989,-3.798,.018,.039,.018,0x9e7442,PI/2)
  pipe([.316,.989,-3.786],[.316,.973,-3.67],.007,0x5c6262)
  box(.316,.973,-3.67,.098,.011,.012,0x656864)
  for(const x of [.276,.316,.356]){
    pipe([x,.973,-3.67],[x,.975,-3.568],.005,0x626762)
    pipe([x,.975,-3.568],[x,.987,-3.526],.004,0x88887a)
  }
  finish()
  let update,beds={},picked={}
  function prepare(){
    if(update)return false
    const signs=nurserySigns(patch,tags)
    update=tendGarden(patch,rail,signs)
    update(beds,picked)
    return true
  }
  // Do not force the greenhouse to load during the opening flyover.
  prepare.sync=(data,bits={})=>{beds=data;picked=bits;update?.(data,bits)}
  prepare.sync.nearest=(id,x,z)=>{prepare();return update.nearest(id,x,z)}
  prepare.sync.lift=(plant,progress)=>update?.lift(plant,progress)
  return prepare
}

// Keep the authored pairs of tomatoes, peppers and mixed cabbage in untouched
// rows. Compact the original instance lists as beds are picked, preserving
// exactly the same placement when another saved household is loaded.
let sprout
function seedling(){
  if(!sprout){
    const p=new Plant(234)
    p.stick([0,-.01,0],[0,.064,0],.004,0x7d9646,.003)
    for(let i=0;i<4;i++){
      p.leaf([0,.056,0],i*PI/2,i%2?.035:.07,.038,.035,0x7da542,.009,.18,.17,10,6)
    }
    sprout=p.geometry()
  }
  return sprout
}
// A tray of lettuces can overlap the end of the cabbage bed by several
// centimetres. The authored species identifies the right bed despite jitter.
const home={tomato:'tomatoes',plum:'tomatoes',pepper:'peppers',gold:'peppers',
  savoy:'cabbage',red:'cabbage',lettuce:'lettuce',carrot:'carrots',basil:'basil'}
const grips={grain:.31,carrot:.083,basil:.14,sunflower:.39}
export function tendGarden(patch,rail,signs){
  plantCrops(patch,rail)
  const sequence={}
  const originals=patch.children.filter(n=>n.name.startsWith('Garden · '))
  const initial=originals.flatMap(plant=>[plant,...plant.children]).map(mesh=>{
    const slots=[],type=mesh.name.split(' · ')[1]
    const vine=mesh.children.some(c=>c.name.startsWith('Ripe · '))
    for(let i=0;i<mesh.count;i++){
      const m=new T.Matrix4()
      mesh.getMatrixAt(i,m)
      const id=home[type]??findBed(m.elements[12],m.elements[14]).id
      const slot=vine?null:sequence[id]??0
      if(!vine)sequence[id]=slot+1
      slots.push({m,id,slot,type})
    }
    return {mesh,slots,vine}
  })
  const {material,customDepthMaterial}=initial[0].mesh
  const changed=new Map(),o=new T.Object3D()
  const wet=new T.MeshStandardMaterial({color:0x281a12,roughness:.39})
  const standing=new Map()
  function put(mesh,m,id,slot,type,ripe){
    if(ripe){
      const b=gardenBeds.find(b=>b.id===id)
      const crop=type==='plum'?'tomato':type==='gold'?'pepper':type
      const grip=mesh.name.startsWith('Ripe · ')?m.elements[13]-b.y:grips[crop]??cropGrip(crop)
      standing.get(id).push({mesh,index:mesh.count,m,id,slot,crop,cultivar:type,
        u:m.elements[12],v:m.elements[14],y:b.y,grip})
    }
    mesh.setMatrixAt(mesh.count++,m)
  }
  let last
  function sync(beds,picked={}){
    const key=JSON.stringify(gardenBeds.map(b=>[beds[b.id]===undefined?false:beds[b.id],picked[b.id]??0]))
    if(last===key)return
    lift(null,0)
    if(last!==undefined)signs(beds)
    last=key
    for(const {id} of gardenBeds)standing.set(id,[])
    for(const batch of initial){
      const {mesh,slots,vine}=batch
      if(vine){
        // Original vines stay rooted until the last fruit is collected.
        // A cleared bed always looks the same on reload and after sowing.
        mesh.visible=beds[slots[0].id]===undefined
        continue
      }
      mesh.count=0
      for(const {m,id,slot,type} of slots)if(beds[id]===undefined&&!(picked[id]&(1<<slot))){
        put(mesh,m,id,slot,type,true)
      }
      mesh.visible=mesh.count>0
      mesh.instanceMatrix.needsUpdate=true
      mesh.boundingSphere=null
    }
    for(const b of gardenBeds){
      const bed=beds[b.id]
      let kit=changed.get(b.id)
      if(!kit&&!bed)continue
      if(!kit){
        const soil=new T.Mesh(cube,wet)
        soil.position.set(b.x,b.y+.003,b.z)
        soil.scale.set(b.width,.009,b.end-b.start-.014)
        soil.receiveShadow=true
        // Inherit the sheltered colour and depth shaders. Instance height
        // identifies glasshouse plants versus the two boxes in the snow.
        const row=new T.InstancedMesh(seedling(),material,15)
        row.name='Sown · '+b.id
        row.customDepthMaterial=customDepthMaterial
        row.castShadow=row.receiveShadow=true
        patch.add(soil,row)
        changed.set(b.id,kit={soil,row})
      }
      const {soil,row}=kit
      soil.visible=!!bed?.watered
      row.visible=!!bed
      if(!bed)continue
      const [type]=crops[bed.crop],wide=type==='squash'
      const cols=wide?1:2,rows=gardenTotal(b.id,bed.crop,false)/cols
      const ratio=bed.growth/seeds[bed.crop].days
      row.geometry=ratio?plantLibrary(b.side+1)[type].geometry:seedling()
      row.count=0
      for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
        const slot=j*cols+k
        if(picked[b.id]&(1<<slot))continue
        const x=b.x+(k+.5-cols*.5)*.697
        const z=b.start+(b.end-b.start)*(j+.5)/rows
        const a=x*8.9+z*3.8
        o.position.set(x+.025*sin(a),b.y-.003,z+.027*cos(a))
        o.rotation.y=type==='sunflower'?.55*sin(a)-b.side*.78:a
        o.scale.setScalar((ratio?.19+.67*ratio:1)*(.958+.065*sin(7*a))*(wide?.74:1))
        o.updateMatrix()
        put(row,o.matrix.clone(),b.id,slot,type,ratio===1)
      }
      row.instanceMatrix.needsUpdate=true
      row.boundingSphere=null
    }
  }
  // The hand stays above the lip of the bed. Extend a telescopic cultivator
  // for the back rows rather than walking through glass or standing in soil.
  function nearest(id,x,z){
    const b=gardenBeds.find(b=>b.id===id)
    let best=null,distance=Infinity
    const gx=x-10.2,gz=z+1.8
    for(const {u,v,y,slot,grip,crop,cultivar} of standing.get(id)??[]){
      const d=hypot(u-gx,v-gz)
      if(d>=distance)continue
      const outside=b.outdoor&&gx*b.side>=3.11
      let handX=b.side*(b.outdoor?(outside?3.05:1.39):1.04)
      let handZ=Math.max(-2.55,v)
      if(b.outdoor&&gz>7.31&&Math.abs(gx-b.x)<1.07){handX=u;handZ=7.17}
      distance=d
      best={id,x:10.2+handX,y,z:-1.8+handZ,rootX:10.2+u,rootZ:-1.8+v,
        slot,grip,crop,cultivar,distance}
    }
    return best
  }
  const swing=new T.Matrix4(),axis=new T.Vector3()
  let held,picker
  function lift(plant,progress){
    if(!plant||progress<=0||held&&(held.id!==plant.id||held.slot!==plant.slot)){
      if(held){
        held.mesh.setMatrixAt(held.index,held.m)
        held.mesh.instanceMatrix.needsUpdate=true
        held=null
      }
      if(picker)picker.visible=false
      if(!plant||progress<=0)return
    }
    held??=standing.get(plant.id)?.find(row=>row.slot===plant.slot)
    if(!held)return
    const {mesh,m,index,u,v,y,grip}=held
    const dx=plant.x-plant.rootX,dz=plant.z-plant.rootZ
    const reach=hypot(dx,dz),a=atan2(-dz,-dx)
    const t=Math.max(0,Math.min(1,(progress-.2)/.8)),pull=t*t*(3-2*t)
    const height=.15*pull+.044*sin(PI*pull)
    swing.makeRotationAxis(axis.set(-cos(a),0,sin(a)),.17*sin(PI*t)).multiply(m)
    swing.setPosition(u+dx*pull,m.elements[13]+height,v+dz*pull)
    mesh.setMatrixAt(index,swing)
    mesh.instanceMatrix.needsUpdate=true
    if(reach>.16){
      picker??=cultivator(patch)
      picker.visible=true
      picker.position.set(u+dx,y+grip+height,v+dz)
      picker.rotation.y=a
      picker.scale.z=Math.max(.018,reach*Math.min(1,progress*5)*(1-pull))
    }
  }
  sync({})
  return Object.assign(sync,{nearest,lift})
}

// A brass ferrule, two curved steel tines and the sliding hardwood shaft
// share a single instance buffer, created only on the first long reach.
function cultivator(group){
  const mesh=new T.InstancedMesh(rod,new T.MeshStandardMaterial({metalness:.44,roughness:.32}),7)
  const dummy=new T.Object3D()
  let i=0
  function bar(x,y,z,u,v,w,r,color){
    const d=new T.Vector3(u-x,v-y,w-z)
    dummy.position.set((u+x)/2,(v+y)/2,(w+z)/2)
    dummy.scale.set(r,d.length(),r)
    dummy.quaternion.setFromUnitVectors(up,d.normalize())
    dummy.updateMatrix()
    mesh.setMatrixAt(i,dummy.matrix)
    mesh.setColorAt(i++,new T.Color(color))
  }
  bar(0,0,0,0,0,.52,.017,0x98572b)
  bar(0,0,.48,0,0,.55,.02,0xc08437)
  bar(0,0,.55,0,0,.92,.012,0x989790)
  for(const s of [-1,1]){
    bar(0,0,.92,.051*s,0,.954,.008,0xd3d9e0)
    bar(.051*s,0,.954,.038*s,-.044,1.048,.008,0xd3d9e0)
  }
  mesh.castShadow=mesh.receiveShadow=true
  group.add(mesh)
  return mesh
}
