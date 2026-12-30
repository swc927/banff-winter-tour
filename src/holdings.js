import * as T from 'three'
import {fields} from './fields.js'
import {buildings} from './outbuildings.js'
import {animal} from './menagerie.js'
import {bindSkins} from './sculpt.js'

// Local ground plane. X, Z, heading, size and individual time offset.
// Face the animals across one another with open space for the visitor.
export const herd={
  dairy:[
    ['goat',-.72,.58,-.61,1.06,.22],['goat',1.43,-.08,-2.28,1,1.64],
    ['goat',-2.41,-1.22,.14,.87,4.82],['goat',-1.92,.65,-1.6,.54,6.23],
    ['goat',2.53,-2.14,-1.99,.84,7.65]
  ],
  poultry:[
    ['rooster',-.42,.92,-.57,1.17,.14],['goose',1.53,.25,-2.19,1,1.59],
    ['hen',-.95,.016,-2.31,1,2.14],['hen',.43,.15,-1.07,1.04,3.88],
    ['hen',-1.74,1.68,-.29,.93,5.31],['hen',-2.31,-.38,-.77,1,6.09],
    ['goose',2.54,-.56,-1.16,1.01,7.64],['goose',2.01,-1.63,-2.16,.856,9.66],
    ['hen',-.79,-1.73,-.44,1.11,10.43]
  ],
  pigs:[
    ['pig',-.61,.04,-.73,1.18,.21],['pig',1.67,1.78,-2.92,.48,1.64],
    ['pig',-2.1,1.45,-.46,.43,4.19],['pig',-2.63,-.73,-.73,1.06,6.78],
    ['pig',1.91,-1.59,-2.91,.87,7.12],['pig',-1.55,2.94,-.23,.45,9.88]
  ],
  orchard:[
    ['rabbit',-.372,.34,-.54,1.15,.21],['rabbit',.421,.13,-2.35,1.09,1.65],
    ['rabbit',1.798,-.69,-.464,.93,3.89],['rabbit',2.741,-1.15,-1.77,.786,4.14],
    ['rabbit',-1.26,.92,-.738,.82,7.29],['rabbit',.95,-.84,-1.79,1.1,5.68]
  ]
}
const templates=new Map()
function stock(group,row){
  const [kind,,,,,phase]=row
  const key=kind+(Math.sin(phase*2.67+.15)<0?1:0)
  const library=templates.get(key),built=[]
  const update=bindSkins(library,()=>animal(group,...row),library?null:built)
  if(!library)templates.set(key,built)
  return update
}
export function addFields(scene,rail,foliage){
  return fields[+rail].map(site=>{
    const town=new T.Group()
    town.name=site.name
    town.position.set(site.x,site.y,site.z)
    scene.add(town)
    const detail=new T.Group()
    town.add(detail)
    const light=buildings(town,site.id,site,foliage),acts=[]
    // Build each type only on first approach or during an idle callback.
    // Subsequent individuals reuse the vertex buffers with independent joints.
    const rows=herd[site.id]
    const next=()=>{if(acts.length<rows.length)acts.push(stock(detail,rows[acts.length]))}
    function update(t,wind,dusk,eye,force){
      light(dusk)
      const near=eye.distanceToSquared(town.position)<112*112
      detail.visible=near||force
      if(detail.visible)prepare()
      if(detail.visible)for(const act of acts)act(t,wind)
    }
    function prepare(){while(acts.length<rows.length)next()}
    function idle(){
      if(acts.length===rows.length)return false
      next()
      return true
    }
    return {site,origin:town.position,detail,update,idle,prepare}
  })
}
