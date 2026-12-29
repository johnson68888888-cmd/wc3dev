// A cut shears metal into a narrow fan. Small splinters brake quickly, hot ones rebound on the local floor.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 emit_tone;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z+f.z*371.;
 float a=random2(vec2(j,4.63));
 float b=random2(vec2(j,1.17));
 float c=random2(vec2(j,7.63));
 float d=random2(vec2(j,.83));
 float t=max(0.,f.x-.046*b*b);
 float side=mix(1.,-.72,step(.71,b));
 float phi=(c-.5)*(.41+2.87*a*a);
 float span=length(MODEL_MATRIX[0].xyz);
 vec3 v=mat3(MODEL_MATRIX)*vec3(cos(phi)*side,0.,sin(phi))*(3.97+11.47*d*d);
 float k=1.83+2.81*b;
 vec3 p=MODEL_MATRIX[3].xyz+v*(1.-exp(-k*t))/k;
 float ground=terrain_at(p.xz)+.013;
 float h=span*((a-.428)*7.+f.w*(.5+d)*5.81);
 float hit=(h+sqrt(h*h+25.81*max(0.,p.y-ground)))/12.905;
 float u=max(0.,t-hit);
 float rebound=(12.905*hit-h)*(.16+.23*b);
 p.y=t<hit?p.y+t*(h-6.4525*t):max(ground,ground+u*(rebound-6.4525*u));
 v*=exp(-k*t);
 v.y=t<hit?h-12.905*t:rebound-12.905*u;
 vec4 view=VIEW_MATRIX*vec4(p,1.);
 vec2 dir=(VIEW_MATRIX*vec4(v,0.)).xy;
 vec2 across=normalize(vec2(dir.y,-dir.x)+.000001);
 float thin=.006+.016*a*a+.016*pow(b,17.);
 view.xy+=VERTEX.x*thin*across-VERTEX.y*dir*(.011+.026*c);
 POSITION=PROJECTION_MATRIX*view;
 float hot=(1.-smoothstep(.021,.39,t))*(.37+.63*b);
 float live=(1.-smoothstep(.113+.21*b,.43+.57*d,f.y))*(1.-smoothstep(.02,.37,u));
 // Preserve narrow streaks at battle distance without stacking the entire fan into a bright ball.
 float distance_fade=smoothstep(6.36,15.21,-view.z);
 float fine=mix(1.,.39+.34*d*d,distance_fade);
 float launch=mix(.63,1.,smoothstep(.04,.154,t)+.32*d);
 emit_tone=vec4((COLOR.rgb*(.91+d*2.33)+vec3(2.87,2.13,1.64)*hot)*live,fine*launch*smoothstep(.0,.008,t));
}
void fragment(){
 float d=length(UV-.5);
 ALBEDO=emit_tone.rgb;
 ALPHA=emit_tone.a*(1.-smoothstep(.093,.514,d));
}
