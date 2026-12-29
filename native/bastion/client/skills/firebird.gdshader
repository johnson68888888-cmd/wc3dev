// The falcon's real wing strokes carry bands of dark ember, red feather and incandescent gold.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/furnace.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
uniform sampler2D poses:filter_nearest,repeat_disable;
uniform int width;
uniform int rows;
uniform vec3 centre;
varying vec3 tint;
varying vec4 f;
varying vec3 body;
vec3 pose_point(int n,int at){
 return texelFetch(poses,ivec2(n%width,at*rows+n/width),0).xyz;
}
void vertex(){
 f=INSTANCE_CUSTOM;
 tint=COLOR.rgb;
 int slot=int(f.x);
 body=mix(pose_point(VERTEX_ID,slot),pose_point(VERTEX_ID,slot+1),fract(f.x))-centre;
 VERTEX=body;
}
void fragment(){
 vec3 base=texture(paint,UV).rgb;
 vec3 norm=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 float rim=pow(unit(1.-abs(dot(norm,VIEW))),2.41);
 float flow=field(body*2.39+vec3(f.y*2.87,.0,.0));
 float scale=field(body*12.7+.36);
 float c=unit(length(base));
 float heat=.106+.193*c+.42*rim+.397*flow+.132*scale;
 float line=exp(-abs(scale-.54)*53.);
 float chest=exp(-.61*length(body*vec3(1.42,1.47,3.61)));
 vec3 fire=coals(heat+.211*chest);
 ALBEDO=vec3(.071,.004,.003)+base*vec3(.38,.144,.016);
 EMISSION=tint*(fire*(.53+.74*rim)+vec3(1.62,.387,.017)*line*.54);
 ROUGHNESS=.48;
}
