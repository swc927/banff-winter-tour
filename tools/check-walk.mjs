// Use the standalone file and real keyboard and touchscreen controls. The
// capture API can put a camera inside without ever passing through a door.
import {launchChrome} from './chrome.mjs'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const browser=await launchChrome({args:['--mute-audio']})
try{
  const page=await browser.newPage({
    viewport:{width:1440,height:810},reducedMotion:'reduce',hasTouch:true
  })
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  mkdirSync('test-output',{recursive:true})
  const button=id=>page.locator('#'+id)
  const key=name=>page.keyboard.press(name)
  const ready=route=>page.waitForSelector('body[data-ready="'+route+'"]',{state:'attached',timeout:180000})
  const paint=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  async function expect(values,timeout=3500){
    try{
      await page.waitForFunction(v=>Object.entries(v).every(([k,x])=>
        (document.body.dataset[k]??'')===String(x)),values,{timeout,polling:'raf'})
    }catch(error){
      const actual=await page.evaluate(()=>({...document.body.dataset}))
      throw Error('Expected '+JSON.stringify(values)+' but found '+JSON.stringify(actual),{cause:error})
    }
  }
  async function through(direction,inside){
    await page.keyboard.down(direction)
    try{
      await expect({inside,walk:true},18000)
      // Move beyond the threshold so the reverse trip starts inside the room.
      if(inside)await page.waitForTimeout(1220)
    }finally{
      await page.keyboard.up(direction)
    }
    await expect({inside,walk:true})
  }
  async function photo(label){
    await paint()
    return page.screenshot({path:'test-output/walk-'+label+'.png'})
  }
  async function keyboardVisit(route,shortcut,inside){
    await key(shortcut)
    await expect({walk:true,inside:'',eye:false})
    await through('w',inside)
    const follow=await photo(route+'-'+inside+'-follow')
    await key('v')
    await expect({eye:true,inside})
    const first=await photo(route+'-'+inside+'-eye')
    assert(!first.equals(follow),'V did not change the rendered view in '+inside)
    await through('s','')
    await key('Escape')
    await expect({walk:false,inside:''})
    console.log(route,inside,'entered on foot, switched camera and walked back outside')
  }
  async function controls(...names){
    await paint()
    const issues=await page.evaluate(ids=>{
      const errors=[]
      for(const id of ids){
        const b=document.getElementById(id)
        if(!b){errors.push(id+' missing');continue}
        const r=b.getBoundingClientRect()
        if(!r.width||!r.height||r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)
          errors.push(id+' hidden or offscreen')
        if(!b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))||b.disabled)
          errors.push(id+' covered or disabled')
      }
      return errors
    },names)
    assert.deepEqual(issues,[],'Control layout at '+JSON.stringify(page.viewportSize())+' '+issues.join(', '))
    for(const id of names)await button(id).tap({trial:true,timeout:3500})
  }
  await page.goto(pathToFileURL(process.cwd()+'/dist/Banff.html').href,{timeout:180000})
  for(const route of ['lake','rail']){
    if(route==='rail')await key('2')
    await ready(route)
    await keyboardVisit(route,'b','Barn')
    await keyboardVisit(route,'6','Greenhouse')
    await keyboardVisit(route,'7','Farmhouse')
  }
  for(const [width,height] of [[320,640],[390,844],[844,390]]){
    await page.setViewportSize({width,height})
    for(const destination of ['walk','garden']){
      if(await button('farm').getAttribute('aria-pressed')!=='true')await button('farm').tap()
      await controls('walk','garden','barn','house')
      await button(destination).tap()
      await expect({walk:true,inside:'',eye:false})
      await controls('eye','enter')
      await button('eye').tap()
      await expect({eye:true})
      await button('enter').tap()
      await expect({auto:true})
      // Complete one automated approach using only the touchscreen. Verify
      // both the start and stop actions at every tested viewport size.
      if(width===390&&destination==='garden'){
        await expect({inside:'Greenhouse',auto:true},18000)
        await photo('greenhouse-phone')
      }
      await button('enter').tap()
      await expect({auto:false,walk:true})
      await key('Escape')
      await expect({walk:false,inside:''})
    }
    console.log(width+' × '+height,'farm shortcuts, eye camera and automatic walk controls passed')
  }
  assert.deepEqual(errors,[])
  console.log('Walkthroughs passed with no external requests or browser errors')
}finally{await browser.close()}
