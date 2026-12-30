// Compare the same camera in still air and gusts. Read the actual wind
// uniform and sample the centre of the frame, excluding the distant skyline.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {launchChrome} from './chrome.mjs'
import {crops} from '../src/acreage.js'
const browser=await launchChrome({args:['--mute-audio']})
try{
  const p=await browser.newPage({viewport:{width:960,height:540},offline:true,serviceWorkers:'block'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>{
    const gl=WebGL2RenderingContext.prototype
    const wind=new WeakSet(),{getUniformLocation,uniform1f}=gl
    gl.getUniformLocation=function(program,name){
      const loc=getUniformLocation.call(this,program,name)
      if(loc&&name==='cropWind')wind.add(loc)
      return loc
    }
    gl.uniform1f=function(loc,x){
      if(wind.has(loc))window.plantWind=x
      return uniform1f.call(this,loc,x)
    }
  })
  await p.goto(pathToFileURL(process.cwd()+'/dist/Banff.html')+'?frame=1',{timeout:90000})
  await p.waitForSelector('body[data-ready]',{state:'attached',timeout:90000})
  for(const route of ['lake','rail']){
    for(const i of [...crops.keys(),-1]){
      const {still,wind,diff,lit,drift}=await p.evaluate(async ([route,i])=>{
        const greenhouse=i===-1,canvas=document.querySelector('canvas')
        const gl=canvas.getContext('webgl2')
        const sample=async (level,sun)=>{
          window.plantWind=null
          const {position}=await window.frameAt(route,4,sun,false,greenhouse,level,
            greenhouse?7.6:1.1,greenhouse?0:i,0,greenhouse?'garden':'rows',greenhouse?'crops':'plant')
          const pixels=new Uint8Array(320*200*4)
          gl.readPixels(320,170,320,200,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          return {position,pixels,air:window.plantWind}
        }
        const b=await sample(2,.1),a=await sample(0,.1),c=await sample(0,.74)
        function delta(u,v){
          let changes=0
          for(let k=0;k<u.length;k+=4){
            if(Math.abs(u[k]-v[k])+Math.abs(u[k+1]-v[k+1])+Math.abs(u[k+2]-v[k+2])>9)changes++
          }
          return changes
        }
        return {still:a.air,wind:b.air,diff:delta(a.pixels,b.pixels),lit:delta(a.pixels,c.pixels),
          drift:Math.max(...a.position.map((n,k)=>Math.abs(n-b.position[k])))}
      },[route,i])
      const label=route+' '+(crops[i]?.[1]||'greenhouse')
      console.log(label,{still,wind,diff,lit,drift})
      assert(still===0&&wind>0,label+' crop uniform')
      assert(drift<.0001,label+' viewpoint changed')
      assert(diff>100&&lit>500,label+' insufficient visible response')
    }
  }
  assert.deepEqual(errors,[])
  console.log('PASS 26 fixed views in calm, gust and evening light')
}finally{await browser.close()}
