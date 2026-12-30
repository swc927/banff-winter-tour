// A parcel stays put when the household changes its crop. Use signed row
// and slot numbers in the local (across, along) frame, even on turned land.
import {seeds} from './homestead.js'
import {Plant} from './crops.js'
import * as T from 'three'
import {grid,isMarked} from './picking.js'

function growth(key,age){
  return {key,age,scale:age===0?1:.18+.82*age,shoot:age?0:key===5||key===10?2:1}
}
export function plantAt(bed,slot){
  if(!isMarked(bed.picked,slot))return bed
  return isMarked(bed.infill,slot)?bed.young:null
}

// One optional texture, allocated on the first individual harvest. Each
// 2 KiB strip holds a three-byte header and two bitsets: cleared and resown.
function maskData(uniform,height){
  if(!uniform.value){
    const texture=new T.DataTexture(new Uint8Array(2048*height),2048,height,T.RedFormat)
    uniform.value=texture
  }
  return uniform.value.image.data
}
const unpack=bits=>bits?Uint8Array.from(atob(bits),c=>c.charCodeAt(0)):null

export function cultivation(estate,texture,mask={}){
  const cells=texture.image.data,beds=[]
  function sync(game){
    const v=+estate.rail,fields=game?.fields?.[v],picks=game?.picks?.[v],infill=game?.infill?.[v]
    let form=false,paint=false
    for(const plot of estate.plots)for(let q=0;q<4;q++){
      const id=plot.index*4+q,bed=fields?.[id]
      // A missing record is a ripe legacy field. Explicit null is bare earth.
      const key=bed===undefined?plot.key:bed===null?-1:bed.crop
      const age=bed?bed.growth/seeds[key].days:key<0?0:1
      const wet=bed?.watered?255:0,i=id*4
      const prev=beds[id],bits=picks?.[id],fill=infill?.[id],young=fill?fill.growth/seeds[key].days:0
      if(prev?.key!==key||prev.age!==age||prev.bits!==bits||prev.fill!==fill?.bits||
         prev.young?.age!==(fill?young:undefined)||prev.damp!==fill?.watered){
        // Store just one texel per quarter. The original planting map retains
        // every lane and the exact metre coordinates of every terrain cell.
        cells[i]=key+1
        cells[i+1]=Math.round(age*255)
        const def=beds[id]={...growth(key,age),...grid(plot,q,key),bits,fill:fill?.bits,damp:fill?.watered}
        if(bits||prev?.bits){
          const data=maskData(mask,estate.plots.length*4),start=id*2048
          data.fill(0,start,start+2048)
          if(bits){
            def.picked=unpack(bits)
            data[start]=def.span
            data.set(def.picked,start+3)
            if(fill){
              def.infill=unpack(fill.bits)
              def.young=growth(key,young)
              data[start+1]=Math.round(255*young)
              data[start+2]=fill.watered?255:0
              data.set(def.infill,start+1024)
            }
          }
          mask.value.needsUpdate=true
        }
        form=true
      }
      if(cells[i+2]!==wet){
        cells[i+2]=wet
        paint=true
      }
    }
    // If neighbouring crops differ, move the seam row 12 cm inside its
    // own quarter. The random 8 cm sway in the root can never cross over.
    if(form)for(const [id,bed] of beds.entries()){
      const other=beds[id^2]
      bed.split=bed.key!==other.key||bed.age!==other.age
      // Alpha's high bit denotes the split. Nudge either endpoint by one
      // unit for a partial bed, including the seam cell from its neighbour.
      const partial=bed.bits||other.bits?1:0
      cells[id*4+3]=bed.split?255-partial:partial
    }
    if(form||paint)texture.needsUpdate=true
    return form
  }
  sync()
  return {beds,sync}
}

// Wide cotyledons unfold on a short stem. Leeks and wheat emerge instead
// as narrow blades. Build the two shapes only after the first seeds go in.
export function shoots(blades,near){
  const p=new Plant(7465)
  const rows=near?9:2,cols=near?5:1
  if(blades){
    for(let i=0;i<5;i++){
      const angle=i*2.4
      p.leaf([.012*Math.cos(angle),-.012,.012*Math.sin(angle)],angle,
        .034+i*.012,.207-i*.024,.013,0x80ac44,.043,.38,.06,rows,cols,3)
    }
  }else{
    p.stick([0,-.022,0],[0,.087,0],.007,0x79a838,.005,near?6:3)
    for(const a of [0,Math.PI]){
      p.leaf([0,.068,0],a,.102,.05,.048,0x79ab4e,.022,.18,.08,rows,cols)
      p.leaf([0,.087,0],a+Math.PI/2,.064,.082,.027,0x93bd52,.02,.2,.09,rows,cols)
    }
  }
  return p.geometry()
}
