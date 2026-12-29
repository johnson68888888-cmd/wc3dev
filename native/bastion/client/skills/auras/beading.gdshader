// Surface tension pulls beads out of the wake. They meet their parent stream as it reaches the bearer.
shader_type spatial;
render_mode blend_mix,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/auras/pulse.gdshaderinc"
varying vec3 hue;
varying float spark;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 vec3 seed=tributary(mod(j,15.),f.z);
 vec3 b=tributary(j,2.13+f.z);
 float age=fract(b.y+f.x*(.41+.63*b.z));
 float u=age*age;
 float swell=exp(-square(6.93*(u-beat(seed,f.x))));
 float offset=sin(PI*u)*(.021+.12*b.x);
 vec3 p=vein(seed,u,f.y)+radius_at(b.y*TAU+age*3.81)*offset;
 p.y+=.14*offset+sin(PI*age)*(.039+.144*b.z);
 float size=(.006+.031*pow(b.z,3.))*(.84+.47*swell)*windowed(age,.16)*f.w;
 VERTEX=p;
 vec4 view=MODELVIEW_MATRIX*vec4(p,1.);
 vec2 screen=(UV-.5)*vec2(.91,1.14);
 view.xy+=size*screen*length(MODEL_MATRIX[0].xyz);
 POSITION=PROJECTION_MATRIX*view;
 hue=COLOR.rgb;
 spark=.42+.57*swell;
}

void fragment(){
 vec2 p=UV*2.-1.;
 float r=dot(p,p);
 vec3 n=vec3(p,sqrt(unit(1.-r)));
 float shine=pow(unit(dot(n,normalize(vec3(-.34,.51,.78)))),38.);
 ALBEDO=hue*(ichor(r,shine,spark)+.19*vec3(.82,.02,.07)*(1.-n.y));
 ALPHA=1.-smoothstep(.734,1.,r);
}
