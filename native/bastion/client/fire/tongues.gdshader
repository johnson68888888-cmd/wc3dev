// Small tongues that are born at the foot, climb, tear off and are born again somewhere else. Each is a bent sheet that
// only half turns to the eye, so a fire keeps its depth from above.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,skip_vertex_transform,
 cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://fire/fire.gdshaderinc"
// Fewer, broader tongues for a camera that is far away.
uniform float broad=1.;
// How many there are to a fire, and how much rarer they get in a field full of it.
uniform float count=18.;
uniform float thin=1.;
varying vec4 flow;
varying vec4 state;
struct Fuel {
 vec3 at;
 float high;
 float reach;
 float kind;
 vec2 back;
 vec3 out_dir;
};
struct Flame {
 vec3 foot;
 vec3 lean;
 float tall;
 float around;
 float veil;
 float loose;
};
Flame flame_base(Fuel fuel,float b,vec4 variation){
 float c=variation.x,d=variation.y,e=variation.z,f=variation.w;
 float around=TAU*c;
 vec3 dir=vec3(cos(around),0.,sin(around));
 float far=sqrt(d);
 vec3 foot=fuel.at+vec3(fuel.back.x,0.,fuel.back.y)*backtime;
 float tall=fuel.high*(.45+1.05*e*e);
 // On open ground a third of them are broad veils that join the slim ones into one fire.
 float veil=fuel.kind<.5?step(b,.42):0.;
 if(fuel.kind<.5)tall=fuel.high*(.5+1.1*e*e);
 float loose=fuel.kind<.5?.1:.62;
 vec3 lean=vec3(0.);
 if(fuel.kind<.5){
  foot+=dir*fuel.reach*far;
  foot.y=terrain_at(foot.xz)+.05;
  // It burns in patches and only smoulders between them, or a field of it would hide who stands in it.
  tall*=smoothstep(.4,.56,slow(foot.xz*.21+vec2(-clock*.05,clock*.04)));
  // The heart of the fire wanders, and with it the tallest tongues.
  tall*=mix(1.,.8,veil)*(.22+1.45*smoothstep(.4,.8,slow(foot.xz*.75+vec2(clock*.22,-clock*.17))));
 }else if(fuel.kind<1.5){
  foot+=dir*fuel.reach*far;
  tall*=1.25-.75*far;
  lean=-dir*fuel.reach*far*.8;
 }else if(fuel.kind<2.5){
  // Round a point of the wall or roof, along its surface.
  vec3 side=normalize(cross(fuel.out_dir,vec3(.31,.17,.94)));
  vec3 other=cross(side,fuel.out_dir);
  foot+=(side*dir.x+other*dir.z)*fuel.reach*far+fuel.out_dir*.04;
  lean=fuel.out_dir*tall*.3;
 }else if(fuel.kind<3.5){
  // Up the cone of a fir. The crown burns higher than the skirt.
  float rung=pow(f,.8);
  foot+=dir*fuel.reach*(1.-rung*.86)*(.55+.4*d);
  foot.y+=fuel.high*(.06+.86*rung);
  tall=fuel.high*(.13+.27*e)*(.8+.5*rung);
  lean=-dir*fuel.reach*.3*(1.-rung);
 }else{
  // Clinging to the shoulders, the back and the arms.
  float rung=.16+.76*pow(f,.75);
  foot+=dir*fuel.reach*(.55+.75*smoothstep(.35,.75,rung)*(1.-smoothstep(.8,.95,rung)))+vec3(0.,fuel.high*rung,0.);
  tall=fuel.high*(.13+.21*e);
  lean=(vec3(fuel.back.x,0.,fuel.back.y)*3.4)*tall;
 }
 return Flame(foot,lean,tall,around,veil,loose);
}
void vertex(){
 vec3 at=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 float reach=MODEL_MATRIX[3][0],high=MODEL_MATRIX[0][1],seed=MODEL_MATRIX[3][1];
 vec2 back=vec2(MODEL_MATRIX[0][2],MODEL_MATRIX[1][2]);
 float kind=MODEL_MATRIX[2][2];
 float power=mix(MODEL_MATRIX[2][1],MODEL_MATRIX[1][1],smoothstep(0.,.45,clock-MODEL_MATRIX[3][2]));
 vec3 out_=INSTANCE_CUSTOM.xyz;
 float id=VERTEX.z;
 float a=dice(vec2(id+.37,seed)),b=dice(vec2(id*1.7+3.1,seed+7.));
 float turn=clock*mix(1.05,2.1,a)/sqrt(max(high,.3))+b*7.;
 float lap=floor(turn),u=turn-lap;
 // Every life of a tongue has its own place, size and bend.
 float c=dice(vec2(id+lap*.61,seed+1.3)),d=dice(vec2(id+lap*.37,seed+4.9));
 float e=dice(vec2(id*2.3+lap*.83,seed+9.7)),f=dice(vec2(id*.7+lap*.29,seed+13.1));
 float s=UV.x,w=UV.y*2.-1.;
 Fuel fuel=Fuel(at,high,reach,kind,back,out_);
 Flame flame=flame_base(fuel,b,vec4(c,d,e,f));
 vec3 foot=flame.foot;
 float tall=flame.tall,loose=flame.loose,veil=flame.veil;
 float grow=smoothstep(0.,.3,u);
 float leave=smoothstep(.42,1.,u);
 tall*=mix(.35,1.,grow)*mix(.55,1.,power);
 vec2 wind=gale.xy*gale.z*.42;
 vec3 over=flame.lean+vec3(wind.x,0.,wind.y)*tall;
 float ripple=clock*(5.2+2.*a)+b*TAU;
 vec3 sway=vec3(cos(flame.around*3.),0.,sin(flame.around*3.));
 #define SPINE(q) (foot+vec3(0.,(leave*loose+q)*tall,0.)+over*(q*q+leave*loose*.8)+sway*tall*.15*q*sin(4.6*q-ripple))
 vec3 p=SPINE(s);
 // One frame for the whole tongue: following the bend would kink it where it leans at the eye.
 vec3 along=normalize(vec3(0.,tall,0.)+over);
 vec3 eye=normalize(CAMERA_POSITION_WORLD-foot);
 vec3 facing=normalize(cross(along,eye)+vec3(1e-4,0.,0.));
 float twist=(c-.5)*1.25+s*(d-.5)*1.5;
 vec3 deep=cross(along,facing);
 float wide=min(tall*(.15+.13*f),.25)*broad*mix(1.,2.6,veil);
 // Nothing thinner than a pixel and a half from the strategic view.
 float fine=2.*distance(p,CAMERA_POSITION_WORLD)/(PROJECTION_MATRIX[1][1]*VIEWPORT_SIZE.y);
 wide=max(wide,abs(fine)*1.5);
 p+=(facing*cos(twist)+deep*sin(twist))*w*wide;
 float share=step((id+.5)/count*INSTANCE_CUSTOM.w*thin,1.);
 float live=power*share*smoothstep(.05,.16,tall);
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(live>.01?p:vec3(0.,-900.,0.),1.);
 flow=vec4(w*wide*8.+seed*3.7+id*5.1,s*tall*1.75-clock*(2.9+a),s,w);
 float there=grow*(1.-smoothstep(mix(.78,.5,veil),1.,u))*smoothstep(0.,.35,live)*mix(1.,.5,veil);
 float cool=clamp(.75*sqrt(d)+.6*(a-.5),0.,1.)*(kind<.5?.8:.4);
 state=vec4(u*mix(1.,.8,veil),there,e,cool);
}
void fragment(){
 vec4 c=lick(flow,state.x,state.y,state.w);
 ALBEDO=c.rgb;
 ALPHA=c.a;
}
