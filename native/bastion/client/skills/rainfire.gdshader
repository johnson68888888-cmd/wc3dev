// Thin shedding streaks and slow floating fire grains fill the air around the shaft.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 gloss;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*1.73;
 float a=random2(vec2(id,.13));
 float b=random2(vec2(id,1.5));
 float c=random2(vec2(id,7.1));
 float d=random2(vec2(id,.31));
 float e=random2(vec2(id,.18));
 float phase=TAU*b-fx.y*(.18+c*.39);
 float u=fract(fx.y*(.36+.73*d)+a);
 float r=.17+1.14*c*c;
 if(e>.81)r*=1.82;
 float h=(1.-u)*(.38+.51*e);
 if(e>.59)h=u*.41;
 vec3 p=vec3(cos(phase)*r,h,sin(phase)*r);
 vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
 vec2 along=normalize(MODELVIEW_MATRIX[1].xy+vec2(.00012));
 float span=length(MODEL_MATRIX[0].xyz);
 float w=span*(.00144+.0041*e);
 float len=(.039+.25*pow(b,3.))*span;
 if(e>.59)len*=.074;
 at.xy+=vec2(-along.y,along.x)*VERTEX.x*w+along*VERTEX.y*len;
 POSITION=PROJECTION_MATRIX*at;
 vec3 gold=vec3(2.71,1.21,.219);
 vec3 purple=vec3(1.17,.37,2.16);
 gloss=COLOR.rgb*(d>.21?gold:purple)*fx.w*windowed(u,.19)*(.83+1.26*c);
}
void fragment(){
 ALBEDO=gloss;
 ALPHA=pow(unit(1.-length(2.*UV-1.)),1.12);
}
