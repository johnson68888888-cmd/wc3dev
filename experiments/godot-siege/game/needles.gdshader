// Alpha-cut fir at a strategic camera distance. The cards and their texture come from the deployed renderer.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D fir : filter_linear_mipmap,repeat_disable;
void fragment(){
 vec4 c=texture(fir,UV);
 ALPHA_SCISSOR_THRESHOLD=.38;
 ALPHA=c.a;
 ALBEDO=c.rgb*c.rgb*vec3(.59,.66,.74)*mix(.49,1.08,UV.x);
 EMISSION=c.rgb*vec3(.029,.048,.055);
 ROUGHNESS=.86;
}
