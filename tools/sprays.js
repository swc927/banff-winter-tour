// Offscreen material bake. The twig's colour and opacity are registered
// photographs from Pine Tree 01. See PHOTO_CREDITS.md for provenance.
import {surface,seed} from '../src/spruce.js'
import diffuse from '../art/woodland/pine_tree_01_twig_diff.webp'
import opacity from '../art/woodland/pine_tree_01_twig_alpha.webp'
import bark from '../art/woodland/pine_bark_diff.webp'

async function decode(src){
  const image=new Image()
  image.src=src
  await image.decode()
  return image
}
const {sin,cos,PI,min,max}=Math
function twig(colour,mask){
  // Isolate the long terminal shoot from the cone and trunk UV islands.
  const ctx=surface(206,425)
  ctx.drawImage(mask,-31,-35)
  const alpha=ctx.getImageData(0,0,206,425).data
  ctx.drawImage(colour,-31,-35)
  const pixels=ctx.getImageData(0,0,206,425)
  for(let i=0;i<alpha.length;i+=4){
    const x=i/4%206,y=Math.floor(i/824),p=pixels.data
    p[i+3]=y<416&&x<min(198,199-.423*(y-245))&&x>max(0,.44*(y-251))?alpha[i]:0
    // Cool the cast of the dry needles for the evergreen foliage.
    const luma=.27*p[i]+.59*p[i+1]+.14*p[i+2]
    p[i]=.68*p[i]
    p[i+1]=1.13*p[i+1]
    p[i+2]=.61*p[i+2]+.4*luma
  }
  ctx.putImageData(pixels,0,0)
  return ctx.canvas
}

function bough(tip,r){
  const c=surface(600,688)
  c.lineCap='round'
  function stem(x,y,X,Y,w){
    c.strokeStyle='#47392c'
    c.lineWidth=w
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(X,Y)
    c.stroke()
  }
  function stamp(x,y,a,size){
    c.save()
    c.translate(x,y)
    c.rotate(a)
    c.scale((r()<.5?-1:1)*size/425*(.74+r()*.55),size/425)
    c.drawImage(tip,-108,-414)
    c.restore()
  }
  // Alternate side shoots. Split each into tips along a curved axis, with
  // more open space close to the branch collar and at the terminal bud.
  for(let j=0;j<30;j++){
    const f=j/30,y=611-f*496+r()*16,x=300+7*sin(6*f)
    const side=j%2?1:-1
    const w=side*min(253,(123+117*(1-f))*(.52+.55*r())*(1-f**3))
    const rise=54+r()*77
    const n=4+Math.floor(Math.abs(w)*.025)
    let X=x,Y=y
    for(let k=1;k<=n;k++){
      const t=k/n,xx=x+w*t,yy=y-rise*(.68*t+.32*t*t)+9*sin(t*PI)
      stem(X,Y,xx,yy,4.3-2.8*t)
      const angle=Math.atan2(xx-X,Y-yy)
      const size=min(139,(77+54*r())*(1-.32*f))
      if(k>1||j>3){
        for(const s of [-1,1]){
          const a=angle+s*(.32+.69*r())
          const reach=min(size*(.59+.38*r()),(285-Math.abs(xx-300))/max(.01,Math.abs(sin(a))))
          stamp(xx,yy,a,reach)
        }
      }
      if(k===n)stamp(xx,yy,angle*.72,min(size,yy-22,284-Math.abs(xx-300)))
      X=xx;Y=yy
    }
  }
  for(let j=0;j<36;j++){
    const f=j/35,y=666-566*f,x=300+7*sin(f*6)
    stem(x,y,x+1.2*cos(f*6),y-18,12-9*f)
    if(j>3)stamp(x,y,(j%2?1:-1)*(.32+.54*r()),min(y-14,80+39*r()))
  }
  stamp(299,112,.035,99)
  return c
}

// Snow catches at forks first and bridges the gaps between dense shoots.
// The change in local depth shapes the lit ridge and shaded underside.
function blanket(branch,load,r){
  const w=600,h=688,c=surface(w,h)
  c.filter='blur(9px)'
  c.drawImage(branch.canvas,0,0)
  const mass=c.getImageData(0,0,w,h).data
  const pixels=branch.getImageData(0,0,w,h),p=pixels.data
  const heights=new Float32Array(w*h)
  const field=Float32Array.from({length:256*256},r)
  const value=(x,y)=>field[(x&255)+(y&255)*256]
  function noise(x,y,scale){
    const a=x/scale,b=y/scale,i=a|0,j=b|0
    let s=a-i,t=b-j
    s*=s*(3-2*s)
    t*=t*(3-2*t)
    return (1-t)*((1-s)*value(i,j)+s*value(i+1,j))+
      t*((1-s)*value(i,j+1)+s*value(i+1,j+1))-.5
  }
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x
    const drift=.47*noise(x,y,53)+.22*noise(x,y,21)+.11*noise(x,y,8)+.04*noise(x,y,4)
    heights[i]=max(0,mass[i*4+3]/255+drift+load-.99)
  }
  for(let i=w;i<w*(h-1);i++){
    const k=4*i,z=heights[i]
    if(mass[k+3]<23)continue
    const rim=min(1,max(0,(z-.028+r()*.059)*11))
    const ice=max(rim,(r()<.047+load*.08?.47:0)*p[k+3]/255)
    const slope=heights[i+1]-heights[i-1]+heights[i+w]-heights[i-w]
    const light=min(1.035,max(.56,.821+.26*z+1.14*slope+.12*(r()-.5)))
    p[k]+=(246*light-p[k])*ice
    p[k+1]+=(251*light-p[k+1])*ice
    p[k+2]+=(219*light+41-p[k+2])*ice
    p[k+3]=max(p[k+3],255*rim)
  }
  c.putImageData(pixels,0,0)
  return c.canvas
}

export async function paintAtlas(){
  const [colour,mask,wood]=await Promise.all([diffuse,opacity,bark].map(decode))
  const c=surface(1536,1024),r=seed(9388)
  const tip=twig(colour,mask)
  c.drawImage(blanket(bough(tip,r),.016,r),0,0)
  c.drawImage(blanket(bough(tip,r),.311,r),600,0)
  c.drawImage(wood,0,0,400,1024,1206,0,330,1024)
  c.drawImage(tip,959,704,153,316)
  // Material for the upper face of snow caught on the stoutest forks.
  c.fillStyle='#ecf3fb'
  c.fillRect(0,700,897,324)
  for(let i=0;i<18000;i++){
    c.fillStyle=r()>.68?'#baccdf34':'#ffffff7a'
    c.fillRect(r()*880,704+r()*315,1+r()*8,1+r()*4)
  }
  return c.canvas
}
