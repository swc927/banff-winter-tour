import * as T from 'three'
// Gusts travel across the stand. Both detail levels use the same phase at
// a tree's planted base. Quadratic bending keeps the root stationary.
const bendGLSL=`
  uniform float time, wind, drift;
  vec2 crownBend(vec2 base, float y, float height){
    float phase=dot(base,vec2(.154,-.034))-.154*drift;
    float gust=sin(phase+.44*sin(.082*base.y))+.43*sin(1.7*phase+time*.45);
    float flex=sin(time*(1.9-.032*height)+dot(base,vec2(1.17,.6))-.7*y);
    float sweep=.0135+.0072*gust+.007*flex;
    float crosswind=.004*sin(phase+1.6*time+height);
    return height*wind*y*y*vec2(sweep,crosswind-.22*sweep);
  }`

// Complementary, screen-space coverage at the transition. Both the
// portrait and the mesh use the same centre in the reflected camera.
const dissolve=`
  varying float meshWeight;
  float stipple(){
    return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  }
`
function sway(material,uniforms,cameraCentre,radius){
  material.onBeforeCompile=s=>{
    for(const k of ['time','wind','drift'])s.uniforms[k]=uniforms[k]
    s.uniforms.cameraCentre=cameraCentre
    // Three caches this program across worlds. Keep the valley-specific
    // fade distance in the material, so either valley can compile first.
    s.uniforms.crownRadius={value:radius}
    s.vertexShader='varying float meshWeight; uniform vec3 cameraCentre; uniform float crownRadius;\n'+bendGLSL+'\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 root=instanceMatrix[3].xyz;
      float height=length(instanceMatrix[1].xyz);
      float distanceToCrown=distance(root+vec3(0.,.56*height,0.),cameraCentre);
      meshWeight=1.-smoothstep(crownRadius-8.,crownRadius,distanceToCrown);
      vec2 movement=crownBend(root.xz,max(0.,position.y),height);
      // Additional load-dependent movement near the ends of boughs.
      float freeEnd=smoothstep(.013,.145,length(position.xz));
      float response=sin(time*3.65+dot(root.xz,vec2(.71,.36))+position.y*14.
        +dot(position.xz,vec2(13.,17.)));
      float flex=freeEnd*height*wind*.0046*response;
      vec3 delta=vec3(movement.x+.43*flex,flex,movement.y-.25*flex);
      vec3 ex=instanceMatrix[0].xyz,ey=instanceMatrix[1].xyz,ez=instanceMatrix[2].xyz;
      transformed+=vec3(dot(ex,delta)/dot(ex,ex),dot(ey,delta)/dot(ey,ey),dot(ez,delta)/dot(ez,ez));
    `)
    // Let the depth pass keep a continuous canopy over the baked shadow.
    if(!material.isMeshDepthMaterial){
      s.fragmentShader=dissolve+s.fragmentShader.replace('#include <alphatest_fragment>',`
        #include <alphatest_fragment>
        if(meshWeight<1.&&stipple()>=meshWeight)discard;
      `)
    }
  }
  return material
}

export function plant(scene,shape,spruce,uniforms,rail) {
  const {shade,groups,cells,near}=shape.forest
  const radius=rail?34:32
  const cameraCentre={value:new T.Vector3(1e5,1e5,1e5)}
  const common={map:spruce.foliage,alphaTest:.35,side:T.DoubleSide}
  const solid=sway(new T.MeshLambertMaterial({...common,vertexColors:true}),uniforms,cameraCentre,radius)
  const depth=sway(new T.MeshDepthMaterial({...common,depthPacking:T.RGBADepthPacking}),uniforms,cameraCentre,radius)
  const detailed=[]
  const counts=groups.map(()=>0)
  const plate=new T.PlaneGeometry(.5,1,1,2).translate(0,.5,0)
  groups.forEach((rows,k)=>{
    const mesh=new T.InstancedMesh(spruce.near[k],solid,128)
    mesh.setColorAt(0,new T.Color(1,1,1))
    mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true
    mesh.customDepthMaterial=depth
    detailed.push(mesh);scene.add(mesh)
    const geo=new T.InstancedBufferGeometry()
    geo.setAttribute('position',plate.attributes.position)
    geo.setAttribute('uv',plate.attributes.uv)
    geo.setIndex(plate.index)
    const array=new T.InstancedInterleavedBuffer(rows,7,1)
    geo.setAttribute('instance',new T.InterleavedBufferAttribute(array,4,0))
    geo.setAttribute('variation',new T.InterleavedBufferAttribute(array,3,4))
    geo.instanceCount=rows.length/7
    const mat=new T.ShaderMaterial({
      uniforms:{...uniforms,spruceMap:{value:spruce.cards[k]},cameraCentre},
      vertexShader:`
        #include <common>
        #include <logdepthbuf_pars_vertex>
        ${bendGLSL}
        varying float meshWeight;
        attribute vec4 instance; attribute vec3 variation;
        varying vec4 vInfo; varying vec2 t;
        varying vec2 solar;
        uniform vec3 cameraCentre, sun;
        void main(){
          vec3 p=instance.xyz;
          vec3 cd=p-cameraPosition;
          float d=max(.01,length(cd));
          float r=distance(vec3(p.x,p.y+instance.w*.56,p.z),cameraCentre);
          meshWeight=1.-smoothstep(${radius-8}.0,${radius}.0,r);
          if(r<${radius-8}.0){gl_Position=vec4(2.,2.,2.,1.);return;}
          float w=instance.w;
          vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
          // The ice camera is inverted. Keep the crown front-facing and
          // the sunward side consistent through the reflected view.
          if(viewMatrix[1][1]<0.)right=-right;
          // Break up repeated outlines in dense stands. A small lean and
          // offset at the shoulder disappear below the live crown.
          float lean=.032*sin(variation.y*3.72);
          float shoulder=.10*cos(variation.y*7.3)*(1.-abs(position.y*2.-1.));
          p+=right*w*(position.x*variation.z*(1.+shoulder)+lean*position.y);
          p.xz+=crownBend(instance.xz,position.y,w);
          p.y+=position.y*w;
          vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
          p.xz+=up.xz*w*position.y*.30*smoothstep(.42,.96,abs(cd.y/d));
          vInfo=vec4(variation.x,d,position.y,position.x*4.);
          solar=vec2(dot(right,sun),dot(-cd/d,sun));
          t=vec2(variation.y>3.14?uv.x:1.-uv.x,uv.y);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader:`
        #include <common>
        #include <logdepthbuf_pars_fragment>
        ${dissolve}
        uniform sampler2D spruceMap;
        uniform float dusk;
        varying vec4 vInfo; varying vec2 t, solar;
        void main(){
          vec4 tex=texture2D(spruceMap,t);
          if(meshWeight>0.&&stipple()<meshWeight)discard;
          if(tex.a<.30-.19*smoothstep(120.,960.,vInfo.y))discard;
          #include <logdepthbuf_fragment>
          vec3 c=sqrt(max(tex.rgb,vec3(.0)));
          float cap=smoothstep(.20,.77,c.g);
          float crown=smoothstep(.11,.99,vInfo.z);
          float side=clamp(vInfo.w/(.81-.53*vInfo.z),-1.,1.);
          float exposure=solar.x*side+solar.y*(1.-side*side)*.66;
          float direct=smoothstep(-.25,.72,exposure+.69*crown-.22);
          // Diffuse blue in the lower canopy, warm rim on upturned snow.
          vec3 cold=mix(vec3(.66,.78,.91),vec3(.47,.54,.76),dusk);
          vec3 warm=mix(vec3(1.19,1.13,1.02),vec3(1.25,.88,.63),dusk);
          float skylight=.58+.45*crown;
          c*=mix(cold,warm,direct)*vInfo.x*skylight;
          c+=vec3(.019,.029,.041);
          c+=cap*vec3(.12,.092,.066)*direct*(.26+.74*crown);
          vec3 haze=mix(vec3(.57,.68,.79),vec3(.63,.57,.69),dusk);
          c=mix(c,haze,1.-exp(-vInfo.y*.000221));
          gl_FragColor=vec4(c,1.);
        }`
    })
    const cards=new T.Mesh(geo,mat)
    cards.frustumCulled=false
    cards.renderOrder=1
    scene.add(cards)
  })
  const dummy=new T.Object3D(),color=new T.Color()
  function update(pos){
    if(pos.distanceToSquared(cameraCentre.value)<.09)return
    cameraCentre.value.copy(pos)
    counts.fill(0)
    const cx=Math.floor(pos.x/48),cz=Math.floor(pos.z/48)
    for(let i=cx-1;i<=cx+1;i++)for(let j=cz-1;j<=cz+1;j++)
    for(let c=(i+32)*64+j,n=cells[c];n<cells[c+1];n++){
      const code=near[n],k=code%8,o=(code>>>3)*7,row=groups[k]
      const x=row[o],y=row[o+1],z=row[o+2],h=row[o+3]
      const dx=x-pos.x,dz=z-pos.z,dy=y+.56*h-pos.y
      if(dx*dx+dz*dz+dy*dy>=radius*radius)continue
      const mesh=detailed[k], index=counts[k]++
      dummy.position.set(x,y,z)
      dummy.rotation.y=row[o+5]
      dummy.scale.set(h*row[o+6],h,h*row[o+6])
      dummy.updateMatrix()
      mesh.setMatrixAt(index,dummy.matrix)
      mesh.setColorAt(index,color.setScalar(row[o+4]))
    }
    detailed.forEach((m,k)=>{m.count=counts[k];m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true})
  }
  return {shade,update,total:groups.reduce((a,b)=>a+b.length/7,0)}
}
