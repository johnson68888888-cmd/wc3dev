// Earth shadow, entrained dust, and broken reflected light shrink into the well.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 fx;
varying vec3 dye;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 VERTEX.xz*=1.18;
 vec2 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(at)+.032-MODEL_MATRIX[3].y;
}
void fragment(){
 vec2 p=(UV*2.-1.)*1.18;
 float r=length(p);
 float a=2.3*log(r+.127)+fx.y*1.61+fx.x*1.85;
 vec2 flow=mat2(vec2(cos(a),sin(a)),vec2(-sin(a),cos(a)))*p;
 float k=surf(flow*3.72+fx.z);
 float n=surf(flow*8.77+k*1.36);
 float streak=pow(unit(1.-abs(n-.46)*5.),3.)*smoothstep(.42,.78,k+.17*n);
 float hold=1.-smoothstep(.42,1.,r+.24*(k-.48));
 ALBEDO=vec3(.008,.005,.018)+dye*mix(vec3(.11,.46,1.71),vec3(.53,.09,1.1),k)*(.051+streak);
 ALPHA=hold*fx.w*(.38+.49*n+.12*k);
}
