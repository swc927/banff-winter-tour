// The camera order must not decide which valley's ice and headlight shader
// applies. Compare lossless frame captures in the same browser at fixed times.
import {launchChrome} from './chrome.mjs'
import {pathToFileURL} from 'node:url'
import {shots} from './shots.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'

const browser=await launchChrome()
async function capture(first){
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.goto(pathToFileURL(process.cwd()+'/dist/Banff.html')+'?frame=1&view='+first,{timeout:300000})
  await p.waitForSelector('body[data-ready="'+first+'"]',{state:'attached',timeout:300000})
  const results={}
  for(const [name,offset,speed,dusk,farm,wind,tag,entry,site=0,lens=0,foot='',first=false] of shots){
    const t=offset+3*speed
    const r=await p.evaluate(async args=>{
      const meta=await window.frameAt(...args)
      return {meta,pixels:document.querySelector('canvas').toDataURL()}
    },[name,t,dusk,true,farm,wind,entry===undefined?t:entry+3,site,lens,foot,first])
    assert.equal(r.meta.trees,name==='lake'?132151:139173)
    results[tag]=createHash('sha256').update(r.pixels).digest('hex')
  }
  await p.close()
  assert.deepEqual(errors,[])
  return results
}
try{
  const a=await capture('lake'),b=await capture('rail')
  assert.deepEqual(a,b)
  console.log(shots.length,'identical captures for lake-first and train-first loading')
}finally{await browser.close()}
