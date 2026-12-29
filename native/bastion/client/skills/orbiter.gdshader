// Tumbling pieces of schist catch violet light on their leading edges as the well consumes them.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
varying vec4 fx;
varying vec3 dye;
varying vec3 local;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 local=VERTEX;
}
void fragment(){
 float n=field(local*7.13+fx.x);
 float albedo=dot(texture(paint,UV).rgb,vec3(.34,.52,.14));
 float edge=pow(1.-unit(abs(dot(NORMAL,VIEW))),2.6);
 ALBEDO=vec3(.12,.083,.22)*(.29+n*1.32)*(.29+albedo*1.94);
 EMISSION=dye*(vec3(.364,.19,1.54)*edge+vec3(.37,.48,.91)*smoothstep(.58,.81,n))*fx.w;
 ROUGHNESS=.64;
}
