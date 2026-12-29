import * as T from 'three'

// Re-project the real sky, hills, trees and buildings onto the polished ice.
// A reflected camera follows the visitor, with an independent lower-cost target.
export function iceOptics(renderer,scene,uniforms,rail) {
  const plane=rail?-2.50:0
  const target=new T.WebGLRenderTarget(768,432,{minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true})
  const reflected=new T.PerspectiveCamera()
  const here=new T.Vector3(), sight=new T.Vector3(), dir=new T.Vector3()
  const vp=new T.Matrix4(),frustum=new T.Frustum()
  const zone=rail?new T.Box3(new T.Vector3(-270,-4,-900),new T.Vector3(-20,0,900)):
    new T.Box3(new T.Vector3(-490,-.3,-850),new T.Vector3(375,.3,780))
  const last=new T.Vector3(1e6,0,0)
  const out=new T.Vector3()
  let prev=-100, fov=-1, mood=-1
  return function reflect(camera,t,forced){
    if(camera.position.y<plane+.1)return
    if(rail&&camera.position.x>-48&&camera.position.y<22)return
    camera.updateMatrixWorld()
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    if(!frustum.setFromProjectionMatrix(vp).intersectsBox(zone))return
    camera.getWorldDirection(dir)
    if(!forced&&Math.abs(t-prev)<.105&&last.distanceToSquared(camera.position)<3&&out.dot(dir)>.9996&&fov===camera.fov&&Math.abs(uniforms.dusk.value-mood)<.025)return
    prev=t;fov=camera.fov;mood=uniforms.dusk.value
    last.copy(camera.position);out.copy(dir)
    here.copy(camera.position);here.y=2*plane-here.y
    dir.y=-dir.y
    reflected.position.copy(here)
    reflected.up.set(0,1,0).applyQuaternion(camera.quaternion)
    reflected.up.y*=-1
    reflected.lookAt(sight.copy(here).add(dir))
    reflected.projectionMatrix.copy(camera.projectionMatrix)
    reflected.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    reflected.updateMatrixWorld()
    uniforms.mirrorVP.value.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse)
    const old=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate
    uniforms.mirror.value=null; uniforms.reflecting.value=1
    renderer.shadowMap.autoUpdate=false
    try{
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene,reflected)
    }finally{
      renderer.setRenderTarget(old)
      renderer.shadowMap.autoUpdate=auto
      uniforms.reflecting.value=0;uniforms.mirror.value=target.texture
      uniforms.hasMirror.value=1
    }
  }
}

// A low-resolution live view into the world in front of the engines.
// Camera coordinates are projected in the mirrored glazing shader.
export function cabOptics(renderer,scene,u,train){
  const target=new T.WebGLRenderTarget(384,256)
  const lens=new T.PerspectiveCamera(114,1.5,.2,30000)
  const dir=new T.Vector3(),at=new T.Vector3()
  const end=new T.Vector3()
  let lastT=-20,lastLight=-1
  return function reflect(camera,t,forced){
    train.getWorldPosition(at)
    if(at.distanceToSquared(camera.position)>160*160)return
    if(!forced&&Math.abs(lastT-t)<.145&&Math.abs(lastLight-u.dusk.value)<.05)return
    dir.copy(camera.position).sub(at).normalize()
    const n=end.set(0,.26,1).normalize().applyQuaternion(train.quaternion)
    if(n.dot(dir)<.05)return
    lastLight=u.dusk.value;lastT=t
    lens.position.set(0,4.0,8.75).applyQuaternion(train.quaternion).add(at)
    lens.lookAt(end.set(0,.22,1).applyQuaternion(train.quaternion).add(lens.position))
    lens.updateMatrixWorld()
    u.cabView.value.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse)
    const old=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate=false
    u.cabMap.value=null
    train.visible=false
    try{renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,lens)}
    finally{
      train.visible=true
      renderer.setRenderTarget(old)
      renderer.shadowMap.autoUpdate=auto
      u.cabMap.value=target.texture
    }
  }
}

export function enamel(mat,u){
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,u)
    shader.vertexShader='varying vec3 coatPosition; varying float isGlass;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      coatPosition=(modelMatrix*vec4(position,1.)).xyz;
      isGlass=(position.y>3.35 && position.y<4.22 && position.z>5.5 && color.b>color.r*1.3 && color.b>color.g*1.15)?1.:0.;
    `)
    shader.fragmentShader=`
      uniform sampler2D cabMap;
      uniform mat4 cabView;
      uniform vec3 sun;
      uniform float dusk;
      varying vec3 coatPosition;
      varying float isGlass;
    `+shader.fragmentShader.replace('#include <colorspace_fragment>',`
      #include <colorspace_fragment>
      vec3 viewRay=normalize(coatPosition-cameraPosition);
      vec3 wn=inverseTransformDirection(normal,viewMatrix);
      float edge=pow(1.-clamp(-dot(viewRay,wn),0.,1.),3.);
      vec3 reflected=reflect(viewRay,wn);
      vec3 winterSky=mix(vec3(.64,.79,.91),vec3(.95,.59,.42),dusk);
      float spec=pow(max(0.,dot(sun,reflected)),36.);
      if(isGlass>.96){
        vec4 projected=cabView*vec4(coatPosition+reflected*410.,1.);
        vec2 uv=projected.xy/max(.0001,projected.w)*.5+.5;
        vec3 c=texture2D(cabMap,clamp(uv,.001,.999)).rgb;
        if(projected.w<.02||max(abs(uv.x-.5),abs(uv.y-.5))>.487)c=winterSky*(.293+.32*max(reflected.y,0.));
        gl_FragColor.rgb=gl_FragColor.rgb*.29+c*(.48+.24*edge)+spec*.33;
      }else{
        float redCoat=smoothstep(.13,.4,gl_FragColor.r-gl_FragColor.g);
        gl_FragColor.rgb+=winterSky*(.035+.08*redCoat)*(.11+.78*edge+.42*max(0.,reflected.y))+.21*spec;
      }
    `)
  }
}
