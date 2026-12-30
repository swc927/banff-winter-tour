// Metres in tree space. The low branch faces the aisle and always ends
// at the original apple slot. Above that the scaffold is free to vary.
import * as T from 'three'
import {randomSource} from './elevation.js'

const {sin,cos,PI}=Math,tau=PI*2
const V=(x,y,z)=>new T.Vector3(x,y,z)
const rise=V(0,1,0),east=V(1,0,0)
const off=(p,a,d,y)=>V(p.x+d*cos(a),p.y+y,p.z+d*sin(a))

function appleWood(seed,low=false){
  const r=randomSource(17795+seed*681),jitter=()=>r()-.5
  const pos=[],cols=[],uv=[],idx=[],col=new T.Color()
  function point(p,tone,light,u=0,v=0){
    pos.push(p.x,p.y,p.z)
    col.set(tone)
    cols.push(col.r*light,col.g*light,col.b*light)
    uv.push(u,v)
    return pos.length/3-1
  }
  // Carry one cross-section frame along the curved limb. Broad grooves
  // stay continuous up the trunk, which flares at the foot and forks.
  function sweep(path,radii,n,tone,furrow=0){
    const start=pos.length/3
    const axis=path[1].clone().sub(path[0]).normalize()
    const u=axis.clone().cross(Math.abs(axis.y)<.91?rise:east).normalize()
    const v=axis.clone().cross(u),p=V(0,0,0)
    // Read the same photographed bark relief as the evergreens, with
    // narrower strips on the side limbs. Leave snow and fruit untextured.
    const bark=furrow>.05
    const strip=Math.min(1,5.4*radii[0])
    const x0=1216+(.5+.43*sin(seed+start))*(1-strip)*306
    let length=0
    for(let i=0;i<path.length;i++){
      const here=path[i]
      if(i)length+=here.distanceTo(path[i-1])
      axis.subVectors(path[Math.min(i+1,path.length-1)],path[Math.max(i-1,0)]).normalize()
      v.crossVectors(axis,u).normalize()
      u.crossVectors(v,axis)
      for(let j=0;j<n;j++){
        const a=j*tau/n
        const ridge=sin(5*a+.67*length)+.63*cos(3*a-2.3*length)+.53*sin(8*a+length)
        const w=radii[i]*(1+furrow*ridge)
        p.copy(here).addScaledVector(u,w*cos(a)).addScaledVector(v,w*sin(a))
        const shade=(1+furrow*2.42*ridge)*(.78+.33*i/(path.length-1))
        if(bark)point(p,tone,shade,(x0+j/n*strip*306)/1536,.984-.396*length)
        else point(p,tone,shade)
        if(i){
          const a=start+(i-1)*n+j,b=start+(i-1)*n+(j+1)%n
          idx.push(a,b,a+n,b,b+n,a+n)
        }
      }
    }
  }
  // Interrupted drifts settle in the crooks and on nearly level wood.
  function dust(path,width){
    const line=path.map((p,i)=>p.clone().addScaledVector(rise,width[i]*1.04))
    sweep(line,width.map((w,i)=>w*(i===0||i===width.length-1?.14:.66+r()*.32)),6,0xf7fcff,.04)
  }
  function shoot(base,a,l,droop){
    const h=l*(droop?-.21+.46*r():.47+1.33*r())
    const joint=off(base,a,l*.53,h*.43-.032)
    const tip=off(joint,a+jitter()*.84,l*.47,h*.57+.032)
    sweep([base,joint,tip],[.012,.007,.0021],3,0x6d4b35)
    for(const s of [-1,1]){
      const p=s<0?base.clone().lerp(joint,.62):joint.clone().lerp(tip,.38)
      const t=a+s*(.58+r()*.81)
      const bud=off(p,t,l*(.19+.38*r()),l*(.11+r()*.65))
      sweep([p,bud],[.005,.0016],3,0x855638)
      // A sparse curl of last year's leaves still clings to a few buds.
      if(s===1){
        const spur=off(bud,t+.23,.025,.058)
        sweep([bud,spur],[.0034,.0016],3,0x835335)
      }
      if(r()<.19){
        const c=r()<.56?0x895532:0xba7837
        const b=off(bud,t,.036,-.042),q=off(b,t+.47,.017,-.068)
        const k=point(bud,c,1.15)
        point(off(b,t+PI/2,.025,.012),c,.9)
        point(b,c,1.21)
        point(off(b,t-PI/2,.018,.005),c,.7)
        point(q,c,.64)
        idx.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+4,k+3)
      }
    }
  }
  function fruit(p,a){
    const hook=off(p,a,.036,-.034)
    sweep([p,hook],[.005,.003],3,0x724c30)
    const path=[0,-.014,-.043,-.076,-.091].map(y=>hook.clone().addScaledVector(rise,y))
    sweep(path,[.006,.039,.048,.034,.004],8,r()<.65?0xab3522:0xca6125,.027)
  }
  if(low){
    const path=[V(0,1.12,0),V(.174,1.235,.049),V(.384,1.465,.072),V(.599,1.54,.03),V(.79,1.63,0)]
    const widths=[.056,.043,.038,.024,.012]
    sweep(path,widths,8,0x65503b,.083)
    dust(path,widths)
    sweep([path[4],V(.79,1.54,0)],[.006,.004],4,0x6b4731)
    for(let i=1;i<5;i++)shoot(path[i],i%2?-1.11:.92,.185+i*.022,false)
  }else{
    const trunk=[V(0,-.08,0),V(.028,.13,.002),V(.018,.36,.018),
      V(-.045,.674,.041),V(-.052,.858,.039),V(.004,1.086,0),V(.031,1.245,-.015),
      V(.104,1.513,.022),V(.194,1.79,.09),V(.222,1.956,.14)]
    sweep(trunk,[.223,.156,.128,.119,.137,.126,.119,.096,.065,.039],18,0x6c6054,.145)
    for(let i=0;i<6;i++){
      const a=i*2.4+.6*r()
      sweep([trunk[2],off(trunk[1],a,.118,-.051),off(trunk[0],a,.47,.015)],[.059,.109,.057],6,0x58493d,.09)
    }
    const count=5+seed%3,heading=tau*r()
    for(let i=0;i<count;i++){
      const a=heading+i*2.4+jitter()*.53
      const base=trunk[4+Math.floor(6*i/count)]
      const h=i/count,l=(1.12+.63*r())*(1-.48*h),lift=.61+h*.76+.39*r()
      const crook=jitter()*.57
      const path=[base]
      for(let j=1;j<=6;j++){
        const t=j/6,y=lift*(t+.083*sin(2*PI*t))+.12*jitter()
        path.push(off(base,a+crook*t+jitter()*.12,l*t,y))
      }
      const widths=[.092,.078,.073,.056,.048,.029,.015].map(w=>w*(1-h*.4))
      sweep(path,widths,9,0x665447,.102)
      if(i%4!==2)dust(path,widths)
      // Upright extension shoots rise from older, spreading limbs.
      for(let j=1;j<=6;j++){
        const side=j%2?1:-1,bearing=a+side*(.55+r()*.98)
        const p=path[j],height=.31+.68*r()
        const q=off(p,bearing,.12+.25*r(),height*.27)
        const fork=off(q,bearing+jitter(),.19+r()*.15,height*.355)
        const end=off(fork,bearing-.24*side,.092+r()*.17,height*.38)
        sweep([p,q,fork,end],[.031,.024,.017,.006],5,0x594335,.066)
        if(r()<.34)dust([p,q,fork],[.03,.024,.015])
        if(r()<.16)fruit(fork,bearing)
        shoot(p,a-.82*side,.17+r()*.26,false)
        shoot(q,bearing+.9,.164+r()*.18,true)
        shoot(fork,bearing-1.03,.151+r()*.26,r()<.35)
        shoot(end,bearing,.136+r()*.21,false)
        shoot(end,bearing+1.14,.134+r()*.17,false)
      }
    }
  }
  const geo=new T.BufferGeometry()
  for(const [key,data,n] of [['position',pos,3],['color',cols,3],['uv',uv,2]])
    geo.setAttribute(key,new T.Float32BufferAttribute(data,n))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

export function orchardWood(group,stumps,foliage){
  const bark=new T.MeshLambertMaterial({map:foliage??null,vertexColors:true,side:T.DoubleSide})
  if(foliage)bark.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      if(vMapUv.x>.75){
        vec3 grain=texture2D(map,vMapUv).rgb;
        float value=dot(grain,vec3(.32,.6,.08));
        diffuseColor.rgb*=clamp(value*9.8,.2,2.65);
      }
    `)
  }
  const dummy=new T.Object3D(),color=new T.Color(),r=randomSource(85002)
  const forms=4
  for(let i=0;i<=forms;i++){
    const low=i===forms
    const roots=stumps.filter((_,j)=>low||j%forms===i)
    const tree=new T.InstancedMesh(appleWood(i,low),bark,roots.length)
    tree.name=low?'Fruiting spurs':'Winter apple wood'
    tree.castShadow=tree.receiveShadow=true
    for(const [j,[x,z]] of roots.entries()){
      dummy.position.set(x,0,z)
      dummy.rotation.y=low?(x>10?PI:0):r()*tau
      const width=low?1:.84+r()*.245
      dummy.scale.set(width,low?1:.94+r()*.11,width)
      dummy.updateMatrix()
      tree.setMatrixAt(j,dummy.matrix)
      tree.setColorAt(j,color.setScalar(.85+r()*.32))
    }
    group.add(tree)
  }
}
