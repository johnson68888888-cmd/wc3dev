// Wildflowers unfurl in small clumps. Each leaf and corolla shares a fixed root and the local slope below it.
shader_type spatial;
render_mode unshaded,cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/auras/matter.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 petal;
varying vec3 colour;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float group=floor(VERTEX.z/9.);
 float j=mod(VERTEX.z,9.);
 float a=random2(vec2(group,f.z+.731));
 float b=random2(vec2(group,f.z+.15));
 float c=random2(vec2(group,f.z+.31));
 float d=random2(vec2(VERTEX.z,8.1+f.z));
 float yaw=2.39996*group+f.z*1.73+.44*b;
 float azimuth=yaw+2.39*j+.28*d;
 float radius=.237+.594*sqrt(b);
 vec3 centre=radius_at(yaw)*radius;
 vec3 aim=radius_at(azimuth);
 vec3 side=vec3(aim.z,0.,-aim.x);
 float w=UV.y*2.-1.;
 float u=UV.x;
 bool leaf=j<3.||a<.21;
 float size=(.47+.62*b*b+.26*d);
 float bud=.014+c*.16;
 float begin=bud+(leaf?.0:.114);
 float wilt=1.-smoothstep(.61+.16*a,.98,f.x);
 float live=smoothstep(begin,begin+.226,f.x)*wilt;
 float fold=leaf?live:smoothstep(begin+.07,begin+.29,f.x);
 float root=(.043+.08*a*a)*smoothstep(bud,bud+.226,f.x)*wilt;
 float reach=leaf?.178+.063*d:.117+.027*c;
 float curve=sin(PI*u);
 float wide=pow(unit(sin(PI*pow(u,leaf?1.19:1.41))),leaf?.79:.496);
 float roll=.147*abs(w)+.089*sin(4.3*u+d*6.);
 float wind=sin(f.y*3.37+5.13*b+u)*u;
 vec3 p=centre;
 float angle=(leaf?.847:.439)+.91*(1.-fold)-u*(leaf?.69:.246)+.193*d;
 float len=reach*live*size;
 p+=aim*cos(angle)*u*len+side*(w*wide*(leaf?.236:.413)+.097*wind)*len;
 p.y=len*(u*sin(angle)+(leaf?.197:.097)*curve+roll*wide+.054*wind)+.011;
 if(!leaf)p.y+=root;
 else if(a>=.21&&j<.5){
  p=centre+(side*(w*.006)+aim*.017*curve)*live;
  p.y=.011+u*root;
 }else p.y+=.021*u*live;
 vec2 where=(MODEL_MATRIX*vec4(centre,1.)).xz;
 p.y+=(terrain_at(where)-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[1].xyz);
 VERTEX=p;
 colour=COLOR.rgb;
 petal=vec4(leaf?1.:0.,a,d,live);
}

void fragment(){
 float x=UV.x;
 float y=abs(UV.y*2.-1.);
 float fleck=cloud(vec2(x*8.,y*1.83)+petal.z*31.);
 float leaf=petal.x;
 float vein=exp(-y*37.);
 float ridge=fract(10.*x-1.67*y-.51*square(y));
 float little=exp(-abs(ridge-.5)*44.);
 float edge=smoothstep(.69,.97,y);
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 float key=abs(dot(n,normalize(vec3(.6,.8,.491))));
 float facing=(.28+.86*key)*(.84+.21*step(.5,UV.y));
 vec3 emerald=mix(vec3(.006,.046,.028),vec3(.074,.413,.096),petal.z);
 vec3 green=emerald*(.13+.76*x+.57*fleck-.21*y)+vec3(.14,.42,.031)*(vein+.37*little+.25*edge);
 green=green*facing+vec3(.086,.271,.041)*edge*pow(x,3.);
 vec3 pink=mix(vec3(.69,.034,.093),vec3(1.14,.434,.591),petal.y*.89);
 vec3 silk=mix(pink,vec3(.91,.63,.239),smoothstep(.74,.83,petal.y));
 float stamen=exp(-x*6.);
 float ribs=sin(y*41.-x*5.7+petal.z)*.5+.5;
 vec3 flower=silk*(.18+.51*x+.121*ribs+.21*edge+.21*fleck)*facing;
 flower+=vec3(2.33,1.147,.139)*(stamen+.044*vein);
 flower+=vec3(.351,.167,.143)*edge*smoothstep(.0,.73,x);
 ALBEDO=colour*mix(flower,green,leaf)*(.51+.49*petal.w);
}
