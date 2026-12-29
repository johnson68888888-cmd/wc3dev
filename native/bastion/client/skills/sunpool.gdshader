// Moving caustics and flecks on the terrain directly below a healed ally.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying flat vec4 data;
varying vec3 dye;
varying vec2 at;
void vertex(){
 data=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 vec2 where=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(where)+.024-MODEL_MATRIX[3].y;
 at=VERTEX.xz;
}
void fragment(){
 float d=length(at);
 float t=data.x;
 float k=1.-smoothstep(.22,1.,d);
 float n=surf(at*3.6+t*.51);
 float threads=pow(unit(1.-abs(n-.473)*5.),4.);
 float shimmer=ridges(at*19.77+vec2(.0,t*2.29));
 float front=smoothstep(.0,.36,t);
 float e=1.-smoothstep(front,front+.39,d+n*.341);
 float fade=1.-smoothstep(.34,1.92,t);
 vec3 light=mix(vec3(1.73,.426,.029),vec3(2.16,1.93,.695),n);
 ALBEDO=dye*light*(.139*shimmer+.681*threads+.013+data.w*.364);
 ALPHA=unit((e+.16)*k*fade*(.76+.82*data.y));
}
