import {createGame,loadGame,bedCount,act,status,seeds,animals,people,childStage,rules,dogName} from './homestead.js'

// Only the farm simulation is persisted. Keep view state and models separate.
const slot='banff.farm.v1'
const glyphs={
  bed:'M12 21V11M12 14Q2 14 3 5Q12 5 12 14ZM12 10Q12 2 21 2Q21 10 12 10ZM4 21Q12 16 20 21',
  animal:'M5 13Q5 9 12 9T19 13L21 17Q21 22 16 20Q12 18 8 20Q3 22 3 17ZM3 7a1.7 2.5 -20 1 0 .1 0M9 3a1.7 2.5 0 1 0 .1 0M15 3a1.7 2.5 0 1 0 .1 0M21 7a1.7 2.5 20 1 0 .1 0',
  person:'M2 20V18Q2 13 9 13T16 18V20M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM16 4Q22 6 17 11M18 14Q22 15 22 20',
  family:'M12 21L3 12C-2 5 7 0 12 6C17 0 26 5 21 12Z',
  market:'M4 10V21H20V10M2 8L5 3H19L22 8Q22 14 17 10Q14 13 12 10Q10 13 7 10Q2 14 2 8ZM8 21V15H13V21',
  home:'M2 11L12 3L22 11M5 9V21H19V9M10 21V15H14V21',
  save:'M4 3H16L21 8V21H3V3ZM8 3V9H16V3M8 21V14H16V21',
  back:'M20 12H4M10 5L3 12L10 19',
  day:'M3 18H21M5 22H19M6 15a6 6 0 0 1 12 0M12 2V5M3 7L5 9M21 7L19 9',
  coin:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 6L16 12L12 18L8 12Z',
  swap:'M3 7H20L16 3M21 17H4L8 21',
  walk:'M15 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM6 13L8 9L12 8L16 12L20 13M12 8L10 15L16 18L17 22M10 15L8 19L4 22',
  water:'M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2ZM9 15Q9 18 12 18',
  basket:'M3 10H21L18 21H6ZM7 10L11 3M17 10L13 3M10 14V17M14 14V17',
  gift:'M3 8H21V12H3ZM5 12V21H19V12M12 8V21M12 8Q3 8 6 3Q10 1 12 8Q14 1 18 3Q21 8 12 8',
  check:'M4 12L10 18L20 6'
}
const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[name]}"/></svg>`
const tabs=[['bed','Garden'],['animal','Animals'],['person','Friends'],['family','Family'],['market','Market']]
const wrap=(body,cls='')=>`<div class="${cls}">${body}</div>`
const text=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=n=>`<span class="price">${icon('coin')}${n}</span>`
const plural=(n,label='day')=>n+' '+label+(n===1?'':'s')
const title=(name,sub)=>`<h2>${text(name)}</h2><p>${text(sub)}</p>`
const meter=(n,max)=>`<div class="track"><i style="width:${Math.min(100,100*n/max)}%"></i></div>`
const hearts=(n,max)=>wrap(Array.from({length:max},(_,j)=>`<span class="${n>j?'filled':''}">${icon('family')}</span>`).join('')+`<small>${n}/${max}</small>`,'hearts')
const btn=(id,label,cls='',extra='')=>`<button type="button" data-do="${id}" class="${cls}" ${extra}>${label}</button>`
const idx=(i,on)=>`data-index="${i}" aria-pressed="${on}"`
const hint=s=>s?`<p class="hint">${text(s)}</p>`:''

export function farmDesk({exit,switchValley,reset,travel,changed}){
  const q=s=>document.querySelector(s)
  const hud=q('#playFarm')
  let game=createGame(),valley=0,home,section='overview',index=0,choice=0
  let last='overview',lastIndex=0,pending=null,near,firstPerson=false
  let saved='On this device',previous,blocked=false
  try{
    previous=localStorage.getItem(slot)
    if(previous!==null)game=loadGame(previous)
  }catch{
    saved='Temporary · use Export'
    blocked=true
  }
  function save(force=false){
    changed(game)
    try{
      if(!force&&(blocked||localStorage.getItem(slot)!==previous))throw new Error()
      previous=JSON.stringify(game)
      localStorage.setItem(slot,previous)
      saved='Saved here'
      blocked=false
    }catch{
      blocked=true
      saved='Temporary · use Export'
    }
  }
  function weatherButton(id){return btn(id,q('#'+id).innerHTML,'short')}
  hud.innerHTML=`<div id="ridgeBar" class="ridge">
    ${btn('exit',icon('back')+'Tours','trip')}
    ${btn('switch','<span id="myValley"></span>'+icon('swap'),'trip')}
    ${weatherButton('wind')}${weatherButton('light')}${weatherButton('snow')}${weatherButton('play')}
    </div>
    <div id="farmScene"><span></span><strong></strong></div>
    <div id="walkHint" hidden><span>WASD to walk · Drag to turn · E to interact</span><span>Use the joystick and drag to turn</span></div>
    <div id="onHand" hidden>
      <select id="walkSeed" aria-label="Seeds in hand">${seeds.map(({name,cost},i)=>`<option value="${i}">${name} · ${cost||'Free'}</option>`).join('')}</select>
      <span role="status"></span>
    </div>
    <div id="walkBar" class="ridge" hidden>
      ${btn('manage',icon('home')+'Manage')}${btn('eye','Switch view')}
      ${btn('near','Interact','main')}
    </div>
    <aside id="ledger" aria-label="My farm">
      <div class="balance">
        ${btn('overview',icon('home')+'<span id="day"></span>','trip','title="Farm overview"')}
        <b id="balance"></b>
        ${btn('save',icon('save'),'short','aria-label="Saves and transfers"')}
      </div>
      <nav aria-label="Farm activities">${tabs.map(([id,label])=>btn(id,icon(id)+label)).join('')}</nav>
      <div id="farmContent"></div>
      <div id="farmNews" role="status" aria-live="polite"></div>
      <div id="farmStep">${btn('walk',icon('walk')+'Walk')}${btn('travel',icon('bed')+'Fields')}${btn('sleep','Next day','sunrise')}</div>
    </aside><input id="readSave" type="file" accept=".json,application/json" hidden>`
  const ledger=q('#ledger'),content=q('#farmContent'),news=q('#farmNews')
  const button=id=>hud.querySelector('[data-do="'+id+'"]')
  const insets={side:0,bottom:0,top:0}
  function measure(){
    insets.side=insets.bottom=insets.top=0
    if(ledger.hidden||hud.hidden||hud.classList.contains('quiet'))return
    const r=ledger.getBoundingClientRect()
    if(r.left>innerWidth*.29)insets.side=innerWidth-r.left
    else insets.bottom=innerHeight-r.top
    insets.top=innerHeight<520?34:52
  }
  new ResizeObserver(measure).observe(ledger)
  function weather(id){
    if(id)q('#'+id).click()
    for(const name of ['wind','light','snow','play']){
      const src=q('#'+name),b=button(name)
      b.title=src.title
      b.setAttribute('aria-label',src.getAttribute('aria-label'))
      b.innerHTML=src.innerHTML
      if(name!=='play')b.setAttribute('aria-pressed',src.getAttribute('aria-pressed'))
      if(name==='wind')b.dataset.level=src.dataset.level
    }
    if(id&&section!=='walk')say(q('#'+id).title||q('#'+id).getAttribute('aria-label'))
  }
  function say(message){
    news.textContent=message
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)news.animate([{opacity:.15},{opacity:1}],{duration:240})
  }
  function action(id,label,i=index,css='main'){
    const reason=status(game,valley,id,i,choice)
    const more=reason?`disabled title="${text(reason)}"`:''
    return btn(id,label,css,`data-index="${i}" ${more}`)
  }
  const garden=()=>game.farms[valley]
  function bedLabel(b){
    if(!b)return 'Empty'
    if(b.growth>=seeds[b.crop].days)return 'Ready'
    return b.watered?'Watered':'Dry'
  }
  function overview(){
    const {beds,animals:stock}=garden()
    const ready=beds.filter(b=>bedLabel(b)==='Ready').length
    const dry=beds.filter(b=>bedLabel(b)==='Dry').length
    const hungry=stock.filter(a=>a&&!a.fed).length,produce=stock.filter(a=>a?.ready).length
    const bag=game.stock.reduce((a,b)=>a+b,0)
    const visit=(act,key,name,value)=>btn(act,icon(key)+`<span>${name}</span><b>${value}</b>`,'summary')
    return title(valley?'Valley farm':'Lakeside farm','Plant and water a bed, then start a new day. Both farms share your purse and calendar.')+
      wrap(visit('bed','bed','Garden',ready?ready+' ready':dry?dry+' to water':'Plant seeds')+
        visit('animal','animal','Animals',produce?produce+' to sell':hungry?hungry+' hungry':game.pet.fed?'View pens':'Feed '+dogName)+
        visit('person','person','Neighbours',people.length+' to visit')+
        visit('market','basket','Market',bag?bag+' in bag':'Find work'),'summaries')
  }
  function beds(){
    const a=garden().beds,b=a[index],crop=seeds[b?b.crop:choice]
    const picks=wrap(a.map((bed,i)=>btn('slot','Bed '+(i+1)+`<small>${bedLabel(bed)}</small>`,'',idx(i,index===i))).join(''),'pick')
    if(!b)return picks+title('Plant a seed','Choose a crop for bed '+(index+1)+'. Water once each growing day.')+
      `<select aria-label="Seed variety" id="seedList">${seeds.map(({name,cost},j)=>`<option value="${j}" ${choice===j?'selected':''}>${name} · ${cost?cost+' coins':'Free'}</option>`).join('')}</select>`+
      wrap(`<span>${plural(crop.days)} to grow</span><span>Sells for ${money(crop.price)}</span>`,'row')+
      action('plant',icon('bed')+'Plant '+crop.name)+hint(status(game,valley,'plant',index,choice))
    const ready=b.growth>=crop.days
    const count=ready?bedCount(game,valley,'home'+index):null
    return picks+title(crop.name,ready?count.remaining+' of '+count.total+' left to pick. Sell at the market or keep it for a gift.':
      b.watered?'Watered today. Growth continues on the next day.':'This bed needs water before the day ends.')+
      meter(b.growth,crop.days)+wrap(`<span>${b.growth} / ${plural(crop.days)}</span><span>Sells for ${money(crop.price)}</span>`,'row')+
      (ready?action('harvest',icon('basket')+'Pick one'):action('water',icon(b.watered?'check':'water')+(b.watered?'Watered':'Water bed')))
  }
  function pens(){
    const dog=section==='dog',pet=game.pet
    const picks=wrap([...animals.map(a=>a.name),dogName].map((n,i)=>btn('slot',n,'',idx(i,dog?i===3:i===index&&i!==3))).join(''),'pick')
    if(dog)return picks+title(dogName,'Your dog travels between the two farms. Feed once a day to build trust.')+
      hearts(pet.bond,rules.bond)+action('pet',pet.fed?icon('check')+'Fed today':'Feed '+dogName+money(rules.petCost),0)+hint(pet.fed?'':status(game,valley,'pet',0))
    const a=garden().animals[index],kind=animals[index]
    const desc=plural(kind.days)+' of care to maturity. Daily feed costs '+kind.feed+'.'
    const product=wrap(`<span>${text(kind.product)}</span><span>Worth ${money(kind.price)}</span>`,'row')
    if(!a)return picks+title(kind.baby,desc)+product+action('buy','Bring home a '+kind.baby.toLowerCase()+money(kind.cost))+
      hint(status(game,valley,'buy',index))
    const adult=a.growth>=kind.days
    return picks+title(adult?kind.name:kind.baby,adult?'Feed daily and collect produce to sell.':desc)+meter(a.growth,kind.days)+product+
      wrap(action('feed',a.fed?icon('check')+'Fed today':'Feed'+money(kind.feed))+action('collect','Sell'+money(kind.price),index,'outline'),'pair')+
      hint(a.ready?'Produce is ready to sell.':!a.fed?status(game,valley,'feed',index):'Check again tomorrow.')
  }
  function neighbours(){
    const p=people[index],friend=game.friends[index],likes=seeds[p.likes].name
    const names=wrap(people.map(({name},i)=>btn('slot',name,'',idx(i,index===i))).join(''),'pick')
    const dating=game.dating===index,married=game.spouse===index
    const doing=married?'Married':dating?'Dating':friend.hearts?'Friends':'Neighbour'
    const intro=title(p.name+' · '+p.age,p.job+'  /  '+doing+'  /  Loves '+likes.toLowerCase())
    const daily=wrap(action('talk',friend.talked?icon('check')+'Talked':'Talk')+
      action('gift',icon('gift')+(friend.gifted?'Given':likes),index,'outline'),'pair')
    let next=''
    if(married)next=btn('family','Visit family','outline')
    else if(dating)next=wrap(action('marry','Propose '+money(rules.wedding),index,'outline')+btn('part','End dating','subtle'),'pair')+hint(status(game,valley,'marry',index))
    else if(game.dating<0&&game.spouse<0)next=action('date','Ask on a date',index,'outline')+hint(friend.hearts<3?'Three hearts unlock dating. Six unlock marriage.':'')
    return names+intro+hearts(friend.hearts,rules.hearts)+daily+next
  }
  function family(){
    const {spouse,kids,dating}=game
    if(spouse<0)return title('A family of your own',dating<0?'Meet a neighbour and talk on different days. A favourite crop makes a thoughtful gift.':
      'You’re dating '+people[dating].name+'. Propose from Friends at six hearts, at least one day after your first date.')+
      hint('Date at 3 hearts · Marry at 6 · Grow your family at 8')+
      btn('person','Visit '+(dating<0?'friends':people[dating].name),'main','data-index="'+Math.max(0,dating)+'"')
    const h=game.friends[spouse].hearts
    const together=title('Life with '+people[spouse].name,kids.length?'Care for each child daily. Every two days of care bring a new stage.':'Talk to your spouse to reach eight hearts and welcome a child.')
    const care=kids.map((kid,i)=>wrap(wrap(`<strong>${text(kid.name)}</strong> · ${childStage(kid)}`+meter(kid.growth,6))+
      action('care',kid.cared?icon('check')+'Done':['Cuddle','Read','Garden','Help out'][Math.floor(kid.growth/2)],i,'outline'),'child')).join('')
    return together+care+(kids.length<rules.kids?action('child','Welcome a child',0)+hint(status(game,valley,'child')):'')+
      btn('person','Visit '+people[spouse].name+' · '+h+'/8 '+icon('family'),'subtle',`data-index="${spouse}"`)
  }
  function market(){
    const bag=game.stock.map((n,i)=>n?wrap(`<span>${seeds[i].name} × ${n}</span>`+action('sell','Sell '+money(n*seeds[i].price),i,'outline'),'product'):'').join('')
    return title('Farm stand','Sell each stack or keep it for gifts. Earn extra coins with one job a day.')+
      action('work',game.worked?icon('check')+'Job done today':(valley?'Load freight':'Stack firewood')+money(rules.wage),0)+
      (bag||hint('Your basket is empty. Harvest a ripe bed in Garden.'))
  }
  function files(){
    if(pending)return title('Replace this farm?','This will replace both valleys with day '+pending.day+' and '+pending.coins+' coins. Export a copy first if you want to keep this farm.')+
      btn('export','Export current farm','outline')+wrap(btn('confirm','Replace','main')+btn('cancel','Cancel','outline'),'pair')
    return title('Farm saves',blocked?'Autosave is unavailable or another window changed the save. Export your game before leaving.':
      'Progress saves in this browser after each action. Each local HTML file may have its own save. Export to move your family and both farms together.')+
      wrap(btn('export','Export save','main')+btn('import','Import save','outline'),'pair')+
      btn('new','Start a new farm','subtle')+btn('manage','Return to farm','outline')
  }
  function showPage(message='',preserve=false){
    const walking=section==='walk',old=content.scrollTop
    hud.dataset.zone=section
    document.body.classList.toggle('onFoot',walking)
    ledger.hidden=walking
    q('#walkBar').hidden=!walking
    q('#onHand').hidden=!walking
    if(walking){q('#onHand span').textContent='';q('#walkSeed').hidden=true}
    q('#walkHint').hidden=!walking
    q('#myValley').textContent=valley?'Rail valley':'Lake'
    button('switch').title=valley?'Go to the lake farm':'Go to the railway farm'
    q('#day').textContent='Day '+game.day
    q('#balance').innerHTML=money(game.coins)
    q('#balance').title=game.coins+' coins'
    button('save').title=blocked?saved:'Saves and transfers'
    button('save').classList.toggle('warning',blocked)
    for(const [id] of tabs)button(id).setAttribute('aria-pressed',String((section==='dog'?'animal':section)===id))
    const name=valley?'Bow Valley':'Two Jack Lake'
    q('#farmScene span').textContent=name
    q('#farmScene strong').textContent=walking?'On foot':section==='overview'?'My farm':section==='dog'?dogName:
      section==='animal'?animals[index].name:section==='person'?people[index].name:
      section==='bed'?(garden().beds[index]?seeds[garden().beds[index].crop].name:'Bed '+(index+1)):
      section==='market'?'Market':section==='family'?'Family':'My farm'
    if(!walking){
      content.innerHTML=({overview,bed:beds,animal:pens,dog:pens,market,person:neighbours,family,save:files})[section]()
      content.scrollTop=preserve?old:0
      say((blocked&&section!=='save'?saved+' · ':'')+(message||({
        bed:'Choose Fields to plant anywhere in the valley.',
        person:'Talk once a day. Give their favourite from your basket.',
        market:'Your purse and harvest travel with you.',
        family:'Your household follows you to both farms.',
        dog:'At three hearts Pip earns 2 coins on days you feed him.',
        animal:'Choose Pip to visit your dog.',
        save:saved
      }[section]||'Choose Fields to farm the valley, or Walk to meet your neighbours.')))
    }else{
      button('eye').textContent=firstPerson?'Third person':'First person'
      near=null
      button('near').disabled=true
      button('near').textContent='Walk closer'
    }
    button('sleep').disabled=section==='save'||!!status(game,valley,'sleep')
    button('travel').disabled=button('walk').disabled=section==='save'
    measure()
  }
  function visit(to,i=0,message=''){
    home.cancelPick()
    reset()
    if(section!=='walk'&&section!=='save'){last=section;lastIndex=index}
    section=to;index=i;pending=null
    home.focus(section==='save'?'overview':section,index)
    showPage(message)
  }
  function atHand(target){
    const {section:key,index:i}=target
    if(key==='bed'){
      const b=garden().beds[i]
      const op=!b?'plant':b.growth===seeds[b.crop].days?'harvest':b.watered?'':'water'
      if(op==='harvest')return [op,'Pick one · '+bedCount(game,valley,'home'+i).remaining+' left']
      if(op)return [op,({plant:'Plant',water:'Water'})[op]+' · '+target.label]
    }
    if(key==='animal'){
      const a=garden().animals[i]
      if(a?.ready)return ['collect','Sell '+animals[i].product]
      if(a&&!a.fed)return ['feed','Feed '+target.label]
    }
    if(key==='dog'&&!game.pet.fed)return ['pet','Feed Pip']
    if(key==='person'&&!game.friends[i].talked)return ['talk','Talk to '+target.label]
    if(key==='family'&&game.kids[i]&&!game.kids[i].cared)return ['care','Care for '+game.kids[i].name]
    return ['',target.label]
  }
  function harvest(i){
    if(home.picking())return
    const walk=section==='walk'
    const tell=message=>{
      if(walk)q('#onHand span').textContent=message
      else say(message)
    }
    let result
    const started=home.harvest(i,slot=>{
      result=act(game,valley,'harvest',i,slot)
      if(result.ok){
        save()
        home.sync(game)
        if(!walk){
          const n=bedCount(game,valley,'home'+i)
          content.querySelector('h2 + p').textContent=n.remaining?
            n.remaining+' of '+n.total+' left to pick. Sell at the market or keep it for a gift.':'Last one picked.'
        }
      }
      tell(result.message)
      return result.ok
    },()=>{
      const message=result?.message||'Picking stopped. The plant is still here.'
      if(walk){
        near=null
        proximity()
        tell((blocked?saved+' · ':'')+message)
      }else showPage(message,true)
    })
    if(!started)return tell('Walk closer to an open side of this bed.')
    button(walk?'near':'harvest').disabled=true
    tell('Picking '+seeds[garden().beds[i].crop].name.toLowerCase()+'…')
  }
  function interact(){
    if(home.picking())return
    near=home.nearest()
    if(!near)return
    const {section:key,index:i}=near
    const [op]=atHand(near)
    if(!op)return visit(key,i)
    if(op==='harvest')return harvest(i)
    const result=act(game,valley,op,i,Number(q('#walkSeed').value))
    if(result.ok){
      save()
      home.sync(game)
      home.fx(op,i)
      near=null
      proximity()
    }
    q('#onHand span').textContent=(blocked?saved+' · ':'')+result.message
  }
  function proximity(){
    if(section!=='walk'||home.picking())return
    const next=home.nearest()
    if(!next&&!near||near&&next&&next.section===near.section&&next.index===near.index)return
    near=next
    const b=button('near')
    b.disabled=!near
    const [op,label]=near?atHand(near):['','Walk closer']
    b.textContent=label
    q('#onHand span').textContent=''
    q('#walkSeed').hidden=op!=='plant'
  }
  function eye(){
    if(section!=='walk')return
    firstPerson=home.eye()
    button('eye').textContent=firstPerson?'Third person':'First person'
  }
  function hideControls(){
    hud.classList.toggle('quiet')
    document.body.classList.toggle('noFarmHud',hud.classList.contains('quiet'))
    measure()
  }
  function back(){
    if(hud.classList.contains('quiet'))return hideControls()
    if(pending){pending=null;return showPage()}
    if(section==='walk'||section==='save')return visit(last,lastIndex)
    if(section!=='overview')return visit('overview')
    exit()
  }
  function doAction(id,i){
    if(id==='harvest')return harvest(i)
    home.cancelPick()
    const result=act(game,valley,id,i,choice)
    if(!result.ok)return say(result.message)
    save()
    home.sync(game)
    home.fx?.(id,i)
    if(id==='sleep'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
      q('canvas').animate([{filter:'brightness(1)'},{filter:'brightness(.55) saturate(.65)'},{filter:'brightness(1)'}],{duration:500})
    showPage(result.message,true)
  }
  function exportGame(){
    const blob=new Blob([JSON.stringify(game)],{type:'application/json'})
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download='Banff-farm-day-'+game.day+'.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  const input=q('#readSave')
  input.onchange=async()=>{
    const file=input.files[0]
    input.value=''
    if(!file||file.size>786432)return say('Choose a Banff farm save up to 768 KB.')
    try{
      const parsed=loadGame(await file.text())
      if(section!=='save'||hud.hidden)return
      pending=parsed
      showPage()
    }catch{say('Cannot read this farm save. Your game is unchanged.')}
  }
  q('#walkSeed').onchange=e=>e.target.blur()
  content.onchange=e=>{
    if(e.target.id!=='seedList')return
    choice=Number(e.target.value)
    showPage()
  }
  hud.addEventListener('click',async e=>{
    const b=e.target.closest('button')
    if(!b||b.disabled||hud.inert)return
    const id=b.dataset.do,i=Number(b.dataset.index||0)
    if(id==='save'&&section==='save')return back()
    if(['wind','light','snow','play'].includes(id))return weather(id)
    if(id==='exit')return exit()
    if(id==='travel')return travel()
    if(id==='switch'){
      hud.inert=true
      try{await switchValley()}finally{hud.inert=false}
      return
    }
    if(id==='slot'){
      if(section==='animal'||section==='dog')return visit(i===3?'dog':'animal',i===3?0:i)
      return visit(section,i)
    }
    if(id==='manage')return visit(last,lastIndex)
    if(id==='eye')return eye()
    if(id==='near')return interact()
    if(id==='export')return exportGame()
    if(id==='import')return input.click()
    if(id==='new'){pending=createGame();return showPage()}
    if(id==='cancel'){pending=null;return showPage()}
    if(id==='confirm'){game=pending;pending=null;save(true);home.sync(game);return visit('overview',0,'Farm loaded. '+saved+'.')}
    if(['overview','walk','save',...tabs.map(t=>t[0])].includes(id))return visit(id,i)
    doAction(id,i)
  })
  function show(scene,which){
    home=scene;valley=which
    hud.hidden=false
    document.body.classList.add('playingFarm')
    hud.classList.remove('quiet')
    document.body.classList.remove('noFarmHud')
    home.sync(game)
    firstPerson=home.eye(false)
    weather()
    visit('overview',0)
  }
  function hide(){
    home?.cancelPick()
    hud.hidden=true
    document.body.classList.remove('playingFarm','onFoot','noFarmHud')
    pending=null
  }
  return {show,hide,measure,insets,weather,proximity,eye,interact,hideControls,back,save,visit,
    get game(){return game},get warning(){return blocked?saved:''},get section(){return section}}
}
