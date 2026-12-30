// Each fleck starts on a sampled skinned vertex. The reveal front is also the particle clock.
shader_type spatial;
render_mode unshaded,cull_disabled,shadows_disabled,depth_draw_never,blend_add,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/retinue/palettes.gdshaderinc"
uniform vec3 spark;
varying flat vec4 tint;
varying flat float grain;

void vertex(){
 vec4 event=INSTANCE_CUSTOM;
 vec3 rest=VERTEX;
 mat4 m=blend_skin(CUSTOM0,event,COLOR.a);
 float index=floor(float(VERTEX_ID)*.25);
 float a=random2(vec2(index,3.68));
 float b=random2(vec2(index,13.75));
 float c=random2(vec2(index,31.21));
 float phase=(boundary(rest)-event.y+.027)/(.171+.256*b);
 float u=clamp(phase,0.,1.);
 float rise=u*(2.-u);
 vec3 p=(vec4(rest,1.)*m).xyz;
 float angle=6.283*a+1.687*rise;
 vec3 dir=vec3(cos(angle),.43+c,sin(angle));
 p+=dir*(.028+.139*b)*rise;
 p.y+=.093*u*u;
 float radius=length(MODEL_MATRIX[0].xyz);
 vec4 eye=MODELVIEW_MATRIX*vec4(p,1.);
 vec2 side=vec2(cos(angle),sin(angle));
 vec2 uv=UV*2.-1.;
 float size=clamp(radius*.006,.014,.047)*(.27+1.296*c*c);
 eye.xy+=size*(side*uv.x*.716+vec2(side.y,-side.x)*uv.y*(.83+b));
 POSITION=PROJECTION_MATRIX*eye;
 float k=smoothstep(.0,.186,u)*(1.-smoothstep(.247,1.,u));
 k*=smoothstep(.031,.194,event.y)*(1.-smoothstep(.91,1.,event.y));
 vec3 light=style==1 && event.w>.5?vec3(.194,.638,1.97):spark;
 tint=vec4(COLOR.rgb*mix(light,vec3(1.38,1.18,.94),a*a*.48),k*(.383+.745*b));
 grain=c;
}
void fragment(){
 vec2 q=UV*2.-1.;
 float d=abs(q.x+.269*q.y)+abs(q.y);
 if(d>=1.0)discard;
 float hot=pow(1.-d,3.);
 ALBEDO=tint.rgb*(.48+1.92*hot+grain*.417);
 ALPHA=(1.-smoothstep(.19,1.,d))*tint.a;
}
