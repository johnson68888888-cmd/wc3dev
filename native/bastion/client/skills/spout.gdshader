// A single folded wall of water. A denser sheet follows the inner face. Both roll over at the crown.
shader_type spatial;
render_mode unshaded,blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://rim.gdshaderinc"
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D under:hint_screen_texture,filter_linear,repeat_disable;
varying vec4 fx;
varying vec3 world_at;
varying vec3 dye;
varying vec3 spiral;
varying vec3 detail;
varying float charge;
varying vec3 across;
varying vec3 eddies;

// Radius, height and surface aeration along the rising wall.
vec3 raised_lip(float kind,float t,float u,float v,float b,float folds,vec4 waves,vec4 noise,float bulk){
 float long_wave=waves.x;
 float chop=waves.y;
 float plume=waves.z;
 float lift=waves.w;
 float l=noise.x;
 float m=noise.y;
 float n=noise.z;
 float roll=noise.w;
 float edge=smoothstep(.48,1.,v);
 float base=1.-smoothstep(0.,.19,v);
 float rise=smoothstep(.29,1.36,t);
 float belly=windowed(v,.38);
 float rad=.57+.61*exp(-v*13.)+v*v*(.28+.32*v);
 float cap=smoothstep(.74,1.,v);
 float swell=sin(u*3.+t*4.2+l*3.)*.5+.5;
 float height=1.072*v-.186*smoothstep(.865,1.,v);
 height+=cap*(.123*swell+.061*n);
 rad-=cap*(.15+.23*swell)*smoothstep(.78,.93,v);
 rad+=.126*sin(cap*PI);
 height+=v*(.052*roll+.09*(n-.5)+folds*(.19+edge*.14));
 rad+=folds*(.44+edge*.38+base*.28)+.031*roll+.091*sin(u*2.+v*4.+t*3.);
 rad+=.11*smoothstep(.72,.93,v);
 rad+=(.129+.113*belly)*bulk+.027*chop+.026*lift*belly;
 height+=belly*(.032*long_wave+.036*plume+.177*folds)+.031*lift*v;
 height+=edge*(.038*long_wave+.044*plume);
 float grip=1.-smoothstep(.46,1.07,t);
 float open=smoothstep(.82,1.41,t);
 float shoulder=smoothstep(.3,.92,v);
 // Inertia pulls the upper lip inward until the ascending stream breaks past it.
 rad*=.99+.037*rise;
 rad*=1.+.31*grip-.486*(1.-open)*shoulder;
 rad*=1.+.057*belly*rise;
 rad+=.043*edge*grip;
 float overturn=smoothstep(.563,.97,v)*(1.-smoothstep(.531,1.022,t));
 rad-=overturn*overturn*.214;
 height-=overturn*overturn*(.107+.207*edge);
 height+=v*.34*grip+.076*edge*open*sin(b*3.+t*.39);
 rad+=.073*open*edge*sin(u*4.+3.*t+m*1.8);
 if(kind>.5){
  rad*=.785+.16*edge;
  height*=.92;
 }
 float air=unit(base*.68+smoothstep(.721,1.,v)*.78+abs(folds)*.71+.23*max(.0,bulk)+.15*grip);
 return vec3(rad,height,air);
}
vec3 splash_lip(float kind,float t,float u,float v,float folds,float roll,float l,float n,float bulk){
 // Thin breaking front curves down into the pool, or flies up on the initial impact.
 bool fan=kind>2.5;
 float peak=.59+.29*roll+.29*(n-.5)+folds*.81;
 float rad=fan?.08+v*(.75+.28*l):.37+v*(.55+.22*n);
 float height=fan?v*(peak+.29):sin(v*PI*.95)*peak+v*.047;
 height+=.084*folds+.038*sin(u*6.+v*9.+t*8.);
 rad+=v*(.067*roll+.19*folds+.123*bulk);
 height+=.13*bulk*v;
 return vec3(rad,height,.39+.52*v+abs(folds)*.57);
}
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float t=fx.y;
 float u=UV.x*TAU;
 float v=UV.y;
 float kind=fx.x;
 bool wall=kind<1.5;
 float s=fx.z*.117+kind*2.7;
 float twist=wall?v*(3.76-1.74*v):v*1.74;
 float b=u+3.16*t-twist+s;
 float vorticity=u+3.16*t-4.94*v+1.68*v*v+s;
 float long_wave=sin(3.*vorticity+.79*sin(v*4.19+t*3.1)+.38*sin(u*2.+t*.73));
 float chop=cos(7.*vorticity+1.61*long_wave+v*2.31+t*1.34);
 float plume=sin(2.*u+3.41*t-4.14*v+1.27*cos(v*9.2-t*5.7));
 vec2 r=vec2(sin(u),cos(u));
 vec2 a=vec2(sin(b),cos(b));
 vec2 w=vec2(sin(u+t*2.3+s-v*2.8),cos(u+t*2.3+s-v*2.8));
 float l=broad(2.*a+v*1.22-t*.81);
 float m=broad(7.*a.yx+v*2.-t*2.21);
 float h=broad(15.*w+vec2(-3.,v*7.-t*3.4));
 float n=broad(3.65*w+2.17);
 float roll=sin(b*3.+1.6*l+v*4.);
 float folds=l-.5+.37*(m-.5)+.23*(h-.5);
 float base=1.-smoothstep(0.,.19,v);
 float lift=sin(v*15.41+u*3.-t*12.81+folds*3.+.51*long_wave);
 float bulk=.486*long_wave+.174*chop+.339*plume+.23*lift;
 eddies=vec3(bulk,plume,lift);
 float height;
 float rad;
 if(wall){
  vec3 lifted=raised_lip(kind,t,u,v,b,folds,vec4(long_wave,chop,plume,lift),vec4(l,m,n,roll),bulk);
  rad=lifted.x;
  height=lifted.y;
  charge=lifted.z;
 }else{
  vec3 lip=splash_lip(kind,t,u,v,folds,roll,l,n,bulk);
  rad=lip.x;
  height=lip.y;
  charge=lip.z;
 }
 vec2 lean=wall?vec2(sin(v*6.+t*3.),cos(v*4.-t*3.5))*.052*v:vec2(.0);
 vec2 xz=r*rad+lean;
 VERTEX=vec3(xz.x,height-.015,xz.y);
 across=vec3(r.x,wall?.18*base-.61*v*v:.23,r.y);
 world_at=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 spiral=vec3(a.x*(2.1+v),v*5.21-2.37*t,a.y*(2.1+v));
 detail=vec3(w.x*3.21,v*11.71-4.7*t,w.y*3.21);
}
vec3 rough_normal(vec3 geom,float flow,float lace,float fine){
 vec2 xy=spiral.xy+spiral.z*.44;
 float slope=cloud(xy+vec2(.24,0.)+flow*.92)-cloud(xy-vec2(.24,0.)+flow*.92);
 float slope_y=cloud(xy+vec2(0.,.31))-cloud(xy-vec2(0.,.31));
 vec3 tangent=vec3(geom.z,0.,-geom.x);
 vec3 faceted=normalize(cross(dFdx(world_at),dFdy(world_at))+vec3(.0,.000001,.0));
 if(dot(faceted,geom)<.0)faceted=-faceted;
 return normalize(mix(geom,faceted,.374)+tangent*(slope*1.81+lace-.5)+vec3(.0,1.86*slope_y+.91*(fine-.5),.0));
}
vec3 radiance(vec3 n,vec3 eye,vec4 film,float grazing,out vec3 glitter,out float streak,out float sky){
 float flow=film.x;
 float lace=film.y;
 float fine=film.z;
 float curl=film.w;
 vec3 refl=reflect(-eye,n);
 sky=smoothstep(-.37,.24,refl.y);
 float shine=pow(unit(dot(refl,normalize(vec3(-.66,.56,-.48)))),16.);
 float slice=pow(unit(1.-abs(refl.y-.32)),11.);
 vec3 liquid=mix(vec3(.005,.014,.021),vec3(.019,.039,.061),sky);
 liquid+=vec3(.036,.051,.069)*(grazing*grazing+.44*(flow-.5));
 glitter=vec3(.69,.86,.97)*(shine*1.71+slice*.13+curl*.26);
 streak=smoothstep(.64,.72,flow*.32+lace*.44+fine*.24+grazing*.093);
 return liquid+glitter+vec3(.18,.41,.53)*streak;
}
vec3 foam_band(bool wall,float crest,float froth,vec4 turbulence,float sky,vec3 bg,vec3 glitter,
 vec3 water,out vec4 bubbles){
 float flow=turbulence.x;
 float lace=turbulence.y;
 float fine=turbulence.z;
 float grain=turbulence.w;
 vec3 col=water;
 // The heavy parts absorb the light. Foam grows on the raised side of each travelling roll.
 float seam=eddies.x*.51+eddies.y*.23+eddies.z*.26;
 float fresh=smoothstep(-.15,.54,seam+.56*(flow-.47)+.67*(lace-.49));
 float shallow=smoothstep(.041,.74,abs(eddies.z)*.28+.57*eddies.x+1.37*(fine-.43));
 float boil=smoothstep(.59,.84,froth+.19*fresh+.12*shallow-.097);
 float air=smoothstep(.336,.752,.324*lace+.31*grain+.46*flow+.119*(fine-.5)+.117*seam);
 float stria=pow(unit(1.-abs(eddies.z+.26+.29*flow+.13*lace)),5.)*air;
 vec3 deep=vec3(.003,.011,.017)+vec3(.021,.052,.064)*(.47+sky*.53)*fresh;
 vec3 crest_light=vec3(.26,.389,.478)*(.38+.48*air+.86*boil+.45*shallow);
 if(wall){
  col=mix(deep+bg*vec3(.12,.23,.28),col,.32+.28*fresh+.21*crest);
  col+=glitter*(.16+.41*air)+vec3(.107,.204,.257)*stria;
  col=mix(col,crest_light,unit(.108*fresh*air+boil*.87+.39*stria*shallow));
 }else{
  col*=.616+.36*fresh;
  col+=crest_light*air*(.094+.14*shallow)+glitter*.101;
 }
 bubbles=vec4(air,boil,stria,shallow);
 return col;
}
float coverage(bool wall,float facing,float v,float t,float crest,float peel,float broken,float froth,
 float fine,vec4 bubbles,inout vec3 col){
 float mask=(wall?mix(.19,1.,smoothstep(-.23,.18,facing)):1.)*mix(1.,broken,unit(peel+.11));
 mask*=smoothstep(.0,.02,v)*(1.-smoothstep(.97,1.,v));
 if(!wall)mask*=smoothstep(.29,.52,froth+fine*.23)*.742;
 if(wall){
  float tide=smoothstep(.584,1.116,t);
  float rim=1.-smoothstep(.007,.18,v);
  float frothy=smoothstep(.127,.39,t)*(1.-smoothstep(.797,1.35,t));
  vec3 suds=vec3(.279,.399,.479)*dot(bubbles,vec4(.33,1.,.61,.27));
  col+=suds*crest*frothy*1.49;
  col*=vec3(.849,.973,1.)*(1.-rim*.7);
  mask*=1.-.56*rim*tide;
 }
 return mask;
}
void fragment(){
 float v=UV.y;
 float t=fx.y;
 bool wall=fx.x<1.5;
 vec3 p=spiral+world_at*.25;
 float flow=field(p+field(p*.71)*.95);
 vec3 q=detail+2.83*(flow-.5)+world_at*.68;
 float lace=field(q);
 float fine=field(2.57*q+vec3(lace*3.2,t*.4,flow*2.));
 float grain=cloud(world_at.xy*11.+world_at.z*7.-vec2(0.,t*7.));
 float crest=smoothstep(.63,.973,v);
 float froth=unit(charge*.51+flow*.36+lace*.42+fine*.32+.29*(grain-.5)-.48);
 float peel=wall?smoothstep(.75,.961,v):smoothstep(.427,.939,v);
 float broken=smoothstep(.11,.294,lace*.56+fine*.44+(grain-.5)*.54-peel*.411);
 float foam=smoothstep(.57,.91,froth);
 float film=ridges(q.xy+q.z*.4+fine*.21);
 float curl=smoothstep(.931,.993,film)*smoothstep(.48,.8,lace+charge*.18);
 vec3 geom=normalize(across);
 vec3 n=rough_normal(geom,flow,lace,fine);
 vec3 eye=normalize(CAMERA_POSITION_WORLD-world_at);
 float grazing=rim_light(n,eye);
 vec3 glitter;
 float streak;
 float sky;
 vec3 reflection=radiance(n,eye,vec4(flow,lace,fine,curl),grazing,glitter,streak,sky);
 vec2 bend=(mat3(VIEW_MATRIX)*n).xy*.038;
 vec3 bg=texture(under,SCREEN_UV+bend).rgb;
 float s=unit(foam*.74+grazing*.13+curl*.18);
 vec3 white=vec3(.274,.386,.49)*(.55+fine*.75+grain*.53+sky*.24);
 vec3 col=mix(reflection+bg*vec3(.37,.47,.55),white,s)+glitter*.28;
 vec4 bubbles;
 col=foam_band(wall,crest,froth,vec4(flow,lace,fine,grain),sky,bg,glitter,col,bubbles);
 float mask=coverage(wall,dot(geom,eye),v,t,crest,peel,broken,froth,fine,bubbles,col);
 ALBEDO=max(col,vec3(.0))*dye;
 ALPHA=unit(fx.w*mask*(.86+.18*foam+.13*grazing+.091*sky+.23*streak));
}
