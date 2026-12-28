// A thrown spear, spinning about its own axis.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
void vertex(){
 float c=cos(INSTANCE_CUSTOM.x),s=sin(INSTANCE_CUSTOM.x);
 mat2 m=mat2(vec2(c,s),vec2(-s,c));
 VERTEX.xz=m*VERTEX.xz;
 NORMAL.xz=m*NORMAL.xz;
}
void fragment(){
 ALBEDO=texture(paint,UV).rgb;
 ROUGHNESS=.45;
 METALLIC=.35;
}
