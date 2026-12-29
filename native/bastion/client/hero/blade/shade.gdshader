// What the eye keeps of a body that has already gone: its lit outline, combed out along its way and then torn away.
// Custom: pose, share of its life, strength, seed. The colour's alpha is how far it is drawn out, in its own metres.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_back,depth_draw_always,shadows_disabled,fog_disabled;
#include "res://rim.gdshaderinc"
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D poses:filter_nearest,repeat_disable;
uniform int rows;
uniform int width;
varying vec4 fx;
varying vec3 dye;
varying vec3 at;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 int f=int(fx.x);
 vec4 here=texelFetch(poses,ivec2(VERTEX_ID%width,VERTEX_ID/width+f*rows),0);
 vec4 next=texelFetch(poses,ivec2(VERTEX_ID%width,VERTEX_ID/width+min(f+1,119)*rows),0);
 VERTEX=mix(here.xyz,next.xyz,fract(fx.x));
 at=VERTEX;
 float comb=vl(vec2(VERTEX.y*21.,VERTEX.x*7.+fx.w));
 // The cloth's side away from his way is drawn out in threads. His face and hands keep their shape.
 VERTEX.z-=COLOR.a*(.1+fx.y)*comb*comb*smoothstep(.12,-.35,VERTEX.z);
}
void fragment(){
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 float rim=pow(rim_light(n,normalize(VIEW)),2.6);
 float grain=cloud(vec2(at.y*64.,at.x*5.+at.z*3.+fx.w))*.7+.3*cloud(at.xy*27.);
 float left=smoothstep(fx.y*.9-.12,fx.y*.9+.1,grain);
 float k=fx.z*left*(1.-fx.y);
 float burning=smoothstep(.22,.0,grain-fx.y*.9+.08);
 ALBEDO=(vec3(.012,.008,.01)+dye*(.03+.5*rim+.55*burning*fx.y))*k;
 ALPHA=unit((.74-.3*rim)*k);
}
