// Trumpet flowers unfurl in sequence on the moving shoots, then close as the vines wither.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
#include "res://skills/growth.gdshaderinc"
varying vec3 color;
varying vec2 bloom;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float root=mod(floor(id/8.),11.);
 float n=random2(vec2(31.+root,f.z));
 float m=random2(vec2(floor(id/8.),f.z*.45));
 float place=.287+.237*floor(id/88.)+.139*m;
 float growth=smoothstep(-.087+n*.273,.34+.71*n,f.x+.128)*f.w;
 vec3 p=branch(root,min(growth,place),f);
 float bud=smoothstep(place-.097,place+.01,growth)*smoothstep(.34,1.31+.573*m,f.x);
 float open=smoothstep(.52,1.61+.64*m,f.x)*f.w;
 float th=mod(id,8.)*.785398+m*6.28;
 float sway=.05*sin(f.x*4.74+m*14.7);
 vec3 up=normalize(vec3(sin(6.28*m),.63+sway,cos(6.28*m)));
 vec3 a=normalize(cross(up,vec3(.0,1.,.0)));
 vec3 b=cross(a,up);
 vec3 dir=cos(th)*a+sin(th)*b;
 float u=UV.x;
 float v=UV.y*2.-1.;
 float len=.027+.043*m;
 float cuff=sin(u*PI);
 float w=pow(unit(cuff),.53);
 float run=(.063+.91*open)*u+.167*cuff;
 float curl=u*(1.12-.71*open)+.22*cuff+.164*v*v*w;
 vec3 outward=cross(up,dir);
 p+=len*bud*(up*curl+dir*run+outward*(.037+.341*open)*w*v);
 vec2 world=(MODEL_MATRIX*vec4(p,1.)).xz;
 p.y+=(terrain_at(world)-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[1].xyz);
 VERTEX=p;
 NORMAL=normalize(up+outward*v+dir*(u-.68));
 color=COLOR.rgb*bud;
 bloom=vec2(m,open);
}
void fragment(){
 float vein=exp(-abs(UV.y-.5)*19.);
 vec3 skin=mix(vec3(.417,.014,.005),vec3(.72,.081,.013),bloom.x);
 float lip=smoothstep(.66,.96,UV.x);
 ALBEDO=skin*(.42+.57*lip+vein*.19);
 EMISSION=color*(skin*(.12+.47*lip+vein*.28)+vec3(1.82,.59,.03)*bloom.y*pow(unit(1.-UV.x),3.6));
 ROUGHNESS=.43;
}
