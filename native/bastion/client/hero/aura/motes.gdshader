// Specks that rise without end round the hero and stay behind when he walks: seeds of light, forge sparks, torn embers,
// drops of blood that fall upwards. fx as in tongues.gdshader.
shader_type spatial;
render_mode unshaded,blend_add,skip_vertex_transform,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
uniform float clock;
varying vec3 tone;
vec3 place(int kind,float u,float life,float a,float b,float c,float reach,float high){
 float angle=TAU*a+u*life*(kind==2?2.6:kind==3?1.1:.35)*(kind==0&&b>.5?-1.:1.);
 float r=reach*mix(.25,1.05,sqrt(b))*(kind==3?1.-.45*u:1.+.12*sin(u*6.+c*20.));
 float y=kind==1?high*(1.-(1.-u)*(1.-u))*mix(.4,1.,c):high*u*mix(.45,1.,c);
 return vec3(sin(angle)*r,.05+y,cos(angle)*r);
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 int kind=int(fx.x+.5);
 vec3 foot=MODEL_MATRIX[3].xyz;
 float reach=length(MODEL_MATRIX[0].xyz),high=length(MODEL_MATRIX[1].xyz);
 float id=VERTEX.z+float(kind)*131.;
 float d=random2(vec2(id,1.9));
 float life=(kind==0?3.4:kind==1?1.3:kind==2?1.1:2.2)*mix(.7,1.4,d);
 float turn=clock/life+random2(vec2(id,8.3))*9.;
 float lap=mod(floor(turn),89.),u=fract(turn);
 float a=random2(vec2(id+lap,3.1)),b=random2(vec2(id-lap,.77)),c=random2(vec2(id+lap*1.7,5.3));
 vec3 go=vec3(fx.z,0.,fx.w)*life;
 float v=max(0.,u-(kind==0?.012:.05)/life);
 vec3 p=foot+place(kind,u,life,a,b,c,reach,high)-go*u;
 vec3 q=foot+place(kind,v,life,a,b,c,reach,high)-go*v;
 float rise=textureLod(terrain,p.xz/float(textureSize(terrain,0).x)+.5,0.).r-foot.y;
 p.y+=rise;
 q.y+=rise;
 vec4 head=VIEW_MATRIX*vec4(p,1.),tail=VIEW_MATRIX*vec4(q,1.);
 vec2 dir=normalize(head.xy-tail.xy+vec2(1e-5));
 float w=(.011+.022*d*d*d)*(kind==0?1.25:1.);
 vec4 at=mix(tail,head,UV.y);
 at.xy+=vec2(-dir.y,dir.x)*(UV.x-.5)*2.*w+dir*(UV.y-.5)*2.*w;
 POSITION=PROJECTION_MATRIX*(fx.y<.02?vec4(0.,-900.,0.,1.):at);
 vec3 c3=kind==0?vec3(1.7,1.25,.62):kind==1?vec3(2.2,.75,.1):kind==2?vec3(2.1,.36,.05):mix(vec3(1.25,.04,.05),vec3(.15,.8,1.7),clamp((fx.x-3.)/.45,0.,1.));
 float shine=smoothstep(0.,.12,u)*(1.-smoothstep(.55,1.,u))*(.6+.4*sin(clock*(3.+9.*a)+b*40.));
 tone=c3*shine*fx.y;
}
void fragment(){
 float x=length(UV*2.-1.);
 float core=square(unit(1.-x));
 ALBEDO=tone*core*2.6;
 ALPHA=1.;
}
