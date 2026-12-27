// Original tileable material bakes and world-space splat weights, sampled at game scale.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D dirt : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D grass : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D road : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D weights : filter_linear,repeat_disable;
varying vec2 p;
void vertex(){p=VERTEX.xz;}
void fragment(){
 vec4 w=texture(weights,p/256.+.5);
 vec2 q=mat2(vec2(.6,.8),vec2(-.8,.6))*p;
 vec4 d=texture(dirt,p*.19);
 vec4 g=mix(texture(grass,q*.125),texture(grass,p*.19),.6);
 vec4 r=texture(road,p*.55);
 vec3 soil=d.rgb*d.rgb*vec3(.61,.66,.7);
 vec3 turf=g.rgb*g.rgb*vec3(.53,.65,.53);
 float fraction=smoothstep(.27,.70,w.r+(d.a+g.a)*.31-.25);
 vec3 c=mix(soil,turf,fraction);
 c=mix(c,soil*.65,w.g);
 ALBEDO=mix(c,r.rgb*r.rgb*.85,w.b)*(.66+.24*w.a);
 ROUGHNESS=.93;
}
