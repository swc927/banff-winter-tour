// Farm views get depth-based contact shading. Retain the same pixel density and
// multisampling as the landscape. A single target serves both valleys.
import * as T from 'three'

export function portraitPass(renderer){
  const size=new T.Vector2()
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
  const target=new T.WebGLRenderTarget(1,1,{
    depthTexture:depth,colorSpace:T.SRGBColorSpace,
    samples:Math.min(4,renderer.capabilities.maxSamples)
  })
  const u={
    photo:{value:target.texture},rangeMap:{value:depth},pixel:{value:new T.Vector2()},
    logRange:{value:0},focus:{value:0},slope:{value:new T.Vector2()}
  }
  const material=new T.ShaderMaterial({
    uniforms:u,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 screen;
      void main(){
        screen=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D photo,rangeMap;
      uniform vec2 pixel,slope;
      uniform float logRange,focus;
      varying vec2 screen;
      float defocus(vec2 point){
        // Undo logarithmic perspective depth, then calculate the blur
        // diameter relative to distance. Preserve the whole muzzle or face.
        float z=exp2(texture2D(rangeMap,point).r*logRange)-1.;
        return smoothstep(.13,.98,abs(1.-focus/max(z,.05)));
      }
      vec3 viewPoint(vec2 q){
        float z=exp2(texture2D(rangeMap,q).r*logRange)-1.;
        return vec3((2.*q-1.)*slope*z,-z);
      }
      // Estimate the fraction of the sky hidden by nearby surfaces. Rebuild
      // the view-space normal and limit the reach to avoid silhouette halos.
      float contactShade(){
        vec3 p=viewPoint(screen);
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        if(-p.z>38.||-p.z<.09)return 1.;
        float reach=clamp(-p.z*.061,.084,.51);
        vec2 span=.5*reach/(-p.z*slope);
        float occluded=0.;
        vec2 d=vec2(.823,.568);
        for(int i=1;i<=16;i++){
          d=mat2(-.737369,.67549,-.67549,-.737369)*d;
          vec2 q=screen+span*(.035+float(i)*.059)*d;
          vec3 v=viewPoint(q)-p;
          float dist=length(v);
          float proj=dot(n,v)/max(dist,.001);
          occluded+=max(proj-.087,0.)*(1.-smoothstep(.09,1.37,dist/reach));
        }
        return 1.-min(.52,occluded*.139)*(1.-smoothstep(21.,38.,-p.z));
      }
      void main(){
        float shade=contactShade();
        float radius=focus>0.?defocus(screen):0.;
        vec3 c=texture2D(photo,screen).rgb;
        if(radius>.028){
          // Golden-angle aperture samples. Reject rays crossing sharp edges.
          vec2 span=pixel*radius;
          float weight=1.;
          vec2 p=vec2(.7071,-.7071);
          for(int i=1;i<=20;i++){
            vec2 q=screen+p*sqrt(float(i)/20.)*span;
            float w=smoothstep(.04,.81,defocus(q)/radius);
            c+=texture2D(photo,q).rgb*w;
            weight+=w;
            p=mat2(-.737369,.67549,-.67549,-.737369)*p;
          }
          c/=weight;
        }
        c*=mix(shade,1.,radius*.85);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  quad.frustumCulled=false
  const flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
  return (scene,camera,aim)=>{
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x,size.y)
    const blur=Math.min(size.x,size.y)*.0055
    u.pixel.value.set(blur/size.x,blur/size.y)
    u.slope.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
    u.focus.value=aim?camera.position.distanceTo(aim):0
    u.logRange.value=Math.log2(camera.far+1)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(quad,flat)
  }
}
