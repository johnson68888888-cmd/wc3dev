// Project a beam from the same bowed surface as its shield, including its beveled rim and central boss.
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/auras/matter.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
vec3 amber(vec4 f,float id,vec2 uv,mat4 model,out vec2 glass,out vec3 state){
 float t=f.y;
 float seed=random2(vec2(id+f.z,2.71));
 float phase=t*.73+f.z*.41+id*1.571+.179*sin(id*3.82+t*.93);
 float breath=.5+.5*sin(t*3.1+id*1.47);
 float x=uv.y*2.-1.;
 float y=uv.x;
 float w=unit(.013+2.18*y-1.186*y*y)*(1.-.09*smoothstep(.861,1.,y));
 float span=.231*w;
 float top=1.-.19*abs(x)+.141*x*x-.019*sin(abs(x)*PI);
 float rise=.561+.061*seed+.046*breath;
 vec3 n=radius_at(phase);
 vec3 tangent=vec3(n.z,.0,-n.x);
 float z=.694+.047*seed+.037*breath-.089*x*x*w+.019*(.5-y);
 float open=smoothstep(.0,.84,f.w);
 float bevel=1.-smoothstep(.0,.064,min(min(1.-y,y),(1.-abs(x))*.59));
 glass=vec2(x*w,y*top);
 float boss=exp(-length((glass-vec2(.0,.571))*vec2(1.,1.7))*6.84);
 float flank=.026*(1.-abs(x))+.014*bevel+.041*boss;
 vec3 p=n*(z+flank)+tangent*x*span*(.56+.44*open);
 p.y=.37+(glass.y-.5)*rise*open+.043*sin(phase*3.+t);
 p.y+=max(.0,(terrain_at((model*vec4(p,1.)).xz)-model[3].y)/length(model[1].xyz)+.019-p.y);
 state=vec3(phase,breath,seed);
 return p;
}
float amber_front(float phase,vec3 eye){
 float facing=dot(radius_at(phase),eye/max(.001,length(eye.xz)));
 return 1.-.773*smoothstep(.674,.989,facing);
}
