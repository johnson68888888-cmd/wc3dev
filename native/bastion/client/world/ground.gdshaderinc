uniform float span = 192.;
uniform bool rainy = false;
uniform bool tundra = false;
uniform sampler2D slopes : filter_linear,repeat_disable;
uniform sampler2D vision : filter_linear,repeat_disable;
uniform sampler2D tiles : filter_nearest,repeat_disable;
uniform sampler2D height_map : filter_linear,repeat_disable;
vec2 map_uv(vec2 p){return p/span+.5;}
float elevation(vec2 p){return textureLod(height_map,p/(span+1.)+.5,0.).r;}
float shade(vec2 p){
 vec2 uv=map_uv(p);
 float s=texture(vision,uv).r;
 return smoothstep(0.,.39,s)*(.26+.74*smoothstep(.38,.98,s));
}
