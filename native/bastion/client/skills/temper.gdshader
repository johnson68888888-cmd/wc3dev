// Forge scale clings to the centre line. Torn vertical sheets accelerate toward the guard.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled,blend_premul_alpha,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 fx;
varying vec4 heat;
varying vec3 dye;
void vertex(){
 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z;
 float a=random2(vec2(id,2.61));
 float b=random2(vec2(id,8.13));
 float c=random2(vec2(id,1.11));
 float v=UV.x;
 float w=2.*UV.y-1.;
 float t=fx.y;
 float phase=TAU*a+.46*t+1.72*v;
 float lift=fract(b+t*(.77+.57*a));
 float n=vl(vec2(6.13*v-t*4.71,c*18.+w*.74))-.5;
 float k=broad(vec2(11.*v-t*7.83,c*11.+w*1.21))-.5;
 float h=v*(.88+.29*c);
 float width=smoothstep(.0,.279,h)*(1.-smoothstep(.661,.864,h));
 float r=width*(.077+.107*c+.082*sin(v*4.38+c*TAU-t*1.72)+.137*n+.133*k);
 phase+=w*.71+.313*sin(7.81*v-4.31*t+TAU*c);
 vec2 p=vec2(cos(phase),sin(phase))*r;
 p.x+=n*.069*h;
 VERTEX=vec3(p.x,h,p.y);
 heat=vec4(n,k,c,windowed(lift,.22));
 dye=COLOR.rgb;
}
void fragment(){
 float w=2.*UV.y-1.;
 vec2 uv=vec2(5.71*UV.x-fx.y*6.14,1.67*w+29.*heat.z);
 float n=surf(uv+1.81*heat.x);
 float m=surf(uv*1.97+.93*n);
 float f=cloud(uv*5.41+1.51*m);
 float burn=.43*n+.33*m+.24*f+.161*heat.y-.21*w*w-.16*UV.x;
 float jet=smoothstep(.27,.54,burn);
 float sharp=pow(unit(1.-abs(burn-.447)*12.),2.);
 vec3 colour=mix(vec3(.61,.041,.001),vec3(1.37,.214,.008),jet);
 colour+=vec3(2.81,.91,.113)*sharp;
 float k=fx.w*heat.w*windowed(UV.x,.27)*windowed(UV.y,.29);
 ALBEDO=colour*dye*k*(.397*jet+.541*sharp);
 ALPHA=k*.54*jet;
}
