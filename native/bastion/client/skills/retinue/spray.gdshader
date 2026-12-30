// Spray strips from an expanding breath column, loses forward momentum and falls clear of the shaft.
shader_type spatial;
render_mode unshaded,cull_disabled,shadows_disabled,depth_draw_never,blend_add;
#include "res://skills/fibre.gdshaderinc"
varying flat vec4 tint;
void vertex(){
 vec4 event=INSTANCE_CUSTOM;
 float n=VERTEX.z;
 float a=random2(vec2(n,21.1+event.w));
 float b=random2(vec2(n,6.73));
 float c=random2(vec2(n,33.2));
 float x=.087+.831*a;
 float burst=fract(c+event.y*(1.59+b*1.792));
 float age=burst*(.244+.397*b);
 float u=x+.251*(1.-exp(-5.287*age));
 float spin=17.3*x-12.23*(event.y-age)+2.39996*n;
 vec2 throw_xy=vec2(cos(spin),sin(spin));
 vec3 p=vec3(throw_xy*((.136+.537*x)+age*(.337+2.82*b)),u);
 vec4 world=MODEL_MATRIX*vec4(p,1.);
 world.y+=age*(1.279-4.905*age);
 vec3 axis=normalize(MODEL_MATRIX[2].xyz)*exp(-age*5.)+vec3(0.,.23-age*1.86,0.);
 vec2 dir=normalize((VIEW_MATRIX*vec4(axis,0.)).xy+.0001);
 vec4 eye=VIEW_MATRIX*world;
 vec2 offset=(UV-.5)*(.013+.041*c*c);
 eye.xy+=dir*offset.x*(1.136+5.94*(1.-burst))+vec2(dir.y,-dir.x)*offset.y;
 POSITION=PROJECTION_MATRIX*eye;
 float show=smoothstep(u-.08,u+.02,event.x)*windowed(burst,.13);
 tint=vec4(COLOR.rgb,event.z*show*(.51+1.31*c));
}
void fragment(){
 vec2 p=UV*2.-1.;
 float d=dot(p,p);
 ALBEDO=tint.rgb*tint.a*max(.0,1.-d);
 ALPHA=1.;
}
