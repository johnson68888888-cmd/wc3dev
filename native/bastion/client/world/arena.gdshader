// The drill field keeps its painted splat weights and shares the campaign's soil.
shader_type spatial;
render_mode cull_disabled;
#include "res://hero/grain.gdshaderinc"
#include "res://world/turf.gdshaderinc"
uniform sampler2D weights : filter_linear,repeat_disable;
varying vec2 p;
void vertex(){p=VERTEX.xz;}
void fragment(){
 vec4 w=texture(weights,p/256.+.5);
 float broad=turbulence(p*.088);
 float herbs=turbulence(p*.54+3.);
 vec4 top=meadow_and_earth(p,.16+.62*w.r+.36*(broad-.5),broad,herbs);
 vec3 r=texture(road,p*.55).rgb;
 float h=texture(road,p*.55).a;
 float paved=smoothstep(.3,.72,w.b+.4*(h-.6));
 vec3 c=mix(top.rgb,top.rgb*.55,w.g);
 c=mix(c,r*r*.8,paved);
 float near=1.-smoothstep(34.,78.,length(VERTEX));
 NORMAL=raised(NORMAL,VERTEX,mix(top.a,h,paved),.085*near);
 float edge=max(abs(p.x),abs(p.y));
 ALBEDO=c*(.8+.3*w.a)*mix(1.,.3,smoothstep(100.,158.,edge));
 ROUGHNESS=.95;
 SPECULAR=.1;
}
