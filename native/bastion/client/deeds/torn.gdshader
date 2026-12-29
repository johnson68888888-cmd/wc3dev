// A slab or block of the ground, broken out along five to eight straight fractures, never twice the same. It wears the
// very spot it was torn from; its sides show turf, soil and rock in beds, each set back a little from the last.
// Custom: heat below, where it lay (x, z), seed.
shader_type spatial;
render_mode cull_disabled;
#include "res://deeds/torn.gdshaderinc"
#include "res://deeds/embers.gdshaderinc"
// The paving looks along +z and not along +y.
uniform bool faces=false;
// Metres of its own thickness to one of its width, how far it narrows downwards, and its breadth.
uniform float thick=.32;
uniform float narrow=.2;
uniform vec2 broad=vec2(1.);
varying vec3 own;
varying vec3 bulk;
varying vec2 rest;
varying float deep;
varying flat vec4 fx;
varying flat mat3 lean;
vec2 cut(float angle,float seed){
 float n=5.+floor(3.*chance(seed,.7));
 float r=1.12,which=0.;
 for(float k=0.;k<n;k++){
  float c=cos(angle-6.28318*(k+.7*chance(seed,k+2.3))/n);
  float d=c>.05?(.5+.42*chance(seed+3.1,k))/c:9.;
  if(d<r){r=d;which=k;}
 }
 return vec2(r,which);
}
void vertex(){
 fx=INSTANCE_CUSTOM;
 float seed=fx.w,angle=atan(VERTEX.x,VERTEX.z),share=length(VERTEX.xz);
 deep=UV.x;
 vec2 edge=cut(angle,seed);
 float bed=UV.y;
 // Each bed of each fracture breaks at its own depth into the piece.
 float back=bed*(.035+.13*chance(edge.y+bed*3.7,seed+1.))-.07*chance(bed,seed)*step(.5,bed);
 float ragged=.09*(chance(floor(angle*5.+seed),seed+bed*7.)-.4)*step(.5,bed);
 vec2 flat_=vec2(sin(angle),cos(angle))*share*edge.x*(1.-back*.62-ragged)*mix(1.,1.-narrow,deep*deep);
 float under=deep*thick*(.72+.5*chance(edge.y,seed+9.));
 // The underside is a break too: it hangs in lumps, lowest in the middle.
 if(bed>6.)under+=thick*(.42*(1.-share)*(.5+narrow)+.34*(chance(floor(angle*2.5),seed+floor(share*5.))-.5));
 // And the top is never quite level.
 if(bed<.5)under-=.012*sin(angle*2.+seed)*share;
 own=vec3(flat_.x*.52*broad.x,-under,flat_.y*.52*broad.y);
 vec3 size=vec3(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz),length(MODEL_MATRIX[2].xyz));
 mat3 turn=mat3(MODEL_MATRIX[0].xyz/size.x,MODEL_MATRIX[1].xyz/size.y,MODEL_MATRIX[2].xyz/size.z);
 float at=6.28318*chance(seed,4.4),c=cos(at),s=sin(at);
 bulk=own*(faces?size.xzy:size);
 rest=fx.yz+vec2(bulk.x*c+bulk.z*s,bulk.z*c-bulk.x*s);
 VERTEX=own;
 if(faces){
  VERTEX=vec3(own.x,-own.z,own.y+thick*.5);
  turn=mat3(turn[0],turn[2],-turn[1]);
 }
 lean=turn*mat3(vec3(c,0.,s),vec3(0.,1.,0.),vec3(-s,0.,c));
}
void fragment(){
 vec4 w=land_at(rest);
 Soil s=turf(rest,w,reach);
 vec3 face=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 face*=sign(dot(face,VIEW));
 // The same face in the piece's own metres: grain and bedding go by it.
 vec3 side_n=normalize(cross(dFdy(bulk),dFdx(bulk)));
 vec3 p=bulk+fx.w*1.37;
 float coarse_=grain(p*.21,side_n),fine_=grain(p*.83,side_n),dust=grain(p*2.9,side_n);
 float under=-bulk.y;
 float paved=smoothstep(.3,.6,w.b),green=w.r*(1.-w.b);
 vec3 clay=textureLod(fine_alb,vec3(p.xz*.4+p.y*.6,0.),1.).rgb;
 vec3 earth=clay*clay*vec3(.86,.78,.7)*(.35+.75*fine_);
 vec3 wall=bedrock(p.yxz,side_n.yxz);
 float l=dot(wall,vec3(.33));
 // Beds run level through the piece, lighter and darker.
 float beds=texture(fibre,vec2(under*.9+(coarse_-.5)*.35,fx.w*.13)).r;
 vec3 rock=mix(vec3(l),wall,.7)*vec3(1.5,1.4,1.28)*(.62+.7*beds)*(.7+.6*dust);
 rock=mix(rock,earth,.35*smoothstep(.45,.7,coarse_));
 // Soil a forearm deep, uneven, with stones in it.
 float soil=1.-smoothstep(.16,.34,under+.5*(coarse_-.5)+.12*(fine_-.5));
 vec3 c=mix(rock,mix(earth,rock,.75*smoothstep(.56,.62,fine_)),soil);
 // Paving stones reach a hand deep, roots and blades a finger over the edge.
 c=mix(c,s.a.rgb*(.5+.6*dust),paved*(1.-smoothstep(.1,.15,under+.06*(fine_-.5))));
 c=mix(c,c*vec3(.42,.36,.3),green*(1.-smoothstep(.08,.2,under+.2*(fine_-.5))));
 float over=(1.-smoothstep(.0,.075,under-.16*max(0.,dust-.42)))*green;
 float side=smoothstep(.008,.02,deep)*(1.-over);
 c=mix(s.a.rgb,c,side);
 if(rainy)c*=.7;
 vec3 lay=normalize((VIEW_MATRIX*vec4(lean*laid(s.n,vec3(0.,1.,0.)),0.)).xyz);
 float h=l*.55+fine_*.09+dust*.05+beds*.05;
 vec3 px=dFdx(VERTEX),py=dFdy(VERTEX);
 vec3 r1=cross(py,face),r2=cross(face,px);
 float area=dot(px,r1);
 vec3 bent=normalize(abs(area)*face-sign(area)*(dFdx(h)*r1+dFdy(h)*r2)*.5);
 NORMAL=normalize(mix(lay,bent,side));
 ALBEDO=c;
 ROUGHNESS=mix(max(.9,s.n.a*.45+.55),.93,side);
 SPECULAR=.14;
 // Heat sits in the deepest seams and on the underside.
 float hot=min(fx.x,1.);
 float seam=1.-smoothstep(.0,.012+.02*hot,abs(coarse_-.5+.12*(fine_-.5)));
 float k=hot*side*smoothstep(.05,.6,deep)*(seam*.8+.42*smoothstep(.55,.75,fine_*.6+coarse_*.4)*smoothstep(.5,1.,deep));
 EMISSION=blaze(k)*smoothstep(.02,.3,k);
}
