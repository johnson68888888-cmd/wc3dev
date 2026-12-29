// The claw that goes with his own, seen through: bright where it turns away from the eye, dark blue and thin between.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://rim.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
varying flat float on;
void vertex(){on=INSTANCE_CUSTOM.x;}
void fragment(){
 vec3 ink=texture(paint,UV).rgb;
 float rim=pow(rim_light(normalize(NORMAL),VIEW),2.2);
 vec3 spirit=vec3(.05,.16,.62)*(dot(ink,vec3(.3,.5,.2))*1.6+.25);
 vec3 light=spirit+vec3(.75,1.15,2.1)*rim+vec3(.6,1.5,3.)*smoothstep(.1,.4,ink.b-ink.r);
 ALBEDO=light*on;
 ALPHA=min(on,1.)*(rim*.25+.34);
}
