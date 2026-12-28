// What flies and what hangs in the air, value for value as in the web game: crescents of star ink or drawn silver, black
// cuts, the star seal, bands of the heavens. Custom data are each one's own four numbers.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/star.gdshaderinc"
// 0 crescent, 1 slit, 2 sigil, 3 hoop.
uniform int kind;
uniform float clock;
varying flat vec4 own;
void vertex(){own=INSTANCE_CUSTOM;}
vec4 crescent(vec2 uv){
 float u=clamp(uv.x,-1.,1.),v=clamp(uv.y,0.,1.),thin=1.-u*u;
 float flow=surge(vec3(u*4.+own.z,v*1.6-own.w*2.5,own.z))*.5+.5;
 float torn=smoothstep(v*1.25-.2,v*1.25+.12,flow+thin*.25);
 float body=torn*smoothstep(0.,.08,thin)*ebb(1.,.75,v);
 float edge=exp(v*-26.)*smoothstep(0.,.3,thin),near=exp(v*-6.);
 bool ink=own.x<.5;
 vec3 light;
 if(ink){
  float spark=smoothstep(.62,.86,swell(vec3(u*26.,v*12.,own.z)));
  light=mix(vec3(.02,.05,.2),vec3(.12,.42,1.25),near)*body+vec3(1.2,1.7,2.2)*edge+vec3(1.2,1.5,2.1)*spark*body;
 }else light=mix(vec3(.2,.16,.55),vec3(.85,.8,1.5),near)*body+vec3(1.7,1.7,2.1)*edge;
 return vec4(light,max(body*(ink?.86:.4),edge*.5))*own.y;
}
vec4 slit(vec2 uv){
 float u=uv.x*2.-1.,v=uv.y*2.-1.,thin=max(1.-u*u,0.);
 float jag=swell(vec3(u*9.,own.z,own.w*1.5))*.12*own.x;
 float lip=max(thin*(mix(.075,.6,own.x)+jag),.001);
 float deep=abs(v)/lip,inside=ebb(1.,.9,deep);
 // The hard white line round it, and the fire that stands behind the dark once it is open.
 float rim=exp(abs(abs(v)-lip)*-60.)*smoothstep(0.,.12,thin);
 float fire=surge(vec3(u*5.+own.z,v*3.,own.w*2.4))*.5+.5;
 float burn=smoothstep(.66,1.08,deep+fire*.6-.3)*inside*own.x;
 float halo=exp(max(abs(v)-lip,0.)*-9.)*thin*own.x*.5;
 vec3 light=(vec3(1.25,1.12,.95)*rim+vec3(1.5,.36,.05)*(burn+halo*(1.-inside)*.6))*own.y;
 return vec4(light,inside*smoothstep(0.,.05,thin)*.97*own.y);
}
vec4 sigil(vec2 uv){
 vec2 p=(uv*2.-1.)*1.08;
 float d=strokes(p,own.x);
 float dust=smoothstep(.55,.9,swell(vec3(p*24.,3.)))*ebb(1.,.6,length(p))*.4;
 vec3 light=vec3(.72,.42,2.)*(exp(d*-46.)*.3+dust)+vec3(1.7,1.4,2.1)*ebb(.011,.003,d);
 return vec4(light*(swell(vec3(p*3.,own.z))*.35+.8)*own.y,0.);
}
vec4 hoop(vec2 uv){
 float u=uv.x,v=uv.y;
 float rail=ebb(.09,.03,min(v,1.-v));
 float mark=ebb(.16,.08,abs(fract(u*72.)-.5))*ebb(.28,.24,abs(v-.5));
 float sign_=smoothstep(.1,.3,swell(vec3(u*110.,v*5.,own.z)))*ebb(.3,.2,abs(v-.5))*.4;
 // A ripple of torn air has neither rails nor marks.
 float ripple=smoothstep(0.,.5,v)*ebb(1.,.5,v)*.22;
 vec3 drawn=vec3(1.5,1.25,2.2)*(rail+mark)+vec3(.8,.45,2.)*(sign_+.08);
 vec3 light=mix(drawn,vec3(1.,1.,1.25)*ripple,own.w);
 return vec4(light*own.x,min(own.x,1.)*(1.-own.w)*.4)*within(u,own.y,.01);
}
void fragment(){
 vec4 c=kind==0?crescent(UV):kind==1?slit(UV):kind==2?sigil(vec2(UV.x,1.-UV.y)):hoop(UV);
 ALBEDO=c.rgb;
 ALPHA=clamp(c.a,0.,1.);
}
