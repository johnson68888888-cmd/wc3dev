// Debris accelerates inward along a decaying orbit. The angular speed increases as the radius shrinks.
shader_type spatial;
render_mode unshaded,shadows_disabled,cull_disabled,depth_draw_never,blend_add;
#include "res://skills/fibre.gdshaderinc"
varying vec4 tint;
varying float visible;
void vertex(){
 vec4 state=INSTANCE_CUSTOM;
 float n=VERTEX.z;
 float a=random2(vec2(n,1.391+state.z));
 float b=random2(vec2(n,7.19));
 float c=random2(vec2(n,13.117));
 float t=fract(a+state.x*(.63+.19*b));
 float u=1.-t;
 float d=(.36+1.23*u*u)*(1.-state.w*.982);
 float angle=n*2.39996+state.x*1.188+2.6*t*t+t*1.13;
 vec3 dir=vec3(cos(angle),(b-.5)*.39,sin(angle));
 vec3 tangent=vec3(-dir.z,.0,dir.x);
 vec3 p=dir*d;
 p.y-=u*.214;
 vec4 centre=MODELVIEW_MATRIX*vec4(p,1.);
 vec2 rel=(centre.xy-MODELVIEW_MATRIX[3].xy)/length(MODEL_MATRIX[0].xyz);
 visible=smoothstep(.246,.341,length(rel)/(.01+1.-state.w));
 vec2 axis=(MODELVIEW_MATRIX*vec4(tangent-.28*dir,.0)).xy;
 vec2 across=normalize(vec2(-axis.y,axis.x)+.0001);
 centre.xy+=axis*VERTEX.x*(.009+.121*pow(c,6.))*d;
 centre.xy+=across*VERTEX.y*(.001+.006*c*c)*length(MODEL_MATRIX[0].xyz);
 POSITION=PROJECTION_MATRIX*centre;
 tint=vec4(mix(COLOR.rgb,vec3(1.79,.79,.37),b*b),state.y*windowed(u,.2)*(.36+1.87*c));
}
void fragment(){
 vec2 uv=UV*2.-1.;
 ALBEDO=tint.rgb*tint.a*visible*max(0.,1.-dot(uv,uv));
 ALPHA=1.;
}
