// Use the standalone player and its ordinary controls. No fixed-time capture.
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {launchChrome} from './chrome.mjs'
import {crops,estates} from '../src/acreage.js'

const url=pathToFileURL(process.cwd()+'/dist/Banff.html').href
const errors=[]
mkdirSync('test-output',{recursive:true})
const browser=await launchChrome({args:['--mute-audio']})

// Read the camera that reaches the shaders. Lighting, snowfall and the HUD can
// all keep changing when a broken walk leaves the camera in the same place.
function observeCamera(){
  const gl=WebGL2RenderingContext.prototype,locations=new WeakSet()
  const find=gl.getUniformLocation,send=gl.uniform3f
  gl.getUniformLocation=function(program,name){
    const loc=find.call(this,program,name)
    if(loc&&name==='cameraPosition')locations.add(loc)
    return loc
  }
  gl.uniform3f=function(loc,x,y,z){
    if(locations.has(loc))window.rowPosition={x,y,z}
    return send.call(this,loc,x,y,z)
  }
}

async function verify(touch){
  const page=await browser.newPage({viewport:{width:1440,height:810},hasTouch:touch,isMobile:touch,
    reducedMotion:'reduce',offline:true,serviceWorkers:'block'})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.addInitScript(observeCamera)
  await page.goto(url,{timeout:180000})
  const el=id=>page.locator('#'+id)
  const press=id=>el(id)[touch?'tap':'click']({timeout:8000})
  const key=name=>page.keyboard.press(name)
  const paint=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
  const point=async()=>{await paint();return page.evaluate(()=>window.rowPosition)}
  const state=(values,timeout=8000)=>page.waitForFunction(values=>
    Object.entries(values).every(([k,v])=>document.body.dataset[k]===String(v)),values,{timeout})
  const air={fields:'air',walk:false,auto:false}
  const rows={fields:'rows',walk:true,auto:false}

  async function layout(...required){
    await paint()
    const issues=await page.evaluate(ids=>{
      const issues=[]
      for(const id of ids){
        const node=document.getElementById(id),r=node?.getBoundingClientRect()
        if(!r?.width||!r.height||node.disabled)issues.push(id+' unavailable')
        else if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)issues.push(id+' offscreen')
        else if(!node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
          issues.push(id+' covered')
      }
      return issues
    },required)
    assert.deepEqual(issues,[],JSON.stringify(page.viewportSize())+' '+issues.join(', '))
  }
  async function cropCheck(route,i){
    await state(rows)
    assert.equal(await el('crop').inputValue(),String(i))
    assert.equal(await el('place').textContent(),crops[i][1])
    const p=estates[+(route==='rail')].stops[i],eye=await point()
    assert(eye&&Number.isFinite(eye.y)&&eye.x>=p.a-6&&eye.x<=p.b+6&&eye.z>=p.c-6&&eye.z<=p.d+6,
      route+' '+p.type+' camera outside selected parcel '+JSON.stringify(eye))
  }
  async function motion(){
    const start=await point()
    await press('rowGo')
    await state({auto:true})
    await page.waitForFunction(({x,z})=>Math.hypot(window.rowPosition.x-x,window.rowPosition.z-z)>.8,
      start,{timeout:8000})
    assert.match(await el('rowGo').innerText(),/stop/i)
    await press('rowGo')
    await state(rows)
    const a=await point()
    await page.waitForTimeout(300)
    const b=await point()
    assert(Math.hypot(a.x-b.x,a.z-b.z)<.05,'Camera kept walking after Stop')
  }
  const sizes=touch?[[390,844],[320,640],[844,390]]:[[1440,810],[1440,810]]
  for(const [j,[width,height]] of sizes.entries()){
    const route=j%2?'rail':'lake'
    await page.setViewportSize({width,height})
    if(j)await press(route)
    await state({ready:route,fields:'',walk:false},180000)
    await layout('fields')
    if(touch)await press('fields')
    else await key('8')
    await state(air)
    assert.equal(await el('fields').getAttribute('aria-pressed'),'true')
    await layout('fields','rowWalk','crop','rowPrev','rowNext')
    await page.screenshot({path:'test-output/fields-'+route+'-'+width+'.png'})
    await press('rowWalk')
    await state(rows)
    await layout('fields','rowWalk','crop','rowPrev','rowNext','rowEye','rowGo',...(touch?['stick']:[]))
    const values=await el('crop').locator('option').evaluateAll(nodes=>nodes.map(o=>o.value))
    assert.equal(values.length,12)
    assert.deepEqual(values,crops.map((_,i)=>String(i)))
    for(const i of touch?[9,0]:[...crops.keys()].reverse()){
      await el('crop').selectOption(String(i))
      await cropCheck(route,i)
    }
    await press('rowPrev')
    await cropCheck(route,11)
    await press('rowNext')
    await cropCheck(route,0)
    await state({eye:false})
    await press('rowEye')
    await state({eye:true})
    await motion()
    await page.screenshot({path:'test-output/rows-'+route+'-'+width+'.png'})
    await press('rowEye')
    await state({eye:false})
    if(touch)await press('rowWalk')
    else await key('Escape')
    await state(air)
    if(touch)await press('fields')
    else await key('8')
    await state({fields:'',walk:false,auto:false})
    assert.equal(await el('fields').getAttribute('aria-pressed'),'false')
    console.log(route,width+' × '+height,touch?'touch':'desktop','field flight, crop changes, walk and stop passed')
  }
  await page.close()
}

try{
  const landing=await browser.newPage({viewport:{width:1440,height:810},reducedMotion:'reduce',offline:true})
  landing.on('pageerror',e=>errors.push(e.message))
  landing.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await landing.goto(pathToFileURL(process.cwd()+'/dist/Banff-Fields.html').href)
  await landing.waitForSelector('body[data-ready=lake][data-fields=air]',{state:'attached'})
  await landing.screenshot({path:'test-output/field-landing.jpg'})
  await landing.locator('#rowWalk').click()
  await landing.waitForSelector('body[data-fields=rows][data-walk=true]',{state:'attached'})
  assert.equal(await landing.locator('#crop').inputValue(),'9')
  await landing.locator('#crop').focus()
  await landing.keyboard.press('k')
  await landing.waitForFunction(()=>document.querySelector('#crop').value==='0',null,{timeout:6000})
  assert.equal(await landing.locator('#place').textContent(),'Kale')
  await landing.close()
  console.log('The fields edition opens over the lake plots and enters the sunflower aisle')
  await verify(false)
  await verify(true)
  assert.deepEqual(errors,[])
  console.log('Field controls passed offline without browser errors or external requests')
}finally{await browser.close()}
