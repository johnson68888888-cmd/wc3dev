// What flies and what hangs in the air, value for value as in the web game: crescents of star ink or drawn
// silver, black
// cuts, the star seal, bands of the heavens. Custom data are each one's own four numbers.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/star.gdshaderinc"
#include "res://deeds/cutair.gdshaderinc"
// 0 crescent, 1 slit, 2 sigil, 3 hoop.
uniform int kind;
uniform float clock;
varying flat vec4 own;
void vertex(){own=INSTANCE_CUSTOM;}
vec4 crescent(vec2 uv,vec2 screen){
 float u=clamp(uv.x,-1.,1.),v=clamp(uv.y,0.,1.),thin=1.-u*u;
 bool ink=own.x<.5;
 vec3 pigment=ink?vec3(.22,.62,1.65):vec3(1.05,.95,1.75);
 vec4 q=cut_air(u*.9-own.w*.25,1.-v,.12+.25*(1.-thin),own.z,pigment,smoothstep(0.,.16,thin),screen);
 // Stars stand in the ink.
 float spark=ink?smoothstep(.66,.84,swell(vec3(u*30.,v*13.,own.z))):0.;
 return vec4(q.rgb+vec3(1.3,1.6,2.2)*spark*q.a,q.a)*own.y;
}
vec4 slit(vec2 uv,vec2 screen){
 float u=uv.x*2.-1.,thin=max(1.-u*u,0.);
 // A sword goes in an arc, quick and deep in one half of it.
 float turn=fract(own.z*.37)-.5;
 float bow=(turn<0.?-1.:1.)*(.75+1.5*abs(turn));
 float v=(uv.y*2.-1.)*2.27+bow*(u*u-.4)+(cloud(vec2(u*2.3,own.z))-.5)*.2;
 thin*=.35+.65*smoothstep(-1.,.4,u*sign(bow));
 float jag=swell(vec3(u*9.,own.z,own.w*1.5))*.12*own.x;
 float lip=max(thin*(mix(.03,.6,own.x)+jag),.001);
 float deep=abs(v)/lip,inside=ebb(1.,.9,deep);
 // One lip of it takes the light, broken along its length; the other hardly any. Fire stands behind it once it is open.
 float broken=smoothstep(.3,.7,cloud(vec2(u*7.+own.z,v*3.)));
 float rim=exp(abs(abs(v)-lip)*-120.)*smoothstep(0.,.2,thin)*(v*bow>0.?.08+.95*broken*broken:.08*broken);
 float fire=surge(vec3(u*5.+own.z,v*3.,own.w*2.4))*.5+.5;
 float burn=smoothstep(.66,1.08,deep+fire*.6-.3)*inside*own.x*(.15+.85*broken);
 float halo=exp(max(abs(v)-lip,0.)*-9.)*thin*own.x*.22;
 vec3 light=(mix(vec3(.75,.5,1.5),vec3(1.5,1.4,1.7),broken)*rim+vec3(1.5,.36,.05)*(burn+halo*(1.-inside)*.6))*own.y;
 // Round it the picture is dragged along the cut.
 float drag=exp(max(abs(v)-lip,0.)*-7.)*smoothstep(0.,.25,thin)*(1.-inside)*(1.-own.x)*ebb(2.2,1.7,abs(v));
 vec3 seen=texture(back,screen+vec2(.016,.006)*sign(v)*drag).rgb*mix(vec3(1.),vec3(.62,.55,.85),drag);
 float cover=inside*smoothstep(0.,.05,thin)*mix(.8,.97,own.x)*own.y;
 float bent=drag*.85*own.y;
 return vec4(light+seen*bent,cover+bent);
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
 vec4 c=kind==0?crescent(UV,SCREEN_UV):kind==1?slit(UV,SCREEN_UV):kind==2?sigil(vec2(UV.x,1.-UV.y)):hoop(UV);
 ALBEDO=c.rgb;
 ALPHA=clamp(c.a,0.,1.);
}
