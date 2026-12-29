// The field under the last bell. Time stands still on it: the ground goes dark, bodies turn to silver and
// only brass keeps
// its colour. Resolved against depth. Raw row: foot of its middle, radius, seconds since time stopped, how
// much is felt.
shader_type spatial;
render_mode blend_mix,unshaded,
 cull_disabled,depth_draw_never,depth_test_disabled,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/instance_row.gdshaderinc"
#include "res://depth.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
uniform sampler2D seen:hint_screen_texture,repeat_disable,filter_linear;
uniform sampler2D behind:hint_depth_texture,repeat_disable,filter_nearest;
const float LOCK=.7;
varying flat vec4 field;
varying flat vec2 own;
void vertex(){
 field=instance_row(MODEL_MATRIX,0);
 own=vec2(MODEL_MATRIX[0][1],MODEL_MATRIX[1][1]);
 POSITION=vec4(VERTEX.xy*2.,1.,1.);
}
vec3 still(vec3 c,float r,float height){
 float raised=smoothstep(.065,.69,height),edge=raised*.16+.13;
 float shown=smoothstep(-.024,0.,own.x)*ebb(.12,0.,own.x-LOCK);
 float mask=ebb(edge,-edge,r-1.)*shown;
 float lum=dot(c,vec3(.213,.715,.072));
 float gold=smoothstep(.084,.53,c.r-c.b*1.07)*smoothstep(.06,.51,lum);
 vec3 low=vec3(.23,.191,.26)*lum+vec3(.005,.003,.01);
 vec3 silver=vec3(.62,.71,.84)*lum*1.18+smoothstep(.046,.38,lum)*vec3(.62,.56,.49)+c*.15;
 vec3 dye=mix(mix(low,silver,raised),c*1.08,gold);
 return mix(c,dye,mask);
}
void fragment(){
 if(own.y<.001)discard;
 vec4 q=view_depth(INV_PROJECTION_MATRIX,SCREEN_UV,texture(behind,SCREEN_UV).r);
 vec3 spot=(INV_VIEW_MATRIX*vec4(q.xyz/q.w,1.)).xyz;
 vec3 p=(spot-field.xyz)/field.w,eye=(INV_VIEW_MATRIX[3].xyz-field.xyz)/field.w;
 vec3 ray=normalize(p-eye);
 float along=-dot(ray,eye),r=length(p.xz);
 vec3 foot=eye+ray*along;
 float d=length(foot);
 // Its border is ragged, as if it seeped out through the ground.
 float a=atan(p.z,p.x);
 r*=1.+.1*swell(vec3(cos(a),sin(a),.3)*2.3+field.x)+.05*swell(vec3(cos(a),sin(a),.7)*7.);
 if(d>1.3&&r>1.3)discard;
 vec3 c=still(textureLod(seen,SCREEN_UV,0.).rgb,r,spot.y-field.y);
 ALBEDO=c;
 ALPHA=1.;
}
