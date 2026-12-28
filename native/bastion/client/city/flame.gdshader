// Each burning cell leans, grows and flickers on its own seed, so neighbours never line up into rows.
shader_type spatial;
render_mode blend_premul_alpha, unshaded, skip_vertex_transform, cull_disabled, depth_draw_never, shadows_disabled;
#include "res://hero/grain.gdshaderinc"
uniform float clock;
uniform float mounted=0.;
varying vec4 fire;
varying flat float lot;
void vertex() {
 fire=INSTANCE_CUSTOM;
 vec3 p=MODEL_MATRIX[3].xyz;
 lot=hash21(p.xz*1.37+fire.z);
 float other=hash21(p.zx*2.11-fire.z);
 float grow=mix(.85,1.75,lot)*(.93+.07*sin(clock*7.3+lot*31.));
 vec2 q=vec2(VERTEX.x,VERTEX.y+.5);
 if(other>.5)q.x=-q.x;
 vec3 right=INV_VIEW_MATRIX[0].xyz;
 // Only loose ground fire is scattered. Fixtures such as bowls and roofs stay on their anchor.
 float loose=step(fire.x,1.05)*(1.-mounted);
 p.xz+=(vec2(lot,other)-.5)*.86*loose;
 p+=right*(q.x*fire.y*mix(.72,1.12,other)+q.y*q.y*mix(1.,.3*fire.x,mounted)*(.23*sin(clock*.9+fire.z)+.26*(lot-.5)));
 p.y+=q.y*fire.x*1.84*grow-.055;
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(p,1.);
}
void fragment(){
 vec2 p=vec2(UV.x*2.-1.,1.-UV.y);
 float side=lot*19.+fire.z;
 vec2 st=vec2(p.x*1.7,p.y*2.7-clock*1.9)+side;
 float n=turbulence(st);
 float micro=grain(st*3.4-vec2(.3,2.1*clock));
 float x=p.x+(n-.5)*(.3+p.y*1.25);
 float body=1.-abs(x)*1.12-p.y*1.5+(n-.53)*1.02+(micro-.55)*.42;
 float a=smoothstep(.04,.3,body)*smoothstep(0.,.09,p.y)*fire.w;
 float smoke=.5*smoothstep(.34,.67,n)*smoothstep(.22,.74,p.y)*(1.-smoothstep(.62,.99,p.y));
 float opacity=(a+smoke*(1.-a))*smoothstep(0.,.3,1.-abs(p.x));
 ALBEDO=mix(vec3(.04,.035,.033),heat(body*.78+.15*micro)*.92,a)*opacity;
 ALPHA=opacity;
}
