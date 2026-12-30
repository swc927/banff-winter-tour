// Walk and tend the final field in each valley in the offline player.
// Use only public controls. Reopen an exported household on touch emulation.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'
import {launchChrome} from './chrome.mjs'
import {grid,hash,pickCount} from '../src/picking.js'
import {createGame,loadGame,seeds} from '../src/homestead.js'
import {estates} from '../src/acreage.js'

const browser=await launchChrome({args:['--mute-audio']})
const errors=[]
async function visit(file,touch=false){
  const p=await browser.newPage({offline:true,serviceWorkers:'block',reducedMotion:'reduce',
    hasTouch:touch,isMobile:touch,acceptDownloads:true,
    viewport:touch?{width:390,height:844}:{width:1280,height:720}})
  p.setDefaultTimeout(30000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  const el=s=>p.locator(s)
  const tap=s=>el(s)[touch?'tap':'click']()
  const farm=(id,i)=>tap('#playFarm [data-do="'+id+'"]'+(i===undefined?'':'[data-index="'+i+'"]'))
  const hit=id=>tap('#range [data-r="'+id+'"]')
  const state=async()=>loadGame(await p.evaluate(()=>localStorage.getItem('banff.farm.v1'))??createGame())
  const shot=async name=>{
    if(!process.env.RANGE_SHOTS)return
    await p.waitForTimeout(300)
    await p.screenshot({path:resolve(process.env.RANGE_SHOTS,name+'.jpg'),quality:93})
  }
  const task=async(id,action)=>{
    await p.waitForSelector('#range[data-target="'+id+'"][data-task="'+action+'"]')
    await el('#atlas').waitFor({state:'hidden'})
  }
  async function last(v,action,swap=false){
    await hit('map')
    await el('#atlas').waitFor()
    if(swap)await hit('swap')
    const n=estates[v].plots.length,id=n*4-1
    await p.waitForSelector('body[data-ready="'+(v?'rail':'lake')+'"] #atlas #rGrid [data-r="plot-'+(n-1)+'"]',{timeout:90000})
    assert.equal(await el('#rGrid button').count(),v?60:43)
    assert.equal(await el('#rPlot option').count(),n)
    await el('#rPlot').selectOption(String(n-1))
    assert.equal(await el('#rBeds button').count(),4)
    assert.equal(await el('#rGrid [aria-current]').getAttribute('data-r'),'plot-'+(n-1))
    await shot((touch?'touch-':'')+'map-'+v)
    await hit('land-'+id)
    await task(id,action)
    return id
  }
  async function inspect(){
    await hit('look')
    await p.waitForSelector('#range.detail')
    assert.equal(await el('#range [data-r="look"]').textContent(),'Back')
    await hit('look')
    await p.waitForSelector('#range:not(.detail)')
  }
  if(file.endsWith('Homestead.html')){
    // Start with two ripe plants beside each last landing to test both
    // partial and completed harvests through the same public controls.
    const game=createGame()
    for(const [v,estate] of estates.entries()){
      const plot=estate.plots.at(-1),id=plot.index*4+3
      const {rows,span,along}=grid(plot,3,plot.key)
      const bits=new Uint8Array(Math.ceil(rows*span/8))
      let left=2
      for(let i=0;i<rows;i++)for(let j=0;j<span;j++){
        if(hash(i+1,j,plot.index)<.018)continue
        if(left&&i===0&&j>=Math.floor(3.2/along)){left--;continue}
        const slot=i*span+j
        bits[slot>>3]|=1<<(slot&7)
      }
      game.picks[v][id]=btoa(String.fromCharCode(...bits))
      assert.equal(pickCount(v,id,plot.key,game.picks[v][id]).remaining,2)
    }
    await p.addInitScript(g=>localStorage.setItem('banff.farm.v1',JSON.stringify(g)),loadGame(game))
  }
  await p.goto(pathToFileURL(resolve(file)).href,{timeout:90000})
  await p.waitForSelector('body[data-ready="lake"]',{timeout:90000})
  if(touch)await tap('#homestead')
  if(file.endsWith('Farmland.html'))await task(0,'harvest')
  else await p.waitForSelector('#playFarm[data-zone="overview"]')
  return {p,el,hit,farm,state,task,last,inspect,shot}
}

try{
  const direct=await visit('dist/Banff-Farmland.html')
  await direct.shot('direct-field')
  await direct.p.evaluate(()=>{
    const button=document.querySelector('[data-r=action]')
    button.click()
    if(document.querySelector('#range').dataset.task!=='picking')throw Error('Missing approach')
    button.click()
  })
  await direct.task(0,'harvest')
  assert.equal((await direct.state()).picks[0][0],undefined)
  await direct.hit('row')
  await direct.task(0,'picking')
  await direct.p.waitForFunction(type=>JSON.parse(localStorage.getItem('banff.farm.v1'))?.stock[type]>=2,estates[0].plots[0].key)
  await direct.hit('action')
  await direct.task(0,'harvest')
  const partial=await direct.state()
  assert.equal(partial.stock[estates[0].plots[0].key],2)
  await direct.hit('sample')
  await direct.p.waitForSelector('#range.preview #pickView')
  await direct.hit('more')
  await direct.p.keyboard.press('ArrowLeft')
  await direct.shot('picked-sunflower')
  await direct.hit('photo')
  const reference=direct.el('#reference img')
  await reference.evaluate(img=>img.decode())
  assert(await reference.evaluate(img=>img.src===window.__atlas['crop-sunflower.webp']))
  await direct.shot('sunflower-photo')
  await direct.hit('leaf')
  await reference.evaluate(img=>img.decode())
  assert(await reference.evaluate(img=>img.src===window.__atlas['crop-sunleaf.webp']))
  await direct.hit('leaf')
  await direct.hit('photo')
  assert(await reference.isHidden())
  await direct.hit('back')
  await direct.p.waitForSelector('#range:not(.preview)')
  assert.deepEqual(await direct.state(),partial)
  await direct.p.reload()
  await direct.task(0,'harvest')
  assert.deepEqual(await direct.state(),partial)
  await direct.hit('map')
  await direct.hit('close')
  await direct.task(0,'harvest')
  await direct.p.keyboard.down('Shift')
  for(const [key,id] of [['a',2],['d',0]]){
    await direct.p.keyboard.down(key)
    try{await direct.task(id,'harvest')}finally{await direct.p.keyboard.up(key)}
  }
  await direct.p.keyboard.up('Shift')
  await direct.hit('eye')
  await direct.p.waitForSelector('[data-r="eye"][aria-pressed="true"]')
  await direct.shot('direct-eye')
  await direct.p.close()
  console.log('PASS direct field launch, map close, strafing and first person')
  const {p,el,hit,farm,state,task,last,inspect,shot}=await visit('dist/Banff-Homestead.html')
  await farm('travel')
  const lake=await last(0,'harvest')
  await shot('range-ready')
  await hit('eye')
  await p.waitForSelector('[data-r="eye"][aria-pressed="true"]')
  await p.keyboard.press('v')
  await p.waitForSelector('[data-r="eye"][aria-pressed="false"]')
  // Back across the centre of the aisle and return, without changing plots.
  await p.keyboard.down('Shift')
  for(const [key,id] of [['s',lake-1],['w',lake]]){
    await p.keyboard.down(key)
    try{await task(id,'harvest')}finally{await p.keyboard.up(key)}
  }
  await p.keyboard.up('Shift')
  await hit('other')
  await task(lake-1,'harvest')
  await hit('other')
  await task(lake,'harvest')
  await inspect()
  await p.keyboard.press('e')
  await task(lake,'picking')
  await task(lake,'harvest')
  const partialBed=await state()
  assert.equal(partialBed.stock[estates[0].plots.at(-1).key],1)
  assert.equal(pickCount(0,lake,estates[0].plots.at(-1).key,partialBed.picks[0][lake]).remaining,1)
  await hit('action')
  await task(lake,'plant')
  const first=await state()
  assert.equal(first.fields[0][lake],null)
  assert.equal(first.stock[estates[0].plots.at(-1).key],2)
  assert.equal(await el('[data-r="look"]').isVisible(),false)
  await shot('range-picked')
  await el('#rSeed').selectOption('4')
  await hit('action')
  await task(lake,'water')
  assert.equal((await state()).coins,30-seeds[4].cost)
  await hit('action')
  await task(lake,'')
  assert(await el('[data-r="action"]').isDisabled())
  assert.deepEqual((await state()).fields[0][lake],{crop:4,growth:0,watered:true})
  await shot('range-watered')
  await inspect()
  console.log('PASS movement, viewpoint, both sides of the aisle, harvest, carrots and water')

  const rail=await last(1,'harvest',true)
  await hit('row')
  await task(rail,'plant')
  await el('#rSeed').selectOption('0')
  await hit('action')
  await task(rail,'water')
  await hit('action')
  await task(rail,'')
  await hit('sleep')
  await task(rail,'harvest')
  const morning=await state()
  assert.equal(morning.day,2)
  assert.equal(morning.fields[0][lake].growth,1)
  assert.equal(morning.fields[1][rail].crop,0)
  assert.equal(morning.fields[1][rail].growth,1)
  await hit('action')
  await task(rail,'picking')
  await task(rail,'harvest')
  await hit('shop')
  await p.waitForSelector('#playFarm[data-zone="market"]')
  await farm('sell',0)
  await farm('work')
  const income=await state()
  assert.equal(income.coins,morning.coins+(morning.stock[0]+1)*seeds[0].price+8)
  assert.equal(income.stock[0],0)
  await farm('travel')
  await task(rail,'harvest')
  await last(0,'water',true)
  await hit('action')
  await task(lake,'')
  await hit('sleep')
  await task(lake,'harvest')
  await shot('range-carrots')
  await hit('home')
  await farm('save')
  const pending=p.waitForEvent('download')
  await farm('export')
  const bytes=await readFile(await (await pending).path())
  const saved=loadGame(bytes.toString())
  assert.deepEqual(saved,await state())
  assert.equal(saved.fields[0][lake].growth,2)
  assert.equal(pickCount(1,rail,0,saved.picks[1][rail]).picked,1)
  await p.close()
  console.log('PASS railway planting, overnight growth on both farms, market, job and save')

  const phone=await visit('dist/Banff-Fields.html',true)
  await phone.farm('save')
  const chooser=phone.p.waitForEvent('filechooser')
  await phone.farm('import')
  await (await chooser).setFiles({name:'farm.json',mimeType:'application/json',buffer:bytes})
  await phone.farm('confirm')
  assert.deepEqual(await phone.state(),saved)
  await phone.farm('travel')
  await phone.last(0,'harvest')
  await phone.shot('touch-ready')
  await phone.inspect()
  await phone.hit('action')
  await phone.task(lake,'picking')
  await phone.task(lake,'harvest')
  assert.equal((await phone.state()).stock[4],saved.stock[4]+1)
  await phone.hit('sample')
  assert.equal(await phone.el('#pickView h2').textContent(),'Carrots')
  await phone.hit('less')
  await phone.shot('touch-carrot')
  await phone.hit('photo')
  await phone.hit('leaf')
  const tops=phone.el('#reference img')
  await tops.evaluate(img=>img.decode())
  assert(await tops.evaluate(img=>img.src===window.__atlas['crop-carrottop.webp']))
  await phone.shot('touch-leaves')
  assert(await phone.el('#pickView footer').evaluate(el=>el.offsetHeight<60&&el.offsetWidth<=innerWidth))
  assert(await tops.evaluate(img=>{
    const r=img.getBoundingClientRect()
    return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight
  }))
  await phone.hit('back')
  await phone.last(1,'harvest',true)
  await phone.hit('gaps')
  assert((await phone.state()).infill[1][rail])
  await phone.hit('gaps')
  assert((await phone.state()).infill[1][rail].watered)
  await phone.hit('sleep')
  await phone.task(rail,'harvest')
  const grown=await phone.state()
  assert.equal(grown.picks[1][rail],undefined)
  assert.equal(grown.infill[1][rail],undefined)
  await phone.shot('touch-rail')
  await phone.hit('home')
  await phone.p.waitForSelector('#playFarm[data-zone="overview"]')
  await phone.p.close()
  console.log('PASS offline touch transfer, inspection, map, both valleys and crop actions')
  assert.deepEqual(errors,[])
}finally{
  if(errors.length)console.error(errors)
  await browser.close()
}
