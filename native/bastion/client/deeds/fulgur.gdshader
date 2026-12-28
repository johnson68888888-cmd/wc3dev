// Lightning frozen in glass: a splinter with flat breaks, dark and deep, the bolt still branching inside it.
// Custom: heat, seed in w.
shader_type spatial;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/cut.gdshaderinc"
varying vec3 own;
varying vec3 look;
varying flat vec2 fx;
varying flat mat3 turn;
void vertex(){
 fx=INSTANCE_CUSTOM.xw;
 vec3 d=normalize(VERTEX);
 own=d*tooth_at(d,fx.y);
 VERTEX=own*.8;
 vec3 size=vec3(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz),length(MODEL_MATRIX[2].xyz));
 turn=mat3(MODEL_MATRIX[0].xyz/size.x/size.x,MODEL_MATRIX[1].xyz/size.y/size.y,MODEL_MATRIX[2].xyz/size.z/size.z);
 vec3 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 look=transpose(mat3(MODEL_MATRIX[0].xyz/size.x,MODEL_MATRIX[1].xyz/size.y,MODEL_MATRIX[2].xyz/size.z))*(at-CAMERA_POSITION_WORLD);
}
// A bolt up the middle at this depth, with its branches.
float bolt(vec3 p){
 vec2 bend=vec2(swell(vec3(p.y*3.1,fx.y,1.)),swell(vec3(p.y*3.1,fx.y,7.)))*.24+vec2(swell(vec3(p.y*9.,fx.y,3.)),swell(vec3(p.y*9.,fx.y,5.)))*.07;
 float trunk=ebb(.075,.008,length(p.xz-bend));
 float limb=ebb(.045,.0,abs(swell(p*vec3(3.4,2.1,3.4)+fx.y)))*ebb(.045,.0,abs(swell(p*vec3(2.6,1.7,2.6)-fx.y)))*3.;
 return trunk+min(limb,1.)*.7;
}
void fragment(){
 vec4 f=tooth_face(normalize(own),fx.y);
 vec3 n=f.xyz;
 NORMAL=normalize((VIEW_MATRIX*vec4(turn*n,0.)).xyz);
 vec3 v=normalize(look);
 // Bent as it enters, so every face shows the inside from another side.
 vec3 in_=normalize(refract(v,n,.72)+v*.001);
 float light=0.,mist=0.;
 for(int i=0;i<5;i++){
  vec3 p=own+in_*(.05+.11*float(i));
  light+=bolt(p)*(1.-.13*float(i));
  mist+=.5+.5*swell(p*3.3+fx.y);
 }
 float edge=ebb(.035,.0,f.w),rim=pow(1.-clamp(dot(NORMAL,VIEW),0.,1.),3.);
 float foot=smoothstep(-.62,.25,own.y);
 ALBEDO=mix(vec3(.05,.045,.05),vec3(.03,.08,.17),foot)*(.7+.12*mist);
 ROUGHNESS=mix(.55,.1,foot);
 SPECULAR=.65;
 float k=fx.x;
 EMISSION=vec3(.012,.07,.3)*mist*.2*foot*(.4+k)+vec3(.35,.85,2.3)*min(light,2.2)*(.3+.75*k)*foot
  +vec3(.12,.32,.8)*(edge*.45+rim*.5)*foot*(.5+.4*k);
}
