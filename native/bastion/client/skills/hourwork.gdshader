// A wheel has a bevelled rim on both faces, cut teeth and three arms. The arbour remains a solid relic.
shader_type spatial;
render_mode cull_disabled,unshaded,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 state;
varying vec3 dye;
varying vec3 coord;
varying float chamfer;
void vertex(){
 state=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float j=VERTEX.z;
 float u=UV.x;
 float v=UV.y;
 float theta=u*TAU;
 float tooth=1.-smoothstep(.15,.362,abs(fract(u*14.)-.5));
 float outer=.858+.142*tooth;
 float radius=mix(.594,outer,v);
 float depth=.087-.024*smoothstep(.75,1.,v);
 vec3 p=vec3(cos(theta)*radius,sin(theta)*radius,depth*(1.-2.*j));
 float rim=step(.74,v);
 if(j>1.5){
  vec2 along=vec2(cos(theta),sin(theta));
  p=vec3(along*(j<2.5?outer:.594),.127*(v-.5));
  rim=.0;
 }
 if(j>3.5){
  float a=(j-4.)*PI/3.;
  vec2 dir=vec2(cos(a),sin(a));
  vec2 lateral=vec2(-dir.y,dir.x);
  p=vec3(dir*(u-.5)*1.37+lateral*(v-.5)*(.083+.039*sin(PI*u)),.057);
  rim=.31;
 }
 VERTEX=p;
 coord=p;
 chamfer=rim;
}
void fragment(){
 vec3 normal=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 float l=abs(dot(normal,normalize(vec3(.41,.714,.617))));
 float n=field(coord*14.);
 float s=pow(unit(l),8.);
 float gleam=exp(-abs(coord.y+coord.x-.43*sin(state.x*6.1))*14.);
 float r=length(coord.xy);
 float pin=exp(-abs(r-.674)*86.);
 float k=unit(.17+.41*l+.29*chamfer+.11*n+.527*gleam+.23*pin);
 vec3 metal=mix(vec3(.067,.017,.004),vec3(1.483,.76,.207),k*k);
 ALBEDO=dye*(metal+vec3(.837,.697,.371)*s*.76+vec3(.279,.781,1.341)*pin);
 ALPHA=state.y*.936;
}
