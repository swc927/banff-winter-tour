// Check the embedded photographs independently of their UV assignment.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {Group,ShaderLib} from 'three'
import {plantLibrary} from '../src/field-plants.js'
import {plantCrops} from '../src/crops.js'
import {produceMesh} from '../src/produce.js'
import {specimens} from '../src/specimens.js'

const files={
  kale:'7e9ca47c5425c85e801a51f24e86daa709cdde950a31f64bcf94bd9effeffb02',
  savoy:'bf4a2d0f95fc48cbc1bcd7300af3fdac5ef95fbbf58c43582f7ed8908c934396',
  red:'940165ace71b942f31be6d33a7f583dc9dcfd70343c0f1d0035e608fc8a912e5',
  lettuce:'5ee8077a92a5f12660563ee6da821d01e28ea479ed4ea5752e73307696a1304a',
  chard:'145dcef2beccdfadfce34149e4e2f8baa05076e4620d62614c9751428536935f',
  basil:'8176e8319fc98d4c427da7d90990986af5d817588885887fc0785228f3ff3145',
  leek:'ccda336656513e1bf165f1adb2f88c3822911223054e6de51d7605c246507ef3',
  beetleaf:'bc5f0895d6ba4b6f3e6e3835b162815be99f780734c0a493781227681fc91ae8',
  carrottop:'cd46537373c2203a4f94db76648fda9d11003065f5ff2e094b1960f1e6a5c16c',
  vine:'4712cf32acfa36703b206ade486ff602df48373db402eb2598f547bf33b27b88',
  sunleaf:'baef02ca7d7d09e48a62c85ea64c606d3e37d99b61313e9123193773e9b42b63',
  tomleaf:'99d8784ddd8595df4e52371e8d3a9fb4735f533b41be39cdf4067d69b37aa614',
  tomato:'0f0f6e374b4e94558edc11f83371f9a93eff897af0a19b4e67b77a7650318cb0',
  plum:'f7aa998572c34c05ff44e95d804569e83422ff669285a96f9d0d9a4aae3bf4d4',
  pepper:'dc75367e8eb6fed33aeb38b1b1d7247cf8c84c5fdc0b07f7c8a8129dc95d7e3f',
  gold:'bcb8e986fc21deb1ad5959001a11084154ca86f76c5c42791120bc952fb404ed',
  beet:'157c8498d5e8d75ac04c7233e890485ffa693b590c25ecc5ad2a8a5b16f8d954',
  capleaf:'08440642cd1939410b1b4fe60c68bc61ba61461b5ce9b99dd6be30b155696e87',
  sunflower:'2ad2ee80434a545ab37d6d82a781ad8bdfab1f6a1958d6b741bb3fb40d54a8d9',
  grain:'e2f620e885f65567d7bc61e3e28c85f0ea0b34c57151f9525dcb8f89079ae21c',
  lavender:'6dd91ac130f18bfd404950e7b7133e91ea176f24c0b70003e78b12971f72f0ed',
  squash:'db5b030bc0fd1d7c1941407c4c02c875c59f7b6d843a602e0fc05c30e5f769b7',
  carrot:'f063d699c94d13425551876a6c6690eafdff0e41d6140ea30690afcff5358fd1',
  apple:'01480167a005279a4c6fb4ba4e57cc20bf58649e01b966cbc16f340d71544a43'
}
assert.equal(specimens.length,24)
assert.deepEqual(specimens.map(([key])=>key),Object.keys(files))
assert.equal(new Set(Object.values(files)).size,24,'Duplicate crop photos')
for(const [name,hash] of Object.entries(files)){
  const data=fs.readFileSync('art/crops/'+name+'.webp')
  assert.equal(data.toString('ascii',8,12),'WEBP',name)
  assert.equal(createHash('sha256').update(data).digest('hex'),hash,name)
}

// Four atlas pages each hold three columns and two rows. UVs address the
// complete 6 by 4 grid, including offsets for the page above or to the left.
function photoAt(u,v){
  assert(u>0&&u<1&&v>0&&v<1,'UV outside crop atlas')
  const i=Math.floor(u*6),j=Math.floor(v*4)
  const page=2*Math.floor(j/2)+Math.floor(i/3)
  return specimens[6*page+3*(j%2)+i%3][0]
}
const foliage={carrot:'carrottop',beet:'beetleaf',sunflower:'sunleaf',squash:'vine',
  tomato:'tomleaf',plum:'tomleaf',pepper:'capleaf',gold:'capleaf'}
const required={sunflower:[-3,-4],lavender:[-6],beet:[-8],carrot:[-8],squash:[-2],
  grain:[-5],tomato:[-1],plum:[-1],pepper:[-1],gold:[-1],apple:[-1]}
const checked=new Set(),mapped=new Set()
function verify(name,{geometry,material},fruitOnly=false){
  const {uv,vein,position}=geometry.attributes
  assert(uv.normalized&&uv.count===position.count&&vein.count===uv.count)
  const modes=new Map()
  for(let i=0;i<uv.count;i++){
    const part=vein.getZ(i)
    if(part===0||part===-7)continue // stems, supports and earth
    const u=uv.getX(i),v=uv.getY(i),source=photoAt(u,v)
    const expected=part>0?(foliage[name]??name):name
    if(source!==expected)assert.equal(source,expected,name+' vertex '+i+', mode '+part)
    // A collapsed mapping can select the right photograph but sample a
    // single texel. Require a two-dimensional footprint for each part.
    if(!modes.has(part))modes.set(part,[u,v,u,v])
    const box=modes.get(part)
    box[0]=Math.min(box[0],u)
    box[1]=Math.min(box[1],v)
    box[2]=Math.max(box[2],u)
    box[3]=Math.max(box[3],v)
    mapped.add(source)
  }
  for(const [part,[u0,v0,u1,v1]] of modes)
    assert(u1-u0>.001&&v1-v0>.001,name+' collapsed UVs on part '+part)
  if(!fruitOnly)assert([...modes.keys()].some(part=>part>0),name+' lacks mapped leaves')
  for(const part of required[name]??[])assert(modes.has(part),name+' missing part '+part)
  if(checked.has(material))return
  checked.add(material)
  const shader={...ShaderLib.standard,uniforms:{}}
  material.onBeforeCompile(shader)
  assert.match(shader.vertexShader,/surface\s*=\s*uv\b/)
  for(let i=0;i<4;i++){
    const key='crop'+i
    assert(shader.uniforms[key],key+' uniform missing')
    assert(new RegExp('texture2D\\s*\\(\\s*'+key+'\\s*,').test(shader.fragmentShader),key+' sample missing')
  }
}

for(const variant of [0,1,2,4,5,6]){
  const rows=Object.entries(plantLibrary(variant))
  assert.equal(rows.length,12)
  for(const [name,mesh] of rows)verify(name,mesh)
}
const group=new Group()
plantCrops(group,false)
assert.equal(group.children.length,10)
const fruits=['tomato','plum','pepper','gold']
for(const plant of group.children){
  const name=plant.name.split(' · ')[1]
  verify(name,plant)
  if(fruits.includes(name)){
    assert.equal(plant.children.length,1,name+' missing detachable fruit')
    verify(name,plant.children[0],true)
  }
}
for(const name of [...fruits,'basil'])verify(name,produceMesh(name),name!=='basil')
// In Node there is no scan bundle. This exercises the orchard fallback.
verify('apple',produceMesh('apple'),true)
assert.deepEqual(mapped,new Set(Object.keys(files)))
console.log('24 verified photos on 72 field meshes, 10 greenhouse meshes, four detachable fruits, five picked crops and the apple fallback')
