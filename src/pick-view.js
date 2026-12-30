import * as T from 'three'
import {produceMesh} from './produce.js'

// Turn the same object the player held. Reuse the main WebGL context and
// keep scene time, the visitor and the working camera still while studying it.
export function pickView(type){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.01,20)
  scene.background=new T.Color(0x203f39)
  scene.add(new T.HemisphereLight(0xfff8ef,0xb3b8b0,1.85))
  const key=new T.DirectionalLight(0xffedce,2.3),rim=new T.DirectionalLight(0xc6ebff,2.6)
  key.position.set(-4,5,4)
  rim.position.set(3,2,-3)
  const stand=new T.Group(),model=produceMesh(type)
  scene.add(key,rim,stand)
  const box=new T.Box3().setFromObject(model,true)
  model.position.sub(box.getCenter(new T.Vector3()))
  const size=box.getSize(new T.Vector3())
  stand.scale.setScalar(1/Math.max(size.x,size.y,size.z))
  stand.add(model)
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
  let pitch=.24,yaw=-.34,zoom=1
  return {
    rotate(dx,dy){pitch=clamp(pitch+dy,-1.5,1.5);yaw+=dx},
    zoom(d){zoom=clamp(zoom*Math.exp(d),.72,2.2)},
    render(renderer){
      camera.aspect=innerWidth/innerHeight
      camera.position.z=2.85/Math.min(1,camera.aspect*1.27)/zoom
      camera.updateProjectionMatrix()
      stand.rotation.set(pitch,yaw,type==='carrot'?-.74:0,'XYZ')
      renderer.render(scene,camera)
    }
  }
}
