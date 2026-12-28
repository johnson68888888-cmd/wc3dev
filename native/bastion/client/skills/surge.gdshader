// Gas rolls over itself just behind the leading shock. The foot follows the height field.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/palette.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec4 flow;
varying vec4 fx;
varying vec3 tint;
void vertex(){
 fx=INSTANCE_CUSTOM;
 tint=COLOR.rgb;
 float id=VERTEX.z+fx.z*.23;
 float a=random2(vec2(id,.37));
 float b=random2(vec2(id,3.47));
 float c=random2(vec2(id,1.71));
 float s=UV.x;
 float v=UV.y;
 float life=fx.w;
 float t=fx.y;
 float advance=1.-exp(-life*(5.7+a*1.7));
 float spin=TAU*(VERTEX.z*.381966+.018*a)+.48*(s-.5)+.117*v*(a-.5);
 float curl=broad(vec2(s*2.74+7.3*b,v*1.9-t*3.17));
 float tear=vl(vec2(s*4.71+11.4*a,v*2.71-t*4.26));
 float billow=sin(v*3.57-.43);
 float drive=advance*(.64+.31*b+.082*(curl-.5));
 float h=(.24+.71*c*c+.63*(curl-.46)+.43*(tear-.5))*sqrt(windowed(s,.42));
 float y=max(.01,h)*v*(.58+.43*advance)*smoothstep(.0,.21,life)*(1.-smoothstep(.32,.91,life));
 float width=.102+.066*a+.047*life;
 float r=drive+width*(.69*billow-.48+.26*(tear-.5))*advance;
 vec2 axis=vec2(cos(spin),sin(spin));
 vec2 point=axis*r;
 vec2 at=(MODEL_MATRIX*vec4(point.x,.0,point.y,1.)).xz;
 float floor_y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r;
 y+=(floor_y-MODEL_MATRIX[3].y)/max(.01,length(MODEL_MATRIX[1].xyz));
 VERTEX=vec3(point.x,y+.013,point.y);
 flow=vec4(2.78*s+9.11*c,1.32*v-3.53*t+7.4*b,curl,tear);
}
void fragment(){
 float s=UV.x;
 float v=UV.y;
 float a=surf(flow.xy+.84*flow.z);
 float b=surf(flow.xy*2.61+a*1.37+vec2(fx.y,-fx.y));
 float c=cloud(flow.xy*8.2+2.74*b);
 float f=.37*a+.29*b+.17*c+.17*flow.w;
 float value=f-.12*v-.28*v*v+.061*flow.z+.21*(c-.51);
 float mass=smoothstep(.27,.509,value);
 float core=smoothstep(.391,.581,value);
 float flame=pow(unit(1.-abs(value-.36)*11.),2.);
 float k=windowed(s,.29)*smoothstep(.0,.23,v)*(1.-smoothstep(.73,1.,v));
 k*=smoothstep(.0,.11,fx.w)*(1.-smoothstep(.19,.69,fx.w));
 float light=.31+.64*b+.61*flow.w;
 vec3 dark=heat(fx.x)*vec3(.37,.26,.49);
 vec3 gas=mix(dark,hot(fx.x)*1.34,core)+heat(fx.x)*(.67*flame+.33*core);
 float power=fx.x<.5?.48:.85;
 ALBEDO=tint*gas*k*mass*light*power;
 ALPHA=mass*k*.83;
}
