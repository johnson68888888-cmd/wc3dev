// One of her bats. Its back is -x, it flies along y, and its wings beat from the shoulder, tips last. Instance: seed.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform float clock;
varying float span;
void vertex(){
 float seed=INSTANCE_CUSTOM.x;
 span=abs(VERTEX.z);
 float out_=max(span-.07,0.);
 VERTEX.x-=out_*(sin(clock*(sin(seed*7.)*5.+25.)+seed*3.1-out_*2.6)*.95+.1);
}
void fragment(){
 vec3 ink=texture(paint,UV).rgb;
 // Dark along the bones. The skin between them lets a little red through.
 float skin=smoothstep(.08,.24,span)*min((ink.r+ink.b)*1.6+.35,1.);
 ALBEDO=mix(ink*.45,vec3(.2,.004,.008),skin*.75);
 ROUGHNESS=.7;
 EMISSION=vec3(.055,.001,.002)*skin;
}
