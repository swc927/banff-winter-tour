// Exercise real yard entry, field return and daily chores in the shipped UI.
import {launchChrome} from './chrome.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {loadGame} from '../src/homestead.js'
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
    await hit('action')
    await wait('plant')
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
    }
    await hit('sleep')
    const next=await state()
    assert.equal(next.yards[v][bed].growth,1)
    assert(!next.yards[v].carrier)
    assert.equal(Object.keys(next.yards[v]).length,1)
    console.log('PASS valley',v,'worker, bed selection, growing lettuce, greenhouse, two animal pens and new day')
  }
  await p.reload()
  await wait('harvest')
  const g=await state()
  assert.equal(g.day,3)
  assert.equal(g.coins,22)
  assert.deepEqual(errors,[])
  console.log('PASS offline yard persistence, both valleys, no external requests')
}finally{await browser.close()}
