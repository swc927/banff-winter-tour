// Regenerate the runtime atlas with node tools/spruce.mjs from the repo root.
// The source texture maps are packaged locally. No network access needed.
import { build } from 'esbuild';
import {launchChrome} from './chrome.mjs';
import { writeFile } from 'node:fs/promises';

const source = `
import * as THREE from 'three';
import {surface, texture, grow} from './src/spruce.js';
import {paintAtlas} from './tools/sprays.js';
window.atlas=(async()=>{
const plate=await paintAtlas();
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
return output.canvas.toDataURL('image/webp',.938)
})();
`;

const built = await build({
  stdin:{contents:source,resolveDir:process.cwd()},bundle:true,write:false,loader:{'.webp':'dataurl'},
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
