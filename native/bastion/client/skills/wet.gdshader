// Both stains use the real height field. The advancing wet edge throws broken, grazing reflections.
shader_type spatial;
render_mode blend_mix,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec4 fx;
varying vec2 at;
varying vec3 dye;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.024-MODEL_MATRIX[3].y;
}
void arc_mark(vec2 noise,float s,float t,float d,float angle,float light,out float mask,out float glare){
 float n=noise.x;
 float m=noise.y;
 float spread=smoothstep(.33,1.21,t);
 float offset=sin(3.*angle+.56)+.43*sin(11.*angle+n*3.);
 float band=d-.838-.124*(n-.51)-.061*(m-.52)-.016*offset;
 float r=abs(band);
 float pool=surf(at*6.37);
 float rim=max(.011,.035+.017*spread+.124*(n-.51)+.034*(pool-.51)+.013*sin(2.*angle));
 float edge=smoothstep(rim*.54,rim+.016,r);
 float grit=cloud(at*28.74);
 float beads=smoothstep(.65,.748,grit+.56*(pool-.487));
 float broken=smoothstep(.359,.568,s*.32+.53*m+.18*pool+.79*(n-.5));
 float trough=cloud(at*1.28+vec2(.21*offset,0.));
 broken*=.36+.64*smoothstep(.302,.501,trough);
 float pockets=1.-smoothstep(.03,rim+.102,r);
 mask=(1.-smoothstep(rim*.69,rim+.019,r))*(.064+.936*broken);
 mask+=beads*pockets*1.147;
 float froth=smoothstep(.621,.711,s*.65+.427*m+.139*(pool-.48));
 float ripple=pow(unit(.5+.5*cos(band*137.-t*2.96+pool*12.)),7.);
 glare=.34*edge*light+.046*ripple+.93*beads*(.171+edge)+.011*m;
 glare+=.708*froth*(edge+.26*ripple);
}
void fragment(){
 float t=fx.y;
 float f=t/fx.z;
 vec2 p=2.*UV-1.;
 float d=length(p);
 float angle=atan(p.x,p.y+.0001);
 float n=surf(at*2.6);
 float m=cloud(at*14.33);
 float s=cloud(at*34.+.07*t);
 d+=.029*(n-.5)+.021*(m-.5);
 float light=smoothstep(.67,.79,.53*m+.29*s+.34*n);
 float shine=pow(unit(.5+.5*sin(d*97.-t*7.+n*3.4)),7.);
 float weight=smoothstep(0.,.14,t)*(1.-smoothstep(fx.x>.5?.744:.67,1.,f));
 vec3 ink=vec3(.002,.004,.009);
 vec3 sky=vec3(.16,.32,.53);
 float mask;
 float glare;
 if(fx.x>1.5){
  float cold=1.-smoothstep(.0,.167,t);
  float kick=1.-exp(-t*8.7);
  float ring=pow(unit(1.-abs(d-kick*.89)*13.),2.);
  float drops=smoothstep(.39,.76,n*.79+m*.31);
  weight=smoothstep(.0,.059,t)*(1.-smoothstep(.21,.963,f));
  ink=vec3(.002,.003,.006);
  sky=fx.x>2.5?vec3(1.54,.024,.009):vec3(.007,.359,1.17);
  glare=(.24*ring+.113*shine+.317*light+.41*cold)*(.17+drops)*(.36+.66*kick);
  mask=(1.-smoothstep(.51,.99,d))*(.47+.49*drops)+.57*ring*drops;
 }else if(fx.x>.5){
  arc_mark(vec2(n,m),s,t,d,angle,light,mask,glare);
  ink=vec3(.004,.008,.014);
  sky=vec3(.213,.327,.411);
 }else{
  mask=1.-smoothstep(.54,.96,d+.17*(n-.5));
  float ripples=sin(38.*d-9.76*t+n*4.7);
  glare=light*.42+shine*.24+.26*pow(unit(ripples),6.);
  glare*=.79*(1.-f);
 }
 ALBEDO=dye*(ink+sky*glare);
 ALPHA=weight*unit(mask)*(fx.x>.5?.946:.81);
}
