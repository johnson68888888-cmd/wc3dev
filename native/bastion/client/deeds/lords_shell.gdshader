// The head of the sun king's hammer once more, grown and made of fire. Raw row: the row of his body grown about the
// head, its pose, how strong it burns and where the head lies, packed.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_back,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://rim.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/poses.gdshaderinc"
uniform float clock;
varying vec3 own;
varying float off;
varying flat float power;
void vertex(){
 vec3 n;
 own=posed(VERTEX_ID,INSTANCE_CUSTOM.x,n);
 power=INSTANCE_CUSTOM.y;
 // Only the ground axes of the row are the body's: other places carry its speed.
 vec3 axis_x=vec3(MODEL_MATRIX[0][0],0.,MODEL_MATRIX[0][2]);
 mat3 turn=mat3(axis_x,vec3(0.,MODEL_MATRIX[1][1],0.),vec3(MODEL_MATRIX[2][0],0.,MODEL_MATRIX[2][2]));
 vec3 grown=turn*own;
 float k=1.+power*.91;
 vec3 head=vec3(floor(INSTANCE_CUSTOM.z/4096.),mod(INSTANCE_CUSTOM.z,4096.),INSTANCE_CUSTOM.w)/128.-16.;
 off=length(grown/k-head)*k;
 NORMAL=normalize((VIEW_MATRIX*vec4(normalize(turn*n),0.)).xyz);
 VERTEX=(VIEW_MATRIX*vec4(MODEL_MATRIX[3].xyz+grown,1.)).xyz;
}
void fragment(){
 float rim=pow(rim_light(normalize(NORMAL),VIEW),2.4);
 float fire=surge(own*47.+clock*2.1);
 float k=smoothstep(-.16,.42,fire)*.45+rim*1.41;
 float left=power*ebb(3.55,1.94,off);
 if(left<.004)discard;
 ALBEDO=(vec3(1.5,.39,.047)*k+vec3(1.,.85,.43)*rim*rim*rim)*left;
 ALPHA=.22*left;
}
