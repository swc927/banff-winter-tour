// Survey the working parcels against the same elevation pixels used by the player.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PNG} from 'pngjs'
import {crops,estates,distanceToBlock} from '../src/acreage.js'
import {district,field,groundReader,terrain,trackX} from '../src/elevation.js'
import {plantLibrary} from '../src/field-plants.js'
import {cropPlan} from '../src/tilth.js'
import {scatterForest} from '../src/scatter.js'

const names=new Set(crops.map(([name])=>name))
assert.equal(names.size,12)
const plants=plantLibrary()
for(const name of names)assert(plants[name]?.geometry.index.count>0,'Missing crop mesh for '+name)

for(const [name,count,net,trees] of [['lake',43,247933,132151],['rail',60,352632,139173]]){
  const rail=name==='rail',estate=estates[+rail],{plots,stops,blocks}=estate
  const grid=(suffix,pitch)=>field(PNG.sync.read(readFileSync('art/'+name+suffix+'.png')).data,pitch)
  const shape=district(rail,grid('',32),grid('-detail',2))
  const mesh=terrain(rail,shape),pos=mesh.attributes.position.array,indices=mesh.index.array
  const read=groundReader(rail,pos)
  const {data,width}=cropPlan(rail).planting.value.image
  const cell=(x,z)=>data[4*(width*(Math.floor(z)+512)+Math.floor(x))]
  assert.equal(plots.length,count)
  assert.deepEqual(new Set(plots.map(p=>p.type)),names)
  assert.deepEqual(stops.map(s=>s.type),crops.map(([type])=>type))
  for(const stop of stops)assert(plots.includes(stop))

  // Test the rendered triangles instead of comparing two calls to the
  // analytic height function. The irregular grid changes pitch near the edge.
  let triangles=0
  for(let i=0;i<indices.length;i+=3){
    const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2]
    const x=(pos[a]+pos[b]+pos[c])/3,z=(pos[a+2]+pos[b+2]+pos[c+2])/3
    if(!blocks.some(block=>distanceToBlock(x,z,block)<=0))continue
    const expected=(pos[a+1]+pos[b+1]+pos[c+1])/3
    assert(Math.abs(read(x,z)-expected)<.0001,'Wrong triangle height at '+[x,z])
    triangles++
  }
  assert(triangles>0)

  let area=0,rows=0
  for(const [i,p] of plots.entries()){
    const {a,b,c,d,x,z,span,length,turn,type,step,along}=p
    const label=name+' '+type+' at '+[x,z]
    assert(a<x&&x<b&&c<z&&z<d&&step>0&&along>0,label)
    assert.equal(crops[p.key][0],type,label+' wrong crop index')
    assert.equal(span,turn?d-c:b-a)
    assert.equal(length,turn?b-a:d-c)
    assert.equal(p.area,(span-4)*length,label+' must exclude the four metre aisle')
    area+=p.area
    assert(blocks.some(([l,r,t,u])=>a>=l&&b<=r&&c>=t&&d<=u),label+' outside graded land')
    for(const q of plots.slice(0,i))
      assert(a>=q.b||q.a>=b||c>=q.d||q.c>=d,label+' overlaps '+q.type)
    const bounds=[a,b,c,d]
    assert(distanceToBlock(shape.yard.x,shape.yard.z,bounds)>26,label+' crosses farmyard')
    for(const site of shape.plots)assert(distanceToBlock(site.x,site.z,bounds)>14,label+' crosses '+site.id)
    // The water mask is bilinear with a 2 m pitch. Include every sample
    // contributing to the plot, including the outside edge of a partial cell.
    for(let j=2*Math.floor(c/2);j<=2*Math.ceil(d/2);j+=2){
      if(rail)assert(a-trackX(j)>12,label+' crosses track bed')
      for(let k=2*Math.floor(a/2);k<=2*Math.ceil(b/2);k+=2)
        assert.equal(shape.water(k,j),0,label+' contains water')
    }
    // Sample both sides of each access aisle along the planting direction.
    const lo=turn?a-x:c-z,hi=turn?b-x:d-z
    const edges=turn?[c-z,d-z]:[a-x,b-x]
    assert.equal(cell(x,z),4,label+' aisle blocked')
    const before=rows
    for(const edge of edges){
      for(let i=0;2+(i+.5)*step<=Math.abs(edge)-.25;i++){
        const off=Math.sign(edge)*(2+(i+.5)*step)
        rows++
        let last
        for(let j=Math.ceil((lo+.29)/along);j<=Math.floor((hi-.29)/along);j++){
          const rx=x+(turn?j*along:off),rz=z+(turn?off:j*along)
          assert.equal(cell(rx,rz),10+p.key,label+' row differs from distant crop map')
          const h=read(rx,rz)
          assert(Number.isFinite(h),label+' invalid row height')
          if(last!==undefined)assert(Math.abs(h-last)<.4*along,label+' steep row or terrain seam')
          last=h
        }
      }
    }
    assert(rows>before,label+' missing planting rows')
  }
  // Count square metres attributed to crops in the actual terrain texture.
  let mapped=0
  for(let i=0;i<data.length;i+=4)if(data[i]>=10)mapped++
  assert.equal(mapped,area)
  assert.equal(area,net)
  assert.equal(estate.area,area)
  const forest=scatterForest(shape,null,null,rail)
  let total=0
  for(const group of forest.groups)for(let i=0;i<group.length;i+=7){
    const x=group[i],z=group[i+2]
    assert(!blocks.some(block=>distanceToBlock(x,z,block)<=0),'Tree in growing block at '+[x,z])
    total++
  }
  assert.equal(total,trees)
  console.log(name,plots.length,'plots,',area,'m² planted,',rows,'rows,',triangles,'triangles,',total,'trees checked')
}
