// Fire separates at the bent feather edges and drifts up behind the bird.
shader_type spatial;
render_mode fog_disabled,unshaded,blend_premul_alpha,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/vermillion.gdshaderinc"
varying vec4 flame;
varying vec4 paint;
void vertex(){
 float j=VERTEX.z;
 vec4 f=INSTANCE_CUSTOM;
 float a=random2(vec2(2.17,j));
 float b=random2(vec2(j,9.312));
 float c=random2(vec2(3.761,j));
 float t=f.x;
 float elapsed=fract(t*(1.284+1.711*b)+c*7.47);
 float side=mod(j,2.)*2.-1.;
 float u=UV.x;
 float v=UV.y*2.-1.;
 float s=mod(j,7.);
 vec3 p;
 if(s<1.){
  p=crest(floor(a*16.),.41+.56*c,.0,f);
 }else if(s<3.){
  p=plume_tail(floor(a*9.),.25+.716*c,side*.73,f);
 }else{
  float id=floor(a*24.)+48.*step(.671,c);
  p=vane(id,.37+.592*b,.73*side,f);
  p.x*=side;
 }
 float h=u*(.36+.526*a+.33*b*b)*(.271+.682*elapsed);
 float outer=step(2.5,s)*smoothstep(2.21,3.67,abs(p.x));
 h*=1.-.29*outer*f.z;
 float wave=sin(8.712*h-7.136*t+43.19*c)+.37*sin(15.637*h-4.76*t+3.59*b);
 float size=length(MODEL_MATRIX[0].xyz);
 vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
 vec3 wind=mat3(MODELVIEW_MATRIX)*vec3(side*(.37+.314*outer),.278,-.57);
 wind+=mat3(VIEW_MATRIX)*vec3(.063*wave,1.31-.19*outer,.017)*size;
 at.xyz+=h*wind;
 at.x+=size*(h*.16*wave+v*(.082+.213*c)*(1.-.763*u));
 POSITION=PROJECTION_MATRIX*at;
 flame=vec4(t,a,b,c);
 float vent=mix(.673,.439,step(2.5,s));
 float rear=smoothstep(.1,.83,normalize(MODELVIEW_MATRIX[2].xyz).z*-1.);
 paint=vec4(COLOR.rgb,windowed(elapsed,.36)*vent*(1.-.521*rear));
}
void fragment(){
 float u=UV.x;
 float v=abs(UV.y*2.-1.);
 vec2 q=vec2((u-flame.x*(.867+.53*flame.z))*4.36+flame.w*27.91,UV.y*1.64+flame.y*19.4);
 float fire=surf(q+.79*cloud(q*.714));
 float e=.24+1.62*fire-.496*v-.492*u+.117*flame.y;
 float k=windowed(UV.y,.391)*windowed(u,.29)*(1.-smoothstep(.33,1.,u))*paint.a*smoothstep(.24,.74,e);
 ALBEDO=paint.rgb*coals(e)*k;
 ALPHA=k;
}
