// Curled, glossy liquid tubes narrow into the chest and thicken behind the moving pressure pulse.
shader_type spatial;
render_mode unshaded,cull_disabled;
#include "res://skills/auras/pulse.gdshaderinc"
varying vec3 colour;
varying vec4 current;
varying vec3 light;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 vec3 seed=tributary(VERTEX.z,f.z);
 float u=UV.x;
 float t=f.y;
 float front=beat(seed,f.x);
 float age=fract(f.x+.27*seed.y+.314*floor(seed.z*3.));
 vec3 from=origin_of(seed,MODEL_MATRIX);
 vec3 p=vein(seed,u,t,from,MODEL_MATRIX);
 vec3 along=normalize(vein(seed,u+.002,t,from,MODEL_MATRIX)-vein(seed,u-.002,t,from,MODEL_MATRIX));
 vec3 side=normalize(cross(along,vec3(.0,1.,.0)));
 vec3 n=side*cos(UV.y*TAU)+cross(side,along)*sin(UV.y*TAU);
 float pulse=exp(-square((u-front)*8.41))*windowed(age,.173);
 float swell=sin(t*7.437-u*28.326+seed.z*TAU);
 float tide=.82+.184*swell+.179*sin(u*43.31-11.37*t);
 float pearl=pow(unit(.5+.5*cos(t*11.1-41.7*u+seed.y*8.15)),9.);
 float w=(.008+.009*pow(seed.x,2.))*(.657+.814*pulse)*tide;
 float drip=.76+.24*sin(t*3.13+seed.x*11.-u*4.4);
 if(VERTEX.z>1.)drip*=smoothstep(.014,.389,pulse+.14*swell+.287*pearl);
 float taper=smoothstep(.0,.073,u)*(1.-smoothstep(.781,1.,u));
 float radius=(w+.0087*pearl)*drip*(.059+.941*taper)*f.w;
 VERTEX=p+n*radius*MODEL_MATRIX[0].x;
 MODELVIEW_MATRIX=VIEW_MATRIX;
 MODELVIEW_NORMAL_MATRIX=mat3(VIEW_MATRIX);
 NORMAL=n;
 light=normalize(mat3(VIEW_MATRIX)*vec3(-.37,.816,.49));
 colour=COLOR.rgb;
 current=vec4(.19+.31*drip+.65*pulse,pearl,u,t);
}

void fragment(){
 vec3 n=normalize(NORMAL);
 float v=abs(dot(n,VIEW));
 float edge=pow(unit(1.-v),1.781);
 float h=abs(dot(n,normalize(VIEW+light)));
 float gloss=pow(unit(h),56.)*.841+pow(unit(h),9.)*.074;
 float flow=surf(vec2(current.z*7.81-current.w*3.679,UV.y*2.3));
 float vein_light=exp(-abs(.513-flow)*19.);
 vec3 red=ichor(edge,gloss,current.x)*(.39+.61*flow);
 vec3 shine=vec3(.691,.007,.029)*(.097+.24*vein_light)*current.x;
 shine+=vec3(.97,.549,.621)*gloss*current.y;
 ALBEDO=colour*(red+shine);
}
