import {fieldBorders} from './borders.js'
import {clump} from './mid-plants.js'
import * as T from 'three'
import {crops,estates,distanceToBlock} from './acreage.js'
import {plantLibrary,setBreeze} from './field-plants.js'
import {farmKit} from './machinery.js'

const {cos,sin,PI,round,min,max,abs,hypot}=Math
function hash(i,j,k){
  let h=Math.imul(i+313*k,374761393)+Math.imul(j,668265263)
  h=Math.imul(h^h>>>13,1274126177)
  return ((h^h>>>16)>>>0)/4294967296
}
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
  function get(key,index){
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
  // Cache a small circle in grid space. The placement seed depends on the
  // plot, row and plant, so returning or changing travel direction is stable.
  function scatter(x,z,distance,detail){
    const cx=round(x/2)*2,cz=round(z/2)*2,high=distance>23
    const slot=cx+' '+cz+' '+high+(detail?' '+detail.x+' '+detail.z:'')
    if(slot===last)return
    last=slot
    const {sets,get,grass}=plants
    for(const set of sets)set.count=0
    const far=high?58:61
    for(const p of plots){
      if(cx<p.a-far||cx>p.b+far||cz<p.c-far||cz>p.d+far)continue
      const {turn,key,step,along,index}=p
      const u=turn?cz-p.z:cx-p.x,v=turn?cx-p.x:cz-p.z
      const amin=turn?p.c-p.z:p.a-p.x,amax=turn?p.d-p.z:p.b-p.x
      const bmin=turn?p.a-p.x:p.c-p.z,bmax=turn?p.b-p.x:p.d-p.z
      const lo=Math.ceil(max(v-far,bmin+.29)/along),hi=Math.floor(min(v+far,bmax-.29)/along)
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
        for(let i=0;2+(i+.5)*step<=limit-.25;i++){
          const row=side*(2+(i+.5)*step)
          if(abs(row-u)>far)continue
          for(let j=lo;j<=hi;j++){
            const t=j*along,dist=(row-u)**2+(t-v)**2
            if(dist>far*far)continue
            const rnd=hash((i+1)*side,j,index)
            if(rnd<.018)continue
            const k=hash(j,i*side,index+17)
            const a=row+.104*(rnd-.5),b=t+.16*(k-.5)
            const px=p.x+(turn?b:a),pz=p.z+(turn?a:b)
            const close=!high&&dist<(11.25+1.9*rnd)**2
            const habit=hash(j,index+41,(i+2)*side)
            const macro=detail&&detail.key===key&&(px-detail.x)**2+(pz-detail.z)**2<5.3
            const set=get(key,close?Math.floor(habit*3)+(macro?4:0):3)
            const size=(.82+.32*k)*(close?1:1-.88*max(0,(dist-1764)/(far*far-1764)))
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
    for(const set of sets){
      set.visible=set.count>0
      if(!set.visible)continue
      for(const attr of [set.instanceMatrix,set.instanceColor]){
        attr.clearUpdateRanges();attr.addUpdateRange(0,set.count*attr.itemSize);attr.needsUpdate=true
      }
    }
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
  // Choose a real plant in the aisle nearest the visitor. Match the scatter
  // hash, including the occasional empty spot and the turn of a sunflower.
  function specimen(key,visitor){
    const p=estate.stops[key],{turn,index,step,along}=p
    const at=turn?visitor.x-p.x:visitor.z-p.z
    const lo=Math.ceil(((turn?p.a-p.x:p.c-p.z)+.29)/along)
    const hi=Math.floor(((turn?p.b-p.x:p.d-p.z)-.29)/along)
    const origin=min(hi,max(lo,round(at/along)))
    let best,score=-Infinity
    for(let j=max(lo,origin-4);j<=min(hi,origin+4);j++)for(const side of [-1,1]){
      const rnd=hash(side,j,index)
      if(rnd<.018)continue
      const k=hash(j,0,index+17),height=crops[key][3]*(.82+.32*k)
      const toward=key===9?-side*(rnd-.5):0
      const rank=toward+.33*k-.075*abs(j-origin)
      if(rank<score)continue
      score=rank
      const a=side*(2+.5*step)+.104*(rnd-.5),b=j*along+.16*(k-.5)
      const x=p.x+(turn?b:a),z=p.z+(turn?a:b)
      best={key,side,turn,x,z,y:ground(x,z)-.008,height,angle:(turn?PI/2:0)+(rnd-.5)*1.5}
    }
    return best
  }
  function inspect(plant,elapsed,camera,aim,orbit){
    const {key,side,turn,x,z,y,height,angle}=plant
    const flower=key===9,wide=key===8
    const offset=flower?height*.103:0
    const target=flower?.865:wide?.39:key===10?.78:key===11?.62:.50
    aim.set(x+offset*sin(angle),y+height*target,z+offset*cos(angle))
    const phi=(turn?PI/2:0)-side*(flower?.78:1.02)+.19*sin(elapsed*.39)+orbit.x
    const radius=flower?.99:wide?1.54:key===10?1.32:1.10
    const tilt=max(-.08,min(1.43,(flower?.12:key===10?.33:wide?.54:.65)+orbit.y))
    camera.position.set(sin(phi)*cos(tilt),sin(tilt),cos(phi)*cos(tilt))
      .multiplyScalar(radius).add(aim)
    camera.position.y=max(ground(camera.position.x,camera.position.z)+.19,camera.position.y)
    camera.lookAt(aim)
    return flower?39:wide?41:38
  }
  return {estate,update,fly,specimen,inspect}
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
