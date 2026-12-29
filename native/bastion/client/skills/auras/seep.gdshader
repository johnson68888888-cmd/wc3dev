// A raised lip forms at each fixed origin. Its sheen travels inward into the rising stream.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/auras/pulse.gdshaderinc"
varying vec3 tint;
varying vec3 state;
varying vec2 stain;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 vec3 seed=tributary(VERTEX.z,f.z);
 vec3 at=origin_of(seed,MODEL_MATRIX);
 float pulse=beat(seed,f.x);
 float theta=TAU*UV.x;
 float wave=(1.-pulse)*.39;
 float swell=1.-smoothstep(.073,.784,pulse);
 vec3 normal=radius_at(theta);
 float size=(.071+.068*seed.x+.029*swell)*f.w;
 float wobble=1.+.187*cos(3.*theta+TAU*seed.z)+.159*sin(5.*theta+wave);
 at+=normal*(size*UV.y*wobble*MODEL_MATRIX[0].x);
 float meniscus=.019*f.w*swell*exp(-UV.y*2.31)*MODEL_MATRIX[0].x;
 at.y=terrain_at(at.xz)+.033+meniscus;
 VERTEX=at;
 MODELVIEW_MATRIX=VIEW_MATRIX;
 tint=COLOR.rgb;
 state=vec3(f.w,pulse,theta);
 stain=at.xz;
}
void fragment(){
 float d=UV.y;
 float n=surf(stain*4.51);
 float w=d+.36*(n-.5);
 float taper=1.-smoothstep(.29,.93,w);
 float ridge=exp(-abs(w-.31+.169*state.y)*17.);
 float key=unit(cos(state.z+.623)+.264);
 float lip=ridge*pow(key,3.)*(1.-state.y);
 vec3 shade=mix(vec3(.021,.001,.004),vec3(.469,.002,.017),n);
 ALBEDO=tint*(shade+vec3(.817,.021,.036)*exp(-d*4.)+vec3(1.27,.781,.697)*lip);
 ALPHA=taper*state.x;
}
