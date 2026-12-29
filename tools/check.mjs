import {launchChrome} from './chrome.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {performance} from 'node:perf_hooks'

const b=await launchChrome({args:['--mute-audio']})
const dir='test-output'
fs.mkdirSync(dir,{recursive:true})
try{
 const p=await b.newPage({viewport:{width:1440,height:810},reducedMotion:'reduce'})
 p.setDefaultTimeout(180000)
 const errors=[]
 p.on('pageerror',error=>errors.push(error.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const remote=[]
 p.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url())})
 const start=performance.now()
 await p.goto(pathToFileURL(process.cwd()+'/dist/Banff.html').href,{timeout:300000})
 const wait=async scene=>p.waitForSelector('body[data-ready="'+scene+'"]',{state:'attached',timeout:300000})
 await wait('lake')
 console.log('First view ready (s)',((performance.now()-start)/1000).toFixed(2))
 const snap=async label=>{
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
   await p.waitForTimeout(480)
   const image=await p.screenshot({path:dir+'/'+label+'.png',timeout:60000})
   assert(image.length>100000,label+' capture is missing terrain')
   return image
 }
 const lake=await snap('start')
 const click=id=>p.locator('#'+id).click({timeout:90000})
 const press=code=>p.keyboard.press(code)
 const on=id=>p.locator('#'+id).getAttribute('aria-pressed')
 const text=id=>p.locator('#'+id).textContent()
 const visible=id=>p.locator('#'+id).isVisible()
 async function layout(){
   const issues=await p.evaluate(()=>{
     const issues=[]
     const size=innerWidth+' × '+innerHeight+' '
     const groups=[]
     for(const selector of ['.wordmark','.actions','#stops','.views','footer section']){
       const node=document.querySelector(selector),r=node.getBoundingClientRect()
       if(!r.width||getComputedStyle(node).visibility==='hidden')continue
       if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)issues.push(size+selector+' overflow')
       for(const [other,b] of groups){
         if(r.right>b.left&&r.left<b.right&&r.bottom>b.top&&r.top<b.bottom)issues.push(size+selector+' overlaps '+other)
       }
       groups.push([selector,r])
     }
     for(const b of document.querySelectorAll('#ui button')){
       const r=b.getBoundingClientRect()
       if(!r.width)continue
       if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)issues.push(size+b.id+' overflow')
       const target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
       if(!b.contains(target))issues.push(size+b.id+' covered by '+target?.tagName)
     }
     return issues
   })
   assert.deepEqual(issues,[])
 }
 const main=['Feeding hay','Pail carrier','Horse','Border collie','Dairy cow','Sheep']
 const stops={
   lake:[['Lakeside Farm',main],['Spruce Dairy',['Goat 1','Goat 2']],['Pine Hollow',['Rooster','Goose','Hen']]],
   rail:[['Valley Farm',main],['Cedar Ridge',['Pig','Piglet']],['Frost Orchard',['Rabbit 1','Rabbit 2']]]
 }
 async function checkFarm(route){
   const places=stops[route]
   assert(await visible('stops'))
   for(const [i,[name,labels]] of places.entries()){
     if(i)await press(String(i+3))
     assert.equal(await text('place'),name)
     assert.equal(await on('site'+i),'true')
     assert.equal(await on('closeup'),'false')
     assert(!await visible('portraits'))
     await layout()
     await press('c')
     assert.equal(await on('closeup'),'true')
     assert(await visible('portraits'))
     await layout()
     // Each close-up must show a different subject, including both goats and rabbits.
     const crops=[]
     for(const [j,label] of labels.entries()){
       if(j===1)await click('next')
       else if(j>1)await press(']')
       assert.equal(await text('subject'),label)
       await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
       const crop=await p.screenshot({clip:{x:570,y:285,width:300,height:240}})
       assert(crop.length>2500&&!crops.some(c=>c.equals(crop)),name+' missing or repeated subject '+j)
       crops.push(crop)
     }
     await press(']');assert.equal(await text('subject'),labels[0])
     await press('[');assert.equal(await text('subject'),labels.at(-1))
     await click('prev');assert.equal(await text('subject'),labels.at(-2))
     await click('closeup');assert.equal(await on('closeup'),'false')
     assert(!await visible('portraits'))
     console.log(name,labels.length,'close-ups and wrap-around passed')
   }
   for(const [width,height] of [[390,844],[320,640],[844,390]]){
     await p.setViewportSize({width,height})
     for(const [i,[name]] of places.entries()){
       await click('site'+i)
       assert.equal(await text('place'),name)
       await click('closeup')
       assert(await visible('portraits'))
       await layout()
       if(i===2&&width===320)await snap(route+'-close-phone')
     }
   }
   await p.setViewportSize({width:1440,height:810})
   await press('c');assert(!await visible('portraits'))
   await click('site0')
   assert.equal(await text('place'),places[0][0])
   await click('farm')
   assert.equal(await on('farm'),'false')
   assert(!await visible('stops'))
   assert.equal(await text('place'),route==='lake'?'Two Jack Lake':'Bow Valley')
 }
 assert.equal(await on('lake'),'true')
 assert(!await visible('stops'))
 await p.mouse.move(410,381);await p.mouse.down();await p.mouse.move(670,329,{steps:4});await p.mouse.up()
 assert(!lake.equals(await snap('look')))
 await press('r')
 await p.keyboard.down('w');await p.waitForTimeout(720);await p.keyboard.up('w')
 assert.equal(await on('fly'),'true')
 const fly=await snap('free')
 assert(!lake.equals(fly))
 await press('f');assert.equal(await on('fly'),'false')
 assert.equal(await on('snow'),'true')
 await click('snow');assert.equal(await on('snow'),'false')
 await click('snow')
 const level=()=>p.locator('#wind').getAttribute('data-level')
 assert.equal(await level(),'1')
 await press('g');assert.equal(await level(),'2')
 await click('wind');assert.equal(await level(),'0')
 assert.equal(await on('wind'),'false')
 await click('wind');assert.equal(await level(),'1')
 await click('audio')
 await p.waitForSelector('#audio[aria-pressed="true"]')
 await click('audio');assert.equal(await on('audio'),'false')
 await press('3')
 assert.equal(await on('farm'),'true')
 assert.equal(await p.locator('#place').textContent(),'Lakeside Farm')
 await snap('homestead-lake')
 await checkFarm('lake')
 await click('light')
 assert.equal(await on('snow'),'true');assert.equal(await on('light'),'true')
 await p.waitForTimeout(1600);await snap('twilight')
 await click('light')
 const railStart=performance.now()
 await click('rail');await wait('rail')
 console.log('First rail switch (s)',((performance.now()-railStart)/1000).toFixed(2))
 assert.equal(await on('rail'),'true')
 const train=await snap('train')
 await click('play')
 await p.waitForTimeout(1650)
 assert.equal(await p.locator('#play').getAttribute('aria-label'),'Pause')
 await p.mouse.move(606,375)
 await p.waitForSelector('body.idle',{state:'attached',timeout:60000})
 await p.mouse.move(632,407)
 await p.waitForSelector('body:not(.idle)',{state:'attached',timeout:9000})
 await click('play')
 assert.equal(await p.locator('#play').getAttribute('aria-label'),'Play')
 assert(!train.equals(await snap('moving')))
 await click('farm')
 assert.equal(await on('farm'),'true')
 assert.equal(await p.locator('#place').textContent(),'Valley Farm')
 await snap('homestead-rail')
 await checkFarm('rail')
 await p.setViewportSize({width:390,height:844})
 await click('farm');await snap('farm-phone')
 await layout()
 await click('farm');assert.equal(await on('farm'),'false')
 await snap('mobile')
 assert.equal(await p.evaluate(()=>document.querySelector('.views').getBoundingClientRect().left>=0),true)
 await click('help')
 assert(await p.locator('dialog').isVisible())
 await press('Escape')
 await click('lake');await wait('lake')
 assert.equal(await on('lake'),'true')
 await snap('portrait')
 await p.setViewportSize({width:320,height:640})
 await layout()
 await p.setViewportSize({width:844,height:390})
 await layout()
 assert.deepEqual(remote,[])
 assert.deepEqual(errors,[])
 console.log('Offline playback, controls, flight, both scenes, six farms, all close-ups, wind levels, audio toggle, lighting, snowfall, responsive layout and recovery passed.')
} finally{await b.close()}
