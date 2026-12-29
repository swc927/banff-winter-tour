// Regenerate the runtime atlas with node tools/spruce.mjs from the repo root.
// No downloaded images. A local temporary browser rasterizes the same 3D trees.
import { build } from 'esbuild';
import {launchChrome} from './chrome.mjs';
import { writeFile } from 'node:fs/promises';

const source = `
import * as THREE from 'three';
import {seed, surface, texture, grow} from './src/spruce.js';
const τ=Math.PI*2;

function needles(c, random, offset, load) {
  c.save();
  c.translate(offset,0);
  c.lineCap = 'round';
  function stroke(x,y,X,Y,w,color) {
    c.strokeStyle=color;
    c.lineWidth=w;
    c.beginPath(); c.moveTo(x,y); c.lineTo(X,Y); c.stroke();
  }
  function powder(x,y,rx,ry,a) {
    c.fillStyle = '#c0d2e4';
    c.beginPath();
    c.ellipse(x,y+2,rx,ry,a,0,τ);
    c.fill();
    c.fillStyle = '#fcfdff';
    c.beginPath(); c.ellipse(x-1,y-1,rx*.94,ry*.74,a,0,τ); c.fill();
  }
  const greens = ['#182a28','#233a31','#263c36','#334e45','#3b594a','#51695a','#63816e'];
  const shade = () => greens[Math.floor((random()+random())*3.49)];
  // The leader and each lateral twig are tapered and progressively forked.
  stroke(300,660,300,130,15,'#513c31');
  stroke(300,315,300,33,10,'#293c36');
  for (let i=0; i<29; i++) {
    const t=i/28, sy=594-475*t+random()*20;
    const side=i%2?1:-1;
    const dx=side*(76+163*(1-t))*(.64+.36*random());
    const dy=-(72+random()*66)*(.92-t*.45);
    stroke(300,sy,300+dx,sy+dy,5,'#2f372e');
    const caps=[];
    for(let k=0;k<15;k++) {
      const s=k/15;
      const x=300+dx*s, y=sy+dy*s;
      const a=Math.atan2(dy,dx)+(k%2?1:-1)*(.45+.84*random());
      const l=(1-s*.4)*(1-t*.25)*(50+random()*52);
      const vx=Math.cos(a)*l, vy=Math.sin(a)*l;
      if(Math.abs(x+vx-300)>269 || y+vy<25) continue;
      stroke(x,y,x+vx,y+vy,5,shade());
      for(let j=0;j<18;j++) {
        const h=j/18, dir=a+(j%2?1:-1)*(.35+random()*.92);
        const q=7+random()*18;
        const u=x+vx*h,v=y+vy*h;
        stroke(u,v,u+Math.cos(dir)*q,v+Math.sin(dir)*q,1.8+random()*2.3,shade());
      }
      if(random()<load) {
        for(let j=0;j<6;j++) {
          const w=.06+random()*.78;
          caps.push([x+vx*w+random()*9,y+vy*w-6+random()*13,6+random()*15,5+random()*9,a]);
        }
      }
    }
    for(const cap of caps) powder(...cap);
  }
  for(let i=0;i<220;i++) {
    const x=300+random()*12-6,y=38+random()*510;
    const dir=random()>.5?1:-1;
    stroke(x,y,x+dir*(8+random()*26),y-6-random()*23,3,shade());
    if(random()<load*.8) powder(x+dir*random()*18,y,random()*12+2,random()*5+2,dir*.5);
  }
  c.restore();
}
function paintAtlas() {
  const c=surface(1536,1024), r=seed(22015);
  needles(c,r,0,.034);
  needles(c,r,600,.765);
  c.fillStyle='#f1f6fc';
  c.fillRect(0,704,1200,320);
  for(let i=0;i<6400;i++) {
    c.fillStyle=r()>.65?'#c3cfe129':'#ffffff99';
    c.fillRect(r()*1200,704+r()*315,1+r()*6,1+r()*4);
  }
  c.fillStyle='#56463d';
  c.fillRect(1210,0,326,1024);
  for(let i=0;i<4600;i++) {
    c.fillStyle=['#77635574','#241c1788','#99857477','#241c1788','#adac9e65'][Math.floor(r()*5)];
    c.fillRect(1215+r()*320,r()*1024,1+r()*13,2+r()**2*40);
  }
  return c.canvas;
}


const plate=paintAtlas();
const foliage=texture(plate);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.setSize(1536,768);
renderer.setClearColor(0,0);
const material=new THREE.MeshLambertMaterial({
  map:foliage,side:THREE.DoubleSide,vertexColors:true,alphaTest:.35
});
const scene=new THREE.Scene();
const camera=new THREE.OrthographicCamera(-1,1,.5,-.5,.1,3);
camera.position.set(0,.5,1);
const light=new THREE.DirectionalLight(0xfff6eb,1.43);
light.position.set(-.53,.89,.24);
scene.add(new THREE.HemisphereLight(0xe1f0ff,0xb5c8d5,2.62),light);
const output=surface(1536,2560);
output.drawImage(plate,0,0);
for(let row=0;row<2;row++) {
  const group=new THREE.Group();
  for(let i=0;i<4;i++) {
    const tree=new THREE.Mesh(grow(row*4+i),material);
    tree.position.set(-.75+i*.5,0,0);
    group.add(tree);
  }
  scene.add(group);
  renderer.render(scene,camera);
  output.drawImage(renderer.domElement,0,1024+row*768);
  scene.remove(group);
  for(let i=0;i<4;i++) {
    const data=output.getImageData(i*384,1024+row*768,384,768).data;
    let covered=0;
    for(let j=3;j<data.length;j+=4) if(data[j]>128) covered++;
    if(covered<12000||covered>165000) throw new Error('Invalid cutout '+(row*4+i)+' coverage '+covered);
  }
}
window.atlas=output.canvas.toDataURL('image/webp',.946);
`;

const built = await build({
  stdin:{contents:source,resolveDir:process.cwd()},bundle:true,write:false,
  plugins:[{name:'skip-previous-atlas',setup(builder) {
    builder.onResolve({filter:/spruce\.webp$/},()=>({path:'empty',namespace:'placeholder'}));
    builder.onLoad({filter:/.*/,namespace:'placeholder'},()=>({contents:'export default ""'}));
  }}]
});
const browser=await launchChrome();
try {
  const page=await browser.newPage();
  page.on('pageerror',error=>console.error(error));
  await page.addScriptTag({content:built.outputFiles[0].text});
  const uri=await page.evaluate(()=>window.atlas);
  if(!uri?.startsWith('data:image/webp;base64,')) throw new Error('No valid atlas');
  const bytes=Buffer.from(uri.split(',')[1],'base64');
  await writeFile('art/spruce.webp',bytes);
  console.log('Wrote art/spruce.webp',bytes.length,'bytes');
} finally {
  await browser.close();
}
