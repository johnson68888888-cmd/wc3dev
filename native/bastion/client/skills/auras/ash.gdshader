// Hot soot rises off a former vent, catches the firelight from below and diffuses in the draught.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_premul_alpha,depth_draw_never,shadows_disabled;
#include "res://skills/auras/hearth.gdshaderinc"
varying vec4 smoke;
varying vec4 tint;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 vec3 seed;
 vec3 p=fissure(VERTEX.z,f.z,MODEL_MATRIX,seed);
 float u=unit((f.x-.114-.237*seed.x)*1.59);
 float w=.117+.213*u;
 p+=vec3(p.z+.34*p.x,.73,.34*p.z-p.x)*u*(.18+.524*seed.y);
 p.x+=u*.043*sin(8.342*u+TAU*seed.z);
 vec3 world=terrain_space(p,MODEL_MATRIX);
 vec4 view=VIEW_MATRIX*vec4(world,1.);
 view.xy+=(UV-.5)*w*length(MODEL_MATRIX[0].xyz);
 POSITION=PROJECTION_MATRIX*view;
 smoke=vec4(u,seed.x,seed.y,seed.z);
 tint=vec4(COLOR.rgb,open_ground(world.xz,MODEL_MATRIX));
}

void fragment(){
 float u=smoke.x;
 vec2 p=UV*2.-1.;
 float n=surf(p*1.48+smoke.yz*8.17-u*vec2(.47,1.28));
 float v=surf(p*3.01+n+smoke.w*5.);
 float d=dot(p,p);
 float w=cloud(p*8.16+v-u*vec2(.31,1.32));
 float body=.73*n+.397*v+.21*w-.527*d;
 float alpha=smoothstep(.141,.627,body)*windowed(u,.38)*.241*tint.a;
 vec3 soot=vec3(.067,.061,.059)*(.281+.697*n+.172*w);
 float hot=pow(unit(1.-u-.427*p.y),3.);
 ALBEDO=tint.rgb*(soot+vec3(1.24,.217,.021)*hot*(.47+.76*v))*alpha;
 ALPHA=alpha;
}
