// Detailed twig fans on jointed three-dimensional branches. The red mask
// holds leaf pigment, green carries woody stems and blue marks old snow.
// Draw the shared atlas once, only if a valley reaches the headlands.
import * as T from 'three'
import {randomSource} from './elevation.js'
const {PI,sin,cos}=Math
const vec=(x,y,z)=>new T.Vector3(x,y,z)
const radial=(angle,d,y)=>vec(cos(angle)*d,y,sin(angle)*d)
let atlas

function sprays(){
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const c=canvas.getContext('2d')
  const r=randomSource(16557)
  c.lineCap='round'
  function stroke(x,y,tx,ty,w,colour){
    c.strokeStyle=colour
    c.lineWidth=w
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(tx,ty)
    c.stroke()
  }
  const leaf=['#750000','#980000','#bf0000','#ee0000']
  const wood=['#004700','#008300','#00c400']
  for(let i=0;i<16;i++){
    const kind=i>>2,larch=kind===2,bush=kind===3
    const fill=[.53,.84,.26,.97][i%4]
    c.save()
    c.translate((i%4)*256,(i>>2)*256)
    c.beginPath()
    c.rect(8,8,240,240)
    c.clip()
    function sprig(x,y,a,length,level){
      const steps=level?6:4,bend=(r()-.5)*.49
      const stride=length/steps
      for(let j=1;j<=steps;j++){
        const side=j%2?1:-1,t=j/steps
        const dir=a+t*bend+side*(r()-.43)*.24
        const u=x+sin(dir)*stride,v=y+cos(dir)*stride
        const w=(1-.54*t)*[1.34,2.96,6.3][level]
        stroke(x,y,u,v,w,wood[level])
        if(level&&r()<(larch?.37:.18))
          stroke(x-1,y+1,u-1,v+1,w*.53,'#00007a')
        if(level&&j>=2){
          const spread=side*(.41+r()*.77)*(1-.26*t)
          sprig(u,v,a*.78+spread,length*(.42+r()*.17)*(1-.365*t),level-1)
        }else if(!level&&r()<fill){
          if(larch){
            for(let k=0;k<9;k++){
              const b=dir-1.5+k*.354+r()*.14
              const size=3+r()*9
              stroke(u,v,u+sin(b)*size,v+cos(b)*size,1.5,leaf[r()*4|0])
            }
          }else{
            const size=(bush?9:6)*(r()*.85+.69)
            const b=dir+side*(.59+r())
            const tx=u+sin(b)*size,ty=v+cos(b)*size
            c.fillStyle=leaf[r()*4|0]
            c.beginPath()
            c.ellipse(tx,ty,size*(kind===1?.79:.57),size,-b,0,PI*2)
            c.fill()
            stroke(u,v,tx,ty,.69,'#ea0000')
            if(bush&&j===steps){
              c.fillStyle='#f000a0'
              c.beginPath()
              c.arc(tx,ty,3.5,0,2*PI)
              c.fill()
            }
          }
        }
        x=u;y=v
      }
    }
    sprig(128,10,r()*.16-.08,185,2)
    // Offset a lower fork to keep light gaps through the high crown.
    sprig(128,10,(i%2?-.46:.46)+r()*.17,141,2)
    c.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.flipY=false
  map.anisotropy=2
  return map
}

export function crown(kind){
  const r=randomSource(7466+kind*719)
  const points=[],colours=[],details=[],indices=[],normals=[]
  const bush=kind===3,narrow=kind===1,larch=kind===2
  const colour=new T.Color()
  function tip(p,n,c,k,u=0,v=0,flex=-1){
    points.push(p.x,p.y,p.z)
    normals.push(n.x,n.y,n.z)
    colour.set(c).multiplyScalar(k)
    colours.push(colour.r,colour.g,colour.b)
    details.push(u,v,flex)
  }
  function staff(a,b,base,end,sides=3){
    const at=points.length/3
    const axis=b.clone().sub(a).normalize()
    const x=vec(1,0,0).cross(axis).normalize(),z=axis.clone().cross(x)
    const bark=narrow?0xbab6a3:bush?0x604032:larch?0x514336:0x64564b
    for(let i=0;i<sides;i++){
      const angle=i*2*PI/sides
      const n=x.clone().multiplyScalar(cos(angle)).addScaledVector(z,sin(angle))
      const tone=(.78+.34*r())*(a.y<0?.64:1)
      const bottom=a.clone().addScaledVector(axis,-base*.22).addScaledVector(n,base)
      tip(bottom,n,bark,tone)
      tip(b.clone().addScaledVector(axis,end*.25).addScaledVector(n,end),n,bark,tone)
      const f=at+2*i,g=at+2*((i+1)%sides)
      indices.push(f,g,f+1,f+1,g,g+1)
    }
  }
  function spray(p,a,reach,rise,width){
    const at=points.length/3
    const height=radial(a,reach,rise),axis=height.clone().normalize()
    const across=radial(a+PI/2,width,0).applyAxisAngle(axis,(r()-.5)*2.39)
    const end=p.clone().add(height)
    const cell=r()*4|0,k=.72+.51*r()
    // Use canopy normals, not the sharply changing card planes.
    const n=radial(a,.75,.58).normalize()
    for(const t of [0,1])for(const s of [-1,1]){
      const pos=(t?end:p).clone().addScaledVector(across,s*(t?1:.81))
      tip(pos,n,0xfff9ed,k*(t?1.2:.58),
        (cell+.5+s*.478)/4,(kind+.039+t*.941)/4,t)
    }
    indices.push(at,at+1,at+2,at+2,at+1,at+3)
  }

  const count=bush?7:larch?21:narrow?12:13
  // Interpolate on the same tapered sections that carry the bark so
  // the high branches stay attached at the bend of the stem.
  const steps=[-.06,.071,.298,.572,.754,.933]
  const bends=steps.map(h=>vec((narrow?.011:larch?.009:.021)*sin(h*(7+kind)),h,.017*sin(h*6)))
  function spine(t){
    const i=Math.max(1,steps.findIndex(h=>h>=t))
    return bends[i-1].clone().lerp(bends[i],(t-steps[i-1])/(steps[i]-steps[i-1]))
  }
  const stem=narrow?.012:larch?.013:.016
  if(!bush){
    const girth=[1.46,1,.81,.56,.35,.105]
    for(let i=1;i<steps.length;i++)
      staff(spine(steps[i-1]),spine(steps[i]),stem*girth[i-1],stem*girth[i],6)
  }
  for(let i=0;i<count;i++){
    const t=i/(count-1),a=i*2.397+.66*r()
    const spread=bush?.29:larch?.158*(1-.85*t):narrow?.071:.144
    const radius=spread*(.73+.47*r())*(larch||bush?1:1-.86*t*t)
    const h=bush?-.04:larch?.159+t*.722:.234+t*.579
    const rise=bush?.38+.15*r():larch?.013+.04*r():(.20+.115*r())*(1-.69*t)
    const root=spine(h)
    const knee=root.clone().add(radial(a-.15,radius*.58,rise*.34))
    const end=root.clone().add(radial(a,radius,rise))
    const dia=bush?.024:larch?.004:.008*(1-.65*t)
    staff(root,knee,dia,.63*dia)
    staff(knee,end,.68*dia,.27*dia)
    const n=bush?6:larch?4:5
    for(let j=0;j<n;j++){
      const k=j/(n-1),side=j%2?1:-1
      const p=knee.clone().lerp(end,k)
      const size=(.73+.44*r())*(bush?.46:larch?.151*(1-.56*t):.205*(1-.37*t))
      const b=a+side*(1-k)*1.72+.24*(r()-.5)
      const angle=larch?-.33+r()*.98:(narrow?.42:.61)*k+.77*r()+(narrow?.58:.37)
      const length=larch?size:size*cos(angle)
      spray(p,b,length,larch?size*angle:sin(angle)*size,size*(larch?.66:.53))
    }
  }
  if(!bush)for(let i=0;i<4;i++)
    spray(spine(.889),i*1.57,.025+.043*r(),.086+.042*r(),.044)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  g.setAttribute('spray',new T.Float32BufferAttribute(details,3))
  g.setIndex(indices)
  return g
}

export function foliage(u){
  atlas??=sprays()
  const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  // Both passes share the same anchored stem, flexible twigs and cutouts.
  material.onBeforeCompile=depth.onBeforeCompile=s=>{
    s.uniforms.breeze=u.wind||{value:0}
    s.uniforms.clock=u.time||{value:0}
    s.uniforms.sprigs={value:atlas}
    const link='varying vec3 twig; varying vec3 branch; varying float crownShape;\n'
    s.vertexShader=link+'attribute vec3 spray; uniform float breeze,clock;\n'+
      s.vertexShader.replace('#include <color_vertex>',`
        #include <color_vertex>
        if(spray.z<0.)vColor.xyz=color.xyz;
      `).replace('#include <begin_vertex>',`
        #include <begin_vertex>
        twig=spray;
        branch=position;
        crownShape=sin(dot(instanceMatrix[3].xz,vec2(1.63,2.44)));
        float upper=smoothstep(.1,.88,position.y);
        transformed.xz*=1.+.22*crownShape;
        transformed.xz+=upper*.041*vec2(crownShape,sin(4.23*crownShape));
        transformed.y+=.052*crownShape*position.z;
        float phase=clock*1.66+dot(instanceMatrix[3].xz,vec2(.31,.129));
        vec2 flutter=vec2(sin(phase*2.1+position.z*9.),cos(phase*1.77+position.x*12.));
        transformed.xz+=breeze*(.014*position.y*position.y*vec2(sin(phase),.34*cos(phase))+
          .009*max(0.,spray.z)*flutter);
      `)
    s.fragmentShader=link+'uniform sampler2D sprigs;\n'+
      s.fragmentShader.replace('#include <alphatest_fragment>',`
        if(twig.z>=0.){
          vec4 detail=texture2D(sprigs,twig.xy);
          float footprint=length(fwidth(twig.xy));
          // Keep the cutout edge soft on the hills without letting mipmap
          // neighbours through the otherwise empty root corners.
          vec2 local=fract(twig.xy*4.);
          float edge=abs(local.x-.5);
          if(edge>.046+local.y*.89 || edge>.454)discard;
          if(detail.a<mix(.37,.083,smoothstep(.001,.032,footprint))*(1.+.28*crownShape))discard;
          #ifndef DEPTH_PACKING
            vec3 colour=detail.rgb/max(detail.a,.36);
            vec3 wood=vec3(.136,.097,.073)*colour.g;
            vec3 snow=vec3(.59,.71,.80)*colour.b;
            vec3 pigment=diffuseColor.rgb*colour.r*1.72;
            if(colour.b>.25&&colour.r>.55)pigment=vec3(.59,.067,.012);
            diffuseColor.rgb=pigment+wood+(colour.r<.28?snow:vec3(0.));
          #endif
        }else{
          #ifndef DEPTH_PACKING
            // Horizontal eye scars in pale aspen and vertical bark furrows.
            float pale=smoothstep(.22,.41,diffuseColor.r);
            float q=branch.y*438.+crownShape*57.;
            float x=dot(branch.xz,vec2(763.,-441.))+sin(q*.06)*.85;
            float score=sin(x*.52+q*.035)+.53*sin(x*2.18-q*.132);
            float eye=sin(q+.37*sin(x*.6))+sin(x*.37+q*.31);
            float barkDetail=1.-smoothstep(.008,.028,length(fwidth(branch)));
            diffuseColor.rgb*=1.+barkDetail*(.16*score-.68*pale*smoothstep(1.48,1.97,eye));
          #endif
        }
      `)
  }
  return {material,depth}
}
