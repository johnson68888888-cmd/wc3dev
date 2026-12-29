// Each vent spits out one fragment of brittle crust. A short bounce follows the first landing.
shader_type spatial;
render_mode unshaded,cull_disabled;
#include "res://skills/auras/hearth.gdshaderinc"
varying vec3 grain;
varying vec3 tint;
varying vec3 state;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 vec3 seed;
 vec3 start=fissure(VERTEX.z,fx.z,MODEL_MATRIX,seed);
 float time=1.6*(fx.x-.067-.311*seed.x);
 float flight=.113+.111*seed.z;
 float u=unit(time/flight);
 float bounce=unit((time-flight)/(.283*flight));
 float drift=u+.213*bounce;
 vec3 aim=normalize(vec3(start.z+.4*start.x,.0,-start.x+.4*start.z));
 float r=length(MODEL_MATRIX[0].xyz);
 vec3 p=start+aim*drift*(.094+.106*seed.z);
 vec2 at=terrain_space(p,MODEL_MATRIX).xz;
 float rock=.008+.009*seed.x+.009*pow(seed.y,3.);
 float alive=smoothstep(.0,.076,time)*(1.-smoothstep(.72,.98,fx.x));
 alive*=open_ground(at,MODEL_MATRIX);
 p.y=(terrain_at(at)-MODEL_MATRIX[3].y)/r+.47*rock*alive;
 p.y+=4.905*flight*flight*(u*(1.-u)+.08*bounce*(1.-bounce))/r;
 float a=UV.x*TAU;
 float b=UV.y*PI;
 vec3 edge=vec3(sin(a)*sin(b),cos(b),cos(a)*sin(b));
 edge*=.7+.51*vl(edge.xz*2.41+edge.y*3.311+seed.xy*9.371);
 grain=edge*3.91+seed*17.61;
 edge*=vec3(1.17,.731,.816);
 float spin=seed.x*TAU+6.71*u+2.76*bounce;
 edge.xy=mat2(vec2(cos(spin),sin(spin)),vec2(-sin(spin),cos(spin)))*edge.xy;
 VERTEX=terrain_space(p+edge*(rock*alive),MODEL_MATRIX);
 MODELVIEW_MATRIX=VIEW_MATRIX;
 tint=COLOR.rgb*alive;
 state=vec3(fx.x,seed.z,u);
}
void fragment(){
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 float rim=pow(unit(1.-abs(dot(n,VIEW))),2.);
 float grit=field(grain);
 float vein=exp(-abs(.49-grit)*21.);
 float heat=1.-smoothstep(.17,.86,state.x);
 float lava=smoothstep(.13,.74,state.z)*.13+.63;
 float cooling=heat*(.43+lava*vein+.26*state.y);
 vec3 black=vec3(.059,.026,.016)*(.18+.96*grit);
 ALBEDO=tint*(black+coals(cooling)*(.33+.56*rim)+vec3(.481,.041,.001)*rim*heat);
}
