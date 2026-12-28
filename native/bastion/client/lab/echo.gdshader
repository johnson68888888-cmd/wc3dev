// Each echo is a past pose of the actual skeleton. It dissolves at the silhouette as it loses speed.
shader_type spatial;
render_mode unshaded,blend_mix,cull_back,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D poses:filter_nearest,repeat_disable;
uniform int width;
uniform int rows;
uniform float pose;
uniform float energy;
uniform vec3 hue;
uniform float age;
varying vec3 local;
varying float light;
vec3 sample_pose(int index,int frame){
 return texelFetch(poses,ivec2(index%width,index/width+frame*rows),0).xyz;
}
void vertex(){
 int i=int(pose);
 vec3 p=sample_pose(VERTEX_ID,i);
 vec3 q=sample_pose(VERTEX_ID,i+(fract(pose)>.0001?1:0));
 local=mix(p,q,fract(pose));
 float n=vl(local.yz*vec2(7.6,2.1)+vec2(age,age*5.));
 light=.26+.86*n;
 VERTEX=local-vec3(.0,.0,.08)*n*n;
}
void fragment(){
 vec2 p=local.zy*vec2(1.67,5.3)+vec2(age*2.6,-age*.3);
 float fade=surf(p);
 float lines=cloud(p*vec2(3.31,4.71));
 float spark=smoothstep(.72,.87,lines+.38*(fade-.5));
 float keep=smoothstep(.24,.52,fade+.11*local.z);
 ALBEDO=hue*(.36+.51*fade+.24*light+.87*spark);
 ALPHA=energy*keep*(.78+.46*lines);
}
