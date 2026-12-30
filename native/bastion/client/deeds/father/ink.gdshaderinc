// The dry lower fibres break first. Only narrow interior faults take the blood when the owner returns.
#include "res://skills/fibre.gdshaderinc"
const float WALK=.40;
const vec2 HELD=vec2(.77,.85);

vec4 imprint(vec3 p,vec4 phase){
 float smoke=phase.z;
 float rise=smoke*(.45+.28*phase.w);
 float across=.62*p.x-p.z;
 vec2 grain=vec2(across,p.y-rise)*vec2(2.7,4.8)+phase.w*11.;
 float pulp=surf(grain);
 float brush=cloud(grain*vec2(1.37,4.7)+pulp);
 float broken=(pulp-.5)*.66+(brush-.5)*.32;
 float feet=smoothstep(.025,.58,p.y+broken);
 float torn=smoothstep(-.13,.08,p.y*.35+broken-.065-smoke*.94);
 float mass=feet*torn*(1.-smoothstep(.0,.91,smoke));
 float slope=mix(-1.,1.,step(.5,phase.w));
 float bend=p.y*(5.2+phase.w*1.8)+slope*across*6.3+1.83*pulp+.31*brush+phase.w*TAU;
 float split=abs(sin(bend));
 float span=clamp(fwidth(bend)*.58,.067,.23);
 float fault=(1.-smoothstep(.01,span,split))*(.081/span)*smoothstep(.37,.65,pulp);
 float wet=phase.x;
 float flash=phase.y;
 vec3 soot=vec3(.004,.002,.004)*(.52+brush);
 vec3 blood=vec3(.78,.012,.005)*fault*(.49+.51*wet+2.8*flash);
 return vec4(soot+blood,mix(WALK,mix(HELD.x,HELD.y,phase.w),wet)*mass);
}
