// Fine airborne streaks, released from the same ribbons as the wider trails.
shader_type spatial;
render_mode blend_add,depth_draw_never,cull_disabled,unshaded,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/run.gdshaderinc"
varying vec3 gloss;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z;
 float a=random2(vec2(id,.32));
 float b=random2(vec2(id,.45));
 float c=random2(vec2(id,1.38));
 float d=random2(vec2(id,7.32));
 float e=random2(vec2(id,64.76));
 float t=fx.y;
 float life=fx.x>.5?.469+.341*b:.531+.418*b;
 float u=fract(t/life+a);
 float then=t-u*life;
 float s=floor(d*6.);
 vec3 p=position_at(then,fx.w,MODEL_MATRIX);
 p+=wake(s,then,u);
 p.y+=(.91*(e-.5)+u*(c-.5)*2.47)*(fx.x>.5?.767:1.)+.081*sin(t*5.+.74*id);
 p.x+=(c-.5)*.63;
 if(fx.x<.5)p.x-=.836*u*(1.-smoothstep(.29,.926,t));
 else p.x-=.469*sqrt(u);
 p.z+=(b-.5)*1.3;
 p.y=max(.017,p.y);
 vec4 pos=MODELVIEW_MATRIX*vec4(p,1.);
 vec2 tangent=normalize(MODELVIEW_MATRIX[0].xy+vec2(.0001));
 float radius=length(MODEL_MATRIX[0].xyz);
 float px=max(.0,-pos.z)/(PROJECTION_MATRIX[1].y*VIEWPORT_SIZE.y);
 float width=max(radius*(.0032+.0127*pow(b,4.)),2.44*px);
 pos.xy+=width*(tangent*VERTEX.x*(2.011+5.616*a*a)+vec2(-tangent.y,tangent.x)*VERTEX.y);
 POSITION=PROJECTION_MATRIX*pos;
 vec3 col=fx.x>.5?(e<.279?vec3(.627,.012,.006):vec3(.983,.863,.712)):mix(vec3(.198,.361,.941),vec3(.079,1.037,1.79),e);
 float k=windowed(u,.19)*active_at(then)*(.43+.28*sin(id+t*11.2)+.63*b);
 gloss=col*k*COLOR.rgb*COLOR.a;
}
void fragment(){
 vec2 uv=UV*2.-1.;
 ALBEDO=gloss;
 ALPHA=smoothstep(.0,.87,1.-dot(uv,uv));
}
