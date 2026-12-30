import {stableAnimals} from './stalls.js'
// A local environment capture for the small panes. Keep the primary valley
// reflections independent so entering a farm never replaces the ice camera.
import * as T from 'three'
import {garden} from './garden.js'
import {destinations} from './visit.js'
import {winterPlants} from './hedges.js'
const {PI,sin,cos}=Math
// Oiled timber reflects broad, uneven highlights from the pendant lights.
// The two floor heights come from fitBarn and fitKitchen, in yard space.
function floorFinish(yard,barn,house){
  const timber=yard.getObjectByName('Hand-sawn siding and timber').material
  const lamp=(room,x,y,z)=>{
    const [px,pz]=room.at(x,z)
    return new T.Vector3(px,y,pz)
  }
  const bulbs=[...[-3.9,-.18,3.54].map(z=>lamp(barn,0,2.889,z)),
    lamp(house,-2.7,2.64,1.43),lamp(house,2.76,2.64,.48),lamp(house,0,2.75,-2.4)]
  timber.onBeforeCompile=shader=>{
    shader.uniforms.bulbs={value:bulbs}
    shader.uniforms.anchor={value:yard.position}
    shader.vertexShader='varying vec3 board;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n board=position;')
    shader.fragmentShader=`
      varying vec3 board;
      uniform vec3 bulbs[6],anchor;
      float glint(vec3 ray,vec3 point,float gloss){
        vec3 path=point-board;
        return pow(max(0.,dot(ray,normalize(path))),gloss)/(1.+.047*dot(path,path));
      }
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      bool stall=abs(board.y-.055)<.0006;
      if(stall||abs(board.y-.475)<.0006){
        float grain=texture2D(map,vMapUv).r;
        float pore=texture2D(map,vMapUv*vec2(2.75,1.28)+.263).r;
        vec3 n=normalize(vec3(.079*(grain-.8),1.,.114*(pore-.8)));
        vec3 ray=reflect(normalize(board+anchor-cameraPosition),n);
        float shine=0.;
        for(int k=0;k<3;k++){
          shine+=glint(ray,bulbs[stall?k:k+3],36.+54.*pore);
        }
        outgoingLight+=vec3(1.,.643,.325)*shine*grain*grain*(stall?.23:.34);
      }
      #include <opaque_fragment>`)
  }
}
function glazing(u,warm){
  const material=new T.ShaderMaterial({
    uniforms:{...u,warm:{value:warm}},transparent:true,depthWrite:false,
    side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 pt,N;varying vec2 edge;
      void main(){
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        pt=p.xyz;
        N=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*vec3(0.,0.,1.));
        edge=uv;
        gl_Position=projectionMatrix*viewMatrix*p;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 pt,N;varying vec2 edge;
      uniform samplerCube yardView;
      uniform sampler2D grain;
      uniform vec3 sun,probeAt;
      uniform float warm,dusk;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 ray=normalize(pt-cameraPosition);
        vec3 n=normalize(N);
        vec3 noise=texture2D(grain,edge*.07).rgb-.5;
        vec2 uv=min(edge,1.-edge);
        float film=1.-smoothstep(0.,.056,min(uv.x,uv.y)+noise.r*.035);
        vec3 d=reflect(ray,normalize(n+noise*.012));
        float view=abs(dot(ray,n));
        float fresnel=pow(1.-view,3.);
        vec3 reflected=textureCube(yardView,d+clamp((pt-probeAt)*.022,vec3(-.36),vec3(.36)),.9).rgb;
        vec3 c=mix(reflected*1.18+vec3(.015,.043,.064),vec3(.69,.81,.86),.37*film);
        float spec=pow(max(0.,dot(d,sun)),245.);
        c+=vec3(1.,.82,.55)*spec*2.7;
        float alpha=.124+.39*fresnel+warm*(.28-.14*dusk)+film*.22+.41*spec;
        if(!gl_FrontFacing&&warm<.1)alpha*=.47;
        gl_FragColor=vec4(c,clamp(alpha,0.,.81));
        #include <colorspace_fragment>
      }`
  })
  material.forceSinglePass=true
  return material
}
function windows(yard,material,rail,barn){
  const o=new T.Object3D(),rows=[]
  function set(x,z,a){
    return (u,y,v,w,h,turn=0)=>{
      o.position.set(x+u*cos(a)+v*sin(a),y,z+v*cos(a)-u*sin(a))
      o.rotation.set(0,a+turn,0)
      o.scale.set(w,h,1)
      o.updateMatrix()
      rows.push(o.matrix.clone())
    }
  }
  for(const [x,z,a,w,d,cottage] of [[4.76,-16.1,rail?-.17:-.117,5.14,4.9,false],[20,-6.6,rail?-.55:-.69,3.79,4.05,true]]){
    const put=set(x,z,a)
    for(const s of [-1,1]){
      put(s*w*.617,1.93,d+.221,1.76,1.52)
      if(!cottage)put(s*1.84,4.336,d+.247,1.37,1.64)
      put(1.88*s,1.912,-d-.221,1.79,1.462,PI)
      for(const j of [-1,0,1]){
        put(s*(w+.226),1.976,j*d*.611,1.396,1.28,s*PI/2)
        if(!cottage)put(s*(w+.226),4.036,j*d*.611,1.25,1.059,s*PI/2)
      }
    }
    if(cottage)put(0,4.141,d+.213,1.74,1.35)
    if(cottage)put(0,2.068,d+.446,.655,.694)
  }
  const put=set(barn.x,barn.z,barn.a)
  for(const s of [-1,1]){
    put(4.966*s,2.15,6.242,.857,1.09)
    for(const z of [-3.2,0,3.2])put(s*5.886,2.31,z,1.48,1.05,s*PI/2)
  }
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,rows.length)
  rows.forEach((m,i)=>mesh.setMatrixAt(i,m))
  mesh.renderOrder=2
  yard.add(mesh)
}
export function farmLight(scene,yard,rail,u){
  const {barn,house}=destinations(rail)
  floorFinish(yard,barn,house)
  const lamps=[]
  for(const [z,power] of [[3.54,11.5],[-.18,10.2],[-3.9,10.6]]){
    const [x,v]=barn.at(0,z)
    const light=new T.PointLight(0xffb36c,power,6.8,2)
    light.position.set(x,2.889,v)
    yard.add(light);lamps.push([light,power])
  }
  const houseLamps=[]
  for(const [x,y,z,k,color] of [[-2.7,2.64,1.43,6,0xffd298],[2.76,2.64,.48,6,0xffc588],[0,2.75,-2.4,8,0xffbc74],[-3.92,1.09,-1.08,3.6,0xff752a]]){
    const [u,v]=house.at(x,z)
    const light=new T.PointLight(color,k,5.2,1.83)
    light.position.set(u,y,v)
    houseLamps.push(light)
  }
  const growLight=new T.PointLight(0xffe2ac,8.25,5.8,1.74)
  growLight.position.set(10.2,2.43,-1.8)
  yard.add(growLight);lamps.push([growLight,8.25])
  u.yardView={value:null};u.probeAt={value:new T.Vector3()};u.glaze={value:0}
  const glass=glazing(u,0),panes=glazing(u,1)
  windows(yard,panes,rail,barn)
  const crops=garden(yard,rail,glass)
  let horses
  const queue=[crops,()=>{horses=stableAnimals(yard,rail)},()=>winterPlants(yard,'main',u)]
  const idle=()=>{
    const next=queue.shift()
    if(!next)return false
    next();return true
  }
  let camera,shade=-1
  function render(renderer,world,eye,dusk,atFarm,walker){
    const main=atFarm||eye.distanceToSquared(yard.position)<52*52
    if(main)while(idle()){}
    if(horses){
      horses.root.visible=main
      if(main)horses(u.time.value,u.wind.value)
    }
    for(const h of world.holdings)if(h.detail.visible&&!h.planted){
      winterPlants(h.detail.parent,h.site.id,u)
      h.planted=true
    }
    world.lamps.reaction?.(walker)
    const [x,z]=barn.local(eye.x-yard.position.x,eye.z-yard.position.z)
    const [cx,cz]=house.local(eye.x-yard.position.x,eye.z-yard.position.z)
    const byHouse=main&&Math.abs(cx)<7&&Math.abs(cz)<11
    // Reuse the same number of light sources while moving between interiors.
    // This keeps the shaders compiled at startup valid for every room.
    for(let i=0;i<4;i++){
      const [lamp,k]=lamps[i]
      const original=lamp.userData
      if(!original.anchor){original.anchor=lamp.position.clone();original.tint=lamp.color.clone()}
      const alt=houseLamps[i]
      lamp.position.copy(byHouse?alt.position:original.anchor)
      lamp.color.copy(byHouse?alt.color:original.tint)
      const flicker=i===3&&byHouse?1+.103*sin(u.time.value*15)+.079*sin(u.time.value*9.1):1
      lamp.intensity=(byHouse?alt.intensity:k)*(1+.37*dusk)*flicker
    }
    if(byHouse){
      const enclosed=1-T.MathUtils.smoothstep(cz,3.6,6.4)
      world.ambient.intensity*=1-.5*enclosed
      world.bounce.intensity*=1-.62*enclosed
    }
    if(main&&Math.abs(x)<5.7&&Math.abs(z)<7.9&&eye.y-yard.position.y<5){
      const enclosed=1-T.MathUtils.smoothstep(z,3.3,7.9)
      world.ambient.intensity*=1-.61*enclosed
      world.bounce.intensity*=1-.68*enclosed
    }
    // Cache the six directions during a visit. Re-light them on a change
    // from day to evening. Glass remains view-dependent between captures.
    glass.visible=panes.visible=main
    u.glaze.value=main?1:0
    if(!main||camera&&Math.abs(shade-dusk)<.64)return
    if(!camera){
      const target=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
      camera=new T.CubeCamera(.28,46000,target)
    }
    camera.position.copy(yard.position).add(new T.Vector3(1,2.74,5.75))
    u.probeAt.value.copy(camera.position)
    glass.visible=panes.visible=false
    const auto=renderer.shadowMap.autoUpdate,had=walker?.visible
    renderer.shadowMap.autoUpdate=false
    if(walker)walker.visible=false
    const vault=world.vault,v=vault.position.clone()
    vault.position.copy(camera.position)
    u.yardView.value=null;u.glaze.value=0
    try{
      camera.update(renderer,scene)
      shade=dusk
    }finally{
      if(walker)walker.visible=had
      vault.position.copy(v)
      u.yardView.value=camera.renderTarget.texture;u.glaze.value=1
      renderer.shadowMap.autoUpdate=auto
      glass.visible=panes.visible=true
    }
  }
  return {render,idle,yard,garden:crops.sync}
}
