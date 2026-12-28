// A piece torn out of the ground, wherever it has got to. It wears the paint of the spot it came from; its broken sides
// show what lies beneath. As the iron guard's turned.gdshader, but the library of moves places it.
// Custom: its yaw at rest, seed with how bloody it is behind the point, heat below, how far it lies from where it was.
shader_type spatial;
#include "res://world/layers.gdshaderinc"
#include "res://hero/iron/shard.gdshaderinc"
uniform sampler2D fibre:filter_linear_mipmap,repeat_enable;
uniform sampler2D weights:filter_linear,repeat_disable;
uniform sampler2D realm:filter_linear,repeat_disable;
uniform float wide=256.;
uniform vec2 square;
uniform float span=0.;
uniform bool tundra=false;
uniform bool rainy=false;
const vec2 REALMS[5]={vec2(2.,9.),vec2(3.,9.),vec2(4.,9.),vec2(5.,10.),vec2(6.,10.)};
varying vec2 rest;
varying float deep;
varying float thick;
varying flat float heat;
varying flat float wet;
varying flat mat3 lean;
void vertex(){
 float yaw=INSTANCE_CUSTOM.x,seed=floor(INSTANCE_CUSTOM.y);
 wet=fract(INSTANCE_CUSTOM.y)/.9;
 heat=INSTANCE_CUSTOM.z;
 float away=floor(INSTANCE_CUSTOM.w/4096.);
 vec2 gone=(vec2(INSTANCE_CUSTOM.w-away*4096.,away)-2048.)/128.;
 float angle=atan(VERTEX.x,VERTEX.z);
 deep=-VERTEX.y;
 float ragged=dice(floor(angle*4.+seed),seed+floor(deep*7.));
 VERTEX.xz*=outline(angle,seed)*(1.-step(.05,deep)*(.05+.34*deep)*ragged);
 // Its underside is broken, not cut.
 VERTEX.y*=.55+.75*dice(floor(angle*2.6),seed+2.);
 thick=length(MODEL_MATRIX[1].xyz);
 rest=MODEL_MATRIX[3].xz+gone+yawed(VERTEX.xz*length(MODEL_MATRIX[0].xyz),yaw);
 mat3 turn=mat3(normalize(MODEL_MATRIX[0].xyz),normalize(MODEL_MATRIX[1].xyz),normalize(MODEL_MATRIX[2].xyz));
 lean=turn*mat3(vec3(cos(yaw),0.,sin(yaw)),vec3(0.,1.,0.),vec3(-sin(yaw),0.,cos(yaw)));
}
void fragment(){
 vec4 w=texture(weights,rest/wide+.5);
 w.b=texture(weights,(rest-square)/wide+.5).b;
 w.rg*=1.-w.b;
 Soil s=layered(rest,w,0.);
 if(span>0.){
  vec2 own=texture(realm,rest/span+.5).rg;
  if(own.r>.004){
   vec2 row=REALMS[clamp(int(own.g*255./40.+.5),0,4)];
   vec2 u=rest/row.y;
   s=mixed(s,fine(u,row.x,dFdx(u),dFdy(u)),clamp(own.r*2.-.5,0.,1.));
  }
 }
 vec3 top=s.a.rgb*s.a.rgb*(w.a*.36+.82);
 if(tundra)top=mix(top,vec3(.33,.4,.51)*(.78+.44*w.a),(1.-w.b*.6)*mix(1.,w.a,.35));
 float under=deep*thick;
 vec2 wall=vec2(rest.x+rest.y*.7,under*1.6+rest.y*.3);
 float grit=texture(fibre,wall*.41).r,coarse_grit=texture(fibre,wall*.13+.3).r;
 vec4 clay=textureLod(fine_alb,vec3(wall*.5,0.),1.);
 vec3 earth=clay.rgb*clay.rgb*(.4+.6*grit);
 vec4 flag=textureLod(coarse_alb,vec3(wall*.55,2.),3.);
 vec3 stone=flag.rgb*flag.rgb*(.45+.8*grit);
 // Stones reach a hand deep and roots of grass a finger, or a third of a greater piece. Rock lies under it all.
 float bed=smoothstep(.45,.62,deep+.3*(coarse_grit-.5))*smoothstep(.3,.7,thick);
 float skin_=max(.09,.3*thick);
 vec3 broken=mix(earth,stone,max(bed*.85,smoothstep(.3,.6,w.b)*(1.-smoothstep(skin_*.8,skin_*1.3,under+.09*(coarse_grit-.5)))));
 broken*=mix(1.,.66,smoothstep(.1,.9,deep));
 float side=smoothstep(.02,.07,deep);
 vec3 c=mix(top,broken,side);
 if(rainy)c*=.7;
 float coat=wet>.01?smoothstep(.5,.62,wet*.75+(coarse_grit-.5)*.9+.12*side):0.;
 c=mix(c,vec3(.085,.004,.006),coat*.88);
 vec3 face=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 face*=sign(dot(face,VIEW));
 vec3 lay=normalize((VIEW_MATRIX*vec4(lean*laid(s.n,vec3(0.,1.,0.)),0.)).xyz);
 vec3 rough=normalize(face+(vec3(grit,coarse_grit,texture(fibre,wall.yx*.37).r)-.5)*.75);
 NORMAL=normalize(mix(FRONT_FACING?lay:face,rough,side));
 ALBEDO=c;
 // Blood lies thick enough to drown the blades and the grain.
 NORMAL=normalize(mix(NORMAL,face,coat*.85));
 ROUGHNESS=mix(mix(max(.93,s.n.a*.45+.55),1.,side),.42,coat);
 SPECULAR=mix(.06,.45,coat);
 METALLIC=0.;
 // What was near the fire glows from below and in the cracks of its sides.
 EMISSION=mix(vec3(.9,.11,.012),vec3(2.1,.75,.12),grit*grit*heat)*heat*side*smoothstep(.15,1.,deep)*smoothstep(.42,.62,coarse_grit+.25*deep);
}
