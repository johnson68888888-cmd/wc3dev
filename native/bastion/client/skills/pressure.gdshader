// Ragged sheets of air bend upwards behind the front before the dust catches up.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 fx;
varying vec3 dye;
varying vec3 coord;
varying float power;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float i=VERTEX.z+fx.z;
 float a=random2(vec2(i,1.49));
 float b=random2(vec2(i,.127));
 float c=random2(vec2(i,7.23));
 float u=unit((fx.y-c*.067)/(.37+.39*a));
 float angle=i*2.399964+(UV.x-.5)*(.47+b*1.22)+u*.07;
 vec2 dir=vec2(sin(angle),cos(angle));
 float f=broad(dir*8.1+i+u*4.1)-.5;
 float v=UV.y;
 float r=(1.-square(1.-u))*(.86+.36*b)+f*.093;
 float grow=.092+.21*b+.19*c*c;
 float arc=grow*max(.0,sin(PI*u))*(.73+f*.56);
 float d=r+arc*(.19*sin(PI*v*1.68)-.31*v);
 float h=.031+.1*a*u+v*arc+v*f*.17;
 VERTEX=vec3(dir.x*d,h,dir.y*d);
 coord=vec3(angle*6.11+i,1.6*v-fx.y*3.97,i*.431);
 power=windowed(u,.17)*windowed(UV.x,.26)*(1.-u*.77)*(.47+.51*c);
}
void fragment(){
 float f=field(coord*2.4);
 float grit=cloud(coord.xy*14.);
 float weave=surf(coord.xy+vec2(2.4*f,.6*grit));
 float arc=abs(.43-UV.y+.51*(weave-.5));
 float core=exp(-arc*31.)+exp(-arc*6.)*.41;
 float flame=unit(.7*weave+.76*f+.21*grit-.38)*pow(unit(1.-UV.y),.7);
 ALBEDO=dye*mix(vec3(.88,.31,.079),vec3(2.67,1.72,.91),core);
 ALPHA=power*unit(flame+core*.79)*smoothstep(.28,.61,grit*.26+f*.47+weave*.44)*windowed(UV.y,.16);
}
