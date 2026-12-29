// Resolve static mesh construction at build time. Store the actual typed arrays,
// including indices and bounds, without rounding, resampling or simplification.
import {readFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {PNG} from 'pngjs'
import * as T from 'three'
import {field,district,path} from '../src/elevation.js'
import {addFarm} from '../src/farm.js'
import {parkingGeometry} from '../src/parking.js'
import {trainGeometry} from '../src/train.js'
import {addLife} from '../src/life.js'
import {bindSkins} from '../src/sculpt.js'
import {grow} from '../src/conifers.js'

export function pack(geometries,name) {
  const chunks=[],unique=new Map()
  let offset=0
  function attr(attribute){
    const {array,itemSize,normalized}=attribute
    const bytes=Buffer.from(array.buffer,array.byteOffset,array.byteLength)
    const hash=createHash('sha256').update(bytes).digest('hex')
    const entry=[array.constructor.name,unique.get(hash)??offset,array.length,itemSize,normalized]
    if(unique.has(hash))return entry
    unique.set(hash,offset)
    const padding=(-bytes.length)&3
    chunks.push(bytes,Buffer.alloc(padding))
    offset+=bytes.length+padding
    return entry
  }
  const index=geometries.map(geo=>{
    if(geo.attributes.position&&!geo.boundingSphere)geo.computeBoundingSphere()
    const ball=geo.boundingSphere
    const attributes=Object.entries(geo.attributes).map(([key,a])=>[key,...attr(a)])
    if(geo.index)attributes.push(['@',...attr(geo.index)])
    return [ball?[...ball.center.toArray(),ball.radius]:null,attributes]
  })
  const raw=Buffer.concat(chunks), gzip=gzipSync(raw,{level:4})
  assert(raw.equals(gunzipSync(gzip)))
  console.log(name,geometries.length,'meshes',raw.length,'bytes ->',gzip.length)
  return [index,gzip.toString('base64')]
}
export function bakeStatic(){
  const data={}
  const sample=(file,step)=>field(PNG.sync.read(readFileSync('art/'+file+'.png')).data,step)
  const lake=district(false,sample('lake',32),sample('lake-detail',2))
  data.parking=pack(parkingGeometry(lake.ground),'parking')
  data.pines=pack(Array.from({length:8},(_,n)=>grow(n)),'pines')
  data.train=pack(trainGeometry(path),'train')
  const rigs=[]
  for(const rail of [false,true]){
    const group=new T.Group()
    addFarm(group,rail,{})
    const key=rail?'valley':'shore'
    data[key]=pack(group.children.map(x=>x.geometry),key)
    const meshes=[]
    bindSkins(null,()=>addLife(new T.Group(),rail,{}),meshes)
    rigs.push(...meshes)
  }
  data.animals=pack(rigs,'animals')
  return data
}
