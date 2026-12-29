// Indigo turbulence or a dry brush. Cutouts and bristles move with the stroke, even at half speed.
shader_type spatial;
render_mode blend_mix,depth_draw_never,cull_disabled,unshaded,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/run.gdshaderinc"
varying vec4 fx;
varying vec3 dye;
varying float live;
varying float wetness;
varying float group;
varying float far_field;
varying vec3 local;
void vertex(){
 float g=VERTEX.z;
 bool ink=INSTANCE_CUSTOM.x>.5;
 if(ink)g=mod(g+1.,6.);
 float t=INSTANCE_CUSTOM.y;
 float u=UV.x;
 float w=2.*UV.y-1.;
 float id=INSTANCE_CUSTOM.z+g;
 float delay=mix(.598,ink?.684:.729,random2(vec2(id,2.7)));
 float then=t-u*delay;
 float scale_by=ink?.418+.091*sin(g*3.7):.36+.112*sin(g*2.1);
 if(ink && g<.5)scale_by=.113+.053*cos(then*7.+.44);
 if(ink && (g==1.||g==4.))scale_by=.607;
 if(ink && g==3.)scale_by=.318;
 float width=(.39+.73*sin(u*PI))*scale_by;
 vec3 anchor=position_at(then,INSTANCE_CUSTOM.w,MODEL_MATRIX);
 anchor.y+=.39*leap(then+.146)+.39*leap(then-.146)-.78*leap(then);
 vec3 dir=wake(g,then,u);
 if(ink){
  dir.y=mix(1.217,dir.y,.654)+.108+.117*sin(5.31*then+.74*g)+.029*sin(17.*then+g);
  dir.y+=.114*sin(9.41*then+.63*g+1.25*u);
  if(g<.5)dir.y+=.134*sin(11.61*then-.48)*sin(3.14*u);
 }else{
  dir.y=mix(.84,dir.y,.93)+.099*sin(10.3*then+2.*u+g);
  dir.z+=.16*cos(12.*then-1.37*g);
 }
 float twist=.834*sin(then*4.9+g*6.77);
 float y=vl(vec2(then*4.3,id*4.1))-.5;
 vec3 normal=vec3(.0,cos(twist),sin(twist));
 vec3 p=anchor+dir+normal*w*width;
 p.y+=.111*y+.091*u*cos(11.*then+g)+.067*w*y;
 p.z+=.21*vl(vec2(g+2.7*then,u))-.11;
 VERTEX=p;
 local=vec3(then,w,g);
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 wetness=COLOR.a;
 group=g;
 far_field=smoothstep(18.,49.,length(MODELVIEW_MATRIX[3].xyz));
 live=active_at(then)*smoothstep(.009,.178,u)*(1.-smoothstep(.51,1.,u));
}
vec3 haze(vec2 p,vec3 weave,float t,float g,float d,float w,float far_light,inout float amount){
 float n=weave.x;
 float m=weave.y;
 float stream=weave.z;
 float roll=surf(p*1.36+vec2(m,.0));
 float eddy=surf(p*2.1+vec2(n*1.7,roll*2.46));
 float vapor=ridges(p*1.61+m*1.6+.51*roll);
 float mist=unit(.47*roll+.39*m+.26*n+.23*eddy-.297);
 float core=smoothstep(.53,.79,stream+.071*(1.-d)+.17*(m-.5));
 vec3 deep=vec3(.003,.083,.337);
 vec3 violet=vec3(.107,.071,.507);
 float cast=unit(.5+.5*sin(g*1.51+t*6.7));
 float tendril=smoothstep(.51,.816,eddy+.32*(roll-.54)+.23*(vapor-.51));
 vec3 col=mix(deep,violet,cast)*mist+vec3(.023,.177,.317)*core*mist*.416;
 col+=vec3(.017,.102,.191)*tendril*pow(vapor,4.);
 col+=far_light*vec3(.017,.159,.43)*mist;
 float filament=pow(unit(.97-.89*d+.81*(eddy-.52)),2.6);
 float slip=exp(-abs(stream-.141*d+.096*m-.487)*31.);
 float shine=smoothstep(.43,.81,vapor+.43*(roll-.51));
 col+=vec3(.013,.21,.552)*filament;
 col+=vec3(.097,.72,1.19)*(slip*(.081+.67*shine)+.39*tendril*filament);
 amount*=w*(.193+.069*core+far_light*.104)*smoothstep(.243,.579,mist)*(.64+.65*tendril+.53*eddy+slip*.536);
 return col;
}
vec3 brush(float t,float y,float s,float g,float x,float d,float w,vec3 weave,float now,inout float amount){
 float n=weave.x;
 float m=weave.y;
 float stream=weave.z;
 vec2 uv=vec2(t*28.7+now*4.1+s,y*14.3+n*3.+stream*.37+s);
 float pores=cloud(uv*vec2(.78,.97));
 float chip=cloud(uv*vec2(.227,.431));
 float bristle=cloud(vec2(10.81*t+s,y*18.23+n*2.41+1.282*stream));
 float grain=cloud(vec2(42.87*t,31.*y+1.41*m+s));
 float scratch=cloud(vec2(211.1*t+2.91*s,64.*y+grain*2.14+now*.83));
 float flake=cloud(vec2(273.61*t+3.71*s,114.*y+pores*3.21));
 float jagged=cloud(vec2(97.61*t+1.37*s,19.3*y+bristle*1.73+m));
 float edge=d+.79*(chip-.45)+.76*(pores-.51)+.51*(m-.48)+.38*(scratch-.5);
 float heavy=1.-smoothstep(.413,.77,edge);
 float dry=.21*pores+.12*bristle+.17*grain+.163*chip+.189*jagged+.198*flake;
 float wear=smoothstep(.514,.639,dry+.197*(n-.51)+.39*(scratch-.5)-.067*d);
 float paper=unit(.561+.29*sin(t*9.1+4.18*g)+.27*cos(23.*t+5.*g));
 float filament=smoothstep(.56,.73,bristle+.27*(m-.48)+.31*(chip-.57)+.47*(jagged-.5));
 vec3 gold=mix(vec3(.617,.426,.201),vec3(1.17,1.034,.879),unit(.17+.72*n+.31*grain));
 gold*=.327+.62*pores+.39*flake+.19*smoothstep(.569,.774,grain);
 vec3 red=vec3(.527,.003,.002)*(.381+.67*grain+.35*scratch);
 vec3 black=vec3(.00027,.00014,.00018);
 float deposit=smoothstep(.509,.646,dry+.371*(chip-.5)+.114*(bristle-.492)+.48*(jagged-.51));
 float gap=smoothstep(.312,.572,.54*jagged+.43*flake+.21*(grain-.43));
 float pigment=unit((.282+.84*paper)*wear+.241*filament+.331*deposit)*(.192+.808*gap);
 pigment*=1.-.71*smoothstep(.623,.793,m+.13*stream);
 if(g==1.||g==4.)pigment*=.004;
 if(g==2.)pigment*=.36+.28*smoothstep(.594,.756,m+.21*bristle);
 if(g==3.||g==5.){
  float coverage=smoothstep(.341,.654,.671*m+.33*chip+.259*(bristle-.51));
  pigment*=(.257+.847*coverage)*(1.+.18*smoothstep(.154,.591,x));
 }
 float cinnabar=g<.5?1.:(g==2.?smoothstep(.48,.761,chip+.13*m):.0);
 if(g<.5){
  float red_band=unit(.317+.411*bristle-.36*d+.356*deposit);
  pigment=red_band*(.21+.79*smoothstep(.331,.546,dry+.43*(chip-.471)));
 }
 float dry_tip=smoothstep(.441,.611,pores*.41+bristle*.33+.23*scratch+.21*(jagged-.47));
 vec3 paint=mix(gold,red,cinnabar);
 vec3 col=mix(black,paint,pigment);
 float gaps=smoothstep(.267,.568,chip*.57+pores*.43+.17*(.54-d));
 amount*=unit(heavy*(.58+.47*gaps)+w*wear*.67+.25*dry_tip)*(1.-smoothstep(.713,1.,d));
 if(g<.5){
  float brush_tip=unit(1.09-d*.67+.293*(chip-.51));
  amount*=.86*smoothstep(.311,.559,.53*m+.397*bristle+.23*(pores-.329))*brush_tip;
 }
 if(g==4.||g==1.)amount=unit(amount*1.64);
 return col;
}
void fragment(){
 float x=UV.x;
 float y=UV.y*2.-1.;
 float t=local.x;
 float g=group;
 float s=fx.z+.713*g;
 vec2 p=vec2(t*2.57+fx.y*.61+s,y*1.81+s*.31);
 float n=surf(p);
 float m=surf(p*vec2(2.36,2.92)-1.4*n);
 float stream=cloud(vec2(t*4.3,9.4*y+2.3*n+s));
 float d=abs(y+.27*(n-.5)+.19*(m-.5));
 float w=1.-smoothstep(.16,1.,d);
 float amount=live;
 vec3 col;
 if(fx.x<.5){
  col=haze(p,vec3(n,m,stream),t,g,d,w,far_field,amount);
 }else{
  col=brush(t,y,s,g,x,d,w,vec3(n,m,stream),fx.y,amount);
 }
 ALBEDO=col*dye;
 ALPHA=amount*wetness;
}
