// Three short cutting wakes rotate with the real blades. The cold outside lip lights the spinning metal.
shader_type spatial;
render_mode blend_add,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 tone;
varying vec4 f;
varying float grain;
void vertex(){
 f=INSTANCE_CUSTOM;
 tone=COLOR.rgb;
 float id=VERTEX.z;
 float j=floor(id/3.);
 float a=random2(vec2(j,7.73));
 float u=UV.x;
 float phi=f.x+mod(id,3.)*TAU/3.+.116-u*(1.08+1.38*f.w);
 float r=.951-.067*a-.173*u*u+(.013+.09*step(j,.5))*(UV.y-.5);
 VERTEX=vec3(cos(phi)*r,(a-.45)*.13*u,-sin(phi)*r);
 grain=a;
}
void fragment(){
 float w=1.-smoothstep(.16,.5,abs(UV.y-.5));
 float n=cloud(vec2(UV.x*7.-f.y*8.,grain*67.));
 ALBEDO=mix(tone,vec3(3.14,1.72,.39),step(.86,grain))*(.43+2.24*n);
 ALPHA=f.z*(.31+.79*f.w)*w*(1.-UV.x)*smoothstep(.0,.056,UV.x);
}
