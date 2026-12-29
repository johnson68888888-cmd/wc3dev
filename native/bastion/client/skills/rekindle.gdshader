// Turbulent sheets of fire converge on the rising bird, fall into its wake and vent out under the last wingbeat.
shader_type spatial;
render_mode fog_disabled,blend_premul_alpha,cull_disabled,depth_draw_never,unshaded,shadows_disabled;
#include "res://skills/furnace.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 ink;
varying vec4 cell;
varying float updraft;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 float t=f.x;
 float a=random2(vec2(j,f.z));
 float b=random2(vec2(j+f.z,4.1));
 float c=random2(vec2(j,3.17+f.z));
 float cycle=fract(t*(.83+1.161*c)+b*3.19);
 float u=UV.x;
 float x=UV.y-.5;
 float plume=1.-step(.5,mod(j,4.));
 float span=length(MODEL_MATRIX[0].xyz);
 vec3 start=MODEL_MATRIX[3].xyz;
 vec3 head=MODEL_MATRIX[2].xyz;
 float dive=smoothstep(-.94,-.06,f.w);
 float crash=exp(-abs(f.w)*3.27);
 float birth=exp(-abs(t)*2.09);
 float drag=smoothstep(-.38,1.07,t)*(1.-dive);
 float feed=smoothstep(-.43,.17,t)*(1.-smoothstep(-.181,.0,f.w));
 float fan=(.29+.45*drag+.266*dive)*(.26+.74*sqrt(a));
 float radius=fan+(.47+.23*b)*dive*(1.-exp(-5.41*max(.0,f.w)))*(.42+.457*a);
 float lengthwise=u*(.41+.39*b+.29*c);
 float gust=sin(8.71*lengthwise-4.13*t+7.3*b)+.64*cos(11.72*lengthwise+2.73*t+25.*a);
 float sway=.176*gust*(.37+.63*u);
 float turn=2.399963*j+.27*t+.41*cycle+lengthwise*(.46+1.42*plume*feed)+sway;
 vec2 wind=vec2(cos(turn),sin(turn));
 vec3 pos=start+head*lengthwise*feed*plume*.94;
 vec2 radial=wind*radius*(1.+mix(-.65,.26,dive)*u+.37*crash*u);
 pos.xz+=span*radial;
 float level=terrain_at(pos.xz);
 float fire=(.123+.217*c*c+.49*birth+.448*crash+.18*plume)*(.29+.71*f.y);
 float h=span*fire*(.39+.61*cycle)*lengthwise;
 pos.y=max(level,pos.y)+h-.031;
 pos.xz+=vec2(.19*gust,.13*sin(turn*2.9-4.21*t))*h;
 vec4 v=VIEW_MATRIX*vec4(pos,1.);
 float spread=(.057+.177*a*a)*(1.-.79*u)*(.53+.47*sin(PI*cycle));
 v.xy+=vec2(1.,.24*sway+.078*gust)*spread*span*x;
 POSITION=PROJECTION_MATRIX*v;
 updraft=feed*plume;
 ink=vec4(COLOR.rgb,windowed(cycle,.31)*f.y);
 cell=vec4(a,b,c,t);
}
void fragment(){
 float u=UV.x;
 float x=abs(UV.y*2.-1.);
 vec2 q=vec2(UV.y*1.41+cell.x*37.13,(u-cell.w*(.49+.17*cell.z))*3.47+cell.y*21.);
 float n=surf(q+cloud(q*.79)*.617);
 float sub=cloud(q*3.81+n*.74);
 float heat=.179+.974*n+.319*sub-.56*u-.57*x+.17*cell.y;
 float skin=smoothstep(.13,.451,heat);
 float body=windowed(UV.y,.364)*windowed(u,.224)*(1.-smoothstep(.273,1.,u));
 float k=skin*body*ink.a*mix(.82,.313,updraft);
 ALBEDO=ink.rgb*coals(heat-.163*updraft)*k;
 ALPHA=k;
}
