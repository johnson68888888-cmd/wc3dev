// A thin, deeply curved rose petal. Its base has a pinched waist and its translucent edge catches warm light.
shader_type spatial;
render_mode cull_disabled,blend_mix,depth_prepass_alpha;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
varying vec3 local;
varying vec3 dye;
varying vec4 fx;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float y=unit(VERTEX.y+.49);
 VERTEX.y=y;
 VERTEX.z*=.48+.58*smoothstep(.03,.59,y);
 VERTEX.x+=.26*y*y-.31*y+.13*VERTEX.z*VERTEX.z+.036*sin(y*6.7+fx.z*17.+fx.y*4.11)*y*y;
 local=VERTEX;
 VERTEX=vec3(VERTEX.z,VERTEX.y,VERTEX.x);
 NORMAL=NORMAL.zyx;
}
void fragment(){
 float light=dot(texture(paint,UV).rgb,vec3(.55,.28,.17));
 float n=field(local*4.79+fx.z);
 float warp=local.z/(.22+local.y)+.053*n;
 float vein=cloud(vec2(warp*45.,local.y*2.71+fx.z*15.));
 float filaments=smoothstep(.44,.74,vein+.036*n);
 vec3 shell=mix(vec3(.123,.007,.031),vec3(.691,.237,.209),smoothstep(.02,.79,local.y));
 vec3 tip=mix(vec3(.94,.29,.201),vec3(1.41,1.243,.54),fx.x);
 float thin=smoothstep(.48,.986,local.y+.063*n);
 float rim=1.-unit(abs(dot(NORMAL,VIEW)));
 float wax=pow(rim,3.)+.42*filaments*thin;
 float inner=unit(.51-local.y)*(.39+fx.x);
 ALBEDO=shell*(.41+.79*light+.21*n+.15*filaments);
 ROUGHNESS=.57;
 SPECULAR=.29;
 EMISSION=dye*(tip*(wax*.28+inner*1.23+.086*thin)+shell*(.093+.16*n+.14*fx.w));
 ALPHA=1.;
}
