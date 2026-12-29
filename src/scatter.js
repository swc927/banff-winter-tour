import {estates,distanceToBlock} from './acreage.js'
import {randomSource,trackX} from './elevation.js'
function canvas(w,h){
  if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h)
  const el=document.createElement('canvas');el.width=w;el.height=h
  return el
}
function lot(x,z,a,b,r,w,d){
  x-=a; z-=b
  return Math.abs(x*Math.cos(r)-z*Math.sin(r))<w&&Math.abs(x*Math.sin(r)+z*Math.cos(r))<d
}

// Reuse the crown silhouettes for low sun shadows beyond the moving shadow map.
// The stump lands at pixel (32,32) with a soft contact patch under the skirt.
function treeShadow(card){
  const cv=canvas(64,224)
  cv.width=64;cv.height=224
  const g=cv.getContext('2d')
  g.translate(0,224);g.scale(1,-1)
  g.drawImage(card.image,card.x,card.y,384,768,0,0,64,192)
  g.resetTransform()
  g.globalCompositeOperation='source-in'
  g.fillStyle='rgba(0,0,0,.72)'
  g.fillRect(0,0,64,224)
  g.globalCompositeOperation='source-over'
  const grad=g.createRadialGradient(32,32,1,32,32,31)
  grad.addColorStop(0,'rgba(0,0,0,.94)')
  grad.addColorStop(.46,'rgba(0,0,0,.66)')
  grad.addColorStop(1,'rgba(0,0,0,0)')
  g.fillStyle=grad;g.fillRect(0,0,64,64)
  return cv
}

export function scatterForest(shape,atlas,sun,rail){
  const nursery=randomSource(rail?29981:10141),{blocks}=estates[+rail]
  const cards=Array.from({length:8},(_,i)=>({image:atlas,x:(i%4)*384,y:1024+Math.floor(i/4)*768}))
  const rand=randomSource(rail?3021:91)
  const groups=cards.map(()=>[]), close=new Map()
  // Only tools/shade.mjs supplies the atlas. The live worker scatters
  // exactly the same trees without rasterising the static canopy again.
  const map=atlas?canvas(2048,2048):null
  const g=map?.getContext('2d')
  if(g){g.fillStyle='white';g.fillRect(0,0,2048,2048)}
  const cast=atlas?cards.map(treeShadow):null
  const angle=atlas?Math.atan2(sun.x,-sun.z):0, cs=Math.cos(angle),sn=Math.sin(angle)
  const projection=atlas?Math.min(3.7,Math.hypot(sun.x,sun.z)/Math.max(.2,sun.y)):0
  const {water,original:ground,plots}=shape
  const sheltered=[0,1,3,5,6,6,1,7], exposed=[2,3,4,7,0,2,4,3]
  function scatter(x,z,d,step){
    if(shape.cleared(x,z)||water(x,z)>.025)return
    const y=ground(x,z)
    if(y>530||Math.abs(ground(x+5,z+2)-y)>4.2)return
    let edge=1
    if(rail){
      const diff=x-trackX(z)
      if(diff<15&&diff>-(z< -198?12:39))return
      if(diff<28&&diff>0&&Math.abs(z)<140&&diff<19+6*Math.sin(z/31))return
      if(diff<0&&diff>-46&&Math.abs(z)<160&&rand()<.55)return
      if(diff>0&&diff<22)edge=.33+rand()*.58
    }else{
      if(lot(x,z,55,338,.73,39,17)||lot(x,z,-40,366,.5,31,18))return
      if(lot(x,z,45,366,.32,35,39)||lot(x,z,-35,389,.3,24,27))return
      if(z>350&&z<430&&x>-74&&x<87&&rand()<.86)return
      if(z>200&&z<275&&x>-25&&x<18&&rand()<.78)return
      if(Math.abs(z-365+x*.4)<6&&x<128&&x>-80)return
      if(y<.75&&d<760&&rand()<.91)return
      if(Math.hypot(x-20,z-309)<36&&rand()<.84)return
      if(Math.abs(x-43)<4&&z>243&&z<326)return
      if(y<2.2&&d<780)edge=.37+rand()*.65
    }
    // Drift bands vary over tens of metres. The canopy breaks up into
    // short regeneration patches, old stands and occasional open glades.
    const patch=Math.sin(x*.024+Math.sin(z*.063))*Math.cos(z*.022)+.39*Math.sin(.055*x+.076*z)
    const frost=.57+.33*Math.sin(z*.036+Math.cos(x*.044))+.21*Math.cos(.024*x+.014*z)
    if(rand()>.95+Math.min(0,patch*.56))return
    const variant=(rand()<frost?sheltered:exposed)[rand()*8|0]
    const juvenile=rand()<.105
    const height=(9+rand()*7.8+rand()*6.3+patch*3.36)*(juvenile?.31+rand()*.22:1)*edge*
      (1+.052*(step-4))
    const turn=rand()*Math.PI*2
    const width=.81+rand()*.34+(juvenile?.13:0)
    const bright=.68+rand()*.31+.105*frost+.06*patch
    // Move trees from the four working yards to the surrounding windbreak.
    // Keep the original random sequence and every individual tree.
    let surface=y
    if(x>13&&x<260&&z> -291&&z<345){
      for(const site of plots){
        const dx=x-site.x,dz=z-site.z
        if(Math.abs(dx)<21&&Math.abs(dz)<21){
          const a=Math.atan2(dz,dx),r=26+7*turn/6.284
          x=site.x+r*Math.cos(a)
          z=site.z+r*Math.sin(a)
        }
      }
      surface=shape.ground(x,z)
    }
    // Keep the survey's original random sequence. Replant displaced conifers
    // in the outer forest, using dry sites outside the rail and crop corridors.
    if(x>14&&x<710&&z> -545&&z<635){
      if(blocks.some(b=>distanceToBlock(x,z,b)<5.5)){
        for(let trial=0;;trial++){
          if(trial===80)throw new Error('No dry site for displaced tree')
          const angle=nursery()*Math.PI*2,r=800+580*nursery()
          x=Math.cos(angle)*r;z=Math.sin(angle)*r
          if(x<750&&x>0&&z<650&&z> -560)continue
          if(water(x,z)>.025||rail&&Math.abs(x-trackX(z))<55)continue
          if(shape.ground(x,z)<.5||shape.ground(x,z)>510)continue
          d=r
          break
        }
      }
      surface=shape.ground(x,z)
    }
    const base=surface-.23-.16*Math.max(0,step-4)
    groups[variant].push(x,base,z,height,bright,turn,width)
    if(d<1030){
      const key=(Math.floor(x/48)+32)*64+Math.floor(z/48)
      if(!close.has(key))close.set(key,[])
      close.get(key).push(variant+8*(groups[variant].length/7-1))
    }
    if(g&&Math.abs(x)<1040&&Math.abs(z)<1040){
      g.setTransform(cs,sn,-sn,cs,x+1024,z+1024)
      const breadth=height*.52*width,len=height*projection
      g.drawImage(cast[variant],-breadth*.5,-len/6,breadth,len*7/6)
    }
  }
  for(const [lo,hi,step] of [[0,680,4.55],[680,1040,6.25],[1040,1740,9.95]]){
    for(let i=-hi;i<hi;i+=step)for(let j=-hi;j<hi;j+=step){
      const x=i+rand()*step,z=j+rand()*step,d=Math.hypot(x,z)
      if(d<lo||d>=hi)continue
      scatter(x,z,d,step)
    }
  }
  const cells=new Uint32Array(4097)
  const near=[]
  for(let i=0;i<4096;i++){
    const set=close.get(i)
    if(set)near.push(...set)
    cells[i+1]=near.length
  }
  const forest={groups:groups.map(a=>new Float32Array(a)),cells,near:new Uint32Array(near)}
  if(map)forest.map=map.transferToImageBitmap?map.transferToImageBitmap():map
  return forest
}
