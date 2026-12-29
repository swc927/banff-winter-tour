// Read the actual standalone delivery and round-trip every packed geometry
// against a fresh build of the generators. Fail on a single different byte.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {unpack} from '../src/packed.js'
import {bakeStatic} from './bake.mjs'
import {gunzipSync} from 'node:zlib'
import {Group} from 'three'
import {bindSkins} from '../src/sculpt.js'
import {addLife} from '../src/life.js'

const html=readFileSync('dist/Banff.html','utf8')
const manifest=JSON.parse(html.split('window.__meshes=')[1].split('</script>')[0])
globalThis.window={__meshes:manifest}
// A failed background preload must leave the original bytes available for
// a foreground retry. Use an isolated copy of a real section for the check.
window.__meshes.retry=[manifest.parking[0],'!']
await assert.rejects(unpack('retry'))
assert(window.__meshes.retry)
window.__meshes.retry=manifest.parking
assert.equal((await unpack('retry')).length,manifest.parking[0].length)
assert(!window.__meshes.retry)
let total=0
for(const [key,[index,payload]] of Object.entries(bakeStatic())){
  const raw=gunzipSync(Buffer.from(payload,'base64'))
  const meshes=await unpack(key)
  assert.equal(meshes.length,index.length)
  for(const [id,[sphere,entries]] of index.entries()){
    const geo=meshes[id]
    if(sphere)assert.deepEqual([...geo.boundingSphere.center.toArray(),geo.boundingSphere.radius],sphere)
    for(const [label,type,offset,length,stride,normalized] of entries){
      const a=label==='@'?geo.index:geo.attributes[label]
      assert.equal(a.array.constructor.name,type)
      assert.equal(a.array.length,length)
      assert.equal(a.itemSize,stride)
      assert.equal(a.normalized,normalized)
      const bytes=Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength)
      assert(raw.subarray(offset,offset+bytes.length).equals(bytes),key+' geometry changed')
      total+=bytes.length
    }
  }
}
console.log('Exact geometry round trip in bytes',total)
const bodies=await unpack('animals'),split=bodies.length/2
for(const rail of [false,true]){
  const raw=new Group(),live=new Group()
  const a=addLife(raw,rail,{})
  const b=bindSkins(rail?bodies.slice(split):bodies.slice(0,split),()=>addLife(live,rail,{}))
  const nodes=root=>{const out=[];root.traverse(n=>out.push(n));return out}
  const original=nodes(raw),packed=nodes(live)
  assert.equal(original.length,packed.length)
  for(const t of [0,.7,2.92,7.6,9.1,11.64,21.1,24.36,32]){
    a(t,.22,1);b(t,.22,1)
    raw.updateMatrixWorld();live.updateMatrixWorld()
    for(let i=0;i<original.length;i++){
      const left=original[i],right=packed[i]
      assert(left.matrixWorld.equals(right.matrixWorld),'Changed pose on '+left.name)
      assert.deepEqual(left.morphTargetInfluences,right.morphTargetInfluences)
      if(t===0&&left.geometry)for(const key of Object.keys(left.geometry.attributes))
        assert.deepEqual(left.geometry.attributes[key].array,right.geometry.attributes[key].array)
    }
  }
  console.log(rail?'Valley':'Lakeside','rig matches direct generation at nine times')
}
