// Y-up, metres. Mesh rings are section measurements in the plane of each
// silhouette. All stationary details in a joint share a single indexed draw.
import * as T from 'three'

const TAU=2*Math.PI, {sin,cos,sqrt,atan2,abs}=Math
const sides=[-1,1]
const black=0x201d1b, hoof=0x38302b, bone=0xeae1d6, eye=0x100f10, pale=0xf6f2e4
const shadowBlue=0x263858
const V=(x,y,z)=>new T.Vector3(x,y,z)
function pivot(parent,x=0,y=0,z=0,heading=0){
  const g=new T.Group()
  g.position.set(x,y,z);g.rotation.y=heading;parent.add(g)
  return g
}
const cloth=new T.MeshLambertMaterial({vertexColors:true})
// Object-space grain stays attached to a rotating joint. A soft grazing
// highlight from the snowfield lifts dark winter coats on backlit views.
cloth.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 coatPos;\n'+shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    coatPos=position;`)
  shader.fragmentShader='varying vec3 coatPos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
    vec3 cell=fract(floor(coatPos*vec3(262.,169.,224.))*.1031);
    cell+=dot(cell,cell.yzx+33.33);
    float grain=fract((cell.x+cell.y)*cell.z);
    float rim=pow(1.-abs(clamp(dot(normal,normalize(vViewPosition)),-1.,1.)),3.);
    outgoingLight*=.91+.18*grain;
    outgoingLight+=(.006+.048*rim)*vec3(.80,.90,1.);
    #include <opaque_fragment>`)
}
const pigments=new Map()
function pigment(c){
  if(!pigments.has(c)) pigments.set(c,new T.Color(c))
  return pigments.get(c)
}
// Geometry order is deterministic. Record once during packaging, then bind
// those exact meshes to live joints without remeshing each ring and strand.
let library,record,cursor
export function bindSkins(models,run,collect){
  library=models;record=collect;cursor=0
  try{
    const result=run()
    if(library&&cursor!==library.length)throw Error('Rig geometry count mismatch')
    return result
  }finally{library=record=null}
}
class Skin {
  p=[];c=[];i=[]
  // For each section, sweep two perpendicular elliptical radii around axis.
  sweep(start,U,V,W,sections,tint,n=12,deform=null){
    if(library)return
    const base=this.p.length/3
    for(let j=0;j<sections.length;j++){
      const [l,a,b,du=0,dv=0,shade=1]=sections[j]
      for(let k=0;k<n;k++){
        const q=k*TAU/n
        const r=deform?deform(q,l):1
        const s=du+cos(q)*a*r,t=dv+sin(q)*b*r
        const x=start.x+l*U.x+s*V.x+t*W.x
        const y=start.y+l*U.y+s*V.y+t*W.y
        const z=start.z+l*U.z+s*V.z+t*W.z
        const clr=pigment(typeof tint==='function'?tint(x,y,z,q):tint)
        this.p.push(x,y,z)
        this.c.push(clr.r*shade,clr.g*shade,clr.b*shade)
        if(j>0){
          const i=base+(j-1)*n+k, next=k===n-1?i-k:i+1
          this.i.push(i,next,i+n,next,next+n,i+n)
        }
      }
    }
  }
  x(sections,c,n,fn){this.sweep(V(0,0,0),V(1,0,0),V(0,1,0),V(0,0,1),sections,c,n,fn)}
  y(sections,c,n,fn){this.sweep(V(0,0,0),V(0,1,0),V(1,0,0),V(0,0,-1),sections,c,n,fn)}
  ell(x,y,z,rx,ry,rz,c,roll=0,pitch=0,n=12,fn=null){
    if(library)return
    const u=V(cos(roll),sin(roll),0),v=V(-sin(roll)*cos(pitch),cos(roll)*cos(pitch),sin(pitch))
    const w=V(0,0,0).crossVectors(u,v),sec=[],m=Math.max(4,n/2|0)
    for(let j=0;j<=m;j++){
      const a=j*Math.PI/m
      sec.push([-rx*cos(a),Math.max(.00005,ry*sin(a)),Math.max(.00005,rz*sin(a))])
    }
    this.sweep(V(x,y,z),u,v,w,sec,c,n,fn)
  }
  rod(a,b,r,c,s=r,n=8){
    if(library)return
    const start=V(...a),u=V(...b).sub(start),l=u.length()
    u.normalize()
    const v=V(0,0,0).crossVectors(u,abs(u.y)>.95?V(1,0,0):V(0,1,0)).normalize()
    const w=V(0,0,0).crossVectors(u,v)
    this.sweep(start,u,v,w,[[0,.0001,.0001],[0,r,r],[l,s,s],[l,.0001,.0001]],c,n)
  }
  link(a,b,r,c,s=r){
    if(library)return
    this.rod(a,b,r,c,s)
    this.ell(...b,s,s,s,c,0,0,8)
  }
  build(parent){
    const g=library?library[cursor++]:new T.BufferGeometry()
    if(!library){
      g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
      g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
      g.setIndex(this.i)
      g.computeVertexNormals()
      if(record)record.push(g)
    }
    const obj=new T.Mesh(g,cloth)
    obj.castShadow=true;obj.receiveShadow=true
    parent.add(obj)
    return obj
  }
}

// A soft, ground-hugging contact term under each hoof remains visible at dusk.
const contactMaterial=new T.MeshBasicMaterial({vertexColors:true,transparent:true,
  depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
function contact(group){
  const p=[],c=[],i=[]
  function patch(x,z,rx,rz,alpha,rot=0){
    const b=p.length/3, h=.022
    const col=pigment(shadowBlue)
    p.push(x,h,z);c.push(col.r,col.g,col.b,Math.min(.91,alpha*1.52))
    for(let k=0;k<=16;k++){
      const a=k*TAU/16, s=1.21*rx*cos(a),t=1.32*rz*sin(a)
      p.push(x+s*cos(rot)+t*sin(rot),h,z-s*sin(rot)+t*cos(rot))
      c.push(col.r,col.g,col.b,0)
      if(k)i.push(b,b+k+1,b+k)
    }
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(c,4))
    g.setIndex(i)
    const obj=new T.Mesh(g,contactMaterial)
    obj.renderOrder=2; group.add(obj)
  }
  return {patch,finish}
}

export {TAU,sin,cos,sqrt,atan2,abs,sides,black,hoof,bone,eye,pale,V,pivot,cloth,pigment,Skin,contact}
