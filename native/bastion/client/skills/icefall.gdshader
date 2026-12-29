// Airborne fragments flash once on the turn. On landing their surfaces become cloudy and wet.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/pieces.gdshaderinc"
varying float age;
varying vec3 tint;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 int j=int(UV2.x+.5);
 int seed=int(abs(f.z)) - 1;
 vec4 v=draw_sample(seed+j*71);
 vec4 w=draw_sample(seed+j*53+72);
 float u=(f.x-.22*v.z)/(.657+.67*w.w);
 float r=length(MODEL_MATRIX[0].xyz);
 float k=smoothstep(.0,.093,u)*(1.-smoothstep(.68,1.,f.x/f.w));
 float scale=r*(.042+.186*pow(v.w,3.))*k;
 vec3 p=MODEL_MATRIX[3].xyz;
 if(scale>.002&&u<1.74){
  float fly=min(1.,u);
  float slide=1.-pow(1.-min(u*.78,1.),2.);
  p.xz+=v.xy*r*(.18+.549*w.z+.64*slide*v.z);
  p.y=bottom(p.xz,f.z<.0);
  float land=max(.0,u-1.)*max(.0,1.37-u);
  p.y+=r*(.269*(1.-fly)+fly*(1.-fly)*(1.+1.36*w.w)+.78*land)+scale*.118;
  mat3 turn=spin(UP,v.z+4.31*fly)*spin(vec3(1.,.0,.0),(1.-fly)*12.7+PI*.5);
  vec3 shape=vec3(.83,1.,.78);
  p+=turn*(VERTEX*shape)*scale;
  NORMAL=normalize(turn*(NORMAL/shape));
 }
 MODELVIEW_MATRIX=VIEW_MATRIX;
 MODELVIEW_NORMAL_MATRIX=mat3(VIEW_MATRIX);
 VERTEX=p;
 age=u;
 tint=COLOR.rgb;
}
void fragment(){
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 float light=abs(dot(n,normalize(vec3(.49,.68,.53))));
 float edge=pow(max(.0,1.-abs(dot(n,VIEW))),2.);
 float bed=smoothstep(.93,1.16,age);
 vec3 ice=mix(vec3(.038,.173,.363),vec3(.49,.969,1.21),light);
 ALBEDO=ice*.66*tint;
 EMISSION=tint*(ice*(.41+edge)+pow(light,41.)*3.7)*(1.-bed*.76);
 ROUGHNESS=.116+.35*bed;
 METALLIC=.41;
}
