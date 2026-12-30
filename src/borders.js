// Broken windbreaks follow the actual headlands. Keep a gap in front of
// every picking aisle, including the less prominent plots between stops.
import * as T from 'three'
import {randomSource} from './elevation.js'
import {crown,foliage} from './crowns.js'

const {PI,sin,cos,abs,hypot}=Math
const circle=PI*2
let shapes

const palette=[
  [0x916336,0xa97537,0x9c4f28,0x77623a,0x6c723f,0x94803e],
  [0xc68c27,0xd6a846,0xab923d,0x99883c,0x978144],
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
  const {material,depth}=foliage(u),o=new T.Object3D()
  const names=['Maples','Aspens','Larches','Berry shrubs']
  for(const [kind,items] of batches.entries()){
    if(!items.length)continue
    const mesh=new T.InstancedMesh(shapes[kind],material,items.length)
    mesh.name=names[kind]
    mesh.customDepthMaterial=depth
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
