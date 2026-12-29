// The hot underside is revealed only as the original schist lifts, leaving dark ridges in silhouette.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
varying vec3 at;
varying vec4 fx;
varying vec3 dye;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 at=VERTEX;
 VERTEX+=NORMAL*.047*(vl(at.zy*5.31+fx.x)-.5);
}
void fragment(){
 float g=dot(texture(paint,UV).rgb,vec3(.24,.64,.12));
 float m=field(at*5.63+fx.x);
 float veins=pow(unit(1.-abs(field(at*11.41+fx.x*7.)-.471)*9.7),3.);
 vec3 strata=vec3(.136,.102,.085)*(.28+2.4*g)*(.18+m*1.47);
 float fire=unit((.218-at.y)*2.47)*smoothstep(.29,.74,m+.13*veins);
 float edge=smoothstep(.63,.79,surf(at.zy*6.3+at.x*.8));
 float heat=fx.z*(.147+.97*exp(-fx.y*4.61))*(1.-fx.w);
 ALBEDO=strata;
 ROUGHNESS=.79;
 EMISSION=(fire*(.49+veins*.81)+edge*.29)*dye*vec3(3.82,.59,.034)*heat;
}
