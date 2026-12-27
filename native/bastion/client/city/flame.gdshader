shader_type spatial;
render_mode blend_premul_alpha, unshaded, skip_vertex_transform, cull_disabled, depth_draw_never, shadows_disabled;
#include "res://hero/grain.gdshaderinc"
uniform float clock;
varying vec4 fire;
void vertex() {
 fire=INSTANCE_CUSTOM;
 vec3 p=MODEL_MATRIX[3].xyz;
 vec2 q=vec2(VERTEX.x,VERTEX.y+.5);
 vec3 right=INV_VIEW_MATRIX[0].xyz;
 p+=right*(q.x*fire.y+q.y*q.y*.23*sin(clock*.9+fire.z))+vec3(0.,q.y*fire.x*1.84-.055,0.);
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(p,1.);
}
void fragment(){
 vec2 p=vec2(UV.x*2.-1.,1.-UV.y);
 vec2 st=vec2(p.x*1.9,p.y*3.5-clock*2.37)+fire.z;
 float n=turbulence(st);
 float micro=grain(st*3.2-vec2(.3,1.8*clock));
 float x=p.x+(n-.5)*(.45+p.y*.92);
 float body=1.-abs(x)*.98-p.y*1.64+(n-.53)*.86+(micro-.55)*.34;
 float a=smoothstep(.04,.26,body)*smoothstep(0.,.07,p.y)*fire.w;
 float smoke=.42*smoothstep(.34,.67,n)*smoothstep(.15,.7,p.y)*(1.-smoothstep(.58,.97,p.y));
 float opacity=(a+smoke*(1.-a))*smoothstep(0.,.24,1.-abs(p.x));
 ALBEDO=mix(vec3(.047,.04,.037),heat(body*.85+.11*micro)*.94,a)*opacity;
 ALPHA=opacity;
}
