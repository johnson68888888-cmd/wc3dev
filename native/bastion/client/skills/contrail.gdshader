// Bright axial wake with twisting, frayed strands. Each metre begins fading just after the head crosses it.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled,blend_add;
#include "res://skills/fibre.gdshaderinc"
varying vec3 dye;
varying vec4 data;
varying vec2 trail;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id,fx.z));
 float b=random2(vec2(id,.72));
 float c=random2(vec2(id,3.966));
 float u=UV.x*fx.x;
 float w=UV.y-.5;
 float middle=1.-step(.5,id);
 float age=(fx.x-u)*max(.0,fx.y-fx.w)+max(.0,fx.w);
 float radius=(.037+.72*b*b)*(1.-middle);
 float spin=a*TAU+u*(9.1+12.13*b)-fx.y*(3.01+3.69*c);
 vec2 dir=vec2(cos(spin),sin(spin));
 float k=windowed(u,.14);
 float v=radius*k*(.37+.59*c+.11*sin(24.2*u+id))*(.43+1.71*age);
 vec4 at=MODELVIEW_MATRIX*vec4(dir*v,u,1.);
 vec2 axis=normalize(MODELVIEW_MATRIX[2].xy+.00001);
 vec2 n=vec2(-axis.y,axis.x);
 at.xy+=n*w*length(MODEL_MATRIX[0].xyz)*(.017+.056*c*c+.38*middle);
 POSITION=PROJECTION_MATRIX*at;
 dye=COLOR.rgb;
 data=vec4(age,middle,c,fx.y);
 trail=vec2(u,id);
}
void fragment(){
 float w=abs(UV.y*2.-1.);
 float n=cloud(vec2(trail.x*16.-data.w*8.46,trail.y*2.21+UV.y*.37));
 float k=windowed(UV.x,.083)*(1.-smoothstep(.03,.36+.72*data.z,data.x));
 float hot=pow(1.-w,4.);
 vec3 gold=mix(vec3(1.32,.231,.016),vec3(3.01,1.81,.29),data.z);
 vec3 light=gold*(.39+1.21*n)+vec3(4.1,2.52,.91)*hot*data.y;
 ALBEDO=light*dye;
 ALPHA=k*hot*smoothstep(.19,.62,n+data.y*.54)*exp(-data.x*2.51);
}
