// An open grave: the ground breaks away in a ragged hole with walls of earth and cold light down in it.
// Custom: age, how far it has opened, seed, strength of the light.
shader_type spatial;
render_mode blend_mix,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://hero/frost/ink.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec2 at;
varying flat vec4 fx;
varying vec2 slope;
void vertex(){
 fx=INSTANCE_CUSTOM;
 vec3 w=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 at=w.xz;
 w.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.05;
 VERTEX.y=w.y-MODEL_MATRIX[3].y;
 vec3 v=normalize(w-CAMERA_POSITION_WORLD);
 slope=v.xz/max(-v.y,.25)/length(MODEL_MATRIX[0].xyz);
}
float shape(vec2 p){
 float a=atan(p.y,p.x);
 float torn=.17*sin(a*3.+fx.z)+.1*sin(a*7.+fx.z*2.7)+(cloud(p*7.+fx.z)-.5)*.3;
 return fx.y*(.68+torn*.62)-length(p);
}
void fragment(){
 vec2 p=UV*2.-1.;
 float hole=shape(p);
 float grit=cloud(at*19.);
 // Down the hole until the ray meets its wall.
 float depth=1.;
 for(int i=1;i<=10;i++){
  float z=float(i)/10.;
  if(shape(p+slope*z*1.1)<.05*z){depth=z;break;}
 }
 vec2 q=p+slope*depth*1.1;
 float mist=surf(q*4.+vec2(fx.z,-fx.x*1.3));
 // Roots and stones catch the last of the day under the edge, below it is black until the cold light.
 vec3 wall=vec3(.05,.036,.026)*(.2+1.3*grit)*exp(-depth*5.);
 vec3 glow=cold(.15+depth*.75)*smoothstep(.12,1.,depth)*(.05+.62*smoothstep(.4,.72,mist))*fx.w;
 float crumb=smoothstep(-.17-.1*grit,-.02,hole);
 vec3 rim=vec3(.085,.06,.042)*(.4+1.2*grit);
 ALBEDO=mix(rim+cold(.3)*fx.w*.16*smoothstep(-.1,0.,hole),wall+glow,smoothstep(-.012,.012,hole));
 ALPHA=crumb*smoothstep(.05,.2,fx.y);
}
