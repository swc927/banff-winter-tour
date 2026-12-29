import {launchChrome} from './chrome.mjs'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
const dir='test-output'
fs.mkdirSync(dir,{recursive:true})
const b=await launchChrome()
try{
const page=await b.newPage({viewport:{width:1360,height:765}})
const failures=[]
page.on('console',m=>{console.log(m.text().slice(0,2200));if(m.type()==='error')failures.push(m.text())})
page.on('pageerror',m=>{console.log(m.message);failures.push(m.message)})
await page.goto(pathToFileURL(process.cwd()+'/dist/Banff.html')+'?frame=1',{timeout:180000})
await page.waitForSelector('[data-ready]',{state:'attached',timeout:210000})
const shots=[
  ['lake',0,0,false],['lake',1,.15,true,true],['lake',19,.74,true,true,2],['lake',14,.4,true],['lake',37,1,true],
  ['rail',0,0,false],['rail',8,.28,true],['rail',20,0,true],['rail',39,1,true],
  ['rail',0,.38,true,true],['rail',15,.08,false,true],['rail',24,.9,true,true]
]
for(const [name,t,light,snow,farm=false,wind=1] of shots){
  console.log(name,t,farm,await page.evaluate(args=>window.frameAt(...args),[name,t,light,snow,farm,wind]))
  const data=await page.evaluate(()=>document.querySelector('canvas').toDataURL('image/jpeg',.96))
  fs.writeFileSync(dir+'/'+name+(farm?'-farm':'')+t+'.jpg',Buffer.from(data.split(',')[1],'base64'))
}
if(failures.length)throw Error('Rendering failed')
}finally{await b.close()}
