// The flames of a spell: each row of the simulation library is a sheaf of small tongues instead of one picture.
// Raw row: place and width, direction and length (none: it stands), seed. The heat is in the custom data.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,skip_vertex_transform,
 cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://fire/fire.gdshaderinc"
// A low bed of fire spreads flat and wide, a flame gathers to a point.
uniform bool low=false;
varying vec4 flow;
varying vec3 state;
void vertex(){
 vec3 at=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 vec3 way=vec3(MODEL_MATRIX[0][1],MODEL_MATRIX[1][1],MODEL_MATRIX[2][1]);
 float wide=MODEL_MATRIX[3][0],high=MODEL_MATRIX[3][1],seed=MODEL_MATRIX[0][2];
 float heat=INSTANCE_CUSTOM.w;
 bool blown=dot(way,way)>.5;
 if(!blown)way=vec3(0.,1.,0.);
 float id=VERTEX.z,s=UV.x,w=UV.y*2.-1.;
 float a=dice(vec2(id+.37,seed)),b=dice(vec2(id*1.7+3.1,seed+7.));
 float turn=clock*mix(1.3,2.5,a)/sqrt(clamp(high,.35,3.))+b*7.;
 float lap=floor(turn),u=turn-lap;
 float c=dice(vec2(id+lap*.61,seed+1.3)),d=dice(vec2(id+lap*.37,seed+4.9)),e=dice(vec2(id*2.3+lap*.83,seed+9.7));
 vec3 side=normalize(cross(way,vec3(.31,.17,.94))),other=cross(side,way);
 vec3 dir=side*cos(TAU*c)+other*sin(TAU*c);
 float far=sqrt(d);
 float reach=wide*(low?.46:.27);
 // The first ones are the heart: tall and nearly always there. The rest play round its foot.
 float heart=low?0.:1.-smoothstep(1.,4.,id);
 vec3 foot=at+dir*reach*far*(1.-.6*heart);
 float rung=blown?.42*e*(1.-heart):0.;
 float tall=high*mix(.24+.5*e*(1.-.45*far),.74+.3*e,heart)*(low?1.15:1.);
 float grow=smoothstep(0.,.25,u),leave=smoothstep(.45,1.,u);
 tall*=mix(.45,1.,grow);
 foot+=way*high*rung;
 vec3 over=low?vec3(gale.x,0.,gale.y)*gale.z*tall*.3:-dir*reach*far*.75;
 vec3 sway=side*cos(TAU*b)+other*sin(TAU*b);
 float ripple=clock*(6.+3.*a)+b*TAU;
 vec3 p=foot+way*(leave*.34+s)*tall+over*s*s+sway*min(tall*.13,wide*.3)*s*sin(4.4*s-ripple);
 vec3 eye=normalize(CAMERA_POSITION_WORLD-foot);
 vec3 facing=normalize(cross(way,eye)+vec3(1e-4,0.,0.));
 float twist=(c-.5)*1.1+s*(d-.5)*1.3;
 float half_=min(tall*(.15+.11*b),wide*(.2+.2*heart));
 half_=max(half_,3.*distance(p,CAMERA_POSITION_WORLD)/(abs(PROJECTION_MATRIX[1][1])*VIEWPORT_SIZE.y));
 p+=(facing*cos(twist)+cross(way,facing)*sin(twist))*w*half_;
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(high>.02?p:vec3(0.,-900.,0.),1.);
 flow=vec4(w*half_*8.+seed*3.7+id*5.1,s*tall*1.75-clock*(3.2+a),s,w);
 state=vec3(u,grow*(1.-smoothstep(.78,1.,u))*clamp(heat*1.15,0.,1.),clamp((1.-heart)*(.25+.55*far)+.5*(a-.45),0.,1.));
}
void fragment(){
 vec4 c=lick(flow,state.x,state.y,state.z);
 ALBEDO=c.rgb;
 ALPHA=c.a;
}
