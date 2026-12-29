// Broken lines of transferred light on the soil. The original position stays put during retreat.
shader_type spatial;
render_mode cull_disabled,blend_add,unshaded,shadows_disabled,depth_draw_never;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 f;
varying vec3 tone;
varying vec4 place;
void vertex(){
 f=INSTANCE_CUSTOM;
 tone=COLOR.rgb;
 vec2 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(at)-MODEL_MATRIX[3].y+.034;
 place=vec4(VERTEX.xz,at);
}
void fragment(){
 float r=length(place.xy);
 if(r>1.)discard;
 float a=surf(place.zw*2.38);
 float b=cloud(place.zw*14.);
 float w=abs(a+.081*b-.57);
 float vein=exp(-w*113.);
 float hot=1.-smoothstep(.0,.73,f.y);
 float edge=exp(-abs(r+.14*(a-.51)-1.27*(1.-exp(-4.74*f.x)))*22.);
 float split=.47*vein+.46*edge*hot+.16*a+.04*b;
 if(f.w>.5)split+=vein*.57+.14*smoothstep(.37,.68,a);
 ALBEDO=tone*(.033+split)*f.z*(.31+.69*smoothstep(.237,.61,a));
 ALPHA=(1.-smoothstep(.012,1.,r))*(1.-smoothstep(.06,1.,f.y));
}
