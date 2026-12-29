// Red threads beside the thrown chain follow its exact slack and snap inwards when the line tightens.
shader_type spatial;
render_mode unshaded,blend_add,depth_draw_never,cull_disabled,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 dye;
varying vec3 strand;
varying float power;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id,1.71));
 float b=random2(vec2(id,3.21));
 float c=random2(vec2(id,5.92));
 float u=UV.x;
 float r=length(MODEL_MATRIX[0].xyz);
 vec3 side=normalize(cross(MODEL_MATRIX[2].xyz,vec3(0.,1.,0.))+.00001);
 float flex=sin(PI*u)*(1.-fx.z)*r;
 float whip=sin(TAU*(u*.86-fx.y*.83)-fx.x*7.3);
 float loose=sin(PI*fx.y)*.68+.27*(1.-smoothstep(.0,.43,fx.x));
 float droop=.39*sin(PI*fx.y)-.53*smoothstep(-.16,.16,fx.x);
 vec3 bend=side*whip*loose*flex+vec3(0.,flex*(droop+.08*whip),0.);
 float angle=u*(4.6+11.1*c)+a*TAU+fx.x*6.76;
 float radius=(.051+.36*b*b)*(1.-.56*fx.z)*windowed(u,.21);
 float scatter=vl(vec2(id,u*9.3+fx.x*3.2))-.5;
 vec2 drift=vec2(cos(angle),sin(angle))*(radius+.047*scatter);
 vec3 world=(MODEL_MATRIX*vec4(drift,u,1.)).xyz+bend;
 vec4 at=VIEW_MATRIX*vec4(world,1.);
 vec2 across=normalize(vec2(-MODELVIEW_MATRIX[2].y,MODELVIEW_MATRIX[2].x)+.00001);
 at.xy+=across*(UV.y-.5)*r*(.006+.029*pow(c,3.));
 POSITION=PROJECTION_MATRIX*at;
 strand=vec3(id,u,fx.x);
 power=windowed(u,.071)*fx.w*(.35+.32*fx.z)*smoothstep(.0,.29,fx.y);
 dye=COLOR.rgb;
}
void fragment(){
 float n=cloud(vec2(strand.y*12.17+strand.z*6.,strand.x*3.2));
 float w=unit(1.-abs(UV.y*2.-1.));
 float hot=exp(-abs(fract(strand.y*1.4+strand.z*2.3)-.5)*15.);
 ALBEDO=dye*(vec3(2.13,.034,.017)*(.23+1.47*n)+vec3(1.61,.54,.091)*hot);
 ALPHA=power*pow(w,2.4)*smoothstep(.36,.73,n+.21*hot);
}
