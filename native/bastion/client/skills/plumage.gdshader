// Two banks of coverts overlap the long vanes. Both follow the same flexing wrist.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/vermillion.gdshaderinc"
#include "res://skills/gilt.gdshaderinc"
// Short, swept coverts roll over the leading edge. They hide the roots even at the top of a beat.
vec3 shoulder(float j,float u,float v,vec4 f,out vec3 lie_by){
 float row=floor(j/24.);
 float seed=random2(vec2(8.213,j));
 float s=(mod(j,24.)+seed*.72)*.038;
 float theta=(row-1.)*.859+v*.824*(.33+.67*sin(u*PI));
 float bend=(.161+.127*seed)*u;
 float at=s+bend;
 vec3 p=wrist(at);
 lie_by=beat_wing(wrist(at+.016),f)-beat_wing(wrist(at-.016),f);
 float taper=(.86+.174*seed+.21*sin(PI*u))*(1.-.33*s)*(1.-.54*smoothstep(.81,1.12,at));
 float layer=(.21+.062*(1.-v*v)+.061*sin(u*PI)-.249*u*u*u)*taper;
 p.yz+=vec2(cos(theta-.48),sin(theta-.48))*layer;
 p.yz-=vec2(.031+.069*u*u,.023+.216*u*u);
 return beat_wing(p,f);
}
void vertex(){
 float id=VERTEX.z;
 if(id>=72.&&id<144.)id+=144.;
 else if(id>=144.)id-=72.;
 vec4 f=INSTANCE_CUSTOM;
 float s=mod(id,24.)/23.;
 float tier=ceil(floor(id/24.)*.5);
 float seed=random2(vec2(id,2.691));
 vec3 p=vane(id,UV.x,UV.y*2.-1.,f);
 vec3 axis=beat_wing(fan_end(s),f)-beat_wing(wrist(s),f);
 float line=.066+.86*step(2.4,tier)+.57*step(.693,seed);
 float fire=(.487+.364*s+.166*seed)*(1.-.207*tier)+.096;
 if(id>215.5){
  p=shoulder(id-216.,UV.x,UV.y*2.-1.,f,axis);
  line=.143+.693*seed;
  fire=.164+.291*seed;
 }
 tint_red=COLOR.rgb;
 glint=mat3(VIEW_MATRIX)*vec3(.43,.85,.32);
 lie=normalize(mat3(MODELVIEW_MATRIX)*axis);
 silk=vec4(seed,line,fire,f.x);
 VERTEX=p;
}
