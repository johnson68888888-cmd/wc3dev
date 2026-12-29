// A broken pressure cone peels away from the arrowhead. Secondary leaves of vapour roll off its wake.
shader_type spatial;
render_mode blend_add,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 hue;
varying vec4 coord;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float i=VERTEX.z+fx.z;
 float a=random2(vec2(i,.22));
 float b=random2(vec2(i,3.71));
 float c=random2(vec2(i,1.46));
 float u=UV.x;
 float v=UV.y;
 float phase=smoothstep(.0,.109,fx.y);
 float angle=2.39996*i+u*(.38+.976*a)+fx.y*(1.+1.46*b);
 vec2 axis=vec2(sin(angle),cos(angle));
 float knots=broad(axis*5.4+i+fx.y*3.8)-.5;
 float k=(.64+.36*a+.22*knots)*phase;
 float life=1.-smoothstep(.021,.28,fx.w);
 float radius=k*(.23+.86*sqrt(v)+.054*b+.56*(1.-life));
 float back=.44+1.18*pow(v,.932)+.16*knots+.39*c;
 float span=length(MODEL_MATRIX[0].xyz)/length(MODEL_MATRIX[2].xyz);
 VERTEX=vec3(axis*radius,-min(back*span*phase,fx.x));
 hue=mix(vec3(.51,.71,.98),vec3(1.81,.83,.14),c*c)*COLOR.rgb;
 coord=vec4(phase*life,angle,i,fx.y);
}
void fragment(){
 float r=UV.y;
 vec2 at=vec2(coord.y*5.31+coord.z,r*3.34-coord.w*9.27);
 float f=surf(at);
 float g=cloud(at*4.72+1.6*f);
 float ridges=exp(-abs(r-.38+.37*(f-.5))*16.);
 float haze=unit(f+g*.49-.54);
 ALBEDO=hue*(ridges*.74+haze*haze*1.61);
 ALPHA=.49*coord.x*windowed(UV.x,.29)*windowed(r,.19)*smoothstep(.22,.69,f+.31*g);
}
