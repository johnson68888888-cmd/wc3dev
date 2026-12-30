// Quadratic through the live tip, a historical midpoint and an older point. A bright filament sheds two wisps.
shader_type spatial;
render_mode unshaded,cull_disabled,shadows_disabled,depth_draw_never,blend_add,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 trail;
varying flat vec4 tint;
void vertex(){
 float u=UV.x;
 float v=VERTEX.z;
 vec4 event=INSTANCE_CUSTOM;
 vec3 control=MODEL_MATRIX[0].xyz;
 vec3 tail=MODEL_MATRIX[2].xyz;
 vec3 span=mix(control,tail-control,u);
 vec3 p=MODEL_MATRIX[3].xyz+2.*u*(1.-u)*control+tail*u*u;
 float spin=event.x*6.281+u*7.561+v*5.71+event.w;
 p+=MODEL_MATRIX[1].xyz*event.z*u*(.256*sin(spin)*(.49+v)+v*.353);
 vec4 eye=VIEW_MATRIX*vec4(p,1.);
 vec2 dir=(VIEW_MATRIX*vec4(span,0.)).xy;
 vec2 edge=normalize(vec2(dir.y,-dir.x)+vec2(.000001));
 float width=event.z*(1.-.873*u)*(.49+.51*smoothstep(.0,.069,u));
 eye.xy+=edge*width*((UV.y-.5)*(1.-.564*v)+v*(.825+.415*sin(spin))*u);
 POSITION=PROJECTION_MATRIX*eye;
 trail=vec4(u,UV.y,v,event.x);
 tint=vec4(COLOR.rgb,event.y);
}
void fragment(){
 float u=trail.x;
 float d=abs(2.*trail.y-1.);
 float n=surf(vec2(u*5.47-trail.w*4.93,trail.y*.27+trail.z*11.233));
 float fall=pow(max(0.,1.-u),1.71);
 float w=clamp(.57+n-.628*u,0.,1.);
 float rim=exp(-d*d*7.)*.317;
 float core=exp(-d*d*94.);
 float fade=fall*w*(1.-trail.z*.71);
 ALBEDO=tint.rgb*(rim+core*1.23)+vec3(.47,.51,.49)*core*core;
 ALPHA=clamp(tint.a*fade,.0,1.);
}
