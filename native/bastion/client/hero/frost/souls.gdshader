// Souls: thin wisps of cold light that wind upwards, or are drawn in to the body (custom y 1).
// Custom: age, kind, seed, life.
shader_type spatial;
render_mode blend_add,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://hero/frost/ink.gdshaderinc"
varying float power;
varying vec3 dye;
vec3 path(float u,float a,float b,float c,float kind){
 float turn=a*TAU+(1.4+b*1.6)*u*(c<.5?-1.:1.);
 float far=mix((.3+.62*sqrt(b))*(1.-.42*u),mix(1.,.08,pow(u,.7)),kind);
 float high=mix(u*(.35+.75*c),.06+.62*u*u+.1*c,kind);
 return vec3(cos(turn)*far+.06*sin(u*9.+c*9.),high,sin(turn)*far+.06*cos(u*8.+b*9.));
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*3.17;
 float a=random2(vec2(id,1.3)),b=random2(vec2(id,7.7)),c=random2(vec2(id,4.9)),d=random2(vec2(id,2.2));
 float u=(fx.x/fx.w*1.45-d*.4);
 float s=UV.x*.24;
 float now=clamp(u-s,0.,1.);
 vec3 p=(MODEL_MATRIX*vec4(path(now,a,b,c,fx.y),1.)).xyz;
 vec3 next=(MODEL_MATRIX*vec4(path(now+.01,a,b,c,fx.y),1.)).xyz;
 vec3 side=normalize(cross(next-p,p-CAMERA_POSITION_WORLD)+vec3(.00001));
 float w=(.012+.032*d*d)*sqrt(windowed(UV.x*.92+.04,.2))*(1.-.55*UV.x);
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(p+side*w*(UV.y*2.-1.),1.);
 power=(u-s>0.&&u<1.24?1.:0.)*(1.-UV.x)*windowed(clamp(u*.81,0.,1.),.16);
 dye=COLOR.rgb;
}
void fragment(){
 float x=min(abs(UV.y*2.-1.),1.);
 float core=1.-smoothstep(.0,.5,x);
 ALBEDO=dye*cold(.3+core*power)*(pow(1.-x,1.6)*.7+core)*power*1.15;
}
