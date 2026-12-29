// A dark steel staff, wrapped with warm brass accents that catch the flash of the plant.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D paint:source_color,filter_linear_mipmap;
varying vec3 tint;
varying vec3 f;
varying float h;
void vertex(){
 h=VERTEX.y;
 tint=COLOR.rgb;
 f=INSTANCE_CUSTOM.yzw;
}
void fragment(){
 float line=f.z*4.91-h-1.094;
 if(line<.0)discard;
 vec3 texture_color=texture(paint,UV).rgb;
 float gold=smoothstep(.583,.91,h)+step(.71,fract(h*17.))*smoothstep(-.46,.58,h);
 vec3 copper=mix(vec3(.28,.091,.021),vec3(.81,.573,.188),gold);
 float hot=pow(clamp(1.-abs(dot(NORMAL,VIEW)),0.,1.),3.);
 ALBEDO=tint*copper*(.47+texture_color);
 EMISSION=vec3(2.33,.749,.054)*exp(-line*18.)+tint*copper*(.22+.44*gold+f.y*(.71+hot));
 ROUGHNESS=.31;
 METALLIC=.62;
}
