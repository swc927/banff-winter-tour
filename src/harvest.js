import {cropGrip,method} from './grips.js'
import {fieldBorders} from './borders.js'
import {clump} from './mid-plants.js'
import * as T from 'three'
import {crops,estates,distanceToBlock} from './acreage.js'
import {plantLibrary,setBreeze} from './field-plants.js'
import {farmKit} from './machinery.js'
import {cultivation,shoots,plantAt} from './cultivation.js'
import {hash,address,isMarked} from './picking.js'

const {cos,sin,PI,round,min,max,abs,hypot}=Math
function layers(group,uniforms){
  const sets=[]
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  mat.onBeforeCompile=s=>{
    s.uniforms.harvestTime=uniforms.time;s.uniforms.harvestWind=uniforms.wind
    s.vertexShader='uniform float harvestTime,harvestWind;\n'+s.vertexShader.replace('#include <project_vertex>',`
      vec3 rootAt=instanceMatrix[3].xyz;
      float phi=dot(rootAt.xz,vec2(.36,.23));
      float wave=sin(harvestTime*2.3+phi)+.32*sin(harvestTime*3.6-phi*1.34);
      float bend=wave*.049*max(0.,position.y)*harvestWind*smoothstep(0.,.94,position.y*instanceMatrix[1].y);
      transformed.x+=bend*instanceMatrix[0].x/max(.1,length(instanceMatrix[0].xyz));
      transformed.z+=bend*instanceMatrix[2].x/max(.1,length(instanceMatrix[2].xyz));
      #include <project_vertex>`)
  }
  function mesh(g,m,n,detail){
    const set=new T.InstancedMesh(g,m,n)
    set.frustumCulled=false;set.castShadow=detail;set.receiveShadow=true;set.count=0
    set.instanceMatrix.setUsage(T.DynamicDrawUsage)
    group.add(set)
    return set
  }
  // Allocate instance buffers as each species comes into range. Keep them
  // across visits, but only upload the matrices used by the visible clumps.
  const meshes=crops.map(()=>[])
  const sprouts=[]
  function get(key,index,shoot){
    if(shoot){
      const close=index!==3,slot=2*shoot+Number(close)
      if(!sprouts[slot]){
        const geo=shoots(shoot===2,close)
        const leaf=close&&plantLibrary().kale
        const set=mesh(geo,close?leaf.material:mat,close?1240:23500,close)
        if(close)set.customDepthMaterial=leaf.depth
        sets.push(set)
        sprouts[slot]=set
      }
      return sprouts[slot]
    }
    const options=meshes[key]
    if(!options[index]){
      const [type,,tint,h]=crops[key]
      if(index===3)options[index]=mesh(clump(type,tint,h),mat,23500,false)
      else{
        const {geometry,material,depth}=plantLibrary(index)[type]
        options[index]=mesh(geometry,material,index>=4?72:1240,true)
        options[index].customDepthMaterial=depth
      }
      sets.push(options[index])
    }
    return options[index]
  }
  const grass=mesh(vergeTuft(),mat,1800,false)
  sets.push(grass)
  return {get,sets,grass}
}

export function harvest(scene,shape,rail,u){
  const estate=estates[+rail],{blocks,plots,hub,cross,props}=estate
  const ground=shape.surface,group=new T.Group(),tools=new T.Group()
  scene.add(group,tools)
  const o=new T.Object3D(),color=new T.Color()
  let last='',plants,kit
  const planting=cultivation(estate,shape.maps.cultivated.value,shape.maps.clearedRows)
  const {beds}=planting
  function sync(game){
    if(planting.sync(game)){
      lift(null,0)
      last=''
    }
  }
  // Cache a small circle in grid space. The placement seed depends on the
  // plot, row and plant, so returning or changing travel direction is stable.
  function scatter(x,z,distance,detail){
    const cx=round(x/2)*2,cz=round(z/2)*2,high=distance>23
    const slot=cx+' '+cz+' '+high+(detail?' '+detail.x+' '+detail.z:'')
    if(slot===last)return
    last=slot
    held=null
    const {sets,get,grass}=plants
    for(const set of sets)set.count=0
    const far=high?58:61
    for(const p of plots){
      if(cx<p.a-far||cx>p.b+far||cz<p.c-far||cz>p.d+far)continue
      const {turn,index}=p
      const u=turn?cz-p.z:cx-p.x,v=turn?cx-p.x:cz-p.z
      const amin=turn?p.c-p.z:p.a-p.x,amax=turn?p.d-p.z:p.b-p.x
      const bmin=turn?p.a-p.x:p.c-p.z,bmax=turn?p.b-p.x:p.d-p.z
      for(const side of [-1,1]){
        const limit=side===1?amax:-amin
        if(!high&&abs(u-side*2)<17){
          for(let q=round((v-17)*12);q<=round((v+17)*12);q++){
            const seed=hash(q,side,index+83),t=q/12+seed*.072
            if(t<=bmin||t>=bmax||seed<.25+.21*sin(t*2.3+index))continue
            const r=side*(1.65+.41*hash(q,side,index+19)+.08*sin(t*2.61))
            const d=hypot(r-u,t-v)
            if(d>=17)continue
            const px=p.x+(turn?t:r),pz=p.z+(turn?r:t)
            const h=(.52+.82*seed)*min(1,(17-d)*.18)
            o.position.set(px,ground(px,pz)-.012,pz)
            o.rotation.y=q*2.4+seed*6
            o.scale.set(h,h*(.48+.66*hash(q,index,116)),h)
            o.updateMatrix()
            grass.setMatrixAt(grass.count,o.matrix)
            color.setRGB(.63+.61*seed,.87+.37*sin(t*.81),.65+.32*seed)
            grass.setColorAt(grass.count++,color)
          }
        }
        // Slot zero belongs to the positive half. Preserve row order on
        // untouched parcels, including draw order when leaves overlap.
        const id=index*4+Number(side>0),whole=!beds[id].split
        for(let half=0;half<(whole?1:2);half++){
          const {key,step,along}=beds[id+2*half]
          if(key<0)continue
          const lo=max(half?0:-Infinity,Math.ceil(max(v-far,bmin+.29)/along))
          const hi=min(half||whole?Infinity:-1,Math.floor(min(v+far,bmax-.29)/along))
          if(lo>hi)continue
          for(let i=0;2+(i+.5)*step<=limit-.25;i++){
            const row=side*(2+(i+.5)*step)
            if(abs(row-u)>far)continue
            for(let j=lo;j<=hi;j++){
              const t=j*along,dist=(row-u)**2+(t-v)**2
              if(dist>far*far)continue
              const rnd=hash((i+1)*side,j,index)
              if(rnd<.018)continue
              const bed=beds[id+(j>=0?2:0)]
              const crop=bed.picked?plantAt(bed,address(i,j,bed.span)):bed
              if(!crop)continue
              const {scale,shoot}=crop
              const k=hash(j,i*side,index+17)
              const a=row+.104*(rnd-.5),b=t+.16*(k-.5)+(j===0&&!whole?.12:0)
              const px=p.x+(turn?b:a),pz=p.z+(turn?a:b)
              const close=!high&&dist<(11.25+1.9*rnd)**2
              const habit=hash(j,index+41,(i+2)*side)
              const macro=detail&&detail.key===key&&(px-detail.x)**2+(pz-detail.z)**2<5.3
              const set=get(key,close?Math.floor(habit*3)+(macro?4:0):3,shoot)
              const size=scale*(.82+.32*k)*(close?1:1-.88*max(0,(dist-1764)/(far*far-1764)))
              const tint=.76+rnd*.36+.07*sin(t*.63+row*.39)
              color.setRGB(tint*(.87+.27*habit),tint*(.97+.08*k),tint*(.81+habit*.25))
              o.position.set(px,ground(px,pz)-.008,pz)
              o.rotation.y=key===9?(p.turn?PI/2:0)+(rnd-.5)*1.5:rnd*6.283
              const width=size*(.94+.16*habit)
              o.scale.set(width,size,width)
              o.updateMatrix()
              set.setMatrixAt(set.count,o.matrix)
              set.setColorAt(set.count++,color)
            }
          }
        }
      }
    }
    for(const set of sets){
      set.visible=set.count>0
      if(!set.visible)continue
      for(const attr of [set.instanceMatrix,set.instanceColor]){
        attr.clearUpdateRanges();attr.addUpdateRange(0,set.count*attr.itemSize);attr.needsUpdate=true
      }
    }
    if(moving)lift(moving,phase)
  }

  // Keep the clump in its original instanced draw until it comes free.
  // Locate its matrix once per scatter, then update just those 16 floats.
  let moving,held,phase
  const base=new T.Matrix4(),pivot=new T.Matrix4(),axis=new T.Vector3()
  function writeLift(matrix){
    const {set,index}=held
    set.setMatrixAt(index,matrix)
    set.instanceMatrix.addUpdateRange(index*16,16)
    set.instanceMatrix.needsUpdate=true
  }
  function lift(plant,fraction){
    if(!plant||fraction<=0||plant!==moving){
      if(held)writeLift(base)
      held=moving=null
      if(!plant||fraction<=0)return
    }
    moving=plant
    phase=min(1,fraction)
    const {x,y,z,pullX:dx,pullZ:dz}=plant
    if(!plants)return
    if(!held)for(const set of plants.sets){
      if(set===plants.grass)continue
      const m=set.instanceMatrix.array
      for(let i=0;i<set.count;i++){
        const k=16*i+12
        if(abs(m[k]-x)+abs(m[k+2]-z)>.0001)continue
        set.getMatrixAt(i,base)
        held={set,index:i}
        break
      }
      if(held)break
    }
    if(!held)return
    // A resisted tug, then the root gives and follows the picking hand.
    const crop=crops[plant.key][0],grip=cropGrip(crop)
    const style=method(crop,'field')
    const lean=style==='cradle'?.074*phase:style==='cut'?.28*phase:
      (.19+.065*sin(phase*PI*3))*phase
    pivot.makeRotationAxis(axis.set(dz,0,-dx),lean).multiply(base)
    // Rotate around the point in the glove, which rises along a straight
    // path. The root swings free below it, even on the taller stalks.
    const shift=grip*sin(lean)
    pivot.setPosition(x-shift*dx,y+.15*phase+grip*(1-cos(lean)),z-shift*dz)
    writeLift(pivot)
  }
  function update(camera,t,wind,active,detail){
    setBreeze(t,wind)
    const {x,y,z}=camera.position
    const distance=y-ground(x,z)
    tools.visible=active||blocks.some(b=>distanceToBlock(x,z,b)<320)
    if(tools.visible&&!kit){
      fieldBorders(tools,estate,ground,u)
      kit=farmKit(tools,rail,u,ground)
      for(const p of props)kit.add(p.kind,p.x,ground(p.x,p.z),p.z,p.angle)
    }
    if(tools.visible)kit.update(t,wind)
    group.visible=distance<71&&blocks.some(b=>distanceToBlock(x,z,b)<64)
    if(!group.visible)return
    plants??=layers(group,u)
    scatter(x,z,distance,detail)
  }
  function fly(elapsed,camera,aim){
    const a=2*PI*elapsed/104
    const x=hub+199*cos(a+.63),z=cross+212*sin(a+.63)
    const h=rail?42:16
    camera.position.set(x,h+104+32*sin(a*2+.15),z)
    aim.set(hub-78+47*sin(a),h+3,cross-44-39*cos(a))
    return 52
  }
  // The section ID and local slot address remain stable at all draw distances.
  function root(id,i,j,rnd,k,crop){
    const p=plots[id>>2],{turn,index}=p,side=id&1?1:-1
    const {step,along,span,split}=beds[id],{key,scale,shoot}=crop
    const a=side*(2+(i+.5)*step)+.104*(rnd-.5)
    const b=j*along+.16*(k-.5)+(j===0&&split?.12:0)
    const x=p.x+(turn?b:a),z=p.z+(turn?a:b)
    const size=scale*(.82+.32*k)
    const height=(shoot?(shoot===2?.2:.17):crops[key][3])*size
    const angle=key===9?(turn?PI/2:0)+(rnd-.5)*1.5:rnd*6.283
    const habit=hash(j,index+41,(i+2)*side)
    return {key,side,turn,x,z,y:ground(x,z)-.008,height,angle,shoot,scale,zoneId:id,
      slot:address(i,j,span),size,variant:Math.floor(3*habit),width:size*(.94+.16*habit)}
  }
  function locate(id,x,z,yaw=0,mode='ripe'){
    const bed=beds[id]
    if(!bed||bed.key<0||(mode!=='inspect'&&bed.age!==1)||(mode==='gap'&&!bed.picked))return null
    const {turn,index,x:px,z:pz}=plots[id>>2],side=id&1?1:-1
    const across=turn?z-pz:x-px,at=turn?x-px:z-pz
    const {step,along,rows,span}=bed,s=sin(yaw),c=cos(yaw)
    let best=null,score=Infinity
    for(let i=0;i<rows;i++){
      const row=side*(2+(i+.5)*step)
      if(abs(row-across)>score+.052)continue
      for(let n=0;n<span;n++){
        const j=id&2?n:-n-1,slot=i*span+n,t=j*along+(j===0&&bed.split?.12:0)
        if(abs(t-at)>score+.08)continue
        const crop=plantAt(bed,slot)
        if(mode==='gap'?crop:!crop||mode==='ripe'&&isMarked(bed.picked,slot))continue
        const rnd=hash((i+1)*side,j,index)
        if(rnd<.018)continue
        const k=hash(j,i*side,index+17)
        const a=row+.104*(rnd-.5)-across,b=t+.16*(k-.5)-at
        const dx=turn?b:a,dz=turn?a:b,distance=hypot(dx,dz)
        // Bias similarly close roots toward the visitor's forward direction.
        const cost=distance+.08*(1+(dx*s+dz*c)/max(distance,.01))
        if(cost>=score)continue
        score=cost
        best={i,j,rnd,k,crop:crop||bed,distance,pullX:distance?-dx/distance:s,pullZ:distance?-dz/distance:c}
      }
    }
    if(!best)return null
    const {i,j,rnd,k,crop,distance,pullX,pullZ}=best
    return {...root(id,i,j,rnd,k,crop),distance,pullX,pullZ}
  }
  const nearest=(id,x,z,yaw)=>locate(id,x,z,yaw)
  const nearestGap=(id,x,z,yaw)=>locate(id,x,z,yaw,'gap')
  // Choose a real plant in the aisle nearest the visitor. Match the scatter
  // hash, including the occasional empty spot and the turn of a sunflower.
  function specimen(selection,visitor,zoneId){
    const forced=Number.isInteger(zoneId)
    const p=forced?plots[zoneId>>2]:plots.find(p=>visitor.x>=p.a&&visitor.x<=p.b&&
      visitor.z>=p.c&&visitor.z<=p.d)??estate.stops[selection]
    if(!p)return null
    const {turn,index}=p
    const across=turn?visitor.z-p.z:visitor.x-p.x
    const at=turn?visitor.x-p.x:visitor.z-p.z
    const bmin=turn?p.a-p.x:p.c-p.z,bmax=turn?p.b-p.x:p.d-p.z
    let best=null,score=-Infinity
    for(let q=0;q<4;q++){
      const id=4*index+q,side=q&1?1:-1
      if(forced&&zoneId!==id)continue
      const {key,step,along,span}=beds[id]
      if(key<0)continue
      const lo=max(q&2?0:-Infinity,Math.ceil((bmin+.29)/along))
      const hi=min(q&2?Infinity:-1,Math.floor((bmax-.29)/along))
      const origin=min(hi,max(lo,round(at/along)))
      const limit=side>0?(turn?p.d-p.z:p.b-p.x):(turn?p.z-p.c:p.x-p.a)
      const final=Math.floor((limit-2.25)/step-.5)
      const i=max(0,min(final,round((side*across-2)/step-.5)))
      for(let j=max(lo,origin-4);j<=min(hi,origin+4);j++){
        const rnd=hash((i+1)*side,j,index)
        if(rnd<.018)continue
        const k=hash(j,i*side,index+17)
        const crop=plantAt(beds[id],address(i,j,span))
        if(!crop)continue
        const row=side*(2+(i+.5)*step)
        const toward=key===9&&!crop.shoot?-side*(rnd-.5):0
        const rank=toward+.33*k-.075*abs(j-round(at/along))-abs(row-across)
        if(rank<score)continue
        score=rank
        best=root(id,i,j,rnd,k,crop)
      }
    }
    // The nearest nine positions can all be bare after repeated picking.
    if(!best)for(let id=index*4;id<index*4+4;id++){
      if(forced&&zoneId!==id)continue
      const other=locate(id,visitor.x,visitor.z,0,'inspect')
      if(other&&(!best||other.distance<best.distance))best=other
    }
    return best
  }
  function inspect(plant,elapsed,camera,aim,orbit){
    const {key,side,turn,x,z,y,height,angle}=plant
    const flower=key===9&&!plant.shoot,wide=key===8&&!plant.shoot
    const offset=flower?height*.103:0
    const target=flower?.865:wide?.39:key===10?.78:key===11?.62:.50
    aim.set(x+offset*sin(angle),y+height*target,z+offset*cos(angle))
    const phi=(turn?PI/2:0)-side*(flower?.78:1.02)+.19*sin(elapsed*.39)+orbit.x
    const radius=plant.shoot?.46:(flower?.99:wide?1.54:key===10?1.32:1.10)*max(.55,plant.scale)
    const tilt=max(-.08,min(1.43,(flower?.12:key===10?.33:wide?.54:.65)+orbit.y))
    camera.position.set(sin(phi)*cos(tilt),sin(tilt),cos(phi)*cos(tilt))
      .multiplyScalar(radius).add(aim)
    camera.position.y=max(ground(camera.position.x,camera.position.z)+.19,camera.position.y)
    camera.lookAt(aim)
    return flower?39:wide?41:38
  }
  return {estate,update,fly,specimen,inspect,sync,nearest,nearestGap,lift}
}

// Curved blades along the edge of a four-metre lane. A single vertex-colour
// mesh is instanced on both verges, fading to the ground cover at distance.
function vergeTuft(){
  const vertices=[],colors=[],triangles=[]
  for(let i=0;i<13;i++){
    const a=2.4*i,reach=.038+.103*hash(7,i,8),h=.043+.127*hash(i,11,37)
    const straw=i%4===0
    const color=new T.Color(straw?0xb39854:i%2?0x73812e:0x818d41)
    const at=vertices.length/3
    for(let j=0;j<3;j++){
      const t=j*.5,w=.006*(1.02-t),r=reach*(.23+.88*t*t)
      for(const s of [-1,1]){
        vertices.push(r*cos(a)-s*w*sin(a),h*t+.019*sin(PI*t),r*sin(a)+s*w*cos(a))
        const f=.27+.83*t
        colors.push(color.r*f,color.g*f,color.b*f)
      }
    }
    for(const k of [at,at+2])triangles.push(k,k+2,k+1,k+1,k+2,k+3)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(triangles)
  g.computeVertexNormals()
  return g
}
