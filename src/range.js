import {photoURL,foliage} from './specimens.js'
import {pickView} from './pick-view.js'
import {produceMesh} from './produce.js'
import {orchard} from './orchard.js'
import {crops,estates} from './acreage.js'
import {act,status,gapAction,landAction,planting,fieldTarget,seeds} from './homestead.js'
import {yardTargets} from './chores.js'
import {fields} from './fields.js'

// A four-metre working aisle gives access to both halves of a plot. Near
// its centre use the player's gaze. Beyond the aisle work the soil underfoot.
export function landAt(v,p){
  const plot=estates[v].plots.find(a=>p.x>=a.a&&p.x<=a.b&&p.z>=a.c&&p.z<=a.d)
  if(!plot)return []
  const {turn,index}=plot
  const u=turn?p.z-plot.z:p.x-plot.x,w=turn?p.x-plot.x:p.z-plot.z
  const east=u-(turn?Math.cos(p.yaw):Math.sin(p.yaw))*.82>=0
  const sides=Math.abs(u)<1.52?[+east,+!east]:[+(u>0)]
  return sides.map(side=>{
    const target=fieldTarget(v,index*4+(w>=0?2:0)+side)
    const shift=(side?1:-1)*Math.max(2.34,Math.abs(u)+.53)-u
    target.x=p.x+(turn?0:shift)
    target.z=p.z+(turn?shift:0)
    return target
  })
}
export function landing(v,id){
  const plot=estates[v].plots[id>>2]
  const u=(id%2?1:-1)*1.24,w=(id%4>=2?1:-1)*3.2
  return {plot,x:plot.x+(plot.turn?w:u),z:plot.z+(plot.turn?u:w),
    yaw:plot.turn?Math.PI/2+(id%2?1:-1)*1.16:(id%2?-1:1)*1.16}
}

const symbol={
  home:'M3 10L12 3L21 10V21H15V14H9V21H3Z',
  map:'M2 5L9 2L15 5L22 2V19L15 22L9 19L2 22ZM9 2V19M15 5V22',
  eye:'M2 12Q12 -2 22 12Q12 26 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  coin:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 6L16.5 12L12 18L7.5 12Z',
  sun:'M3 18H21M5 22H19M6 15a6 6 0 0 1 12 0M12 2V5M3 7L5 9M21 7L19 9',
  back:'M6 6L18 18M18 6L6 18'
}
const icon=id=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${symbol[id]}"/></svg>`
const btn=(id,caption,svg='')=>`<button type="button" data-r="${id}">${svg?icon(svg):''}${caption}</button>`
const cropColors=['517d5f','85a953','95567a','aac568','76944d','689778','885765','b0784b','cb843b','e2b947','cca963','8b79a9']

export function countryside({desk,travel,visitHome,leave,eye,go,clear,swap,inspect}){
  const hud=document.createElement('div')
  hud.id='range'
  hud.hidden=true
  hud.innerHTML=`
    <div id="landHead">
      <div>${btn('home','My farm','home')}${btn('map','Map','map')}${btn('eye','View','eye')}${btn('exit','Tours')}</div>
      <div><span id="rDay"></span><b>${icon('coin')}<span id="rCash"></span></b>${btn('sleep','Next day','sun')}</div>
    </div>
    <div id="rToast" role="status" aria-live="polite" hidden></div>
    <div id="rPlace"><small></small><strong></strong><span>WASD to walk · Drag to turn · E to interact</span></div>
    <aside id="tend">
      <div id="rLine"><span></span>${btn('other','Other side')}</div>
      <h2></h2><p></p>
      <select id="rSeed" aria-label="Field seeds">${seeds.map((s,i)=>`<option value="${i}">${s.name} · ${s.cost?s.cost+' coins':'Free'}</option>`).join('')}</select>
      <div id="rRow">${btn('row','Keep picking')}${btn('gaps','Sow gaps')}${btn('sample','View pick')}</div>
      <div id="rActions">${btn('action','Harvest') }${btn('look','Inspect')}${btn('door','Walk in')}${btn('shop','Market')}</div>
    </aside>
    <section id="pickView" role="dialog" aria-label="Last harvest" aria-modal="true" hidden>
      <header><small></small><h2></h2></header>
      <div id="reference" hidden><img draggable="false" alt=""></div>
      <footer><span>Drag to turn</span>${btn('less','−') }${btn('more','+') }${btn('photo','Photo')}${btn('leaf','Leaves')}${btn('back','Back','back')}</footer>
    </section>
    <div id="atlas" hidden>
      <section role="dialog" aria-label="Farm map" aria-modal="true">
        <header><div><small></small><h2>Farm map</h2></div>${btn('swap','Switch valley') }${btn('close','<span>Close</span>','back')}</header>
        <div id="rMap"><div id="rGrid"></div>
          <div id="rKey">
            <h3>Find a field</h3><p>Pick a field on the map or use its number. Each has four sections.</p>
            <select id="rPlot" aria-label="Choose field"></select>
            <div id="rBeds"></div>
            <h3>Visit a farmyard</h3>
            <div id="rYards"></div>
          </div>
        </div>
      </section>
    </div>`
  document.body.append(hud)
  const q=s=>hud.querySelector(s),button=id=>q('[data-r="'+id+'"]')
  const atlas=q('#atlas'),picker=q('#rSeed'),plot=q('#rPlot'),toast=q('#rToast')
  let world,v,site,rows,visitor,current,selected,stamp,timer,detail=false,chosen=0
  let job,lastPick,preview,photoKey
  const view=q('#pickView')
  button('more').setAttribute('aria-label','Zoom in')
  button('less').setAttribute('aria-label','Zoom out')
  const ref=q('#reference'),img=q('#reference img')
  function showPhoto(key){
    photoKey=key
    ref.hidden=!key
    view.classList.toggle('photo',!!key)
    button('leaf').hidden=!key||!foliage[lastPick.type]
    button('leaf').textContent=key===lastPick.type?'Leaves':'Crop'
    button('photo').textContent=key?'3D view':'Photo'
    button('more').hidden=button('less').hidden=!!key
    q('#pickView small').textContent=key?'Reference photo · CC0':lastPick.place
    if(key){
      img.alt=lastPick.name+(key===lastPick.type?'':' foliage')
      img.classList.toggle('upright',key==='lavender')
      img.src=photoURL(key)
    }else img.removeAttribute('src')
  }
  function sample(){
    if(job||!lastPick||detail||!atlas.hidden)return
    clear()
    preview=pickView(lastPick.type)
    view.hidden=false
    toast.hidden=true
    showPhoto(null)
    q('#pickView h2').textContent=lastPick.name
    q('#landHead').inert=q('#tend').inert=true
    hud.classList.add('preview')
    document.body.classList.add('mapping')
    button('back').focus({preventScroll:true})
  }
  function back(){
    showPhoto(null)
    preview=null
    clear()
    view.hidden=true
    q('#landHead').inert=q('#tend').inert=false
    hud.classList.remove('preview')
    document.body.classList.remove('mapping')
    button('sample').focus({preventScroll:true})
  }
  let drag
  view.onpointerdown=e=>{
    if(!ref.hidden||e.target.closest('button'))return
    view.setPointerCapture(e.pointerId)
    drag=e
  }
  view.onpointermove=e=>{
    if(!drag||!view.hasPointerCapture(e.pointerId))return
    preview?.rotate((e.clientX-drag.clientX)*.013,(e.clientY-drag.clientY)*.013)
    drag=e
  }
  view.onwheel=e=>{e.preventDefault();if(ref.hidden)preview?.zoom(-.001*e.deltaY)}
  button('close').setAttribute('aria-label','Close map')
  const game=()=>desk.game
  const valley=()=>v?'Bow Valley':'Two Jack Lake'
  const yardName=()=>site?fields[v][site-1].name:v?'Valley Farm':'Lakeside Farm'
  const notice=message=>{
    clearTimeout(timer)
    toast.hidden=false
    toast.textContent=(desk.warning?desk.warning+' · ':'')+message
    timer=setTimeout(()=>toast.hidden=true,3800)
  }
  function refresh(){
    q('#rDay').textContent='Day '+game().day
    q('#rCash').textContent=game().coins
    button('sleep').disabled=!!status(game(),v,'sleep')
    button('eye').title=visitor.state().eye?'Third person (V)':'First person (V)'
    button('eye').setAttribute('aria-pressed',String(visitor.state().eye))
    q('#rPlace small').textContent=valley()
    stamp=''
  }
  function start(w,rail,siteIndex,isRows,actor){
    world=w;v=+rail;site=siteIndex;rows=isRows;visitor=actor
    current=selected=null;detail=false
    if(v&&site===2&&!rows){
      world.orchard??=orchard(world.holdings[1])
      world.orchard.sync(game())
    }
    button('look').textContent='Inspect'
    atlas.hidden=hud.hidden=toast.hidden=true
    hud.classList.remove('hidden','detail')
    q('#landHead').inert=q('#tend').inert=false
    document.body.classList.add('working')
    document.body.classList.remove('idle')
    hud.hidden=false
    refresh()
    update()
    if(desk.warning)notice('Export from My farm')
  }
  function stop(){
    cancel()
    if(preview)back()
    hud.hidden=atlas.hidden=true
    clearTimeout(timer)
    document.body.classList.remove('working','mapping')
    selected=current=null
  }
  function targets(){
    const p=visitor.state()
    return rows?landAt(v,p):yardTargets(world,!!v,site,p)
  }
  function update(){
    if(hud.hidden||!atlas.hidden||detail)return
    if(job)return
    const list=targets()
    if(!list.some(a=>a.id===selected))selected=null
    current=list.find(a=>a.id===selected)||list[0]
    const p=visitor.state()
    const key=[current?.id??'-',list.length>1,p.eye,p.auto,p.inside,selected,picker.value].join('/')
    if(key===stamp)return
    stamp=key
    const info=landAction(game(),v,current,+picker.value)
    q('#rPlace strong').textContent=rows?current?.name??'Farm lane':p.inside||yardName()
    q('#rLine span').textContent=rows?current?.name??'Between fields':current?.kind==='garden'?current.name:p.inside||yardName()
    const other=button('other')
    other.hidden=list.length<2
    other.textContent=rows?'Other side':'Next nearby'
    const empty=info?.action==='plant'
    const bed=current&&(rows||current.kind==='garden')?planting(game(),v,current):null
    q('#tend h2').textContent=bed?(seeds[bed.crop]?.name||current.produce||info.name):empty?'Empty soil':
      info?.name??(rows?'Find a row':p.inside==='Farmhouse'?'Farmhouse':'Walk closer')
    let desc=info?.description
    const prefix=bed?(seeds[bed.crop]?.name??current.produce)+' · ':''
    if(bed&&desc.startsWith(prefix))desc=desc.slice(prefix.length)
    if(desc)desc=desc.charAt(0).toUpperCase()+desc.slice(1)
    q('#tend p').textContent=desc||(rows?'Step into a field or choose one on the map.':
      site?'Approach an animal inside the pen.':p.inside==='Farmhouse'?'Use the door to return to the farm.':
      'Walk to a worker, animal or planting bed.')
    const gaps=rows&&info?.action==='harvest'&&gapAction(game(),v,current)
    button('gaps').hidden=!gaps
    if(gaps){
      button('gaps').textContent=gaps.label
      button('gaps').disabled=!gaps.ok
    }
    button('row').hidden=info?.action!=='harvest'||current.kind==='fruit'
    button('sample').hidden=!lastPick
    q('#rRow').hidden=button('row').hidden&&!gaps&&!lastPick
    picker.hidden=!empty||!!(rows&&current&&game().infill[v][current.id])
    button('look').hidden=!rows||!bed
    button('door').hidden=rows||!!site||!current||(!p.inside&&current.kind!=='garden')
    button('door').textContent=p.auto?'Stop':p.inside?'Walk out':'Walk in'
    button('action').textContent=info?.label||(rows?'Open map':p.auto?'Stop':p.entered?'Walk back':site?'Enter pen':'Walk ahead')
    button('action').disabled=!!info&&!info.ok
    button('action').title=info?'Interact (E)':'Move closer (E)'
    button('eye').setAttribute('aria-pressed',String(p.eye))
    hud.dataset.target=current?.id??''
    hud.dataset.task=info?.action||''
    if(current?.kind==='field')chosen=current.id>>2
  }
  function cancel(){
    if(job){
      job.repeat=false
      visitor.cancelPick()
    }
  }
  function harvest(target,repeat){
    const p=visitor.state(),{kind,id}=target
    const collection=rows?world.harvest:kind==='garden'?world.lamps.garden:world.orchard
    const plant=collection?.nearest(id,p.x,p.z,p.yaw)
    if(!plant)return notice(kind==='fruit'?'Walk to a tree with a low apple.':'Walk closer to a ripe plant.')
    const crop=plant.crop||crops[plant.key][0]
    const turn={repeat}
    clear()
    const ok=visitor.pick({
      x:plant.x,y:plant.y,z:plant.z,kind,grip:plant.grip,crop,pull:rows?.15:undefined,
      model:produceMesh(plant.cultivar||crop),
      lift:t=>collection.lift(plant,t),
      commit(){
        // Only the reaching hand can detach this exact stem. Never turn a
        // delayed pick into a different action after a change of state.
        if(job!==turn||landAction(game(),v,target)?.action!=='harvest')return false
        const result=landAction(game(),v,target,0,true,plant.slot)
        if(!result?.ok)return false
        lastPick={type:plant.cultivar||crop,name:q('#tend h2').textContent,place:valley()+' · '+target.name}
        collection.lift(null,0)
        desk.save()
        refresh()
        notice(result.message)
        q('#tend p').textContent=result.message
        return true
      },
      finish(picked,stopped){
        collection.lift(null,0)
        job=null
        selected=id
        stamp=''
        update()
        if(!picked)notice('Picking stopped. The plant is still here.')
        if(picked&&!stopped&&turn.repeat&&landAction(game(),v,target)?.action==='harvest')
          harvest(target,true)
      }
    })
    if(!ok)return
    job=turn
    hud.dataset.task='picking'
    button('action').textContent='Stop'
    q('#rRow').hidden=button('other').hidden=button('door').hidden=button('look').hidden=true
    q('#tend p').textContent=repeat?'Picking one by one · Walk to stop':'Reaching for one · Walk to stop'
  }
  function sowGaps(){
    if(job||!current)return
    const result=gapAction(game(),v,current,true)
    if(!result?.ok)return
    clear()
    const {x,z,yaw}=visitor.state()
    visitor.perform(result.action,world.harvest.nearestGap(current.id,x,z,yaw)||current)
    desk.save()
    refresh()
    update()
    notice(result.message)
  }
  function interact(repeat=false){
    if(!atlas.hidden||detail||hud.hidden||hud.classList.contains('hidden'))return
    if(job)return cancel()
    update()
    if(!current)return rows?openMap():go()
    if(landAction(game(),v,current,+picker.value)?.action==='harvest')return harvest(current,repeat===true)
    const result=landAction(game(),v,current,+picker.value,true)
    if(!result?.ok)return notice(result?.description||'Move closer')
    clear()
    visitor.perform(result.action,current)
    current.response?.()
    desk.save()
    refresh()
    update()
    notice(result.message)
  }
  function sleep(){
    cancel()
    const result=act(game(),v,'sleep')
    if(!result.ok)return
    desk.save()
    refresh()
    update()
    notice(result.message)
  }
  function sections(){
    chosen=+plot.value
    const box=q('#rBeds')
    box.replaceChildren()
    for(let i=0;i<4;i++){
      const id=chosen*4+i,target=fieldTarget(v,id),b=planting(game(),v,target)
      const s=b?seeds[b.crop]:null
      const fill=game().infill[v][id]
      const waiting=fill&&landAction(game(),v,target).action!=='harvest'
      const state=!s?'Empty':waiting?(fill.watered?'Watered':'Dry'):
        b.growth===s.days?'Ready':b.watered?'Watered':'Dry'
      const label=s?.name||'Plant seeds'
      box.insertAdjacentHTML('beforeend',btn('land-'+id,`<b>${'ABCD'[i]}</b><span>${label}</span><small>${state}</small>`))
    }
    q('#rGrid [aria-current]')?.removeAttribute('aria-current')
    button('plot-'+chosen)?.setAttribute('aria-current','true')
  }
  function openMap(){
    cancel()
    hud.classList.remove('hidden')
    clear()
    toast.hidden=true
    atlas.hidden=false
    q('#landHead').inert=q('#tend').inert=true
    document.body.classList.add('mapping')
    const plots=estates[v].plots
    chosen=Math.min(chosen,plots.length-1)
    const minX=Math.min(...plots.map(p=>p.a)),maxX=Math.max(...plots.map(p=>p.b))
    const minZ=Math.min(...plots.map(p=>p.c)),maxZ=Math.max(...plots.map(p=>p.d))
    const X=x=>100*(x-minX)/(maxX-minX),Z=z=>100*(z-minZ)/(maxZ-minZ)
    const grid=q('#rGrid')
    q('#atlas header small').textContent=valley()+' · '+plots.length+' fields'
    button('swap').textContent=v?'Go to lake':'Go to railway'
    plot.replaceChildren()
    grid.innerHTML=plots.map(p=>{
      const colors=[]
      for(let i=0;i<4;i++){
        const b=planting(game(),v,fieldTarget(v,p.index*4+i))
        colors.push(b?'#'+cropColors[b.crop]:'#916247')
      }
      const order=p.turn?[0,2,1,3]:[0,1,2,3]
      const style=`left:${X(p.a)}%;top:${Z(p.c)}%;width:${X(p.b)-X(p.a)}%;height:${Z(p.d)-Z(p.c)}%`
      const label='Field '+(p.index+1)
      plot.add(new Option(label+' · '+(p.area/10000).toFixed(2)+' ha',String(p.index)))
      return `<button type="button" data-r="plot-${p.index}" aria-label="${label}" style="${style}">${order.map(i=>`<i style="background:${colors[i]}"></i>`).join('')}<span>${p.index+1}</span></button>`
    }).join('')
    if(rows){
      const p=visitor.state()
      grid.insertAdjacentHTML('beforeend',`<b style="left:${X(p.x)}%;top:${Z(p.z)}%" title="You are here"></b>`)
    }
    plot.value=String(chosen)
    sections()
    q('#rYards').innerHTML=btn('yard','Main yard')+btn('garden','Greenhouse')+btn('barn','Stables')+
      btn('house','Farmhouse')+fields[v].map((f,i)=>btn('site'+(i+1),f.name)).join('')
    button('close').focus({preventScroll:true})
  }
  function closeMap(){
    atlas.hidden=true
    q('#landHead').inert=q('#tend').inert=false
    document.body.classList.remove('mapping')
    clear()
    update()
  }
  function toggleMap(){if(!detail)atlas.hidden?openMap():closeMap()}
  function closeUp(){
    if(job||!rows||!current||!atlas.hidden)return
    detail=inspect(current.id)
    hud.classList.toggle('detail',detail)
    button('look').textContent=detail?'Back':'Inspect'
    if(!detail)update()
  }
  function nextTarget(){
    if(job)return
    const list=targets()
    if(list.length<2)return
    selected=list[(list.findIndex(a=>a.id===current?.id)+1)%list.length].id
    update()
  }
  hud.addEventListener('click',e=>{
    const b=e.target.closest('[data-r]')
    if(!b||b.disabled||hud.inert)return
    const id=b.dataset.r
    if(id.startsWith('plot-')){
      plot.value=id.slice(5)
      sections()
      return
    }
    if(id.startsWith('land-'))return travel(+id.slice(5))
    if(['yard','garden','barn','house','site1','site2'].includes(id))return travel(id)
    ;({sample,back,photo:()=>showPhoto(ref.hidden?lastPick.type:null),
      leaf:()=>showPhoto(photoKey===lastPick.type?foliage[lastPick.type]:lastPick.type),
      more:()=>preview.zoom(.12),less:()=>preview.zoom(-.12),home:()=>visitHome(),shop:()=>visitHome('market'),exit:leave,eye,map:toggleMap,
      close:closeMap,swap,look:closeUp,action:interact,gaps:sowGaps,row:()=>interact(true),other:nextTarget,sleep,door:()=>go(current?.kind==='garden'?'garden':undefined)})[id]?.()
  })
  picker.onchange=()=>{picker.blur();update()}
  plot.onchange=sections
  return {start,stop,update,interact,openMap,get preview(){return preview},get showingPhoto(){return !!photoKey},get map(){return !atlas.hidden||!!preview},
    key(code){
      if(preview){
        if(code==='Escape')return back()
        if(!ref.hidden)return
        if(code==='ArrowLeft'||code==='ArrowRight')preview.rotate(code==='ArrowLeft'?-.3:.3,0)
        if(code==='ArrowUp'||code==='ArrowDown')preview.rotate(0,code==='ArrowUp'?-.3:.3)
        return
      }
      if(code==='Escape'&&job)return cancel()
      if(code==='Escape')return !atlas.hidden?closeMap():detail?closeUp():leave()
      if(code==='KeyT')return toggleMap()
      if(!atlas.hidden)return
      if(code==='KeyC')return closeUp()
      if(code==='KeyH')return hud.classList.toggle('hidden')
      if(detail)return
      if(code==='KeyE'&&!job)interact()
      if(code==='KeyX')nextTarget()
      if(code==='KeyV')eye()
      if(code==='KeyM')visitHome()
      if(code==='Enter'&&!rows)go()
    }}
}
