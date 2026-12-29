// Hot soot rises off a former vent, catches the firelight from below and diffuses in the draught.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_premul_alpha,depth_draw_never,shadows_disabled;
#include "res://skills/auras/hearth.gdshaderinc"
varying vec4 smoke;
varying vec3 tint;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 vec3 seed;
 vec3 p=fissure(VERTEX.z,f.z,MODEL_MATRIX,seed);
 float u=unit((f.x-.114-.237*seed.x)*1.59);
 float w=.156+.271*u;
 p+=vec3(.271*u*u,.71*u,-.12*u)*(.44+.69*seed.y);
 VERTEX=p;
 vec4 view=MODELVIEW_MATRIX*vec4(p,1.);
 view.xy+=(UV-.5)*w*length(MODEL_MATRIX[0].xyz);
 POSITION=PROJECTION_MATRIX*view;
 smoke=vec4(u,seed.x,seed.y,seed.z);
 tint=COLOR.rgb;
}

void fragment(){
 float u=smoke.x;
 vec2 p=UV*2.-1.;
 float n=surf(p*1.48+smoke.yz*8.17-u*vec2(.47,1.28));
 float v=surf(p*3.01+n+smoke.w*5.);
 float d=dot(p,p);
 float alpha=smoothstep(.12,.62,n+.17*v-.47*d)*windowed(u,.34)*.39;
 vec3 soot=vec3(.054,.049,.051)*(.47+.49*n);
 float hot=pow(unit(1.-u-.427*p.y),3.);
 ALBEDO=tint*(soot+vec3(1.32,.226,.028)*hot)*alpha;
 ALPHA=alpha;
}
