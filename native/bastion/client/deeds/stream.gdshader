// A stretch of running water with a round body. Raw row: its two ends and the point it bends towards, with the widths, the
// metres run before it, its length, seed, how white it is and how much of it there is. Stretches of one stream join.
shader_type spatial;
render_mode blend_mix,cull_back,depth_draw_never,skip_vertex_transform,shadows_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/brine.gdshaderinc"
uniform float clock;
varying vec3 spot;
varying vec3 out_;
varying vec4 skin;
varying flat vec4 own;
void vertex(){
 vec4 a=vec4(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0],MODEL_MATRIX[3][0]);
 vec4 c=vec4(MODEL_MATRIX[0][1],MODEL_MATRIX[1][1],MODEL_MATRIX[2][1],MODEL_MATRIX[3][1]);
 vec4 b=vec4(MODEL_MATRIX[0][2],MODEL_MATRIX[1][2],MODEL_MATRIX[2][2],MODEL_MATRIX[3][2]);
 own=INSTANCE_CUSTOM;
 float t=UV.y;
 vec3 p=mix(mix(a.xyz,c.xyz,t),mix(c.xyz,b.xyz,t),t);
 vec3 d=normalize(mix(c.xyz-a.xyz,b.xyz-c.xyz,t)+vec3(1e-5));
 vec3 side=normalize(cross(d,vec3(.31,.21,.93)));
 vec3 up=cross(side,d);
 float ca=cos(UV.x),sa=sin(UV.x);
 float wide=mix(a.w,c.w,t),run=b.w+own.x*t;
 float bulk=swell(vec3(ca*.9,sa*.9,run*1.9-clock*3.4)+own.y);
 float fold=swell(vec3(ca*2.1,sa*2.1,run*3.6-clock*5.2)-own.y);
 out_=side*ca+up*sa;
 spot=p+out_*wide*(1.+bulk*1.1+fold*.5);
 // Metres round it and along it, so that folds keep their size on a thick and a thin one.
 skin=vec4(ca,sa,run,wide);
 VERTEX=(VIEW_MATRIX*vec4(spot,1.)).xyz;
 NORMAL=normalize((VIEW_MATRIX*vec4(out_,0.)).xyz);
}
void fragment(){
 vec3 q=vec3(skin.xy*1.5,skin.z*1.6-clock*4.2)+own.y;
 float flow=swell(q);
 float strand=swell(vec3(skin.xy*4.2,skin.z*2.1-clock*5.6)-own.y);
 float fine=swell(vec3(skin.xy*8.,skin.z*7.-clock*9.)+own.y);
 vec3 eye=normalize(CAMERA_POSITION_WORLD-spot);
 float face=clamp(dot(normalize(out_),eye),0.,1.);
 vec3 n=normalize(out_+vec3(flow,strand,-flow)*.6+fine*.25);
 float foam=smoothstep(.15,.7,strand*.75+fine*.4+flow*.3+own.z);
 // Where little is left it parts into threads.
 float cover=smoothstep(.0,.35,face*.7+flow*.5+strand*.45+fine*.2-.42+own.w*.8)*smoothstep(0.,.18,own.w);
 if(cover<.02)discard;
 vec3 v=normalize(mat3(VIEW_MATRIX)*n);
 ALBEDO=FOAM*foam;
 NORMAL=v;
 ROUGHNESS=mix(.07,.8,foam);
 SPECULAR=.45;
 EMISSION=through(SCREEN_UV,v,VIEW,-VERTEX.z,min(skin.w*5.,1.),foam)+FOAM*foam*.05*dim(.2);
 ALPHA=cover*.94;
}
