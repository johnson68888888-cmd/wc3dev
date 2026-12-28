// Fire, soul or dark that stands up off the ground round a lord. Each tongue lives for a moment and starts again
// elsewhere; what he walks away from stays behind. Row and fx as in floor.gdshader.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,skip_vertex_transform,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://fire/tongue.gdshaderinc"
#include "res://deeds/dread/tone.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform float clock;
// How many of the strips each kind uses, how tall, how slow, how much they lean round him.
const vec4 WAY[13]={vec4(30.,1.,.95,.1),vec4(24.,1.25,1.7,.5),vec4(0.),vec4(0.),vec4(14.,.9,2.1,-.35),vec4(20.,.7,1.,.1),vec4(30.,1.15,1.35,.3),vec4(26.,1.2,1.6,.65),vec4(34.,1.15,.9,.5),vec4(0.),vec4(16.,.8,1.3,-.35),vec4(12.,.6,.8,.1),vec4(0.)};
varying vec4 flow;
varying flat vec4 fx;
varying vec3 state;
void vertex(){
 fx=INSTANCE_CUSTOM;
 int k=int(fx.x+.5);
 vec4 own=WAY[k];
 vec3 foot=MODEL_MATRIX[3].xyz;
 float reach=length(MODEL_MATRIX[0].xyz),high=length(MODEL_MATRIX[1].xyz);
 float id=VERTEX.z,s=UV.x,w=UV.y*2.-1.;
 float r1=dice(vec2(id+.37,fx.x)),r2=dice(vec2(id*1.7+3.1,fx.x+7.));
 float life=max(own.z,.1)*mix(.7,1.4,r1);
 float turn=clock/life+r2*7.;
 float lap=floor(turn),u=turn-lap;
 float c=dice(vec2(id+mod(lap,97.)*.61,1.3)),d=dice(vec2(id+mod(lap,97.)*.37,4.9)),e=dice(vec2(id*2.3+mod(lap,97.)*.83,9.7));
 // They stand in three or four clumps that wander, not evenly round him.
 float angle=TAU*(floor(c*4.)+.55*fract(c*4.)*fract(c*4.)+.13*sin(clock*.11+floor(c*4.)*2.))/4.+clock*.05;
 vec3 out_=vec3(sin(angle),0.,cos(angle));
 float far=reach*mix(.3,.98,sqrt(d));
 float tall=high*mix(.24,1.,e*e)*(1.-.5*d)*own.y;
 vec3 p=foot+out_*far-vec3(fx.z,0.,fx.w)*u*life;
 p.y=elevation(p.xz)-.04;
 vec3 lean=vec3(0.,1.,0.)+cross(vec3(0.,1.,0.),out_)*own.w*.6-out_*max(-own.w,0.)*.5;
 p+=lean*s*tall+vec3(0.,u*tall*.22,0.);
 float ripple=clock*(k==0||k==5||k==8?6.+3.*r1:2.6+r1)+r2*TAU;
 p.xz+=vec2(sin(4.4*s-ripple),cos(3.7*s-ripple*1.2))*tall*.09*s;
 vec3 eye=normalize(CAMERA_POSITION_WORLD-p);
 vec3 facing=normalize(cross(lean,eye)+vec3(1e-4,0.,0.));
 float half_=tall*(.13+.1*r2);
 half_=max(half_,2.5*distance(p,CAMERA_POSITION_WORLD)/(abs(PROJECTION_MATRIX[1][1])*VIEWPORT_SIZE.y));
 p+=(facing*cos((c-.5)*1.2+s*(d-.5))+eye*sin(s*(d-.5))*.4)*w*half_;
 bool none=fx.y<.03||id>=own.x*clamp(.4+.6*fx.y,0.,1.);
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(none?vec3(0.,-900.,0.):p,1.);
 float grain=1./max(1.,.6*tall);
 flow=vec4(w*half_*8.*grain+id*5.1,(s*tall*2.*grain-clock*(k==0||k==5||k==8?3.4:1.5)-r1*clock),s,w);
 state=vec3(u,smoothstep(0.,.25,u)*(1.-smoothstep(.6,1.,u))*min(fx.y,1.),k==11&&c>.5?1.:0.);
}
void fragment(){
 int k=int(fx.x+.5);
 vec3 t=tongue(flow,state.x,state.y);
 vec3 mid=k==11&&state.z<.5?vec3(.05,.3,1.1):MID[k],hot=k==11&&state.z>.5?vec3(2.3,1.05,.22):HOT[k];
 // The fire of the eclipsed god is dark at its ends and violet at its root now and then.
 if(k==8)mid=mix(mid,vec3(.38,.08,.75),smoothstep(.55,.8,cloud(flow.xy*.3+3.))*.7);
 vec3 c=mix(mix(LOW[k],mid,smoothstep(.02,.5,t.x)),hot,smoothstep(.75,1.35,t.x));
 float body=k==7?.92:k==1||k==6?.5:.66;
 ALBEDO=c*t.y*(1.-.7*t.z);
 ALPHA=t.y*body;
}
