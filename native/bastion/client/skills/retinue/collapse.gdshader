// A tilted, turbulent accretion flow, its lensed far rim and a foreground band passing in front of the shadow.
shader_type spatial;
render_mode cull_disabled,unshaded,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D scene:hint_screen_texture,filter_linear_mipmap,repeat_disable;
varying flat vec4 mass;
varying flat vec2 scale;
void vertex(){
 mass=INSTANCE_CUSTOM;
 vec4 eye=MODELVIEW_MATRIX[3];
 float radius=length(MODEL_MATRIX[0].xyz);
 vec2 world=VERTEX.xy*2.;
 vec4 edge=PROJECTION_MATRIX*vec4(radius,radius,eye.z,1.);
 scale=.5*edge.xy/max(.001,edge.w);
 eye.xy+=world*radius;
 POSITION=PROJECTION_MATRIX*eye;
}
float river(vec2 p,float t){
 float r=length(p);
 float turn=t*1.13/pow(r+.16,1.44);
 vec2 dir=mat2(vec2(cos(turn),sin(turn)),vec2(-sin(turn),cos(turn)))*(p/(.01+r));
 vec2 uv=dir*1.68+vec2(r*27.,r*7.);
 float rings=cloud(uv*1.31)*.44+cloud(uv*3.17)*.28+cloud(uv*7.16)*.28;
 return smoothstep(.16,.38,r)*(1.-smoothstep(.39,1.,r))*(.11+4.*rings*rings*rings);
}
void fragment(){
 vec2 v=(UV-.5)*2.;
 float r=length(v);
 if(r>=1.)discard;
 float t=mass.x;
 float k=mass.y;
 float twist=.28+.05*sin(t*2.7);
 vec2 p=mat2(vec2(cos(twist),sin(twist)),vec2(-sin(twist),cos(twist)))*v;
 float theta=atan(p.y,p.x+.0001);
 float horizon=.227+.016*mass.z;
 float d=r-horizon;
 float lens=(1.-smoothstep(.23,.96,r))*(.023+.027/max(.066,r));
 vec2 shift=v/max(.01,r)*scale*lens*k;
 vec3 sky=textureLod(scene,clamp(SCREEN_UV-shift,vec2(.001),vec2(.999)),.0).rgb;
 float y=p.y+.056*exp(-abs(p.x)*2.);
 float depth=length(vec2(p.x,y*4.93));
 float far=pow(max(.0,1.-abs(p.x/.56)),2.11);
 vec2 top=vec2(p.x,(p.y+far*.35)*4.73);
 float glow=river(top,t)*(1.-smoothstep(.011,.14,y))*smoothstep(horizon,horizon+.081,r);
 float warp=sin(theta)*.071*(1.-smoothstep(.22,.57,r));
 float ribbon=river(vec2(p.x,(y+warp)*5.46),t);
 float band=river(vec2(p.x,y*4.62),t)*smoothstep(-.028,.034,y);
 float hot=exp(-259.*abs(d))+.071/(.026+abs(d))*exp(-10.*abs(d));
 float front=smoothstep(.17,.39,r);
 float filament=glow+band*.97+ribbon*front*.41;
 vec3 purple=mix(vec3(.617,.176,1.48),vec3(.197,.593,1.72),.5+.5*p.x);
 vec3 core=vec3(1.71,1.2,.79);
 vec3 streak=mix(purple,core,.59*min(1.,filament)+.127);
 vec3 color=sky*smoothstep(-.003,.021,d)*(1.-.76*exp(-4.*max(.0,d)));
 color+=streak*filament*(.731+.36*p.x)+mix(purple,core,.39)*hot*.971;
 color+=purple*exp(-abs(d)*5.66)*smoothstep(.0,.14,d)*.238;
 color+=core*exp(-abs(d-.007)*353.);
 color+=vec3(1.,.61,.23)*mass.w*exp(-13.*r);
 ALBEDO=color;
 ALPHA=k*(1.-smoothstep(.83,.999,r));
}
