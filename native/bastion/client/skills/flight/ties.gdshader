// Each ribbon first supports the sword at its hilt, then flows along the fuller to its actual point.
shader_type spatial;
render_mode unshaded,blend_add,depth_draw_never,shadows_disabled,cull_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 tone;
varying vec3 light;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 float u=UV.x;
 float h=2.*UV.y-1.;
 float a=abs(f.z)-1.;
 float side=sign(f.z);
 float lead=1.-step(.5,a);
 float high=step(8.5,a)*(1.-step(10.5,a));
 float rank=unit(a*.125);
 float phase=3.21*f.x+a*.91+j*2.399;
 float base=1.-step(.45,u);
 float v=mix((u-.45)/.55,u/.45,base);
 float arch=sin(PI*v);
 float flex=cos(phase+3.8*v);
 float secondary=step(.5,j);
 float pulse=exp(-abs(f.w)*2.);
 vec3 joint=MODEL_MATRIX[0].xyz;
 vec3 up=MODEL_MATRIX[1].xyz;
 vec3 tip=MODEL_MATRIX[2].xyz;
 vec3 p=MODEL_MATRIX[3].xyz+mix(mix(joint,tip,v),joint*v,base);
 float radius=(.089+.041*lead+.026*high)*(1.-.811*secondary);
 float ribbon=radius*(.17+.67*arch+.627*base);
 float sweep=.041*base+.069+.083*secondary*flex-.024*rank;
 float curve=mix(-.126-.147*lead,sweep,base);
 p+=up*(arch*curve+ribbon*h);
 vec3 deep=normalize(cross(up,tip))*length(up)*side;
 p+=deep*(.131*arch+(.153*secondary*flex+.051)*arch);
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(p,1.);
 float flash=pow(unit(.5+.5*cos(14.2*u-9.47*f.x+.41*a)),4.);
 tone=vec4(f.y*(.34+.24*lead+.29*flash)*(1.-.717*base),flash,secondary*base,phase);
 light=COLOR.rgb;
}
void fragment(){
 float h=abs(UV.y*2.-1.);
 float k=surf(vec2(3.1*UV.x-tone.w*.51,UV.y*.23+tone.w*.019));
 float core=exp(-h*6.);
 vec3 cyan=vec3(.146,1.07,2.63)*(k+.467+core*1.42);
 vec3 gold=vec3(1.83,.809,.21)*(.69+k);
 float w=windowed(UV.x,.114)*windowed(UV.y,.27);
 ALBEDO=light*mix(cyan,gold,tone.z)*(.187+.596*tone.y);
 ALPHA=w*tone.x*(.218+.312*core+.186*k);
}
