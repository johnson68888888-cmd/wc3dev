// Starlight flows through two curved veils, with dust and stars drifting at different depths.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/flight/motion.gdshaderinc"
#include "res://skills/flight/veil.gdshaderinc"
varying flat vec4 fx;
varying vec3 dye;
varying vec3 sky;
varying vec3 edge;
varying vec3 direction;
varying vec4 spill;
vec3 dust(vec2 at,float t,float seed){
 vec2 cell=floor(at);
 float p=random2(cell+seed);
 float q=random2(cell.yx+seed*3.713);
 vec2 dist=fract(at)-vec2(.23+.54*p,.22+.56*q);
 float radius=length(dist);
 float small=.021+.031*q;
 float bright=smoothstep(.676,.997,p);
 float rays=exp(-min(abs(dist.x),abs(dist.y))*77.)*exp(-radius*9.)*step(.948,p);
 float flicker=.71+.29*sin(t*(1.+2.45*q)+456.*p);
 float k=exp(-radius/small)+.897*rays;
 return mix(vec3(.41,1.21,2.61),vec3(2.73,1.63,1.14),q)*k*bright*flicker;
}
void vertex(){
 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float l=floor(id*.5);
 float wisp=step(3.5,id);
 float side=sideOf(id);
 float u=UV.x;
 float w=UV.y*2.-1.;
 float t=fx.x;
 float collapse=smoothstep(-1.01,-.016,fx.w)*(1.-smoothstep(.018,.91,fx.w));
 float seed=side*.83+l*4.81;
 vec2 coord;
 float sat=random2(vec2(id,6.09));
 vec3 p=stardust(UV,l,fx,coord);
 float spiral=collapse*(u*5.84+1.49+side*(t-10.)*3.1);
 p.xy=turn2(p.xy,spiral);
 p*=mix(1.,.179+.007*l,collapse);
 p.y+=.395*collapse+.116*sin(PI*collapse);
 p.z-=.23*collapse;
 float born=smoothstep(.01,.64,fx.y-.119*fract(l*.61731));
 VERTEX=clearance(p*vec3(side,1.,1.)*(.018+.982*born),MODEL_MATRIX);
 sky=vec3(coord.x,coord.y,seed);
 edge=vec3(w,collapse,born);
 direction=normalize(transpose(mat3(MODELVIEW_MATRIX))*vec3(.0,.0,1.));
 spill=vec4(wisp,sat,l,side);
 dye=COLOR.rgb;
}
void fragment(){
 float t=fx.x;
 float u=UV.x;
 float h=edge.x;
 vec2 base=sky.xy;
 vec2 parallax=(direction.xy+.31*direction.z)*vec2(spill.w,1.);
 vec2 warp=base+parallax*.027;
 vec2 galaxy=(base-vec2(.446,.281))*vec2(1.,1.617);
 float dist=length(galaxy);
 float winding=atan(galaxy.y,galaxy.x)+3.91*log(.064+dist)-t*.762;
 float a=sin(winding*2.+dist*.61);
 float n=cloud(warp*3.82+vec2(-.46*t,sky.z));
 float curl=surf(warp*6.18+vec2(-t*.624,2.31*n+.092*t));
 float twist=h+.43*sin(u*7.29-t*.73+sky.z)+.824*(curl-.5)+.349*(n-.5);
 float filament=exp(-abs(twist)*4.91);
 float core=exp(-abs(twist)*23.);
 vec2 gas_uv=base*vec2(13.61,18.98)+vec2(-t*.886,3.31*n);
 float haze=surf(gas_uv);
 float jet=cloud(gas_uv*2.317+vec2(3.83*curl,-.41*t));
 float ridge=exp(-abs(h-.623-.231*sin(u*6.31-t*1.41)+.321*(curl-.441))*25.);
 float strand=exp(-abs(h+.37+.432*sin(u*5.16+t*.77)+.33*(jet-.41))*37.);
 float gas=filament*(.163+1.61*haze*haze)+.266*core+.132*jet*haze;
 float shift=unit(.531+.429*sin(sky.z*.81+u*5.3+t*.43+h*1.88)+.146*spill.w);
 float disk=exp(-dist*5.31);
 float dust_lane=exp(-abs(a+1.24*(curl-.5))*3.91);
 float radial=exp(-dist*17.7);
 vec3 violet=vec3(.761,.059,1.417);
 vec3 teal=vec3(.043,1.177,2.203);
 vec3 mist=mix(vec3(.004,.006,.047),vec3(.122,.014,.329),n*curl);
 mist+=mix(violet,teal,shift)*gas;
 mist+=vec3(.771,.383,2.017)*disk*dust_lane*2.78;
 mist+=vec3(2.831,1.782,.973)*radial*(.677+.919*dust_lane);
 mist+=vec3(1.244,.319,.94)*(.199*core+pow(haze*jet,1.91)*.733);
 vec2 slide=vec2(t*.096+edge.y*4.73,.019*t);
 vec3 points=dust(37.*(base+parallax*.064)+slide,t,sky.z);
 points+=dust(79.*(base+parallax*.013)+slide*1.746,t,sky.z+4.43)*.903;
 vec3 sheen=vec3(.27,1.07,2.46)*ridge+vec3(.856,.327,1.28)*strand;
 vec3 ink=mist+3.17*points+sheen*(.26+.31*sin(9.8*u-t*2.87)+.54*haze);
 float density=.927+.64*(curl-.41)+.371*(jet-.543)-abs(h);
 float halo=smoothstep(-.224,.25,density+.13*filament);
 float opacity=unit(.69+.36*gas+.21*n)*halo;
 float mist_edge=smoothstep(.51,.96,abs(h));
 opacity*=1.-.93*mist_edge*smoothstep(.061,.253,abs(h)-.567);
 if(spill.z<.5){
  // The pale spiral is suspended in a dark lane, most visible when the ground is in full sun.
  float inside=1.-smoothstep(.046,.321,dist);
  float arm=exp(-abs(a+.617*(curl-.5))*5.61);
  float beads=smoothstep(.567,.872,jet+.432*(haze-.48));
  vec3 light=mix(vec3(1.791,.473,1.43),vec3(.083,1.064,2.711),shift);
  vec3 hub=vec3(3.431,1.989,.731)*radial;
  ink*=1.-inside*(.81-.479*max(.0,a));
  ink+=inside*(light*arm*(.744+1.97*beads)+hub*(.71+1.23*arm)+2.91*points);
  opacity=mix(opacity,.981,inside*windowed(u,.24));
  float crest=exp(-abs(h-.539-.147*sin(u*7.26-1.27*t)-.089*n)*22.);
  ink+=mix(teal,vec3(1.81,.69,2.17),shift)*crest*(.264+.51*jet);
 }
 if(spill.x>.5){
  ink=mist*.691+sheen*.16+4.81*points+mix(teal,violet,spill.y)*(.029+.165*haze);
  ink+=mix(violet,teal,shift)*(.461*ridge+exp(-abs(h)*9.91)*.794*haze)+.141*strand;
  opacity=unit((1.-h*h)*(.521+.359*jet)*(.672+.318*sin(u*8.17+sky.z+t)));
  if(spill.z==3.||spill.z==13.){
   ink+=mix(teal,violet,spill.y)*(.197+1.38*exp(-abs(h)*8.));
   opacity=unit((1.-h*h)*(.517+.31*haze)*(.54+.57*u));
  }
 }
 ALBEDO=dye*ink*(1.+.47*edge.y);
 float root=spill.x>.5?.141:.039;
 ALPHA=opacity*edge.z*smoothstep(.0,root,u)*(1.-smoothstep(.859,1.,u));
}
