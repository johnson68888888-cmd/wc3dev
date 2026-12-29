// A small star: a lump of dark stone split by violet light. Custom: heat, seed in w.
shader_type spatial;
#include "res://rim.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/cut.gdshaderinc"
varying vec3 own;
varying flat vec2 fx;
varying flat mat3 turn;
void vertex(){
 fx=INSTANCE_CUSTOM.xw;
 vec3 d=normalize(VERTEX);
 float r=1.05;
 for(float k=0.;k<11.;k++){
  vec4 q=facet(k,fx.y);
  float c=dot(d,q.xyz);
  if(c>.04)r=min(r,q.w/c);
 }
 own=d*r;
 VERTEX=own*.62;
 turn=mat3(normalize(MODEL_MATRIX[0].xyz),normalize(MODEL_MATRIX[1].xyz),normalize(MODEL_MATRIX[2].xyz));
}
void fragment(){
 vec3 d=normalize(own),n=d;
 float a=9.,b=9.;
 for(float i=0.;i<11.;i++){
  vec4 q=facet(i,fx.y);
  float c=dot(d,q.xyz);
  float r=c>.04?q.w/c:9.;
  if(r<a){b=a;a=r;n=q.xyz;}else b=min(b,r);
 }
 NORMAL=normalize((VIEW_MATRIX*vec4(turn*n,0.)).xyz);
 float rim=pow(front_rim(NORMAL,VIEW),3.);
 // Its burning inside shows in few long cracks.
 float grit=swell(own*9.+fx.y),lump=surge(own*3.1+fx.y);
 float crack=ebb(.075,.0,abs(lump+.08*grit))*smoothstep(-.35,.45,swell(own*2.3-fx.y))+ebb(.03,0.,b-a)*.25;
 ALBEDO=vec3(.055,.045,.075)*(1.+.7*grit)+vec3(.05,.02,.09)*rim;
 ROUGHNESS=.7;
 SPECULAR=.35;
 EMISSION=(vec3(.75,.12,1.5)*crack+vec3(.5,.3,.8)*crack*crack*crack*.6+vec3(.2,.05,.5)*rim)*fx.x*.8;
}
