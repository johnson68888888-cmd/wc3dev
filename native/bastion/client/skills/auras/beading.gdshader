// Surface tension pulls beads out of the wake. They meet their parent stream as it reaches the bearer.
shader_type spatial;
render_mode blend_mix,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/auras/pulse.gdshaderinc"
varying vec3 hue;
varying float spark;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z;
 vec3 seed=tributary(mod(j,4.),f.z);
 vec3 b=tributary(j,2.13+f.z);
 float age=fract(b.y+f.x*(.41+.63*b.z));
 float u=age*age;
 float swell=exp(-square(6.93*(u-beat(seed,f.x))));
 float offset=sin(PI*u)*(.021+.12*b.x);
 float r=MODEL_MATRIX[0].x;
 vec3 at=origin_of(seed,MODEL_MATRIX);
 vec3 p=vein(seed,u,f.y,at,MODEL_MATRIX)+radius_at(b.y*TAU+age*3.81)*offset*r;
 p.y+=r*(.14*offset+sin(PI*age)*(.012+.096*b.z));
 float size=(.006+.027*pow(b.z,2.7))*(.863+.61*swell)*windowed(age,.16)*f.w;
 VERTEX=p;
 vec4 view=VIEW_MATRIX*vec4(p,1.);
 vec3 future=vein(seed,u+.011,f.y,at,MODEL_MATRIX);
 vec2 axis=normalize((mat3(VIEW_MATRIX)*(future-p)).xy+vec2(.0001,.0001));
 float stretch=1.21+.48*age-.29*swell;
 vec2 screen=vec2((UV.x-.5)*.91,(UV.y-.5)*stretch);
 view.xy+=size*r*(axis*screen.y+vec2(axis.y,-axis.x)*screen.x);
 POSITION=PROJECTION_MATRIX*view;
 hue=COLOR.rgb;
 spark=.37+.53*swell;
}

void fragment(){
 vec2 p=UV*2.-1.;
 float r=dot(p,p);
 vec3 n=vec3(p,sqrt(unit(1.-r)));
 float shine=pow(unit(dot(n,normalize(vec3(-.34,.51,.78)))),38.);
 ALBEDO=hue*(ichor(r,shine,spark)+.14*vec3(.821,.046,.041)*(1.-n.y));
 ALPHA=1.-smoothstep(.734,1.,r);
}
