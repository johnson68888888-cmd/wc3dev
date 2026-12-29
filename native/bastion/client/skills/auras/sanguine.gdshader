// Curled, glossy liquid tubes narrow into the chest and thicken behind the moving pressure pulse.
shader_type spatial;
render_mode unshaded,cull_disabled;
#include "res://skills/auras/pulse.gdshaderinc"
varying vec3 colour;
varying float hot;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 vec3 seed=tributary(VERTEX.z,f.z);
 float u=UV.x;
 float t=f.y;
 float front=beat(seed,f.x);
 float age=fract(f.x+.27*seed.y+.314*floor(seed.z*3.));
 vec3 p=vein(seed,u,t);
 vec3 along=normalize(vein(seed,u+.002,t)-vein(seed,u-.002,t));
 vec3 side=normalize(cross(along,vec3(.0,1.,.0)));
 vec3 n=side*cos(UV.y*TAU)+cross(side,along)*sin(UV.y*TAU);
 float pulse=exp(-square((u-front)*8.41))*windowed(age,.173);
 float tide=.78+.22*sin(t*9.+u*41.+seed.z);
 float w=(.007+.013*pow(seed.x,3.))*(.73+.917*pulse)*tide;
 float drip=.63+.37*sin(t*3.13+seed.x*11.-u*4.4);
 if(VERTEX.z>3.)drip*=smoothstep(.07,.49,pulse+.11*sin(36.*u-t*5.1));
 float taper=smoothstep(.0,.086,u)*(1.-smoothstep(.81,1.,u));
 float radius=w*drip*(.071+.929*taper)*f.w;
 VERTEX=p+n*radius;
 NORMAL=n;
 colour=COLOR.rgb;
 hot=.17+.39*drip+.66*pulse;
}

void fragment(){
 float v=abs(dot(NORMAL,VIEW));
 float edge=pow(unit(1.-v),1.48);
 float h=abs(dot(NORMAL,normalize(vec3(-.293,.69,.67))));
 float gloss=pow(unit(h),41.)*.78+pow(unit(h),9.)*.096;
 float flow=surf(vec2(UV.x*9.1,UV.y*2.3));
 ALBEDO=colour*(ichor(edge,gloss,hot)*(.5+.32*flow)+vec3(.27,.007,.029)*hot*.309);
}
