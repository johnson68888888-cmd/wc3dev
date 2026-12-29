// Blue-black enamel and raised gold bevels run from the shoulder to the individual sword sockets.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/flight/armature.gdshaderinc"
varying vec4 state;
varying vec3 tint;
varying vec3 relief;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float row=VERTEX.z;
 float u=UV.x;
 float w=1.-4.*abs(UV.y-.5);
 float arc=sin(PI*u);
 float section=pow(unit(arc),.79);
 float keel=1.-abs(w);
 float thickness=(.23+.53*keel+.27*pow(keel,6.))*sign(.5-UV.y);
 thickness*=smoothstep(.0,.17,keel);
 float x;
 float y;
 float z;
 float brass;
 if(row<2.5){
  x=u*(1.-.058*row);
  y=.126+.337*row+.19*w*(1.-smoothstep(.71,1.,u));
  z=.566*thickness*section;
  brass=.36*(1.-step(.5,row));
 }else{
  int index=int(floor((row-3.)*.5));
  vec2 seat=pin[index];
  float side=sideOf(row);
  float high=1.-smoothstep(.114,.316,seat.y);
  float span=.215+.184*seat.x;
  float base=max(.007,seat.x-span);
  x=mix(base,seat.x+.041+.066*seat.y,u);
  float angle=seat.y-.319+.147*high;
  float width=(.108+.069*(1.-seat.x))*section;
  y=mix(max(.021,angle),seat.y+.112-.129*high,u)+width*w-.075*arc;
  z=side*(.531+.378*u+.064*arc+.096*seat.y)+.231*thickness*section;
  z+=side*(.099-.042*w)*section*high;
  brass=.23*high+.17*step(.868,seat.y);
 }
 vec3 p=rail_at(x,y,z,f.x,f.z);
 VERTEX=clearance(p*f.y,MODEL_MATRIX);
 float groove=1.-smoothstep(.027,.21,abs(w));
 state=vec4(x,f.x,f.y,brass);
 relief=vec3(w,groove,step(2.5,row));
 tint=COLOR.rgb;
}
void fragment(){
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 NORMAL=n*sign(dot(n,VIEW));
 float u=UV.x;
 float bevel=abs(relief.x);
 float wear=cloud(vec2(u*4.31+state.x,relief.x*63.51));
 float grain=surf(vec2(u*6.37,bevel*8.31+state.x));
 vec3 key=normalize(mat3(VIEW_MATRIX)*vec3(-.21,.67,.71));
 float facet=pow(unit(dot(NORMAL,normalize(VIEW+key))),16.);
 float reflection=unit(dot(NORMAL,key)*.5+.5);
 float rim=pow(1.-unit(abs(dot(NORMAL,VIEW))),2.31);
 float flash=pow(unit(.5+.5*cos(state.x*10.37-3.73*state.y)),5.);
 float line=exp(-abs(bevel-.694)*33.);
 float edge=smoothstep(.849,.934,bevel);
 float vein=exp(-abs(bevel-.135)*48.);
 float crown=abs(bevel-.391-.237*sin(7.36*u+.849));
 float groove=1.-smoothstep(.012,.041,crown);
 float tip=exp(-abs(u-.763-.213*bevel)*74.);
 float dent=1.-smoothstep(.027,.064,abs(bevel-.533+.57*sin(12.61*u)));
 float crest=relief.y*smoothstep(.03,.611,u);
 float gate=.77+.23*sin(u*43.);
 float brass=unit(.19*crest+.89*line+.36*groove+.19*vein+state.w+.75*tip+.21*dent*gate);
 float value=unit(.084+.413*reflection+.169*grain+.227*crest+.261*rim+.143*wear-.149*sign(relief.x));
 vec3 bronze=mix(vec3(.062,.021,.004),vec3(1.347,.591,.142),value*value);
 vec3 alloy=mix(vec3(.003,.006,.018),vec3(.054,.141,.249),value*value);
 vec3 body=mix(alloy,bronze,brass);
 body=mix(body,vec3(.168,.324,.467)*value,edge*.842);
 ALBEDO=body*.716;
 ROUGHNESS=.314+.204*(1.-grain)-.144*edge;
 METALLIC=.756;
 SPECULAR=.093;
 float glass=.67*vein+.21*edge+.377*crest+.426*groove;
 float pulse=(.113+.527*flash)*glass*(1.-.439*brass);
 vec3 arc=vec3(.037,.816,2.19)*pulse*(.17+.83*relief.z);
 vec3 shine=mix(vec3(.231,.461,.81),vec3(1.693,.892,.11),brass)*(.12*rim+.29*facet+.234*edge);
 EMISSION=tint*(body*(.28+.39*value)+shine+arc+bronze*(.337*line+.267*tip))*state.z;
}
