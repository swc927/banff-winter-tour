import * as T from 'three'
import {randomSource,path} from './land.js'

export function sky(scene,u){
  const sky=new T.Mesh(new T.SphereGeometry(29000,40,20),new T.ShaderMaterial({
    uniforms:u, side:T.BackSide, depthWrite:false,
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=gl_Position.w*.999;
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      uniform float time,dusk,drift;
      uniform vec3 sun;
      varying vec3 direction;
      float clouds(vec2 uv){
        vec3 n=texture2D(grain,uv).rgb;
        vec3 p=texture2D(grain,uv*2.64+.018*n.xy+vec2(.095,.12)).rgb;
        return .68*n.x+.22*p.x+.08*n.y+.06*p.z;
      }
      void main(){
        vec3 D=normalize(direction);
        float y=max(0.,D.y);
        vec3 source=normalize(sun);
        float c=max(dot(D,source),0.);
        float h=pow(1.-y,4.);
        vec3 horizon=mix(vec3(.847,.897,.94),vec3(1.,.758,.65),dusk);
        vec3 top=mix(vec3(.16,.363,.58),vec3(.14,.193,.338),dusk);
        vec3 color=mix(top,horizon,h);
        vec2 q=D.xz/(y+.075)*vec2(.12,.055);
        vec2 wind=-vec2(.000059,-.000008)*drift;
        float high=clouds(q*vec2(.75,1.55)+wind*.75);
        color=mix(color,mix(vec3(.961,.98,1.),vec3(.944,.73,.714),dusk),smoothstep(.37,.86,high)*.5);
        q+=.045*vec2(high,clouds(q*1.5-wind));
        float low=clouds(q+wind);
        float n=clouds(q+wind-.007*source.xz);
        float volume=smoothstep(.518,.664,low)*smoothstep(.0,.08,y);
        vec3 lit=mix(vec3(1.,.987,.935),vec3(1.,.774,.627),dusk);
        vec3 shade=mix(vec3(.527,.62,.72),vec3(.407,.407,.553),dusk);
        vec3 vapor=mix(lit,shade,clamp((n-.515)*2.7-.1+1.3*(n-low)+.11*h,0.,.9));
        color=mix(color,vapor,volume*.94);
        color+=vec3(1.,.84,.65)*(.17*pow(c,9.)+.21*pow(c,38.)+.5*pow(c,165.))*(1.-.58*volume);
        color=mix(color,vec3(1.,.994,.942),smoothstep(.99972,.99995,c));
        gl_FragColor=vec4(color,1.);
      }`
  }))
  sky.renderOrder=-100
  sky.frustumCulled=false
  scene.add(sky)
  return sky
}

function vaporMap(){
  const c=document.createElement('canvas');c.width=c.height=128
  const ctx=c.getContext('2d'), r=randomSource(139)
  for(let i=0;i<75;i++){
    const a=r()*6.283,d=r()*41,x=64+d*Math.cos(a),y=64+d*Math.sin(a),s=9+14*r()
    const grad=ctx.createRadialGradient(x,y,0,x,y,s)
    grad.addColorStop(0,'rgba(255,255,255,.42)')
    grad.addColorStop(1,'rgba(255,255,255,0)')
    ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
  }
  return new T.CanvasTexture(c)
}
export function atmosphere(scene,uniforms,rail,yard){
  const vapor=vaporMap(),r=randomSource(7193)
  const mist=[]
  for(let i=0;i<24;i++){
    const m=new T.Sprite(new T.SpriteMaterial({map:vapor,transparent:true,opacity:.052+r()*.123,depthWrite:false,fog:false,color:0xf3f7ff}))
    const z=-1200-r()*5400
    m.position.set((r()-.5)*12000,50+r()*255,z)
    m.scale.set(1300+r()*3700,110+r()*380,1)
    scene.add(m); mist.push([m,m.position.x])
  }
  const count=19800, geo=new T.BufferGeometry(), p=new Float32Array(3*count)
  for(let i=0;i<p.length;i++)p[i]=r()*64
  geo.setAttribute('position',new T.BufferAttribute(p,3))
  uniforms.chaletYaw={value:rail?-.17:-.117}
  uniforms.farmRoof={value:new T.Vector4(yard.x,yard.y,yard.z,rail?.17:.225)}
  const snow=new T.Points(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform float time,pixel,wind,drift;
      uniform vec4 farmRoof;uniform float chaletYaw;
      varying float fade;
      void main(){
        float k=fract(position.z*14.63);
        float phase=position.y*.51+time*(.79+.42*k);
        float gust=sin(phase)+.35*sin(position.y+time*1.77);
        vec3 p=position+vec3(1.,0.,-.22)*drift*(.46+.33*k);
        p.y+=(-.46-1.14*k)*time+.14*gust*wind;
        p.x+=gust*(.13+wind*.48);
        p.z+=cos(phase*.86)*(.09+wind*.38);
        p=mod(p-cameraPosition+32.,64.)-32.;
        vec4 mv=viewMatrix*vec4(p+cameraPosition,1.);
        gl_Position=projectionMatrix*mv;
        fade=(1.-smoothstep(16.,31.,length(p)))*smoothstep(.35,2.3,-mv.z);
        vec3 q=p+cameraPosition-farmRoof.xyz;
        vec2 b=q.xz-vec2(-11.65,-16.6);
        float a=farmRoof.w;
        vec2 bay=abs(mat2(cos(a),sin(a),-sin(a),cos(a))*b);
        vec2 bed=abs(q.xz-vec2(10.2,-1.8));
        vec2 home=abs(mat2(cos(chaletYaw),sin(chaletYaw),-sin(chaletYaw),cos(chaletYaw))*(q.xz-vec2(4.76,-16.1)));
        if((home.x<5.4&&home.y<5.38&&q.y<5.)||(bay.x<5.92&&bay.y<6.46&&q.y<6.5)||
           (bed.x<3.18&&bed.y<4.23&&q.y<3.93-.41*bed.x))fade=0.;
        gl_PointSize=clamp((.016+.031*k)*pixel/max(1.,-mv.z),1.4,12.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying float fade;
      uniform float wind;
      void main(){
        #include <logdepthbuf_fragment>
        vec2 q=gl_PointCoord-.5;
        vec2 dir=normalize(vec2(1.32*wind,1.));
        float r=length(vec2(dot(q,dir),dot(q,vec2(-dir.y,dir.x))*(1.+.41*wind)));
        gl_FragColor=vec4(1.,.994,.985,fade*.88*(1.-smoothstep(.125,.51,r)));
      }`
  }))
  snow.frustumCulled=false; snow.renderOrder=6; scene.add(snow)
  const spray=[]
  if(rail)for(let i=0;i<72;i++){
    const m=new T.Sprite(new T.SpriteMaterial({map:vapor,transparent:true,opacity:.32,depthWrite:false,color:0xf3f7ff}))
    scene.add(m)
    spray.push({m,f:r(),k:r(),side:i%2?-1:1})
  }
  const drifts=[]
  for(let i=0;i<46;i++){
    const sprite=new T.Sprite(new T.SpriteMaterial({map:vapor,transparent:true,color:0xd8e7f5,depthWrite:false}))
    drifts.push({sprite,x:r(),z:r(),speed:.30+.36*r(),alt:.17+1.18*r(),yard:i<14,size:6+r()*17})
    scene.add(sprite)
  }
  return (time,nose,flakes,eye,yard)=>{
    snow.visible=flakes
    const wind=uniforms.wind.value,d=uniforms.drift.value
    for(const f of drifts){
      const fraction=(f.x+d*f.speed/140)%1
      const along=(fraction-.5)*(f.yard?44:140)
      const z=f.yard?yard.z+f.z*24-10:rail?f.z*455-255:f.z*380-140
      const m=f.sprite
      const x=f.yard?yard.x+along:rail?path(z).x+along:along-33
      // Keep wisps clear of the surface and soften them near the lens.
      const height=f.size*(f.yard?.026:.081)
      const base=f.yard?yard.y:rail?.25:0
      const lift=(f.yard?.13:.42)*f.alt+.07*Math.sin(time*.92+f.z*17)
      m.position.set(x,base+height*.5+Math.max(.016,lift),z-.22*along)
      m.scale.set(f.size*(f.yard?.64:1)*(1.+.43*wind),height,1)
      const fade=T.MathUtils.smoothstep(eye.distanceTo(m.position),2,8)
      m.material.opacity=(f.yard?.075:.124)*wind*Math.sin(fraction*Math.PI)*fade
      m.visible=wind>.01
    }
    for(let i=0;i<mist.length;i++){
      const [m,x]=mist[i]
      m.position.x=x+Math.sin(i+d*.00184)*230
    }
    for(const {m,f,k,side} of spray){
      const t=(f+time*.266)%1
      const s=nose-t*38-k*10
      const p=path(s),tangent=path(s+.5).sub(path(s-.5))
      const dx=side*(1.29+t*(1.9+k*2.4))
      m.position.set(p.x+dx*tangent.z+wind*t*t*3.,.29+t*(.31+k*1.45),p.z-dx*tangent.x)
      m.scale.set(1.1+t*5.,1.+t*4.,1.)
      m.material.opacity=.35*(1.-t)
    }
  }
}
