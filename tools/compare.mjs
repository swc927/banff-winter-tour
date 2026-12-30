// Compare local builds in a single running browser, using a separate context
// per visit and alternating order. Record the actual first-frame signal on
// the page so that Playwright polling does not skew the result.
import {launchChrome} from './chrome.mjs'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const current=process.argv[2]??'dist/Banff.html',previous=process.argv[3]
const count=previous?Number(process.argv[4]??5):1
const dir='test-output/timing'
mkdirSync(dir,{recursive:true})
const browser=await launchChrome({args:['--mute-audio']})
async function measure(file,id){
  const p=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
  p.setDefaultTimeout(320000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>{
    const timing=window.timings=[]
    let start=0
    addEventListener('click',()=>{start=performance.now()},true)
    addEventListener('DOMContentLoaded',()=>{
      new MutationObserver(()=>{
        const ready=performance.now()-start
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
          timing.push({name:document.body.dataset.ready,fields:document.body.dataset.fields,ready:Math.round(ready),
            presented:Math.round(performance.now()-start)})
        }))
      }).observe(document.body,{attributes:true,attributeFilter:['data-ready']})
    })
  })
  await p.goto(pathToFileURL(path.resolve(file)).href,{waitUntil:'domcontentloaded'})
  for(const [i,scene] of ['lake','rail','lake','rail'].entries()){
    if(i)await p.locator('#'+scene).click()
    await p.waitForFunction(i=>window.timings.length>i,i)
    if(i<2){
      await p.waitForTimeout(1000)
      await p.screenshot({path:dir+'/'+id+'-'+scene+'.png'})
    }
  }
  const samples=await p.evaluate(()=>window.timings)
  await p.close()
  assert.deepEqual(errors,[])
  assert.deepEqual(samples.map(s=>s.name),['lake','rail','lake','rail'])
  console.log(id,samples.map(s=>s.ready),samples.map(s=>s.presented))
  return samples
}
const runs={current:[],previous:[]}
try{
  for(let k=0;k<count;k++){
    const entries=previous?[['previous',previous],['current',current]]:[['current',current]]
    if(k%2)entries.reverse()
    for(const [key,file] of entries){
      runs[key].push(await measure(file,key+'-'+(k+1)))
      writeFileSync(dir+'/timings.json',JSON.stringify(runs,null,2))
    }
  }
  const median=values=>{
    const a=values.slice().sort((x,y)=>x-y),m=Math.floor(a.length/2)
    return a.length%2?a[m]:(a[m-1]+a[m])/2
  }
  for(const [key,list] of Object.entries(runs))if(list.length){
    const title=list[0][0].fields==='air'?'Fields':'Lake'
    console.log(key,'median ms for '+title+', Train, Lake return, Train return',
      [0,1,2,3].map(i=>median(list.map(s=>s[i].ready))))
  }
}finally{await browser.close()}
