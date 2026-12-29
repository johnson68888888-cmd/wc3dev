// Surface tension keeps beads on a thinning ligament until the trailing end breaks.
shader_type spatial;
render_mode unshaded,blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://rim.gdshaderinc"
#include "res://skills/fibre.gdshaderinc"
varying vec3 dye;
varying vec4 tint_at;
varying vec3 pos;
varying vec3 outer;
varying vec3 normal_at;
vec3 strands(float seed,float v,float u,inout float angle){
 vec2 st=vec2(seed*.79,v*1.36-u*.41);
 float n=broad(st*1.26)-.5;
 float m=broad(st*2.63)-.5;
 float bead=broad(vec2(seed*4.,v*4.3-u*1.95));
 float flow=.56*n+.29*m;
 angle+=flow*.38;
 return vec3(n,m,bead);
}
vec3 ligament(float family,float v,float theta,float u,float seed,vec3 wave,vec3 dice,vec3 axis,
 out vec3 cross_section,inout float size){
 vec3 tangent=vec3(axis.z,0.,-axis.x);
 vec3 y=vec3(.0,1.,.0);
 float n=wave.x;
 float m=wave.y;
 float c=dice.x;
 float d=dice.y;
 float e=dice.z;
 float flow=.56*n+.29*m;
 float rad=.74;
 float h=.0;
 vec3 at;
 cross_section=cos(theta)*axis+sin(theta)*tangent;
 if(family>2.5){
  at=vec3(.0,.42-.65*v-.44*u,.0);
  at+=axis*(.024+.18*c*u+.14*n);
  at.y+=.026*sin(v*14.+seed);
  at+=tangent*(.12*flow+.12*d*u);
  at.z+=.021*sin(v*8.+c*4.);
  size*=.21;
 }else if(family<1.5){
  h=.714+.15*d+.26*v*(.72+.49*c)-.19*v*v*u+.29*flow;
  rad=.77+v*(.37+.38*c)*(.68+.49*u)+.19*n+.16*m;
  at=axis*rad+y*h;
  cross_section=cos(theta)*normalize(axis*(.32-.51*v*u)-y*.63)+sin(theta)*tangent;
 }else{
  float life=.36+.91*u;
  float crest=sin(v*life*2.07);
  h=.04+(.16+.99*e)*crest+flow*.34-.29*u*u;
  rad=.31+.24*d+v*life*(.34+.49*c)+flow*.26;
  at=axis*rad+y*h;
  cross_section=cos(theta)*normalize(axis*(.19+.94*e)*cos(v*life*2.07)-y*.51)+sin(theta)*tangent;
 }
 return at;
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float t=fx.y;
 float family=fx.x;
 float seed=VERTEX.z+fx.z;
 float a=random2(vec2(seed,.19));
 float b=random2(vec2(seed,3.17));
 float c=random2(vec2(seed,.68));
 float d=random2(vec2(seed,.92));
 float e=random2(vec2(seed,9.54));
 float v=UV.x;
 float theta=TAU*UV.y;
 float u=fract(t*(.46+.47*a)+d);
 bool top=family<1.5;
 float angle=seed*2.4+a*.61-t*(top?1.53:1.18)-v*(.23+.51*c);
 vec3 turbulence=strands(seed,v,u,angle);
 float bead=turbulence.z;
 vec3 axis=vec3(sin(angle),0.,cos(angle));
 float size=(.007+.036*b*b)*(.34+.66*smoothstep(.38,.57,bead));
 vec3 cross_section;
 vec3 at=ligament(family,v,theta,u,seed,turbulence,vec3(c,d,e),axis,cross_section,size);
 float link=smoothstep(.18,.42,bead+.31*(1.-u)-.14*v);
 float volume=windowed(v,.061)*mix(.006,1.,link);
 VERTEX=at+cross_section*size*volume;
 pos=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 normal_at=MODEL_NORMAL_MATRIX*cross_section;
 outer=axis;
 dye=COLOR.rgb;
 tint_at=vec4(fx.w*windowed(u,.25)*volume,e,d,family);
}
void fragment(){
 vec3 n=normalize(normal_at);
 vec3 eye=normalize(CAMERA_POSITION_WORLD-pos);
 float rim=rim_light(n,eye);
 float w=surf(vec2(UV.x*4.+tint_at.y*31.,sin(TAU*UV.y)*.41));
 float sky=unit(dot(reflect(-eye,n),normalize(vec3(.46,.78,.23)))*.5+.58);
 float glint=pow(sky,13.)*w;
 vec3 liquid=mix(vec3(.009,.038,.066),vec3(.17,.29,.39),w*sky*1.36);
 float edge=pow(rim,2.07)*(.34+.67*w);
 vec3 col=liquid+vec3(.49,.74,.96)*(edge+glint);
 float face=dot(eye,outer);
 float weight=tint_at.w>2.5?.217:mix(.18,.574,smoothstep(-.64,.29,face));
 ALBEDO=dye*col;
 ALPHA=tint_at.x*weight*(.411+.47*edge+.21*w+.28*glint);
}
