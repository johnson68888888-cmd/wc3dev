// The bright channel is pinched and buffeted by the descending pulse.
shader_type spatial;
render_mode blend_add,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform bool warm=false;
varying vec4 fx;
varying vec3 dye;
varying vec3 local;
void vertex(){
 fx=INSTANCE_CUSTOM;
 float t=fx.y;
 float v=UV.y;
 float angle=UV.x*TAU;
 float open=smoothstep(-.071,.036,t);
 float base=1.-smoothstep(.0,.136,v);
 float shift=vl(vec2(t*1.76+fx.z,v*6.87+t*4.16))-.5;
 float curl=broad(vec2(t*1.39,17.4*v+t*2.4))-.5;
 float r=(.012+.047*open)*(1.14-.49*v+1.12*shift+.24*sin(t*19.3+v*43.));
 if(fx.x>.5)r*=2.63+1.6*base;
 float b=angle+v*7.34+t*5.4;
 vec2 axis=vec2(sin(angle),cos(angle));
 float w=vl(vec2(sin(b),cos(b))*1.52+vec2(.0,v*2.16+t*5.3))-.5;
 r*=1.01+.62*w+base*.49;
 vec2 at=axis*r+vec2(.134*shift+.049*sin(17.83*v+t*3.61),.061*curl)*open;
 VERTEX=vec3(at.x,v,at.y);
 local=vec3(sin(b),v*13.+t*7.4,cos(b));
 dye=COLOR.rgb;
}
void fragment(){
 float t=fx.y;
 float n=field(local*.76);
 float m=field(local*vec3(4.2,1.1,4.2)+n);
 float hot=smoothstep(.33,.76,.59*n+.58*m);
 float foot=1.-smoothstep(.0,.23,UV.y);
 float flash=sin(t*53.13+UV.y*13.46);
 float strength=.61+.11*flash+.51*hot+.16*foot;
 vec3 col=mix(vec3(.69,.17,1.34),vec3(3.61,2.1,4.71),hot);
 if(fx.x>.5){
  col=mix(vec3(.193,.012,.29),vec3(.86,.079,1.43),hot);
  strength*=.11+.48*smoothstep(.29,.72,n+.26*(m-.47));
 }
 if(warm){
  if(fx.x>.5)col=mix(vec3(.31,.052,.004),vec3(1.41,.397,.031),hot);
  else col=mix(vec3(1.62,.519,.061),vec3(4.34,2.83,1.12),hot);
 }
 ALBEDO=col*dye*fx.w*strength;
 ALPHA=1.-smoothstep(.73,1.,UV.y);
}
