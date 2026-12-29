// Broad, six-armed snow crystals tumble in a cold draught. Thin tips dissolve first.
shader_type spatial;
render_mode blend_add,cull_disabled,unshaded,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/auras/matter.gdshaderinc"
varying vec3 tint;
varying vec2 spin;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float i=VERTEX.z;
 float a=random2(vec2(i,f.z+.317));
 float b=random2(vec2(i,f.z+.718));
 float c=random2(vec2(i,f.z+.116));
 float t=f.y;
 float u=fract(b+t*(.33+.14*a));
 float angle=a*TAU+u*2.48+.161*sin(t*2.95+a)+.13*cos(16.7*u+TAU*b);
 vec3 p=radius_at(angle)*(.619+b*.217+.128*u);
 p.y=(1.-u)*(.216+.667*c+.088*sin(u*8.3+b*7.12));
 float size=.009+.047*pow(c,2.17);
 VERTEX=p;
 vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
 float tilt=2.87*t+c*TAU;
 vec2 v=(UV-.5)*vec2(1.,.53+.433*sin(2.91*t+8.*c));
 at.xy+=mat2(vec2(cos(tilt),sin(tilt)),vec2(-sin(tilt),cos(tilt)))*v*size*length(MODEL_MATRIX[0].xyz);
 POSITION=PROJECTION_MATRIX*at;
 tint=COLOR.rgb*windowed(u,.19)*f.w;
 spin=vec2(t*(1.61+.71*b)+a*10.,c);
}

void fragment(){
 vec2 p=UV*2.-1.;
 float r=length(p);
 float a=mod(atan(p.y,p.x+.000001)+spin.x,PI/3.)-PI/6.;
 vec2 s=vec2(cos(a),abs(sin(a)))*r;
 float tine=abs(abs(s.x-.53*s.y-.55)-.17);
 float branch=smoothstep(.0,.25,.21-s.y)*exp(-tine*33.);
 float arm=exp(-s.y*19.);
 float halo=exp(-abs(r-.381)*27.);
 float core=exp(-r*5.);
 ALBEDO=vec3(.77,1.41,1.91)*tint*(branch+arm+core+.33*halo)*(.91+.93*spin.y);
 ALPHA=1.-smoothstep(.77,1.,r);
}
