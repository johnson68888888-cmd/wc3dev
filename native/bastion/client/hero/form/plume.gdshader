// Raven feathers that come loose from the wings, rock on the air and burn to nothing before they reach the ground.
// Basis: place of the wings, their span. fx: strength, seed, 0, 0.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform float clock;
varying float shine;
varying float own;
void vertex(){
 float id=VERTEX.z+INSTANCE_CUSTOM.y;
 float life=3.4*mix(.8,1.3,random2(vec2(id,4.)));
 float turn=clock/life+random2(vec2(id,9.))*7.;
 float lap=mod(floor(turn),61.),u=fract(turn);
 float a=random2(vec2(id+lap,1.)),b=random2(vec2(id-lap,2.)),c=random2(vec2(id+lap,3.));
 float swing=sin(u*13.+c*6.);
 vec3 p=vec3((a*2.-1.)*1.25,.9*b-1.9*u,-.35*c-.1)+vec3(swing*.13,abs(swing)*.05,cos(u*9.+a*6.)*.12);
 // A narrow leaf, curled along its shaft, turning as it falls.
 vec2 q=UV-.5;
 vec3 leaf=vec3(q.x*.07,q.y*.2,abs(q.x)*.05+q.y*q.y*.12);
 float r=u*5.+a*6.,t=swing*.9+c*3.;
 leaf.yz=mat2(vec2(cos(t),sin(t)),vec2(-sin(t),cos(t)))*leaf.yz;
 leaf.xy=mat2(vec2(cos(r),sin(r)),vec2(-sin(r),cos(r)))*leaf.xy;
 VERTEX=p+leaf;
 shine=smoothstep(0.,.1,u)*(1.-smoothstep(.6,1.,u))*INSTANCE_CUSTOM.x;
 own=a;
}
void fragment(){
 vec2 q=UV*2.-1.;
 float w=.8*sqrt(max(0.,1.-q.y*q.y))*(1.-.35*q.y);
 float edge=abs(q.x)/max(w,.01);
 float barbs=cloud(vec2(q.y*9.-abs(q.x)*3.,own*20.));
 float mask=smoothstep(1.,.5,edge+.35*smoothstep(.6,.75,barbs));
 float shaft_=exp(-abs(q.x)*22.);
 // The fire eats it from the tip while it falls.
 float left=barbs*.5+.5*(1.-UV.y)-(1.-shine)*.9;
 float burn=smoothstep(.0,.05,left)*(1.-smoothstep(.05,.16,left));
 vec3 c=vec3(.03,.028,.033)*(.6+.8*barbs)+vec3(.1,.09,.09)*shaft_+vec3(2.6,.7,.1)*burn;
 float k=mask*smoothstep(0.,.04,left);
 ALBEDO=c*k;
 ALPHA=k*.95;
}
