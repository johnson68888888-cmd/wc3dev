// Ribbons follow the swimming tip. Dilute each streak into sheared droplets as the curl falls behind.
shader_type spatial;
render_mode unshaded,cull_disabled,shadows_disabled,depth_draw_never,blend_add,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 trace;
varying flat vec4 dye;
void vertex(){
 vec4 clip=INSTANCE_CUSTOM;
 float u=mix(clip.x,clip.y,UV.x);
 float t=clip.z;
 float n=VERTEX.z;
 float a=random2(vec2(15.87,n));
 float c=random2(vec2(n,7.21));
 float wake=u*(.91+.62*a);
 float phase=3.831*u+2.81*t+7.1*a;
 float twist=sin(phase*1.311);
 vec3 axis=mix(MODEL_MATRIX[0].xyz,MODEL_MATRIX[2].xyz,UV.x);
 vec3 p=MODEL_MATRIX[3].xyz+UV.x*MODEL_MATRIX[1].xyz;
 p+=axis*wake*(a-.433+.071*cos(phase));
 p.y+=wake*(.432*twist+.281-.619*c);
 vec4 eye=VIEW_MATRIX*vec4(p,1.);
 vec2 dir=(VIEW_MATRIX*MODEL_MATRIX[1]).xy;
 vec2 edge=normalize(vec2(dir.y,-dir.x)+vec2(.0001));
 float width=(.056+.143*n+.194*wake)*(.59+.41*sin(PI*u));
 eye.xy+=edge*(UV.y-.5)*width;
 POSITION=PROJECTION_MATRIX*eye;
 trace=vec4(u,UV.y,t,n);
 dye=vec4(COLOR.rgb,clip.w);
}
void fragment(){
 float u=trace.x;
 float t=trace.z;
 float y=abs(trace.y*2.-1.);
 float mask=surf(vec2(u*7.341-t*4.33,trace.y*.631+trace.w*3.79));
 float fog=smoothstep(.261,.73,mask+.149-.23*u);
 float grain=cloud(vec2(u*27.1-t*14.5,y*1.17+trace.w));
 float rim=smoothstep(.572,.69,grain)*fog;
 float strength=(.721*fog+rim*1.37)*pow(max(.0,1.-y),1.64)*(1.-smoothstep(.0,1.,u));
 ALBEDO=dye.rgb*(.34+rim*1.86)+vec3(.263,.478,.531);
 ALPHA=clamp(strength*.461*dye.w,.0,.62);
}
