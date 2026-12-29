// Solid things that hang or fall round a lord: feathers, petals, splinters of glass or bone, ash. Row and fx as in
// floor.gdshader. They are lit by the day like everything else on the field.
shader_type spatial;
render_mode cull_disabled,skip_vertex_transform,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://deeds/dread/tone.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform float clock;
// How many, metres long, its width to its length, and whether it falls (1) or hangs and climbs (-1).
const vec4 WAY[13]={
 vec4(9.,.13,.7,-1.),vec4(0.),vec4(0.),
 vec4(0.),vec4(13.,.42,.3,1.),vec4(8.,.17,.6,-1.),
 vec4(12.,.27,.36,-1.),vec4(16.,.42,.27,-1.),vec4(12.,.24,.45,-1.),
 vec4(18.,.2,.82,1.),vec4(14.,.2,.8,1.),vec4(11.,.22,.55,-1.),
 vec4(0.)
};
const vec3 SKIN[13]={
 vec3(.035,.028,.024),vec3(0.),vec3(0.),
 vec3(0.),vec3(.022,.018,.026),vec3(.03,.022,.02),
 vec3(.42,.36,.26),vec3(.016,.013,.03),vec3(.03,.02,.018),
 vec3(.34,.006,.018),vec3(.26,.003,.01),vec3(.3,.32,.35),
 vec3(0.)
};
varying flat vec4 fx;
varying flat float own;
void vertex(){
 fx=INSTANCE_CUSTOM;
 int k=int(fx.x+.5);
 vec4 way=WAY[k];
 vec3 foot=MODEL_MATRIX[3].xyz;
 float reach=length(MODEL_MATRIX[0].xyz),high=length(MODEL_MATRIX[1].xyz)*2.2;
 float id=VERTEX.z;
 own=random2(vec2(id,2.3));
 float life=(way.w>0.?6.:7.)*mix(.75,1.3,own);
 float turn=clock/life+random2(vec2(id,6.1))*9.;
 float lap=mod(floor(turn),83.),u=fract(turn);
 float a=random2(vec2(id+lap,3.7)),b=random2(vec2(id-lap,1.7)),c=random2(vec2(id+lap*1.3,4.3));
 float r=reach*mix(.45,1.05,sqrt(b));
 float angle=TAU*a+u*(way.w>0.?1.5:.8)*(c>.5?1.:-1.);
 vec3 p=foot+vec3(sin(angle)*r,0.,cos(angle)*r)-vec3(fx.z,0.,fx.w)*life*u;
 // What falls rocks from side to side. What hangs climbs a little and stands.
 float t=clock*mix(.7,1.5,c)+id;
 float y=way.w>0.?high*mix(.6,1.1,c)*(1.-u*1.12):high*(.1+.75*c*(.5+.5*u))+.12*sin(t);
 y=max(y,.03);
 float lies=way.w>0.?smoothstep(.12,.0,y-.03):0.;
 p.xz+=vec2(sin(t*1.7),cos(t*1.3))*(way.w>0.?.32*(1.-lies):.05);
 p.y=elevation(p.xz)+y;
 float diameter=way.y*1.5*mix(.55,1.35,own)*clamp(high*.14,.6,1.6);
 float size=diameter*smoothstep(0.,.1,u)*(1.-smoothstep(.93,1.,u))*step(id,way.x-.5)*step(.03,fx.y);
 float spin=way.w>0.?t*1.3*(1.-lies):t*.6;
 vec3 y_=normalize(mix(vec3(sin(spin)*cos(id),.45+.5*cos(spin*.8),sin(spin)*sin(id)),vec3(cos(id),.05,sin(id)),lies));
 vec3 x_=normalize(cross(y_,vec3(cos(id*3.+spin*.5),.2-lies*3.,sin(id*3.+spin*.5))));
 vec3 z_=cross(x_,y_);
 // The leaf is bowed along its width.
 float bow=UV.x*2.-1.;
 vec3 q=p+(x_*(UV.x-.5)*way.z+y_*(UV.y-.5)+z_*bow*bow*way.z*.22)*size;
 VERTEX=(VIEW_MATRIX*vec4(q,1.)).xyz;
 NORMAL=(VIEW_MATRIX*vec4(normalize(z_-x_*bow*.7),0.)).xyz;
}
void fragment(){
 int k=int(fx.x+.5);
 vec2 p=UV*2.-1.;
 float n=cloud(UV*9.+own*37.);
 float shape,edge;
 if(k==4){
  // A feather: a quill, and vanes torn here and there.
  float vane=.95*pow(max(1.-p.y*p.y,0.),.6)*(p.y<0.?1.:.8);
  float barb=fract(UV.y*17.-abs(p.x)*4.);
  shape=vane-abs(p.x)-smoothstep(.62,.8,n)*.7*abs(p.x)-step(.82,barb)*abs(p.x)*.5;
  shape=max(shape,.07-abs(p.x));
  edge=abs(p.x);
 }else if(k==9||k==10){
  // A petal, notched at its broad end.
  float half_=.98*sqrt(max(1.-pow(abs(p.y*.95-.18),2.2),0.))*mix(.45,1.,smoothstep(-1.,.3,p.y));
  shape=half_-abs(p.x)-smoothstep(.86,1.,p.y)*(1.-smoothstep(0.,.4,abs(p.x)));
  edge=length(p*vec2(.8,.6));
 }else{
  // A splinter: straight breaks, no two the same.
  float lean=(own-.5)*.7;
  shape=min(1.-abs(p.x+p.y*lean)*1.15-abs(p.y)*(.75+.5*own),.78+own*.2-p.x*.6-p.y*(.3+.5*own));
  edge=1.-clamp(shape*4.,0.,1.);
 }
 if(shape<.02)discard;
 if(!FRONT_FACING)NORMAL=-NORMAL;
 float facet=k==4||k>=9&&k<=10?0.:step(p.x*(own*2.-1.)+p.y*.4,0.);
 ALBEDO=SKIN[k]*(.75+.5*n)*(1.+facet*.9)*(k==9||k==10?mix(1.25,.55,smoothstep(.2,.95,edge)):1.);
 ROUGHNESS=k==7||k==9||k==10?.28:.75;
 SPECULAR=k==7?.8:.4;
 // Heat or cold light still sits in the broken rim.
 float lit=k==4||k==9||k==10?0.:k==6?.25:k==11?.2:.75;
 EMISSION=MID[k]*edge*edge*lit*(.6+.4*sin(clock*2.+own*20.))*min(fx.y,1.);
}
