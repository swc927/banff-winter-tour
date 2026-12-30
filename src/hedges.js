// Overwintering hedges and spent seed heads. The three crowns are built
// once, then varied in width, height, colour and yaw for each planting.
import * as T from 'three'
import {randomSource} from './elevation.js'

const {sin,cos,PI}=Math
const vec=(x,y,z)=>new T.Vector3(x,y,z)
const north=vec(0,0,1),up=vec(0,1,0)
const radial=(a,d,y)=>vec(d*cos(a),y,d*sin(a))
const frost=0xe5eff9
const palettes=new Map()
function paint(c){
  if(!palettes.has(c))palettes.set(c,new T.Color(c))
  return palettes.get(c)
}

function nursery(){
  let p=[],c=[],index=[]
  const r=randomSource(7872)
  function vertex(v,tone,b){
    const color=paint(tone)
    p.push(v.x,v.y,v.z)
    c.push(color.r*b,color.g*b,color.b*b)
    return p.length/3-1
  }
  function finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
    geo.setIndex(index)
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    p=[];c=[];index=[]
    return geo
  }
  // Triangular cross-section with a narrower, lighter tip. Join the
  // segments at their roots to keep winter stems visible edge-on.
  function twig(a,b,base,tip,tone,snow=false){
    const n=b.clone().sub(a).normalize()
    const u=vec(0,0,0).crossVectors(n,Math.abs(n.z)<.95?north:up).normalize()
    const v=vec(0,0,0).crossVectors(n,u)
    const k=p.length/3
    for(let i=0;i<3;i++){
      const t=2*PI*i/3
      const arm=u.clone().multiplyScalar(cos(t)).addScaledVector(v,sin(t))
      vertex(a.clone().addScaledVector(arm,base),tone,.69)
      vertex(b.clone().addScaledVector(arm,tip),snow&&arm.y>.16?frost:tone,1.07)
      const j=k+i*2,l=k+((i+1)%3)*2
      index.push(j,l,l+1,j,l+1,j+1)
    }
  }
  function bead(a,w,h,d,tone,frozen,n){
    const k=p.length/3
    vertex(a.clone().addScaledVector(up,-h),tone,.49)
    vertex(a.clone().addScaledVector(up,h),frozen?frost:tone,1.09)
    for(let i=0;i<n;i++){
      const t=i*2*PI/n,m=1+r()*.12
      const u=a.x+m*w*cos(t),v=a.z+m*d*sin(t)
      vertex(vec(u,a.y-h*.35,v),tone,.77)
      vertex(vec(u,a.y+h*.51,v),frozen?frost:tone,.97)
      const j=k+2+i*2,l=k+2+((i+1)%n)*2
      index.push(k,j,l,j,j+1,l+1,j,l+1,l,k+1,l+1,j+1)
    }
  }
  // A bowed ribbon. Two lighter sides catch the low sun on inclined
  // leaves and the tip bends under its seed head.
  function blade(a,b,angle,width,bow,tone,n){
    const side=radial(angle+PI/2,1,0)
    let m
    for(let i=0;i<=n;i++){
      const t=i/n,u=1-t*t
      const centre=a.clone().lerp(b,t)
      centre.y+=4*bow*t*(1-t)
      const k=vertex(centre.clone().addScaledVector(side,width*u),tone,.49+.63*t)
      if(i===n){index.push(m,m+1,k);break}
      vertex(centre.addScaledVector(side,-width*u),tone,.68+.53*t)
      if(i)index.push(m,m+1,k,m+1,k+1,k)
      m=k
    }
  }
  // Dry tufted grass. Perimeter blades have the deepest arc.
  for(let i=0;i<41;i++){
    const t=i*2.4,q=r(),d=.082+.41*q
    const a=radial(t,.124*q,-.03),b=radial(t+.08*r(),d,.043+(.47+.24*r())*(1-q))
    blade(a,b,t,.006+.008*r(),.019+.203*q,[0xb28752,0xbda172,0x8f723d,0xd1bb86][i%4],4)
    if(i%6===0){
      const base=radial(t,.046,-.016),tip=radial(t,.076+.185*r(),.48+.25*r())
      twig(base,tip,.006,.003,0xb2915c)
      const top=tip.clone().add(radial(t,.062,.137))
      for(let j=0;j<6;j++){
        const f=tip.clone().lerp(top,j/6),a=t+j*2.41
        blade(f,f.clone().add(radial(a,.022,.064)),a,.011,.008,j%4?0xc7a46d:frost,2)
      }
    }
  }
  const grasses=finish()
  // Rose canes show the fruit singly and in small terminal bunches.
  for(let i=0;i<9;i++){
    const a=i*2.4,l=.18+r()*.28,h=.54+.61*r()
    let start=radial(a,.075,-.05)
    for(let j=0;j<4;j++){
      const u=(j+1)/4,t=a+.23*sin(i+j)
      const tip=radial(t,.057+l*u*u,h*u)
      twig(start,tip,.016-.003*j,.012-.002*j,i%2?0x793b25:0x73332a,j===3)
      // Short hooked spur shoots interrupt the long bare canes.
      if(j>0){
        const spur=start.clone().lerp(tip,.23+r()*.45)
        const bend=t+1.18*(j%2?-1:1)
        const hook=spur.clone().add(radial(bend,.068+r()*.078,.031+r()*.107))
        twig(spur,hook,.005,.0029,0x724438)
        twig(hook,hook.clone().add(radial(bend-.6,.038,.046)),.003,.001,0x955333)
        if(r()<.37)blade(hook,hook.clone().add(radial(bend,.043,-.054)),bend,.013,.014,0x925537,3)

        const q=t+(j%2?1:-1)*(.8+.64*r())
        const off=tip.clone().add(radial(q,.081+.066*r(),.06+r()*.121))
        twig(tip,off,.0068,.0033,0x853726,i%2===0)
        const bud=off.clone().add(radial(q-.5,.043,.089))
        twig(off,bud,.0042,.0017,0x994932,true)
        if(r()<.8){
          const count=1+Math.floor(r()*3)
          for(let k=0;k<count;k++){
            const fruit=off.clone().add(radial(q+k*2.16,.032,-.023+.033*r()))
            twig(off,fruit,.0027,.0018,0x6b3221)
            bead(fruit,.014,.021,.014,k%2?0xab2819:0xcb3720,r()<.26,6)
            const calyx=fruit.clone().addScaledVector(up,-.018)
            for(let j=0;j<3;j++){
              const angle=q+j*2.09
              blade(calyx,calyx.clone().add(radial(angle,.009,-.013)),angle,.003,.002,0x48291d,1)
            }
          }
        }
      }
      start=tip
    }
  }
  const roses=finish()
  // Scale-like juniper foliage. A common arch carries pairs of tips.
  // Snow catches the upper side of a fan, with green showing underneath.
  for(let i=0;i<12;i++){
    const a=i*2.4,radius=.69-i*.049,u=.17+i*.031,t=a+.19*r()
    const centre=radial(a,.028,-.043),tip=radial(t,radius,u+.083*r())
    twig(centre,tip,.032,.007,0x514736)
    const iced=r()<.62
    for(let k=1;k<=5;k++){
      const mid=centre.clone().lerp(tip,.4+.12*k)
      for(const side of [-1,1]){
        const angle=t+side*(1.56-.214*k+.3*r())
        const dest=mid.clone().add(radial(angle,.266-k*.023,.066+.09*r()))
        const tone=[0x2d453c,0x36503e,0x526451,0x345449][(k+i)%4]
        const snow=iced&&k>1&&r()<.78
        blade(mid,dest,angle,.032,.03,tone,4)
        for(let j=1;j<=7;j++){
          const f=mid.clone().lerp(dest,j/9)
          f.y+=.016*j*(9-j)/11
          const q=angle+(j%2?1:-1)*(1.23-.113*j)
          const tuft=f.clone().add(radial(q,.083+.06*r(),.033+r()*.058))
          blade(f,tuft,q,.016,.012,tone,2)
          for(const s of [-1,1]){
            const b=q+s*.43,edge=tuft.clone().add(radial(b,.043,.021+r()*.029))
            blade(f.clone().lerp(tuft,.66),edge,b,.01,.009,snow&&r()<.4?0xc4d7e2:tone,1)
          }
        }
        if(snow){
          const pad=mid.clone().lerp(dest,.72)
          pad.y+=.068
          bead(pad,.069+r()*.021,.034+r()*.014,.067+r()*.031,0xaabfce,true,6)
        }
      }
    }
  }
  return [grasses,roses,finish()]
}

const materials=new WeakMap()
const still={time:{value:0},wind:{value:0}}
function foliage(uniforms){
  if(materials.has(uniforms))return materials.get(uniforms)
  const leaf=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  // A bend fixed at ground level keeps the shadow attached to each plant.
  leaf.onBeforeCompile=depth.onBeforeCompile=s=>{
    s.uniforms.time=uniforms.time
    s.uniforms.wind=uniforms.wind
    s.vertexShader='uniform float time,wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=dot(instanceMatrix[3].xz,vec2(.781,.284));
      float h=max(0.,position.y);
      float gust=.035+.019*sin(time*2.45+phase)+.009*sin(time*4.6-phase);
      vec2 sway=wind*h*h*gust*vec2(.995,-.17);
      transformed.x+=dot(instanceMatrix[0].xz,sway);
      transformed.z+=dot(instanceMatrix[2].xz,sway);
    `)
  }
  const pair={leaf,depth}
  materials.set(uniforms,pair)
  return pair
}

let crowns
export function winterPlants(group,id,uniforms=still){
  crowns??=nursery()
  const {leaf,depth}=foliage(uniforms.time&&uniforms.wind?uniforms:still)
  const r=randomSource({main:9764,dairy:633,poultry:1425,pigs:35,orchard:591}[id])
  const rows=[[],[],[]]
  function plant(type,x,z,size){
    rows[type].push([x,z,size])
  }
  function patch(x,z,size,shrub){
    if(shrub)plant(shrub,x,z,size)
    for(let i=0;i<(shrub?2:3);i++){
      const a=2.28*i+r()*.58
      plant(0,x+size*.53*cos(a),z+size*.53*sin(a),size*(.47+.46*r()))
    }
  }
  if(id==='main'){
    // Leave a wide snow track between the entrance gates, the feed yard,
    // the barn aisle and the two rows of outdoor planters.
    for(const [x,z,size,type] of [
      [-16.15,12.63,1.11,1],[-15.98,10.97,.81,2],[-15.34,7.86,.92,0],
      [-14.63,4.11,1.12,2],[-14.39,2.71,.86,1],[-13.74,-4.91,.75,0],
      [-18.44,-7.32,1.08,1],[-16.72,-7.58,1.22,2],[-13.61,-8.55,.87,1],
      [-6.77,-10.39,.78,2],[-5.54,-10.69,.87,1],[-3.36,-9.53,1.03,2],
      [-.77,-9.68,.84,1],[.35,-9.25,.81,2],[7.67,-9.46,.91,1],[8.75,-9.62,1.1,2],
      [6.53,-4.88,.72,1],[6.44,-3.59,.62,2],[6.45,1.83,.72,2],
      [14.04,.84,.83,1],[14.13,2.18,.92,2],[14.73,5.85,.78,0],
      [16.29,11.31,.9,2],[16.49,12.73,1.09,1],[23.69,1.83,.93,2],
      [23.97,-.01,.96,1],[25.38,-2.8,.97,0],[26.98,-10.19,1.04,1]
    ])patch(x,z,size,type)
  }else{
    for(const s of [-1,1]){
      const x=s*(7.91+.064*r())
      patch(x,6.45,.81+r()*.23,s===1?2:1)
      patch(x,4.96,.67+r()*.17,0)
      patch(x,2.19,.79+r()*.21,s===1?1:2)
      patch(x,-2.01,.89+r()*.17,s===1?2:1)
      patch(s*5.32,8.55,.87+r()*.24,s===1?1:2)
      patch(s*3.39,8.52,.61,0)
    }
    if(id==='orchard'){
      patch(-6.85,-4.85,.94,2)
      patch(.115,-4.56,.78,1)
      patch(4.74,-4.87,.76,2)
    }else if(id==='poultry'){
      patch(-5.91,-3.35,.9,1)
      patch(.97,-4.09,.73,2)
      patch(2.03,-4.32,.88,1)
    }else if(id==='pigs'){
      patch(-6.11,-5.94,1.11,2)
      patch(-4.87,-5.77,.97,1)
      patch(5.32,-5.45,.83,1)
    }else{
      patch(-6.16,-4.83,1.01,1)
      patch(-5.82,-3.84,.74,2)
      patch(3.61,-4.84,.84,2)
    }
  }
  const holder=new T.Group(),dummy=new T.Object3D(),color=new T.Color()
  holder.name='Winter hedges'
  for(const [k,instances] of rows.entries()){
    const mesh=new T.InstancedMesh(crowns[k],leaf,instances.length)
    mesh.name=['Tufted hairgrass','Wild rose hips','Snowy juniper'][k]
    mesh.castShadow=mesh.receiveShadow=true
    mesh.customDepthMaterial=depth
    for(const [i,[x,z,size]] of instances.entries()){
      dummy.position.set(x,0,z)
      dummy.rotation.y=r()*PI*2
      dummy.scale.set(size*(.85+.21*r()),size*(.85+.34*r()),size*(.86+.17*r()))
      dummy.updateMatrix()
      mesh.setMatrixAt(i,dummy.matrix)
      mesh.setColorAt(i,color.setScalar(.85+r()*.26))
    }
    holder.add(mesh)
  }
  group.add(holder)
  return holder
}
