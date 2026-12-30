// The portrait contains separate skin, hair and clothing geometry. Retain
// the socket and jaw landmarks while adjusting proportions and pigment for
// each person. Geometry is shared per identity. Expressions never are.
import {Color,Vector2} from 'three'
import {Skin,sides,sin,cos} from './sculpt.js'
import {textile} from './portrait.js'

const palettes=[
  [0xb45d3e,0xde8d55,0x3e271d,0xffd6b8],
  [0x52463a,0x815641,0x67392a,0xfff9ef],
  [0x5a3142,0x8b4050,0x753d29,0xffeece],
  [0x2d434c,0x436079,0x412b21,0xffceac],
  [0x436657,0x7f993b,0x463322,0xffead2],
  [0x8f2f28,0xc44a21,0x563e27,0xffe5c5],
  [0x9c522a,0xc35827,0x543c31,0xffecda]
]
const styled=new WeakSet()
function style(trim,id){
  if(styled.has(trim.geometry))return
  styled.add(trim.geometry)
  const {color}=trim.geometry.attributes
  const [wool,band,hair,skin]=palettes[id].map(c=>new Color(c))
  const tone=new Color()
  for(let k=0;k<color.count;k++){
    const rgb=tone.fromBufferAttribute(color,k).getHex()
    if(rgb===0x554331||rgb===0xc66027)tone.copy(wool)
    else if(rgb===0x6b5843||rgb===0xda7736)tone.copy(band)
    else if(rgb===0x573323||rgb===0x463327)tone.copy(hair)
    else if(rgb===0xc48665||rgb===0xd99372||rgb===0xa45646)tone.multiply(skin)
    else continue
    color.setXYZ(k,tone.r,tone.g,tone.b)
  }
}

function hairline(head,id){
  const tufts=new Skin()
  const hair=palettes[id][2]
  const long=id===0||id===2
  for(const s of sides){
    const len=long?.134:.044
    for(let j=0;j<15;j++){
      const u=j/15,x=.042-.019*u,z=.064+.008*u
      const y=.148+.006*cos(j*2.876)
      const bend=[x-.013+.002*sin(j),y-len*.33,s*(z+.005)]
      const tip=[x-.034+.011*cos(j*.83),y-len*(.7+.42*sin(j*.59)),s*(z+.014)]
      tufts.rod([x,.157,s*z],bend,.0019,hair,.0011,4)
      tufts.rod(bend,tip,.0011,j%5?hair:0x855537,.00012,4)
    }
    if(long){
      for(let j=0;j<11;j++){
        const x=-.038-j*.005,z=(.078-.003*j)*s
        const middle=[x-.003,.065,z+.006*s]
        tufts.rod([x,.12,z],middle,.009,hair,.009,5)
        tufts.rod(middle,[x-.017,-.022+.012*cos(j),z+.014*s],.009,hair,.001,5)
      }
      tufts.ell(-.001,.077,.077*s,.004,.006,.004,0xe4ba75,0,0,8)
    }
  }
  tufts.build(head).material=textile
}

export function individual(head,expression,id){
  const face=head.children[0]
  const trim=head.children.find(m=>m.material===textile)
  if(id!==6)style(trim,id)
  hairline(head,id)
  const skin=face.material
  skin.color.setHex(palettes[id][3])
  const mood={value:new Vector2()}
  const original=skin.onBeforeCompile
  // Move the cheeks and mouth corners on a greeting. Use the undeformed
  // portrait coordinates so lips, pores and freckles follow the surface.
  skin.onBeforeCompile=shader=>{
    original(shader)
    shader.uniforms.mood=mood
    shader.vertexShader='uniform vec2 mood;\n'+shader.vertexShader.replace('#include <project_vertex>',[
      'vec2 mouthDistance=(vec2(abs(faceLocal.z),faceLocal.y)-vec2(24.,64.))/vec2(15.,16.);',
      'float corners=exp(-dot(mouthDistance,mouthDistance))*smoothstep(36.,78.,faceLocal.x);',
      'transformed.y+=.0048*mood.x*corners;',
      'transformed.z+=.0022*mood.x*sign(faceLocal.z)*corners;',
      '#include <project_vertex>'
    ].join('\n'))
    shader.fragmentShader='uniform vec2 mood;\n'+shader.fragmentShader
      .replace('float lip=1.-','mouth+=.44*mood.y;\nfloat lip=1.-')
      .replace('expression.w*.73','expression.w*.73+1.41*mood.y')
      .replace('outgoingLight=lit;',[
        'float sideLight=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);',
        'lit+=vec3(.119,.07,.042)*pow(sideLight,2.3);',
        'lit+=vec3(.049,.028,.017)*flush*(.52+mood.x);',
        'lit+=vec3(.21,.24,.26)*white*spot((irisCoord-vec2(-s*1.8,-1.4))/.94);',
        'outgoingLight=lit;'
      ].join('\n'))
  }
  return function(t,wind,glance,lower,smile=0,speech=0){
    expression(t,wind,glance,lower)
    mood.value.set(smile,speech)
  }
}
