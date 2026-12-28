// Freezing breath from a mouth to the ground: torn sheets of rime wind round its axis and widen on the way, with the
// needles they carry. The z axis runs from mouth to ground. Custom: age, life, seed, strength.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://hero/frost/ink.gdshaderinc"
varying flat vec4 fx;
varying flat vec2 own;
varying float face;
vec3 path(float z,float x,float a,float b,float t){
 float turn=a*TAU+z*(1.2+1.6*b)-t*5.+x*(.55+.5*b);
 float r=(.05+.95*pow(z,1.25))*(own.y>.5?.75*b:.3+.62*b);
 return vec3(cos(turn)*r,sin(turn)*r,z);
}
void vertex(){
 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*1.7;
 float a=random2(vec2(id,2.3)),b=random2(vec2(id,8.1));
 bool needle=VERTEX.z>25.5;
 own=vec2(id,needle?1.:0.);
 float t=fx.x;
 vec3 p;
 vec4 w;
 if(needle){
  float u=fract(a+t*(2.6+b));
  float z=u+UV.x*.05;
  p=path(min(z,1.),0.,a,b,t);
  vec3 q=(MODEL_MATRIX*vec4(p,1.)).xyz;
  vec3 side=normalize(cross(MODEL_MATRIX[2].xyz,q-CAMERA_POSITION_WORLD));
  w=vec4(q+side*(UV.y-.5)*.034*sin(PI*UV.x),1.);
 }else{
  p=path(UV.x,(UV.y-.5)*(.45+.6*b),a,b,t);
  w=MODEL_MATRIX*vec4(p,1.);
 }
 vec3 from_axis=w.xyz-(MODEL_MATRIX*vec4(0.,0.,p.z,1.)).xyz;
 face=abs(dot(normalize(from_axis+.0001),normalize(CAMERA_POSITION_WORLD-w.xyz)));
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*w;
}
void fragment(){
 float u=fx.x/fx.y;
 float on=smoothstep(UV.x-.05,UV.x+.05,fx.x/.13)*(1.-smoothstep(.62,1.,u+.24*(1.-UV.x)));
 if(own.y>.5){
  on=windowed(u,.12);
  ALBEDO=cold(1.2)*on*.9;
  ALPHA=on*.4;
 }else{
  float flow=surf(vec2(UV.x*3.2-fx.x*9.,UV.y*3.4+own.x*3.));
  float fine=cloud(vec2(UV.x*41.-fx.x*62.,UV.y*7.+own.x));
  float gas=smoothstep(.42,.72,flow*.78+fine*.36-abs(UV.y-.5)*.55);
  float k=gas*on*windowed(UV.y,.3)*(1.-smoothstep(.72,1.,UV.x))*fx.w*(.35+.65*face);
  float heat=mix(1.1,.28,UV.x)+fine*.3;
  ALBEDO=(cold(heat)*.3+vec3(.11,.17,.22))*k*(.25+1.1*fine);
  ALPHA=k*.3;
 }
}
