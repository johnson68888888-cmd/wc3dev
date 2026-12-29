// Flaring filaments wrap around each pole. Branches at the foot follow the soil, including on a slope.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/auras/hearth.gdshaderinc"
varying vec3 tint;
varying vec3 pulse;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id,12.76+f.x));
 float b=random2(vec2(id,4.21+f.x));
 float c=random2(vec2(id,1.34+f.x));
 float u=UV.x;
 float w=UV.y*2.-1.;
 float t=f.y;
 float rate=(1.76+3.24*a);
 float jump=fract(t*rate+.961*b);
 float angle=b*TAU+1.381*t;
 float jitter=vl(vec2(u*5.91+3.141*b,7.19*t))-.51;
 float power=.25+.75*f.z;
 vec3 p;
 float energy;
 if(f.x<2.5){
  float phase=u*(4.48+1.78*a)+c*TAU+rate*t;
  float spread=sin(PI*u);
  float distance=(.019+.089*b+.038*power)*(.29+.71*spread);
  float bend=.49*spread+.107*jitter+.36*sin(4.83*u+t*2.11);
  float theta=phase+angle+bend;
  vec3 d=radius_at(theta);
  float tilt=c*TAU+sin(3.14*u+t*2.81);
  p=d*(distance+.027*jitter+w*(.003+.007*a)*spread);
  p.y=(.17*jitter+.183*cos(5.21*u+angle))*distance;
  p.xy=mat2(vec2(cos(tilt),sin(tilt)),vec2(-sin(tilt),cos(tilt)))*p.xy;
  energy=(.263+.61*power)*(.29+.91*windowed(jump,.461));
 }else{
  float spread=smoothstep(.0,.37,jump);
  float reach=spread*(.031+.169*b+.061*power);
  float theta=angle+.723*jitter;
  vec3 d=radius_at(theta);
  vec3 side=vec3(d.z,.0,-d.x);
  p=d*reach*u+side*(w*.008*(1.-u)+.023*jitter);
  vec2 at=(MODEL_MATRIX*vec4(p,1.)).xz;
  p.y=(terrain_at(at)-MODEL_MATRIX[3].y+.019)/length(MODEL_MATRIX[1].xyz);
  if(c>.614)p.y+=u*(1.-u)*jump*(.147+.241*a);
  energy=windowed(jump,.256)*(1.-u)*(.39+1.36*power);
 }
 VERTEX=p;
 tint=COLOR.rgb;
 pulse=vec3(energy*f.w,power,c);
}
void fragment(){
 float w=abs(UV.y*2.-1.);
 float core=exp(-w*7.31);
 vec3 line=mix(vec3(.261,.231,1.74),vec3(.151,.751,2.21),pulse.z);
 ALBEDO=tint*(line*(.51+.541*pulse.y)+vec3(1.04,1.46,1.93)*core);
 ALPHA=pulse.x*windowed(UV.x,.131)*(1.-w)*(1.-w);
}
