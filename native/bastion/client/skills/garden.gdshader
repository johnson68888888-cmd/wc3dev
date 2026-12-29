// Flexible stems and leaves share the same growth curve. Each offshoot remembers the point where it sprouted.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec3 hue;
varying vec3 data;
varying vec3 dye;
varying vec4 fx;
vec3 stem(float i,float u,float time){
 float a=random2(vec2(i,.31));
 float b=random2(vec2(i,2.69));
 float angle=i*2.39996+.166*sin(8.3*u+i)+u*(1.43-2.01*a);
 float r=u*(.616+.39*b);
 float y=.013+.043*sin(u*12.13+4.73*i)+pow(u,3.)*(.13+.48*pow(a,3.));
 float wind=sin(6.83*u+time*3.67+51.*b)*u;
 if(a<.21){
  r*=.69;
  y+=.38*sin(2.427*u);
  angle+=.34*u;
 }
 float curl=smoothstep(.66,1.,u);
 r-=curl*curl*.19;
 angle+=.43*curl+wind*.114;
 vec3 p=vec3(sin(angle)*r,y+.03*wind,cos(angle)*r);
 if(i<3.){
  p=vec3(.028*sin(time*2.83),.32+.021*cos(3.27*time),.018*sin(time*4.1))*u;
  p+=vec3(cos(angle+u*4.7),0.,sin(angle+u*4.7))*.019*sin(u*PI);
 }
 return p;
}
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float id=VERTEX.z;
 bool leaf=fx.x>.5;
 float i=leaf?mod(id,17.)+3.:id;
 float t=fx.y;
 float a=random2(vec2(id,fx.z));
 float s=random2(vec2(i,fx.z+.67));
 float b=random2(vec2(id,fx.z+.17));
 float grow=smoothstep(-.68+s*.23,.86+s*.56,t);
 if(i<3.)grow=smoothstep(-.49,.62,t);
 float close=smoothstep(2.41+s*.24,3.68+.47*s,t);
 float along=leaf?.11+.84*a:UV.x;
 float u=min(grow,along);
 float open=leaf?smoothstep(.0,.13,grow-along+.016):smoothstep(.0,.24,grow-along+.043);
 float power=open*(1.-close);
 vec3 p=stem(i,u,t);
 vec3 dir=normalize(stem(i,u+.006,t)-stem(i,u-.006,t));
 vec3 side=normalize(cross(dir,vec3(.034,1.,.021)));
 vec3 up=cross(side,dir);
 float v=UV.y*2.-1.;
 vec3 normal=side*cos(TAU*UV.y)+up*sin(TAU*UV.y);
 if(leaf){
  float w=UV.x;
  float sign_x=b>.5?1.:-1.;
  float len=(.064+.151*pow(b,2.))*power;
  vec3 outwards=normalize(side*sign_x+vec3(.0,.46+.27*sin(4.*t+id),.0)+dir*.63);
  float rib=sin(PI*w);
  float wide=(.21+.13*a)*rib*len*(1.+.089*sin(w*36.+id));
  float curl=sin(w*2.61-1.32+b*4.1)*w*w*len*.27;
  p+=outwards*w*len+dir*(v*wide)+up*(len*.19*rib+abs(v)*wide*.53+curl);
  normal=normalize(up-sign_x*dir*.51*sign(v));
 }else{
  p+=normal*(.014+.009*b)*(.21+.89*(1.-u))*power;
 }
 vec2 coord=(MODEL_MATRIX*vec4(p,1.)).xz;
 p.y*=1.-close;
 p.y+=(terrain_at(coord)-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[0].xyz);
 p.y-=.17*(1.-power);
 VERTEX=p;
 NORMAL=normal;
 data=vec3(leaf?1.:0.,power,a);
 hue=mix(vec3(.004,.046,.031),vec3(.062,.208,.069),a);
}
void fragment(){
 float v=abs(UV.y*2.-1.);
 float u=UV.x;
 float stripes=cloud(vec2(21.*u-4.1*v,4.3*v)+data.z*46.);
 float lane=u*9.26-v*(.91-.27*u)-.22*stripes;
 float mid=exp(-v*48.);
 float small=exp(-abs(fract(lane)-.5)*51.)*windowed(v,.16);
 float veins=mix(.17*stripes,mid+.59*small,data.x);
 float border=pow(v,11.)*windowed(u,.23)*data.x;
 float grain=cloud(vec2(v*44.,u*69.)+data.z*18.);
 float fresh=veins*.56+border*.31;
 float edge=pow(1.-unit(abs(dot(NORMAL,VIEW))),2.);
 float new_growth=pow(unit(1.-data.y),1.7);
 ALBEDO=hue*(.14+.27*u+.46*stripes+.31*grain)+vec3(.28,.42,.053)*fresh;
 ROUGHNESS=.52+.31*grain;
 SPECULAR=.22;
 vec3 sap=vec3(.71,1.13,.319)*fresh+vec3(.24,.91,.421)*new_growth*.56;
 EMISSION=dye*(hue*(edge*.49+.176)+sap*(.31+.57*stripes))*fx.w;
}
