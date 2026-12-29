// Wildflowers unfurl in small clumps. Each leaf and corolla shares a fixed root and the local slope below it.
shader_type spatial;
render_mode unshaded,cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/auras/matter.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 botany;
varying vec3 colour;
varying vec3 light;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float group=floor(VERTEX.z/13.);
 float j=mod(VERTEX.z,13.);
 float a=random2(vec2(group,f.z+.731));
 float b=random2(vec2(group,f.z+.15));
 float c=random2(vec2(group,f.z+.31));
 float d=random2(vec2(VERTEX.z,8.1+f.z));
 float yaw=2.39996*group+f.z*1.73+.44*b;
 float radius=.237+.594*sqrt(b);
 vec3 centre=radius_at(yaw)*radius;
 float u=UV.x;
 float w=UV.y*2.-1.;
 bool leaf=j<3.||a<.219;
 bool stem=j<.5&&a>=.219;
 bool heart=j>11.5&&!leaf;
 bool inner=j>7.5&&!leaf;
 float azimuth=yaw+(leaf?2.39*j:(inner?1.571*(j-8.)+.62:1.257*(j-3.)))+.16*d;
 vec3 aim=radius_at(azimuth);
 vec3 side=vec3(aim.z,0.,-aim.x);
 float size=.59+.467*b*b+.146*d;
 float bud=.014+c*.16;
 float begin=bud+(leaf?.0:.106)+(inner?.069:.0);
 float wilt=1.-smoothstep(.59+.16*a,.984,f.x);
 float live=smoothstep(begin,begin+.218,f.x)*wilt;
 float fold=leaf?live:smoothstep(begin+.049,begin+.266,f.x);
 float root=(.062+.11*a*a)*smoothstep(bud,bud+.226,f.x)*wilt;
 float reach=leaf?.147+.099*d:(inner?.073:.108)+.034*c;
 float curve=sin(PI*u);
 float broadness=leaf?.724:.516;
 float wide=pow(unit(sin(PI*pow(u,leaf?.921:1.59))),broadness);
 float gust=.631*sin(f.y*3.37+5.13*b)+.369*sin(f.y*5.61+6.41*c);
 vec3 lean=vec3(.204,.0,-.073)*root*gust;
 float angle=(leaf?.897:inner?1.071:.583)+.89*(1.-fold)-u*(leaf?.811:.417)+.269*d;
 float len=reach*live*size;
 float twist=.109*w*w+.053*sin(4.3*u+d*6.)+.039*sin(3.17*u-f.y*2.11)*w;
 float lip=pow(u,5.)*(.098+.037*sin(w*8.11+d*2.1));
 vec3 p=centre+aim*cos(angle)*u*len;
 p+=side*(w*wide*(leaf?.214:.463)+.087*gust*u)*len;
 p.y=len*(u*sin(angle)+(leaf?.166:.051)*curve+twist*wide+.056*gust*u)+.012;
 if(!leaf){
  p+=lean;
  p.y+=root+len*(lip-.09*curve);
  if(heart){
   p=centre+lean+vec3(.0,root+.011,.0);
   p+=vec3(.61*w*wide,u,.73*w*wide)*(.043*live*size);
  }
 }else if(stem){
  p=centre+lean*u+side*(.0051*w*live);
  p.y=.011+u*root;
 }else p.y+=.015*u*live;
 vec2 where=(MODEL_MATRIX*vec4(centre,1.)).xz;
 p.y+=(terrain_at(where)-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[1].xyz);
 VERTEX=p;
 light=normalize(mat3(VIEW_MATRIX)*vec3(.494,.729,-.531));
 colour=COLOR.rgb;
 botany=vec4(leaf?1.:heart?2.:0.,a,d,live);
}

void fragment(){
 float x=UV.x;
 float w=UV.y*2.-1.;
 float y=abs(w);
 float fleck=cloud(vec2(x*8.,w*1.83)+botany.z*31.);
 float grain=cloud(vec2(x*81.1,w*17.9)+botany.y*13.);
 float rib=exp(-y*29.);
 float ridge=fract(10.*x-1.67*y-.51*square(y)+.179*(grain-.5));
 float little=exp(-abs(ridge-.5)*33.);
 float edge=smoothstep(.736,.993,y);
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 float facing=.19+.971*abs(dot(n,light))+.113*step(.5,UV.y);
 float glint=pow(unit(abs(dot(n,normalize(VIEW+light)))),24.);
 vec3 result;
 if(botany.x==1.){
  vec3 emerald=mix(vec3(.004,.062,.046),vec3(.113,.331,.049),botany.z);
  vec3 lime=vec3(.146,.361,.031);
  result=emerald*(.081+.674*x+.68*fleck-.27*y)+lime*(.691*rib+.27*little+.139*edge);
  result=result*facing+vec3(.091,.229,.036)*edge*pow(x,3.);
  vec2 q=(vec2(x,w)-vec2(.27+.377*botany.z,.283*sign(botany.z-.41)))*vec2(4.17,1.);
  float dew=1.-smoothstep(.087,.124,length(q));
  float point=exp(-length(q-vec2(.021,.058))*38.);
  result+=vec3(.497,.816,.49)*glint*(.047+.36*facing*grain);
  result+=vec3(.542,.967,.743)*(.097*dew+1.71*point);
 }else{
  vec3 pink=mix(vec3(.471,.009,.047),vec3(1.21,.29,.41),botany.y*.91);
  vec3 tone=mix(pink,vec3(.957,.412,.059),smoothstep(.671,.797,botany.y));
  float stamen=exp(-x*5.6);
  float ribs=pow(unit(.5+.5*sin(w*34.-x*5.7+botany.z+grain)),4.9);
  vec3 silk=mix(tone,vec3(1.13,.641,.521),x*x*(.26+.36*botany.z));
  result=silk*(.143+.61*x+.12*ribs+.16*edge+.19*fleck)*(.51+.62*facing);
  result+=vec3(1.693,.649,.061)*(stamen+.051*rib);
  result+=vec3(.413,.189,.146)*(edge+.83*glint)*smoothstep(.13,.91,x);
  if(botany.x>1.5)result=vec3(1.96,.731,.11)*(.52+.734*grain+.456*glint);
 }
 ALBEDO=colour*result*(.237+.763*botany.w);
}
