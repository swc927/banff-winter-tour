// Exercise real yard entry, field return and daily chores in the shipped UI.
import {launchChrome} from './chrome.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {fields} from '../src/fields.js'
import {createGame,landAction,loadGame,bedCount} from '../src/homestead.js'
import assert from 'node:assert/strict'
const browser=await launchChrome({args:['--mute-audio']})
const errors=[]
try{
  const p=await browser.newPage({viewport:{width:1280,height:720},offline:true,reducedMotion:'reduce'})
  p.setDefaultTimeout(25000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  const hit=id=>p.locator('[data-r="'+id+'"]').click()
  const wait=task=>p.waitForSelector('#range[data-task="'+task+'"]')
  const state=async()=>loadGame(await p.evaluate(()=>localStorage.getItem('banff.farm.v1')))
  // Seed two complete kale plants on each side using ordinary saved
  // picks. Future page loads must read what the browser actually wrote.
  const fixture=createGame()
  for(const v of [0,1])for(const id of ['kale-west','kale-east']){
    const {total}=bedCount(fixture,v,id)
    for(let i=0;i<total-2;i++)assert(landAction(fixture,v,{id,kind:'garden'},0,true).ok)
  }
  await p.addInitScript(save=>{
    if(!sessionStorage.getItem('seeded')){
      localStorage.setItem('banff.farm.v1',save)
      sessionStorage.setItem('seeded','1')
    }
    // Observe the actual first-person camera to steer up to the orchard
    // crate with WASD. A wall-clock keypress can overshoot on faster GPUs.
    const gl=WebGL2RenderingContext.prototype,locations=new WeakSet()
    const find=gl.getUniformLocation,send=gl.uniform3f
    gl.getUniformLocation=function(program,name){
      const loc=find.call(this,program,name)
      if(loc&&name==='cameraPosition')locations.add(loc)
      return loc
    }
    gl.uniform3f=function(loc,x,y,z){
      if(locations.has(loc))window.yardEye={x,z}
      return send.call(this,loc,x,y,z)
    }
  },JSON.stringify(loadGame(fixture)))
  async function apple(){
    const {x,z}=fields[1][1]
    await hit('eye')
    await p.waitForFunction(({x,z})=>Math.abs(window.yardEye.x-x)<.1&&
      Math.abs(window.yardEye.z-z-2.23)<.1,{x,z})
    for(const [key,axis,limit] of [['a','x',x-2.04],['w','z',z-.21]]){
      await p.keyboard.down(key)
      try{await p.waitForFunction(([a,b])=>window.yardEye[a]<=b,[axis,limit])}
      finally{await p.keyboard.up(key)}
    }
    const range=p.locator('#range')
    if(await range.getAttribute('data-target')!=='apples')await hit('other')
    await p.waitForSelector('#range[data-target="apples"][data-task="harvest"]')
    const before=await state()
    await hit('action')
    await wait('picking')
    await wait('harvest')
    await hit('sample')
    assert.equal(await p.textContent('#pickView h2'),'Apples')
    if(process.env.RANGE_SHOTS)await p.screenshot({path:process.env.RANGE_SHOTS+'/apple.jpg',quality:96})
    await p.keyboard.press('Escape')
    const after=await state()
    assert.equal(after.coins,before.coins+10)
    assert.equal(after.bedPicks[1].apples,1)
    assert.equal(bedCount(after,1,'apples').remaining,19)
    console.log('PASS orchard crate, one apple sold, 19 apples remain')
  }
  await p.goto(pathToFileURL(resolve('dist/Banff-Farmland.html')).href,{timeout:90000})
  await wait('harvest')
  await p.keyboard.press('h')
  await p.keyboard.press('t')
  await p.getByRole('button',{name:'Close map'}).click()
  await hit('exit')
  await p.waitForSelector('body[data-walk="true"] #homestead')
  await p.keyboard.press('e')
  await wait('harvest')
  for(const v of [0,1]){
    await hit('map')
    if(v){
      await hit('swap')
      await p.waitForSelector('body[data-ready="rail"] #atlas')
    }
    await hit('yard')
    await wait('talk')
    await p.keyboard.press('e')
    assert((await state()).yards[v].carrier)
    await hit('map')
    await hit('garden')
    await wait('harvest')
    const side=await p.locator('#range').getAttribute('data-target')
    await hit('other')
    const bed=await p.locator('#range').getAttribute('data-target')
    assert.notEqual(side,bed)
    const before=await state()
    assert.equal(bedCount(before,v,bed).remaining,2)
    // Interrupt the approach, before the hand can remove the stem.
    await hit('action')
    await wait('picking')
    await hit('action')
    await wait('harvest')
    assert.deepEqual(await state(),before)
    await hit('action')
    await wait('picking')
    await wait('harvest')
    const part=await state()
    assert.equal(part.stock[0],before.stock[0]+1)
    assert.equal(bedCount(part,v,bed).remaining,1)
    assert.equal(bedCount(part,v,side).remaining,2)
    await hit('action')
    await wait('picking')
    await wait('plant')
    const last=await state()
    assert.equal(last.stock[0],before.stock[0]+2)
    assert.equal(last.bedPicks[v][bed],undefined)
    assert.equal(last.yards[v][bed],null)
    await p.locator('#rSeed').selectOption('3')
    await hit('action')
    await wait('water')
    await hit('action')
    assert((await state()).yards[v][bed].watered)
    await hit('door')
    await p.waitForSelector('body[data-inside="Greenhouse"][data-auto="false"]')
    await hit('door')
    await p.waitForSelector('body[data-inside=""][data-auto="false"]')
    for(const site of [1,2]){
      await hit('map')
      await hit('site'+site)
      await wait('feed')
      const id=await p.locator('#range').getAttribute('data-target')
      await hit('action')
      assert((await state()).yards[v][id])
      if(v&&site===2)await apple()
    }
    await hit('sleep')
    const next=await state()
    assert.equal(next.yards[v][bed].growth,1)
    assert(!next.yards[v].carrier)
    assert.equal(Object.keys(next.yards[v]).length,1)
    console.log('PASS valley',v,'worker, bed selection, growing lettuce, greenhouse, two animal pens and new day')
  }
  const saved=await state()
  await p.reload()
  await wait('harvest')
  const g=await state()
  assert.equal(g.day,3)
  assert.equal(g.coins,32)
  assert.equal(g.stock[0],fixture.stock[0]+4)
  assert.deepEqual(g,saved)
  assert.deepEqual(errors,[])
  console.log('PASS offline yard persistence, both valleys, no external requests')
}finally{await browser.close()}
