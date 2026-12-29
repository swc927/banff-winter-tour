import {shots} from './shots.mjs'
// Render actual WebGL frames on a fixed timeline. The mux step adds original filtered wind noise.
import {launchChrome} from './chrome.mjs'
import {pathToFileURL} from 'node:url'
import {mux} from './mux.mjs'
import fs from 'node:fs'
fs.mkdirSync('dist',{recursive:true})
const raw='dist/Banff.h264'
const width=Number(process.env.WIDTH||1280), height=width*9/16
const fps=24, seconds=Number(process.env.SECONDS_EACH||4)
const b=await launchChrome()
try{
  const page=await b.newPage({viewport:{width,height}})
  const failures=[]
  page.on('console',m=>{
    if(m.type()==='error')failures.push(m.text())
    console.log(m.text().slice(0,1500))
  })
  page.on('pageerror',m=>{failures.push(m.message);console.error(m.message)})
  await page.goto(pathToFileURL(process.cwd()+'/dist/Banff.html')+'?frame=1',{timeout:300000})
  await page.waitForSelector('body[data-ready]',{state:'attached',timeout:300000})
  fs.writeFileSync(raw,'')
  fs.mkdirSync('test-output',{recursive:true})
  await page.exposeFunction("storeStill",(name,s)=>fs.writeFileSync("test-output/final-"+name+".jpg",Buffer.from(s,"base64")))
  await page.exposeFunction('storeChunk' ,s=>fs.appendFileSync(raw,Buffer.from(s,'base64')))
  await page.evaluate(async({width,height,fps,seconds,shots})=>{
    const queue=[]
    let fail=null
    const encoder=new VideoEncoder({
      error:e=>{fail=e},
      output:chunk=>{
        const data=new Uint8Array(chunk.byteLength)
        chunk.copyTo(data)
        let str=''
        for(let i=0;i<data.length;i+=16384)str+=String.fromCharCode(...data.subarray(i,i+16384))
        queue.push(window.storeChunk(btoa(str)))
      }
    })
    const config={width,height,framerate:fps,codec:'avc1.640033',bitrate:16000000,avc:{format:'annexb'},latencyMode:'realtime'}
    if(!(await VideoEncoder.isConfigSupported(config)).supported)throw Error('H264 unavailable')
    encoder.configure(config)
    let index=0
    for(const [name,offset,speed,dusk,farm,wind,tag,entry,site=0,lens=0,foot='',first=false] of shots){
      const start=performance.now()
      for(let i=0;i<fps*seconds;i++){
        const t=i/fps
        const time=offset+t*speed
        await window.frameAt(name,time,dusk,true,farm,wind,entry===undefined?time:entry+t,site,lens,foot,first)
        if(i===0||i===72||i===fps*seconds-1){const png=document.querySelector("canvas").toDataURL("image/jpeg",.965);await window.storeStill(tag+i,png.split(",")[1])}
        const frame=new VideoFrame(document.querySelector('canvas'),{timestamp:Math.round(index++*1e6/fps)})
        encoder.encode(frame,{keyFrame:i%48===0})
        frame.close()
        if(fail)throw fail
        if(i%12===11||i===0){
          await encoder.flush()
          await Promise.all(queue.splice(0))
          console.log(tag,i+1,Math.round(performance.now()-start),'ms')
        }
      }
    }
    await encoder.flush()
    await Promise.all(queue)
    encoder.close()
  },{width,height,fps,seconds,shots})
  if(failures.length)throw Error(failures.join('\n'))
} finally{await b.close()}
mux(fps,seconds*shots.length)
