// Rotate and lift a painted loot chest.
shader_type spatial;
render_mode cull_back;
uniform sampler2D paint : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform float seconds;
uniform float bob;
uniform float spin;
varying vec3 trim;
void vertex() {
 float a=seconds*spin+INSTANCE_CUSTOM.w;
 float s=sin(a),c=cos(a);
 VERTEX.xz=mat2(vec2(c,s),vec2(-s,c))*VERTEX.xz;
 NORMAL.xz=mat2(vec2(c,s),vec2(-s,c))*NORMAL.xz;
 VERTEX.y+=bob*sin(a*1.6);
 trim=INSTANCE_CUSTOM.rgb;
}
void fragment() {
 vec3 tex=texture(paint,UV).rgb;
 ALBEDO=tex*.72;
 ROUGHNESS=.57;
 METALLIC=.29;
 float rim=pow(clamp(1.-dot(NORMAL,VIEW),0.,1.),2.);
 EMISSION=trim*(.01+.12*rim)+tex*.03;
}
