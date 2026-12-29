// Exercise the packaged player in ordinary playback, with no capture API.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {launchChrome} from './chrome.mjs'
import {crops,estates} from '../src/acreage.js'

const url=pathToFileURL(process.cwd()+'/dist/Banff-Fields.html').href
const errors=[]
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const target=c=>c.position.map((x,i)=>x+c.look[i]*c.focus)
const browser=await launchChrome({args:['--mute-audio']})

// Observe the rendered camera and focus distance without modifying playback.
// The third row of the view matrix is the camera's backward direction.
function observe(){
  const gl=WebGL2RenderingContext.prototype,locations=new WeakMap()
  const {getUniformLocation,uniform3f,uniformMatrix4fv,uniform1f}=gl
  const camera=window.observed={}
  gl.getUniformLocation=function(program,name){
    const loc=getUniformLocation.call(this,program,name)
    if(loc)locations.set(loc,name)
    return loc
  }
  gl.uniform3f=function(loc,x,y,z){
    if(locations.get(loc)==='cameraPosition')camera.position=[x,y,z]
    return uniform3f.call(this,loc,x,y,z)
  }
  gl.uniformMatrix4fv=function(loc,transpose,m,...args){
    if(locations.get(loc)==='viewMatrix')camera.look=[-m[2],-m[6],-m[10]]
    return uniformMatrix4fv.call(this,loc,transpose,m,...args)
  }
  gl.uniform1f=function(loc,x){
    if(locations.get(loc)==='focus')camera.focus=x
    return uniform1f.call(this,loc,x)
  }
  // Record the last displayed guest pose before the input interrupts walking.
  const remember=()=>{
    if(document.body.dataset.auto==='true')window.beforeInspect=structuredClone(camera)
  }
  addEventListener('keydown',remember,true)
  addEventListener('click',remember,true)
}

async function test(touch){
  const page=await browser.newPage({viewport:touch?{width:320,height:640}:{width:1280,height:720},
    hasTouch:touch,isMobile:touch,offline:true,serviceWorkers:'block'})
  page.setDefaultTimeout(12000)
  page.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text())})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.addInitScript(observe)
  const el=id=>page.locator('#'+id)
  const press=id=>el(id)[touch?'tap':'click']()
  const key=code=>page.keyboard.press(code)
  const state=values=>page.waitForFunction(values=>
    Object.entries(values).every(([k,v])=>document.body.dataset[k]===String(v)),values,
    {timeout:values.ready?90000:12000})
  const pose=()=>page.evaluate(()=>new Promise(done=>
    requestAnimationFrame(()=>requestAnimationFrame(()=>done(window.observed)))))
  const rows={fields:'rows',walk:true,auto:false,specimen:false}
  const close={...rows,specimen:true}
  const outside={fields:'',walk:false,auto:false,specimen:false}

  async function inspection(i,route='lake'){
    await state(close)
    assert.equal(await el('inspect').getAttribute('aria-pressed'),'true')
    assert.equal(await el('inspect').textContent(),'Back')
    assert.equal(await el('crop').inputValue(),String(i))
    assert.equal(await el('place').textContent(),crops[i][1])
    const c=await pose(),p=estates[+(route==='rail')].stops[i]
    assert(c.focus>.7&&c.focus<1.8,'Missing plant focus '+JSON.stringify(c))
    const [x,,z]=target(c)
    assert(x>p.a&&x<p.b&&z>p.c&&z<p.d,'Wrong plot for '+p.type+' '+JSON.stringify(c))
    const gap=Math.abs(p.turn?z-p.z:x-p.x)
    assert(Math.abs(gap-2-.5*p.step)<.3,'Camera missed the first planted row of '+p.type)
    return c
  }
  async function fit(detail){
    await state(detail?close:rows)
    assert.equal(await el('stick').isVisible(),!detail)
    const issues=await page.evaluate(()=>{
      const issues=[]
      const ids=['lake','rail','fields','farm','rowPrev','rowNext','crop','rowWalk','rowGo','rowEye','inspect']
      if(document.body.dataset.specimen==='false')ids.push('stick')
      for(const id of ids){
        const node=document.getElementById(id),r=node.getBoundingClientRect()
        if(!r.width||!r.height||node.disabled||r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)
          issues.push(id+' outside viewport')
        else if(!node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
          issues.push(id+' covered')
      }
      return issues
    })
    assert.deepEqual(issues,[],JSON.stringify(page.viewportSize())+' '+issues.join(', '))
  }

  await page.goto(url,{timeout:90000})
  await state({ready:'lake',fields:'air',specimen:false})
  assert.equal(page.url(),url)
  assert.match(await page.title(),/Banff/)
  assert.equal(await page.evaluate(()=>typeof window.frameAt),'undefined')
  await press('rowWalk')
  await state(rows)
  if(touch){
    for(const [width,height] of [[320,640],[844,390]]){
      await page.setViewportSize({width,height})
      await fit(false)
      await press('inspect')
      await fit(true)
      await inspection(9)
      await press('inspect')
      await fit(false)
      console.log(width+' × '+height,'touch controls fit and joystick returns after Back')
    }
  }else{
    await press('rowEye')
    await state({eye:true})
    const start=await pose()
    await press('rowGo')
    await state({auto:true})
    await page.waitForFunction(([x,,z])=>{
      const p=window.observed.position
      return Math.hypot(p[0]-x,p[2]-z)>.85
    },start.position)
    await key('c')
    const plant=await inspection(9)
    const guest=await page.evaluate(()=>window.beforeInspect)
    assert(distance(guest.position,plant.position)>1,'Camera did not approach a plant')
    assert.doesNotMatch(await el('rowGo').innerText(),/stop/i)
    await page.mouse.move(430,335)
    await page.mouse.down()
    await page.mouse.move(710,420,{steps:4})
    await page.mouse.up()
    const orbit=await pose()
    assert(distance(plant.position,orbit.position)>.35,'Drag did not move the camera')
    assert(distance(plant.look,orbit.look)>.35,'Drag did not rotate the camera')
    assert(distance(target(plant),target(orbit))<.03,'Drag lost the inspected flower')
    await press('inspect')
    await state({...rows,eye:true})
    assert.equal(await el('inspect').textContent(),'Close-up')
    const back=await pose()
    assert(distance(back.position,guest.position)<.04,'Back changed the guest location')
    assert(distance(back.look,guest.look)<.01,'Back changed the guest direction')
    assert.equal(back.focus,0)
    await page.waitForTimeout(220)
    assert(distance(back.position,(await pose()).position)<.04,'Walking continued after Back')
    console.log('C stopped the walk, camera moved',distance(guest.position,plant.position).toFixed(2),
      'm, drag orbited the same flower and Back restored the first-person view')

    await press('rowGo')
    await state({auto:true})
    await press('inspect')
    await inspection(9)
    await press('rowPrev')
    await inspection(8)
    await press('rowNext')
    await inspection(9)
    await el('crop').selectOption('11')
    await inspection(11)
    await key('c')
    await state({...rows,eye:false})
    await press('inspect')
    await inspection(11)
    await press('rowWalk')
    await state({fields:'air',walk:false,specimen:false})
    for(const exit of ['fields','farm','rail']){
      if(exit!=='fields')await press('fields')
      await press('rowWalk')
      await press('inspect')
      await inspection(11)
      await press(exit)
      await state({...outside,ready:exit==='rail'?'rail':'lake'})
      assert.equal(await el('farm').getAttribute('aria-pressed'),String(exit==='farm'))
      assert.equal(await el('inspect').isVisible(),false)
    }
    await press('fields')
    await press('rowWalk')
    await press('inspect')
    await inspection(11,'rail')
    await key('Escape')
    await state(rows)
    console.log('Close-up crop controls, Flyover, Fields, Farm, valley changes and Escape passed')
  }
  await page.close()
}

try{
  await test(false)
  await test(true)
  assert.deepEqual(errors,[])
  console.log('Plant inspection passed offline with no browser errors or external requests')
}finally{await browser.close()}
