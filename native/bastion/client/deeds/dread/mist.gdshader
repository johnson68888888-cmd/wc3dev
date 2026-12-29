// Low breath round the feet of a lord: it rolls outwards, thins and is gone. Row and fx as in floor.gdshader.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,skip_vertex_transform,
 cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/embers.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform float clock;
const vec4 INK[13]={
 vec4(.05,.035,.028,.5),vec4(.12,.06,.22,.55),vec4(.16,.012,.02,.5),
 vec4(.15,.19,.035,.8),vec4(.11,.09,.115,.6),vec4(.09,.05,.03,.55),
 vec4(.07,.15,.11,.6),vec4(.05,.035,.1,.75),vec4(.05,.03,.03,.45),
 vec4(.2,.03,.045,.45),vec4(.18,.015,.02,.5),vec4(.3,.32,.34,.55),
 vec4(.17,.11,.03,.45)
};
varying flat vec4 ink;
varying flat float seed;
varying flat vec2 life;
varying vec2 at;
varying float above;
float roll(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 int k=int(fx.x+.5);
 ink=INK[k];
 vec3 foot=MODEL_MATRIX[3].xyz;
 float reach=length(MODEL_MATRIX[0].xyz),high=length(MODEL_MATRIX[1].xyz);
 float id=VERTEX.z;
 float r1=roll(vec2(id,1.3));
 float lasts=mix(3.2,5.4,r1),turn=clock/lasts+roll(vec2(id,4.1))*7.;
 float lap=mod(floor(turn),71.),u=fract(turn);
 float a=TAU*roll(vec2(id+lap,2.9)),b=roll(vec2(id-lap,5.7));
 vec3 p=foot+vec3(sin(a),0.,cos(a))*reach*mix(.25,.6,b)*(1.+.7*u)-vec3(fx.z,0.,fx.w)*u*lasts;
 float size=reach*mix(.5,.95,b)*(.6+.7*u);
 p.y=elevation(p.xz)+size*.26+high*.25*u;
 seed=id*3.7+lap;
 life=vec2(u,min(fx.y,1.2));
 at=UV*2.-1.;
 vec4 v=VIEW_MATRIX*vec4(p,1.);
 v.xy+=at*size*vec2(.75,.42);
 above=(INV_VIEW_MATRIX*v).y-p.y+size*.26;
 POSITION=PROJECTION_MATRIX*(fx.y<.03?vec4(0.,-900.,0.,1.):v);
}
void fragment(){
 float u=life.x,r=length(at);
 float n=surge(vec3(at*1.1+seed,u*1.5-clock*.12));
 float curl=swell(vec3(at*2.3+n*1.4,seed+u));
 float body=smoothstep(.05,.95,1.-r+n*.55)*ebb(1.,.6,r)*(ebb(.8,.0,abs(curl))*.7+.3);
 // It never shows where the ground cuts through it.
 float a=body*smoothstep(0.,.25,u)*ebb(1.,.35,u)*ink.a*life.y*smoothstep(0.,.35,above);
 ALBEDO=ink.rgb*dim(.6)*(.75+.35*at.y+.3*curl)*a;
 ALPHA=a;
}
