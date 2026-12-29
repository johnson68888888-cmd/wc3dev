// Turbulent hot gas entrains soot. Bomb lobes expand ballistically before rising under buoyancy.
shader_type spatial;
render_mode fog_disabled,unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/furnace.gdshaderinc"
varying vec3 dye;
varying vec4 clock;
varying vec3 seed;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z+f.y;
 float a=random2(vec2(j,4.38));
 float b=random2(vec2(3.78,j));
 float c=random2(vec2(j,7.328));
 float cold=step(.73,c);
 float t=max(.0,f.x-.174*b*b-.17*cold);
 float front=1.-exp(-t*(7.1-4.*cold));
 float r=length(MODEL_MATRIX[0].xyz);
 vec3 p=MODEL_MATRIX[3].xyz;
 vec2 dir=vec2(cos(j*2.4),sin(j*2.4));
 float lift=(.17+.84*b+.33*cold)*front+(.184+.49*cold)*t*t*.5;
 float radial=.89*(1.-.51*b)*sqrt(a)*front;
 p+=vec3(dir.x*radial+t*t*.07,lift,dir.y*radial)*r;
 vec4 at=VIEW_MATRIX*vec4(p,1.);
 float size=(.361+.41*pow(c,1.81)+.26*b)*r*min(1.,front*1.84)*(.71+.35*t);
 at.xy+=VERTEX.xy*size;
 POSITION=PROJECTION_MATRIX*at;
 dye=COLOR.rgb;
 clock=vec4(t,f.z,cold,front);
 seed=vec3(a,b,c);
}
void fragment(){
 vec2 p=UV*2.-1.;
 float r=length(p);
 if(r>=1.)discard;
 float t=clock.x;
 float u=clock.w;
 vec2 move=p*(1.48-.36*u)+seed.xy*31.1-vec2(.47,t*1.063);
 float eddy=cloud(move+.36*seed.z+t*.637);
 float n=surf(move*1.46+.84*eddy);
 float fine=cloud(move*7.3+1.64*n+eddy);
 float density=unit((n*.795+fine*.29+eddy*.31+.219-r*.87)*1.512);
 float bore=smoothstep(.08,.62,density);
 float temp=1.27+.61*seed.x-1.247*(1.-exp(-1.91*t))-.372*r-.214*clock.z;
 temp+=.41*(n-.53)+.37*(fine-.497);
 float light=unit(temp);
 vec3 ash=mix(vec3(.018,.013,.014),vec3(.24,.214,.189),unit(.41+.61*p.y+.38*n));
 vec3 glare=coals(temp);
 vec3 colour=mix(ash,glare,smoothstep(.126,.44,light));
 colour+=vec3(.941,.247,.026)*unit(.67-p.y)*exp(-t*2.11)*(1.-bore*.51);
 float k=(1.-smoothstep(1.07,2.361,t))*smoothstep(.0,.061,t)*(1.-smoothstep(.71,1.,r));
 ALBEDO=dye*colour;
 ALPHA=(.367+.376*light)*bore*k;
}
