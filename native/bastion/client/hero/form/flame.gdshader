// Fire that leaves an awakened hero's armour and weapon. Its tongues spring from a line and lie down behind him.
// Basis: x the line they spring from, y the way they burn times their length, z how far the wind of his walk lays them.
// fx: kind (0 gold, 1 forge, 2 blood, 3 frost), strength, seed, breadth.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,skip_vertex_transform,
 cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://fire/tongue.gdshaderinc"
uniform float clock;
varying vec4 flow;
varying flat vec4 fx;
varying vec2 state;
void vertex(){
 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*3.7,s=UV.x,w=UV.y*2.-1.;
 float r1=dice(vec2(id+.37,2.)),r2=dice(vec2(id*1.7+3.1,7.));
 float life=.62*mix(.65,1.4,r1);
 float turn=clock/life+r2*7.;
 float lap=floor(turn),u=turn-lap;
 float c=dice(vec2(id+mod(lap,97.)*.61,1.3)),e=dice(vec2(id*2.3+mod(lap,97.)*.83,9.7));
 float tall=mix(.4,1.,e*e)*(.55+.6*u);
 vec3 up=MODEL_MATRIX[1].xyz*tall;
 vec3 p=MODEL_MATRIX[3].xyz+MODEL_MATRIX[0].xyz*(c-.5)+up*(s+u*.22-.1)+MODEL_MATRIX[2].xyz*s*s;
 float long=length(up);
 float ripple=clock*(6.+3.*r1)+r2*TAU;
 p+=vec3(sin(4.6*s-ripple),0.,cos(3.9*s-ripple*1.2))*long*.1*s;
 vec3 eye=normalize(CAMERA_POSITION_WORLD-p);
 vec3 lean=up+MODEL_MATRIX[2].xyz*2.*s;
 vec3 facing=normalize(cross(lean,eye)+vec3(1e-4,0.,0.));
 float pixel_width=2.*distance(p,CAMERA_POSITION_WORLD)/(abs(PROJECTION_MATRIX[1][1])*VIEWPORT_SIZE.y);
 float half_=max(long*fx.w*(.8+.5*r2),pixel_width);
 p+=facing*w*half_;
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(fx.y<.02?vec3(0.,-900.,0.):p,1.);
 flow=vec4(w*half_*9.+id*5.1,s*long*2.4-clock*(3.6+r1),s,w);
 state=vec2(u,smoothstep(0.,.2,u)*(1.-smoothstep(.55,1.,u))*fx.y);
}
void fragment(){
 int kind=int(fx.x+.5);
 vec3 t=tongue(flow,state.x,state.y);
 vec3 low=kind==0?vec3(.2,.08,.01):kind==1?vec3(.2,.025,.003):kind==2?vec3(.09,.001,.004):vec3(.004,.03,.12);
 vec3 mid=kind==0?vec3(1.05,.55,.14):kind==1?vec3(1.15,.27,.014):kind==2?vec3(.85,.018,.02):vec3(.03,.32,.95);
 vec3 hot=kind==0?vec3(2.2,1.6,.75):kind==1?vec3(2.4,1.15,.25):kind==2?vec3(2.2,.3,.15):vec3(.7,1.7,2.4);
 vec3 c=mix(mix(low,mid,smoothstep(.02,.5,t.x)),hot,smoothstep(.75,1.35,t.x));
 ALBEDO=c*t.y*(1.-.7*t.z);
 ALPHA=t.y*(kind==2?.8:.5);
}
