// Ground material parameters shared by terrain shaders.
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
 // The outermost cells are never scouted. Land past the border shows what the last seen strip shows.
 vec2 uv=map_uv(clamp(p,vec2(4.-span*.5),vec2(span*.5-4.)));
 float s=texture(vision,uv).r;
 return smoothstep(0.,.39,s)*(.26+.74*smoothstep(.38,.98,s));
}
