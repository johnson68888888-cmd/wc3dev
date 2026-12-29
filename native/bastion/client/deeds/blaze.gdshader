// Throw individual tongues of fire up along a line or ring.
// Raw row as in wall.gdshaderinc: x z yaw rx / rz high out age / rise hang fall seed, then far end delay
// and lens scale. The mesh is a sheaf of strips (fire/hearth.gd), VERTEX.z the number of a tongue.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,skip_vertex_transform,
 cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://deeds/instance_row.gdshaderinc"
#include "res://fire/fire.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform float many=240.;
// Its colour where it goes out, in the body and at the root.
uniform vec3 low;
uniform vec3 mid;
uniform vec3 hot;
// 0..1 lets the tips fall over outwards.
uniform float curl=0.;
// x, z of the shadow it burns in, its radius, whether there is one; the way she looked. The fire parts for her lanes.
uniform vec4 at_;
uniform vec4 mood;
varying vec4 flow;
varying vec4 state;
float ring_lift(float age,vec4 l,out float drop,out float thrown){
 drop=clamp((age-l.x-l.y)/l.z,0.,1.);
 float up=1.-clamp(age/l.x,0.,1.);
 float lift=(1.-up*up*up)*(1.-drop*drop);
 thrown=clamp(age/(l.x+l.y+l.z),0.,1.);
 return lift;
}
float lane_open(vec2 foot){
 float open=1.;
 if(at_.w>.001){
  vec2 lane=foot-at_.xy;
  open=smoothstep(0.,1.6,abs(abs(lane.x*cos(mood.x)-lane.y*sin(mood.x))-8.)-1.7);
 }
 return open;
}
float tongue_count(vec4 a,vec4 b,out float size){
 size=sqrt(.5*(a.w*a.w+b.x*b.x));
 return clamp(TAU*size*(9./(1.+.22*b.y)),26.,many);
}
void vertex(){
 vec4 a=instance_row(MODEL_MATRIX,0);
 vec4 b=instance_row(MODEL_MATRIX,1);
 vec4 l=instance_row(MODEL_MATRIX,2);
 float glass=INSTANCE_CUSTOM.y>0.?INSTANCE_CUSTOM.y:1.;
 float id=VERTEX.z,s=UV.x,w=UV.y*2.-1.,seed=l.w;
 float r1=dice(vec2(id+.37,seed)),r2=dice(vec2(id*1.7+3.1,seed+7.));
 // Every tongue burns out and starts again somewhere near.
 float turn=b.w*mix(1.5,3.1,r1)+r2*7.;
 float lap=floor(turn),u=turn-lap;
 float c=dice(vec2(id+lap*.61,seed+1.3)),d=dice(vec2(id+lap*.37,seed+4.9)),e=dice(vec2(id*2.3+lap*.83,seed+9.7));
 // As many as its length can carry, or they run together into one glowing drum.
 float size;
 float count=tongue_count(a,b,size);
 float angle=TAU*(id+c*1.6)/count-PI;
 vec2 round_=vec2(sin(angle),cos(angle));
 float age=b.w-INSTANCE_CUSTOM.x*(round_.y*.5+.5);
 float drop,thrown;
 float lift=ring_lift(age,l,drop,thrown);
 // Half of them keep to the ground, the others fill the height above.
 float rung=id-2.*floor(id*.5)<.5?0.:.62*d*d;
 // It stands in clumps, high here and low there.
 float clump=.18+1.25*slow(round_*(3.+.35*length(vec2(a.w,b.x)))+seed*.7+vec2(0.,age*.35));
 float tall=b.y*lift*clump*mix(.34+.5*e,.3+.3*e,step(.01,rung))*mix(.55,1.,smoothstep(0.,.3,u));
 float high=rung*b.y*lift*clump;
 // The fire fills the ground inside the ring as well, and what is higher up leans in to the middle.
 float inner=min(a.w,b.x);
 float deep=-(e*e*.75+rung*.55)*min(inner,2.2);
 float belly=(thrown*.8+.35)*b.z*(rung*rung+(.35+curl)*s*s*tall/max(b.y,.1));
 vec2 local=round_*vec2(a.w,b.x)+round_*(deep+belly);
 float co=cos(a.z),si=sin(a.z);
 vec2 q=a.xy+vec2(local.x*co+local.y*si,local.y*co-local.x*si);
 vec2 foot=a.xy+vec2(round_.x*a.w*co+round_.y*b.x*si,round_.y*b.x*co-round_.x*a.w*si);
 float ripple=clock*(6.+3.*r1)+r2*TAU;
 vec3 p=vec3(q.x,elevation(foot)-.06+high+s*tall+smoothstep(.5,1.,u)*tall*.22,q.y);
 p.xz+=vec2(sin(4.4*s-ripple),cos(3.7*s-ripple*1.2))*min(tall*.09,.35*glass)*s;
 vec3 eye=normalize(CAMERA_POSITION_WORLD-p);
 vec3 facing=normalize(cross(vec3(0.,1.,0.),eye)+vec3(1e-4,0.,0.));
 float twist=(c-.5)*1.1+s*(d-.5)*1.3;
 float gap=TAU*size/count;
 float half_=min(tall*(.13+.12*r2),gap*2.6+.12*tall);
 half_=max(half_,3.*distance(p,CAMERA_POSITION_WORLD)/(abs(PROJECTION_MATRIX[1][1])*VIEWPORT_SIZE.y));
 p+=(facing*cos(twist)+eye*sin(twist)*.5)*w*half_;
 float open=lane_open(foot);
 bool gone=id>=count||age<=0.||tall<.03||open<.02;
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(gone?vec3(0.,-900.,0.):p,1.);
 float grain=1./(max(glass,.2)*max(1.,.55*tall));
 flow=vec4(w*half_*7.*grain+seed*3.7+id*5.1,s*tall*1.5*grain-clock*(3.4+r1),s,w);
 state=vec4(u,smoothstep(0.,.2,u)*(1.-smoothstep(.74,1.,u))*(1.-smoothstep(.55,1.,drop))*open,rung,(r2-.62)*.75);
}
void fragment(){
 vec3 t=tongue(flow,state.x,state.y);
 float k=t.x*.92+state.w-state.z*.35;
 vec3 c=mix(low,mid,smoothstep(.02,.5,k));
 c=mix(c,hot,smoothstep(.72,1.3,k));
 ALBEDO=c*t.y*(1.-.75*t.z);
 ALPHA=t.y*mix(.72,.6,t.z);
}
