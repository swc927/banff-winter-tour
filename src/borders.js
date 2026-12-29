// Broken windbreaks follow the actual headlands. Keep a gap in front of
// every picking aisle, including the less prominent plots between stops.
import * as T from 'three'
import {randomSource} from './elevation.js'

const {PI,sin,cos,abs,hypot}=Math
const vec=(x,y,z)=>new T.Vector3(x,y,z)
const circle=PI*2,unit=new T.IcosahedronGeometry(1).attributes.position

function crown(kind){
  const r=randomSource(7466+kind*719)
  const points=[],colours=[],tips=[],soft=[]
  const bush=kind===3,narrow=kind===1,larch=kind===2
  const colour=new T.Color()
  const tip=(p,c,k,leaf=0)=>{
    points.push(...p.toArray())
    colour.set(c).multiplyScalar(k)
    colours.push(...colour.toArray())
    tips.push(leaf)
  }
  function staff(a,b,base,end){
    const axis=b.clone().sub(a).normalize()
    const x=vec(1,0,0).cross(axis).normalize(),z=axis.clone().cross(x)
    const point=(p,k,i)=>p.clone().addScaledVector(x,k*cos(i*PI*.5)).addScaledVector(z,k*sin(i*PI*.5))
    for(let i=0;i<4;i++){
      const f=point(a,base,i),g=point(a,base,i+1)
      const h=point(b,end,i+1),j=point(b,end,i)
      const bark=i===2?0x645449:0x514132
      for(const v of [f,g,h,f,h,j])tip(v,bark,v.y>.3?1:.72)
    }
  }
  // Each branch ends in an irregular closed cluster and a spray of
  // outward-pointing leaves. Interior shadow is part of the cluster.
  function bough(p,w,h,d,k){
    const yaw=circle*r(),dx=cos(yaw),dz=sin(yaw)
    const v=new T.Vector3(),tint=0xfffef6
    for(let j=0;j<unit.count;j++){
      v.fromBufferAttribute(unit,j)
      const shape=1+.15*sin(5*v.x+9*v.z+2.8*yaw)+.092*cos(9*v.y+yaw)
      const x=v.x*w*shape,z=v.z*d*shape
      const q=vec(p.x+dx*x+dz*z,p.y+h*shape*v.y,p.z+dx*z-dz*x)
      soft.push([tips.length,v.x,v.y,v.z])
      tip(q,tint,k*(.75+.38*v.y)*(.75+.25*q.y),1)
    }
    for(let i=0;i<6;i++){
      const a=i*2.4+yaw,t=r()*.94-.47
      const end=vec(w*cos(a),h*t,d*sin(a)),side=vec(-w*sin(a),.57*h,d*cos(a))
      const q=p.clone().addScaledVector(end,.49)
      tip(q.clone().addScaledVector(side,.39),tint,k*.78,1)
      tip(p.clone().addScaledVector(end,1.16+r()*.27),tint,k*(.97+r()*.26),1)
      tip(q.clone().addScaledVector(side,-.34),tint,k*.49,1)
    }
  }
  if(!bush){
    staff(vec(0,-.065,0),vec(.008,.892,-.014),larch?.018:.023,.004)
    const count=larch?10:8
    for(let i=0;i<count;i++){
      const t=i/(count-1),a=i*2.397+.53*r()
      const f=larch?.17*(1-t*.89):narrow?.094-.051*t:.147*(1-t*t)+.027
      const radius=f*(.74+.44*r()),baseline=(larch?.21:.31)+t*(larch?.66:.5)
      const end=vec(radius*cos(a),baseline+(larch?.04:.086)+.06*r(),radius*sin(a))
      staff(vec(.005,baseline-.052,-.004),end,.011,.003)
      const w=larch?.122*(1-.62*t):(narrow?.114:.165)*(.83+.23*r())
      bough(end,w,larch?.102:narrow?.182:.138,w*.94,.81+.37*r())
    }
    bough(vec(.012,.912,0),narrow?.077:.105,.13,.092,1.23)
  }else{
    for(let i=0;i<5;i++){
      const a=i*2.38,p=vec(.39*cos(a),.42+.23*r(),.35*sin(a))
      staff(vec(0,-.096,0),p,.046,.013)
      bough(p,.403,.379,.367,.72+.45*r())
      for(let j=0;j<2;j++){
        const v=p.clone().add(vec(.376*cos(a+j*.36),.115+.062*cos(j*4),.338*sin(a+j*.36)))
        const w=.041
        const q=v.clone().add(vec(w,0,-w)),b=v.clone().add(vec(0,.079,.027))
        const c=v.clone().add(vec(-w,.005,-w)),d=v.clone().add(vec(.02,0,.048))
        for(const pt of [q,c,b,c,d,b,d,q,b])tip(pt,0xd7401f,1.35)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  g.setAttribute('foliage',new T.Float32BufferAttribute(tips,1))
  g.computeVertexNormals()
  for(const [i,x,y,z] of soft)g.attributes.normal.setXYZ(i,x,y,z)
  return g
}

let shapes,texture
function leaves(u){
  if(!texture){
    const r=randomSource(812),data=new Uint8Array(128*128)
    for(let i=0;i<data.length;i++)data[i]=255*r()
    texture=new T.DataTexture(data,128,128,T.RedFormat)
    texture.wrapS=texture.wrapT=T.RepeatWrapping
    texture.generateMipmaps=true
    texture.minFilter=T.LinearMipmapLinearFilter
    texture.magFilter=T.LinearFilter
    texture.needsUpdate=true
  }
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  mat.onBeforeCompile=s=>{
    s.uniforms.breeze=u.wind||{value:0}
    s.uniforms.clock=u.time||{value:0}
    s.uniforms.speckle={value:texture}
    const link='varying float outerLeaf; varying vec2 sampleAt;\n'
    s.vertexShader=link+'attribute float foliage; uniform float breeze,clock;\n'+
      s.vertexShader.replace('#include <color_vertex>',`
        #include <color_vertex>
        if(foliage<.5) vColor.xyz=color.xyz;
      `).replace('#include <begin_vertex>',`
        #include <begin_vertex>
        outerLeaf=foliage;
        vec3 pt=(instanceMatrix*vec4(position,1.)).xyz;
        sampleAt=(pt.xy+pt.z*vec2(.49,.824))*.202;
        float phase=clock*1.66+dot(instanceMatrix[3].xz,vec2(.31,.129));
        transformed.x+=.017*breeze*position.y*position.y*sin(phase);
      `)
    s.fragmentShader=link+'uniform sampler2D speckle;\n'+
      s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float grain=texture2D(speckle,sampleAt).r;
        float clump=texture2D(speckle,sampleAt*.181).r;
        if(outerLeaf>.5){
          if(grain+.37*clump<.49)discard;
          diffuseColor.rgb*=.057+grain*1.39+clump*.596;
        }
      `)
  }
  return mat
}

const palette=[
  [0x805027,0xad652b,0x9b4522,0x616036,0x526236,0x9c8a33],
  [0xc68c27,0xe5b74e,0xab982d,0x899036,0x6f7726],
  [0xb08a31,0x456342,0x345445,0x47622c,0x955d21],
  [0x798534,0x73772c,0x43572a,0x8d6236,0x536534]
]

export function fieldBorders(group,estate,ground,u={}){
  const {rail,plots,hub,cross,props,stops,blocks}=estate
  const random=randomSource(rail?9734:3363),batches=[[],[],[],[]]
  const [l,h,b,t]=blocks[0],sites=[]
  const trunks=new Map()
  function place(x,z,kind,size,c){
    const bush=kind===3
    if(rail&&x<98)return
    if(abs(x-hub)<6.7&&z>b-1&&z<t+1)return
    if(abs(z-cross)<5.9&&x>=l-1&&x<=h+1)return
    if(props.some(p=>hypot(x-p.x,z-p.z)<(p.kind==='shed'?8:5.8)))return
    for(const p of plots){
      if(x<p.a-9||x>p.b+9||z<p.c-9||z>p.d+9)continue
      if(x>p.a-.68&&x<p.b+.68&&z>p.c-.68&&z<p.d+.68)return
      const width=stops.includes(p)?7.5:4.1
      if(abs(p.turn?z-p.z:x-p.x)<width)return
    }
    const a=Math.floor(x/5),d=Math.floor(z/5)
    for(let i=a-1;i<=a+1;i++)for(let j=d-1;j<=d+1;j++){
      const near=trunks.get(i*500+j)
      if(near&&near.some(q=>hypot(q.x-x,q.z-z)<(bush||q.bush?1.21:3.5)))return
    }
    const key=a*500+d,bin=trunks.get(key)||[]
    bin.push({x,z,bush});trunks.set(key,bin)
    const y=ground(x,z)
    const w=size*(.79+random()*.29)
    const entry={x,y,z,h:size,w,c,br:1.13+random()*.48,a:random()*circle}
    sites.push(entry)
    batches[kind].push(entry)
  }
  function fringe(x,z,dx,dz,length,rate){
    const count=Math.ceil(length/(rail?32:28))
    for(let j=0;j<count;j++){
      if(random()>rate)continue
      const kind=random()<.48?0:random()<.62?1:2
      const colors=palette[kind],paint=colors[random()*colors.length|0]
      const n=2+Math.floor(random()*4),small=random()<.23
      const extent=3.7+2.9*random()
      const base=(j+random()*.27)*length/count
      for(let k=0;k<n;k++){
        const step=base+k*extent+1.1*random()
        if(step>length-1.5)break
        const offset=(random()-.5)*1.87
        const px=x+step*dx+offset*dz,pz=z+step*dz+offset*dx
        const height=small?2.88+random()*1.77:4.2+4.49*random()
        if(!small||k===0)place(px,pz,kind,height,paint)
        if(random()<.65)place(px+1.76*dx,pz+1.76*dz,3,1+random()*.75,
          palette[3][random()*palette[3].length|0])
      }
    }
  }
  // Most fields stay open on at least three sides. Mix taller shelter belts
  // with a few low secondary hedges on the lane verges.
  for(const p of plots){
    const run=random()
    if(run<.54)fringe(p.a-2.61,p.c,0,1,p.d-p.c,.82)
    else if(run<.93)fringe(p.a,p.c-2.61,1,0,p.b-p.a,.83)
  }
  for(const side of [-1,1]){
    fringe(hub+side*8.87,b+3,0,1,t-b-6,.82)
    fringe(l+1,cross+side*7.12,1,0,h-l-2,.73)
  }
  fringe(h-1.61,b,0,1,t-b,.67)
  fringe(l,t-1.56,1,0,h-l,.63)
  shapes??=palette.map((_,i)=>crown(i))
  const material=leaves(u),o=new T.Object3D()
  const names=['Maples','Aspens','Larches','Berry shrubs']
  for(const [kind,items] of batches.entries()){
    if(!items.length)continue
    const mesh=new T.InstancedMesh(shapes[kind],material,items.length)
    mesh.name=names[kind]
    items.forEach(({x,y,z,h,w,c,a,br},i)=>{
      o.position.set(x,y,z)
      o.scale.set(w,h,w)
      o.rotation.y=a
      o.updateMatrix()
      mesh.setMatrixAt(i,o.matrix)
      mesh.setColorAt(i,new T.Color(c).multiplyScalar(br))
    })
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
  }
  // A soft root shadow keeps the tall crowns grounded at aerial distances,
  // beyond the moving directional shadow map. Follow the graded surface.
  const p=[],rgba=[],idx=[]
  for(const {x,z,h,w} of sites){
    const base=p.length/3
    for(let i=-1;i<10;i++){
      const spread=i<0?0:h<2?.96:.39
      const xx=x+cos(i*circle/10)*w*spread,zz=z+sin(i*circle/10)*w*spread
      p.push(xx,ground(xx,zz)+.029,zz)
      rgba.push(.022,.014,.009,i===-1?.58:0)
      if(i>=0)idx.push(base,base+1+i,base+1+(i+1)%10)
    }
  }
  const shade=new T.BufferGeometry()
  shade.setAttribute('position',new T.Float32BufferAttribute(p,3))
  shade.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  shade.setIndex(idx)
  const shadow=new T.Mesh(shade,new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}))
  shadow.name='Windbreak root shade'
  group.add(shadow)
  return sites.length
}
