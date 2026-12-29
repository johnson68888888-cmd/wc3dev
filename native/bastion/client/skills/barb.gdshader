// Three hinged blood-crystal tines flare at the end of the iron line. Dark metal holds a glowing inner vein.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
varying vec3 dye;
varying vec4 fx;
varying vec3 coord;
void vertex(){
 coord=VERTEX;
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 VERTEX.z-=fx.x*VERTEX.y*VERTEX.y*.19;
}
void fragment(){
 vec3 patina=texture(paint,UV).rgb;
 float n=surf(vec2(coord.x*43.,coord.y*5.-fx.y));
 float flow=pow(unit(1.-abs(n-.54)*11.),3.);
 float edge=pow(unit(1.-abs(dot(NORMAL,VIEW))),2.);
 float incise=flow*patina.r+edge*.39+.19*patina.r;
 ALBEDO=vec3(.157,.041,.037)*(.43+patina.r+n);
 METALLIC=.64;
 ROUGHNESS=.23+.21*n;
 EMISSION=dye*vec3(3.34,.091,.023)*incise*(.58+.73*fx.z+unit(coord.y+.13));
}
