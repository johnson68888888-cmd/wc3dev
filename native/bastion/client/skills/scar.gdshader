// Black bloodstone with translucent-looking hot veins beneath its polished facets.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
varying vec3 at;
varying vec4 f;
varying vec3 glow;
void vertex(){
 f=INSTANCE_CUSTOM;
 at=VERTEX;
 glow=COLOR.rgb;

}
void fragment(){
 vec3 rock=texture(paint,UV).rgb;
 float vein=exp(-abs(field(at*17.)-.523)*57.);
 float shine=pow(unit(1.-abs(dot(NORMAL,VIEW))),2.32);
 float fresh=exp(-abs(f.x)*8.);
 ALBEDO=rock*vec3(.73,.057,.117);
 EMISSION=glow*vec3(1.874,.016,.218)*(shine+.73*vein+rock.r+.137)*(.67+fresh);
 ROUGHNESS=.196;
 METALLIC=.57;
}
