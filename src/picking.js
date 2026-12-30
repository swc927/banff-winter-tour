import {estates,crops} from './acreage.js'

// One bit per potential root, in a fixed row and longitudinal slot.
// The tiny unplanted gaps in the original rows are never harvestable.
export function hash(i,j,k){
  let h=Math.imul(i+313*k,374761393)+Math.imul(j,668265263)
  h=Math.imul(h^h>>>13,1274126177)
  return ((h^h>>>16)>>>0)/4294967296
}
export function spacing(key){
  return {step:key===8?1.55:.88,along:key===8?1.6:key===10?.62:.74}
}
export function grid(plot,q,key){
  const {step,along}=spacing(key)
  const {turn,x,z,a,b,c,d}=plot
  const width=q&1?(turn?d-z:b-x):(turn?z-c:x-a)
  const length=q&2?(turn?b-x:d-z):(turn?x-a:z-c)
  const rows=Math.floor((width-2.25)/step+.5)
  const span=Math.floor((length-.29)/along)+(q>>1)
  return {step,along,rows,span}
}
export const address=(row,j,span)=>row*span+(j<0?-1-j:j)
export const isMarked=(bytes,slot)=>!!(bytes?.[slot>>3]&(1<<(slot&7)))
const cache=new Map()
function layout(v,id,key){
  const plot=estates[v]?.plots[id>>2]
  if(!Number.isInteger(v)||!Number.isInteger(id)||!Number.isInteger(key)||!plot||id<0||
    id>=estates[v].plots.length*4||!crops[key])throw Error('Unknown crop section')
  const tag=(id*2+v)*crops.length+key
  if(cache.has(tag))return cache.get(tag)
  const q=id%4,{rows,span}=grid(plot,q,key),side=q&1?1:-1
  const valid=new Uint8Array(Math.ceil(rows*span/8))
  let total=0
  for(let i=0;i<rows;i++)for(let n=0;n<span;n++){
    const j=q&2?n:-1-n
    if(hash((i+1)*side,j,plot.index)<.018)continue
    const slot=i*span+n
    valid[slot>>3]|=1<<(slot&7)
    total++
  }
  const record={valid,total}
  cache.set(tag,record)
  return record
}
const count8=Uint8Array.from({length:256},(_,i)=>{
  let n=0
  for(;i;i&=i-1)n++
  return n
})
function decode(bits,length){
  if(bits===undefined)return new Uint8Array(length)
  if(typeof bits!=='string'||bits.length!==Math.ceil(length/3)*4)throw Error('Incorrect row length')
  const raw=atob(bits)
  if(raw.length!==length||btoa(raw)!==bits)throw Error('Incorrect row encoding')
  return Uint8Array.from(raw,c=>c.charCodeAt(0))
}
function read(v,id,key,bits){
  const {valid,total}=layout(v,id,key)
  const bytes=decode(bits,valid.length)
  let picked=0
  for(let i=0;i<valid.length;i++){
    if(bytes[i]&~valid[i])throw Error('Unknown plant')
    picked+=count8[bytes[i]]
  }
  return {bytes,valid,total,picked}
}
function encode(bytes){return btoa(String.fromCharCode(...bytes))}
export function pickCount(v,id,key,bits){
  const {total,picked}=read(v,id,key,bits)
  return {total,picked,remaining:total-picked}
}
export function pickOne(v,id,key,bits,slot){
  const {bytes,valid,total,picked}=read(v,id,key,bits)
  if(picked===total)return null
  if(slot===undefined){
    const first=bytes.findIndex((b,i)=>b!==valid[i])
    const open=valid[first]&~bytes[first]
    slot=8*first+31-Math.clz32(open&-open)
  }
  if(!Number.isInteger(slot)||slot<0||slot>=valid.length*8||
     !isMarked(valid,slot)||isMarked(bytes,slot))return null
  bytes[slot>>3]|=1<<(slot&7)
  return {bits:encode(bytes),slot,total,picked:picked+1,remaining:total-picked-1}
}
// Replanted slots remain in the picked set until their crop is ripe.
export function subtractPicks(v,id,key,bits,subset){
  const {bytes,total,picked}=read(v,id,key,bits)
  const holes=decode(subset,bytes.length)
  let n=0
  for(let i=0;i<bytes.length;i++){
    if(holes[i]&~bytes[i])throw Error('Seeded over an existing plant')
    bytes[i]^=holes[i]
    n+=count8[holes[i]]
  }
  return {bits:encode(bytes),total,picked:picked-n,remaining:total-picked+n}
}
export function isPicked(v,id,key,bits,slot){
  const {bytes}=read(v,id,key,bits)
  return Number.isInteger(slot)&&slot>=0&&slot<bytes.length*8&&isMarked(bytes,slot)
}
