// Wet dressed rock with a rough planar reflection. Only the showcase camera sees this floor.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D mineral:source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D relief:filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D reflected:filter_linear,repeat_disable;
uniform bool slate=false;
uniform bool court=false;
uniform bool runner=false;
uniform bool seabed=false;
uniform float wetness=1.;
uniform float lightness=1.;
varying vec2 p;
void vertex(){
 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
}
void stone(float patch,float grit,float pool,inout vec3 base,inout vec3 light){
 vec2 block=mat2(vec2(.81,.59),vec2(-.59,.81))*p/vec2(1.63,1.04);
 block+=.043*(surf(p*3.47)-.5)+.012*(cloud(17.*p)-.5);
 block.x+=floor(block.y)*.463;
 vec2 joint=.5-abs(fract(block)-.5);
 float crack=min(joint.x*1.59,joint.y);
 float variation=random2(floor(block));
 float grain=surf(p*6.17);
 float edge=smoothstep(.002,.019,crack+grit*.017);
 float cut=(1.-smoothstep(.012,.031,crack))*edge;
 float layer=cloud(p*1.43+.47*patch);
 float patina=(court?.096:.187)*(variation-.5)+.29*layer+.31*grain+.15*patch+.13;
 float dust=pow(unit(1.34*patina-.14),2.61)+.12*grit;
 float sheen=.19+.81*edge+.38*cut;
 vec3 split=vec3(.064,.076,.086)*(.34+dust*1.97)*sheen;
 light+=split*.37*lightness;
 base=base*.18+split*(1.-pool*.73);
 if(!court){
  base*=vec3(.64,.534,.74)*(.612+.36*patch);
  light*=.797+.141*layer;
 }
 if(court){
  vec2 gap=(p-vec2(.37,1.23))/vec2(6.16,4.73);
  float spot=1.-smoothstep(.49,1.387,length(gap)+.21*(layer-.51));
  float shadow=(.208+.619*spot*spot)*(.916+.256*patch);
  base*=shadow*vec3(1.231,1.076,.937);
  light*=shadow*vec3(1.267,1.063,.927);
 }
}
void fragment(){
 vec2 st=(p+p.yx*vec2(.33,-.33))/3.84;
 float mottling=cloud(p*.617);
 float vein=cloud(p.yx*vec2(1.71,.94)+vec2(.64,.31)*mottling);
 float patch=surf(p*.38+vec2(vein,-vein)*.316);
 st+=vec2(mottling,vein)*.109;
 vec3 rock=texture(mineral,st).rgb;
 vec3 small=texture(mineral,p.yx*.43).rgb;
 float grit=dot(mix(rock,small,.183+.51*mottling),vec3(.28,.56,.16));
 float streak=exp(-abs(vein+.127*patch-.571+.17*grit)*77.);
 float skeleton=streak*streak*(.68+.32*patch);
 float hollow=unit(1.471*patch-.274+.37*grit-.214*vein);
 vec2 uneven=texture(relief,st).rg-.5;
 vec2 fine=texture(relief,p.yx*.43).gr-.5;
 float pool=smoothstep(.093,.583,hollow)*wetness;
 vec2 slope=uneven*(.47+.34*mottling)+fine*.37;
 if(slate)slope*=court?.32:.541;
 if(runner)slope*=.19;
 vec2 blur=slope*.018*(1.05-pool*.723);
 float r=1.-unit(dot(NORMAL,VIEW));
 vec2 at=vec2(SCREEN_UV.x,1.-SCREEN_UV.y)+blur;
 vec3 echo=texture(reflected,at).rgb;
 vec3 tint=vec3(.038,.052,.078);
 vec3 pigment=mix(vec3(.046,.042,.049),tint*(1.+.254*vein),mottling);
 ALBEDO=pigment*(.273+grit*3.36+.158*skeleton)*(1.21-.72*pool)*lightness;
 NORMAL=normalize(NORMAL+mat3(VIEW_MATRIX)*vec3(slope.x,0.,slope.y)*mix(.94,.27,pool));
 ROUGHNESS=mix(.786,.256,pool);
 SPECULAR=.151+.121*pool;
 METALLIC=.15;
 EMISSION=echo*pool*(.067+.456*r*r)*smoothstep(0.,.085,min(at.y,1.-at.y))+
 tint*.031*lightness*(.67+patch);
 if(slate){
  stone(patch,grit,pool,ALBEDO,EMISSION);
  ROUGHNESS=.79-.51*pool;
  if(court)SPECULAR=.079;
 }
 if(seabed){
  ALBEDO=vec3(.022,.028,.032)*(.41+1.44*grit)*lightness;
  EMISSION+=vec3(.008,.013,.016)*smoothstep(-3.,4.,p.x);
  EMISSION*=.81;
  SPECULAR=.13;
  ROUGHNESS=.37;
 }
 if(runner){
  ALBEDO*=.23;
  EMISSION*=.61;
  SPECULAR=.047;
  ROUGHNESS=.69;
 }
}
