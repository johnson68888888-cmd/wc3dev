// Forged, heat-checked metal. On rupture links fall separately, kick once against the rock and cool.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec3 local;
varying vec4 fx;
varying vec3 dye;
varying float cooling;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 local=VERTEX;
 float a=random2(vec2(fx.w,1.26));
 float b=random2(vec2(fx.w,4.62));
 float c=random2(vec2(fx.w,3.19));
 float t=max(.0,fx.z-.034-.17*c);
 cooling=1.-smoothstep(.34+.13*b,.77+.23*a,t);
 if(t>.0){
  vec3 p=MODEL_MATRIX[3].xyz;
  float r=length(MODEL_MATRIX[0].xyz);
  vec2 side=vec2(cos(TAU*a),sin(TAU*a));
  p.xz+=r*side*(1.-exp(-3.7*t))*(1.64+2.46*c);
  float floor_y=terrain_at(p.xz)+r*.13;
  float lift=2.7*b;
  float land=(lift+sqrt(lift*lift+19.6*max(.0,p.y-floor_y)))/9.8;
  float extra=max(.0,t-land);
  p.y+=lift*min(land,t)-4.9*min(land,t)*min(land,t);
  p.y+=max(.0,extra*(.22-extra))*6.;
  float angle=t*(7.61+14.*b);
  mat2 roll=mat2(vec2(cos(angle),sin(angle)),vec2(-sin(angle),cos(angle)));
  VERTEX.yz=roll*VERTEX.yz;
  NORMAL.yz=roll*NORMAL.yz;
  VERTEX*=cooling;
  MODELVIEW_MATRIX[3]=VIEW_MATRIX*vec4(p,1.);
 }
}
void fragment(){
 float metal=field(local*13.);
 float pits=cloud(local.xy*38.+local.z*41.);
 float n=field(local*4.1+fx.w*.81);
 float cracks=pow(unit(1.-abs(n-.43)*16.3),2.);
 float edge=pow(unit(1.-abs(dot(NORMAL,VIEW))),2.74);
 float wave=.51+.49*cos(fx.w*.87-fx.x*13.7);
 float weld=smoothstep(.33,.57,abs(local.y));
 float heat=unit(.38+.57*fx.y+.31*wave)*cooling;
 ALBEDO=mix(vec3(.043,.031,.042),vec3(.32,.286,.273),metal)*(.47+.87*pits);
 METALLIC=.88;
 ROUGHNESS=.19+.27*metal;
 vec3 red=vec3(1.83,.054,.007)*(.03+.34*edge+.23*weld+.49*cracks);
 vec3 gold=vec3(3.63,.74,.063)*(cracks*.61+weld*.14)*wave;
 EMISSION=dye*(red+gold)*heat+vec3(.36,.27,.31)*edge;
}
