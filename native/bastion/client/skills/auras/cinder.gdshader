// Volatile fuel clings to the ground. A low rolling flame separates into curling tips, then dwindles to coals.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_premul_alpha,depth_draw_never,shadows_disabled;
#include "res://skills/auras/hearth.gdshaderinc"
varying vec3 tint;
varying vec4 fire;
varying vec2 noise_at;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 vec3 seed;
 vec3 p=fissure(VERTEX.z,f.z,MODEL_MATRIX,seed);
 float a=seed.x;
 float b=seed.y;
 float c=seed.z;
 float t=f.y;
 float s=UV.x;
 float v=UV.y*2.-1.;
 float heat=smoothstep(.0,.164+.14*a,f.x)*(1.-smoothstep(.353+.198*b,.951,f.x));
 float h=(.189+.43*pow(b,3.)+.081*c)*(.17+.86*heat);
 float yaw=c*TAU+.36*sin(2.71*t+b*7.);
 vec3 eye=normalize(CAMERA_POSITION_WORLD-MODEL_MATRIX[3].xyz);
 vec3 face=normalize(vec3(eye.z,0.,-eye.x));
 vec3 side=normalize(mix(radius_at(yaw),face,.637));
 vec3 outwards=vec3(side.z,.0,-side.x);
 float w=(.063+.103*c)*(.24+.76*heat)*(1.-.69*s);
 vec2 at=vec2(s*2.64-t*4.39+b*27.3,v*.41+c*3.77);
 float n=vl(at)-.5;
 float tip=s*s;
 p+=side*(v*w+(.71*n+.097*sin(t*8.73+a*13.))*s*w);
 p+=outwards*(.471*n+.17*v*v)*h*s;
 p+=vec3(.198,.0,-.127)*h*tip;
 p.y+=(s-.073)*h*(.88+.69*n+.12*sin(t*11.43+a*28.7));
 VERTEX=p;
 fire=vec4(heat,b,c,n);
 tint=COLOR.rgb;
 noise_at=at;
}

void fragment(){
 float s=UV.x;
 float v=abs(UV.y*2.-1.);
 float n=surf(noise_at+vec2(.0,fire.w*.84));
 float fine=surf(noise_at*2.67+1.14*n+fire.z);
 float foot=smoothstep(.0,.133,s);
 float fuel=.391+.37*fire.x-.483*v-.421*s+.83*(n-.49)+.41*(fine-.51);
 float edge=smoothstep(.194,.463,fuel);
 float a=edge*windowed(UV.y,.314)*foot*(1.-smoothstep(.53,.98,s))*fire.x;
 vec3 flame=coals(.093+fuel*.82-.217*s+.139*fire.y);
 ALBEDO=tint*flame*a;
 ALPHA=a;
}
