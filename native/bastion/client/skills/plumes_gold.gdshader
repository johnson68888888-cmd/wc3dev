// Ribbons rising from the foot of the shield split into luminous quills and shed sparks at their tips.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 dye;
varying vec3 coord;
varying float power;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 float a=random2(vec2(j,fx.x+.232));
 float b=random2(vec2(j,fx.x+5.42));
 float c=random2(vec2(j,fx.x+1.73));
 float rise=unit((fx.y+.31-.25*c)/(.43+.29*b));
 float t=UV.x*rise;
 float w=UV.y*2.-1.;
 float base=t*(.48+.36*b+.58*c*c);
 float curl=.04*sin(fx.y*1.67+j)+base*base*.74*(.71+.36*a);
 float fade=windowed(UV.x,.17);
 float angle=j*2.39996+curl+.28*a+w*(.11+.16*c)*fade;
 float d=1.01+sin(PI*t)*(.023+.086*a);
 float h=sin(base)*d;
 VERTEX=vec3(cos(angle)*cos(base)*d,h,sin(angle)*cos(base)*d);
 power=fade*(.102+.204*a)*rise*(1.-smoothstep(.0,.31,fx.z));
 dye=COLOR.rgb;
 coord=vec3(w,fx.y,11.21*j);
}
void fragment(){
 float w=coord.x;
 float v=UV.x;
 float n=surf(vec2(v*4.2-coord.y,coord.z+w*.77));
 float edge=abs(w+.36*(n-.5));
 float vein=exp(-edge*47.);
 float plume=cloud(vec2(v*27.-coord.y*4.85-abs(w)*2.8,coord.z+w*.94));
 float glint=pow(unit(1.-edge),3.1)*smoothstep(.44,.78,n*.44+plume*.81);
 ALBEDO=dye*(vec3(2.47,1.32,.29)*glint+vec3(3.7,2.86,1.52)*vein*(.21+plume));
 ALPHA=power*(1.-smoothstep(.1,.91,v))*(.68+.32*n);
}
