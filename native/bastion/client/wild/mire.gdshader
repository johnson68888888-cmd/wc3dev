// Soil that has drunk blood. It lies dark and wet, and the hollows fill and shine. fx: how full, spread 0..1, seed, clock.
shader_type spatial;
render_mode blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec2 at;
varying vec2 pos;
varying flat vec4 fx;
varying flat vec2 size;
void vertex(){
 fx=INSTANCE_CUSTOM;
 size=vec2(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[2].xyz));
 VERTEX.xz*=1.1;
 pos=VERTEX.xz*size;
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.03+.01*fract(fx.z*.37)-MODEL_MATRIX[3].y;
 NORMAL=vec3(0.,1.,0.);
}
float hollow(vec2 p){return surf(p*.95+3.)*.72+.28*surf(p*3.1);}
void fragment(){
 float r=min(size.x,size.y);
 float d=length(max(abs(pos)-(size-vec2(r)),0.))/r;
 float n=surf(at*1.2+fx.z);
 float rim=d+.8*(n-.5);
 float cover=1.-smoothstep(fx.y*.9-.45,fx.y*.9,rim);
 if(cover<.004)discard;
 float h=hollow(at);
 float level=mix(.36,.52,fx.x)-.14*smoothstep(.2,1.,rim/max(fx.y,.05));
 float pool=1.-smoothstep(level-.012,level+.006,h);
 float shore=1.-smoothstep(level,level+.07,h);
 vec2 e=vec2(.07,0.);
 vec2 ripple=vec2(cloud(at*3.+fx.w*.12),cloud(at*3.+7.-fx.w*.1))-.5;
 vec2 ground=vec2(h-hollow(at+e),h-hollow(at+e.yx))*7.;
 vec3 up=normalize(vec3(mix(ground,ripple*.12,pool),1.).xzy);
 NORMAL=normalize((VIEW_MATRIX*vec4(up,0.)).xyz);
 ALBEDO=mix(mix(vec3(.045,.012,.009),vec3(.03,.002,.003),shore),vec3(.055,.0008,.0015),pool);
 ROUGHNESS=mix(mix(.85,.3,shore),.06,pool);
 SPECULAR=mix(.3,.5,pool);
 EMISSION=vec3(.012,.0002,.0004)*pool*fx.x;
 ALPHA=cover*max(mix(.62,.88,shore)*smoothstep(0.,.35,cover),pool*.96);
}
