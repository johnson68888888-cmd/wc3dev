// Fire that stands in an opening of a body: single tongues, each with a life of its own, that bend away from the way it goes.
// Basis: how wide the opening is, how high it burns. fx: strength, clock, seed, unused. dye: his way in metres a second.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,skip_vertex_transform,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://fire/tongue.gdshaderinc"
varying vec4 flow;
varying vec2 state;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float reach=length(MODEL_MATRIX[0].xyz),high=length(MODEL_MATRIX[1].xyz);
 float id=VERTEX.z,s=UV.x,w=UV.y*2.-1.;
 float r1=dice(vec2(id+.37,fx.z)),r2=dice(vec2(id*1.7+3.1,fx.z+7.));
 float life=.62*mix(.7,1.5,r1);
 float turn=fx.y/life+r2*7.;
 float lap=mod(floor(turn),97.),u=fract(turn);
 float c=dice(vec2(id+lap*.61,1.3)),d=dice(vec2(id+lap*.37,4.9)),e=dice(vec2(id*2.3+lap*.83,9.7));
 vec3 out_=vec3(sin(TAU*c),0.,cos(TAU*c));
 float far=reach*sqrt(d);
 float tall=high*mix(.35,1.15,e*e)*(1.-.5*d)*mix(.6,1.,smoothstep(0.,.3,u));
 vec3 lean=vec3(0.,1.,0.)+out_*.22-vec3(COLOR.r,0.,COLOR.g)*.17;
 vec3 p=MODEL_MATRIX[3].xyz+out_*far+lean*(s*tall+u*tall*.3-.12*high);
 float ripple=fx.y*(6.+3.*r1)+r2*TAU;
 p.xz+=vec2(sin(4.4*s-ripple),cos(3.7*s-ripple*1.2))*tall*.1*s;
 vec3 eye=normalize(CAMERA_POSITION_WORLD-p);
 vec3 facing=normalize(cross(lean,eye)+vec3(1e-4,0.,0.));
 float half_=max(tall*(.14+.1*r2),2.5*distance(p,CAMERA_POSITION_WORLD)/(abs(PROJECTION_MATRIX[1][1])*VIEWPORT_SIZE.y));
 p+=facing*w*half_;
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(fx.x<.02?vec3(0.,-900.,0.):p,1.);
 flow=vec4(w*half_*7.+id*5.1,s*tall*1.7-fx.y*(3.6+r1),s,w);
 state=vec2(u,smoothstep(0.,.22,u)*(1.-smoothstep(.62,1.,u))*min(fx.x,1.));
}
void fragment(){
 vec3 t=tongue(flow,state.x,state.y);
 vec3 c=mix(vec3(.2,.022,.003),vec3(1.2,.24,.012),smoothstep(.02,.5,t.x));
 c=mix(c,vec3(2.4,1.1,.2),smoothstep(.72,1.3,t.x));
 ALBEDO=c*t.y*(1.-.75*t.z);
 ALPHA=t.y*mix(.7,.6,t.z);
}
