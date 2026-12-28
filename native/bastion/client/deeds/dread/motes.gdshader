// Specks round a lord without end: embers on their way up, souls that circle in, blood that falls upwards, sand of a
// clock that runs backwards, sparks of a torn cable. They stay behind when he walks. Row and fx as in floor.gdshader.
shader_type spatial;
render_mode unshaded,blend_add,skip_vertex_transform,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://deeds/dread/tone.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform float clock;
// Seconds one lives, turns round him, how much it is drawn in, how thick it is.
const vec4 WAY[13]={vec4(1.9,.25,.0,1.),vec4(3.2,.75,.65,1.15),vec4(2.8,.2,.35,.95),vec4(2.4,.4,.1,.8),vec4(3.,.05,.1,.85),vec4(1.8,.2,0.,1.1),vec4(2.9,.45,.2,1.1),vec4(3.4,.5,.4,1.),vec4(1.7,.6,.1,1.2),vec4(3.6,.3,.2,.7),vec4(2.7,.5,.45,1.),vec4(.8,.0,.0,.9),vec4(2.6,.3,.3,.9)};
varying vec3 tone;
vec3 place(int k,float u,float a,float b,float c,float reach,float high){
 vec4 own=WAY[k];
 float angle=TAU*(a+u*own.y*(b>.7?-1.:1.));
 float r=reach*mix(.22,1.05,sqrt(b))*(1.-own.z*u)+.1*sin(u*7.+c*20.)*reach;
 float climb=k==11?1.-(1.-u)*(1.-u)*2.:k==4?u*u*(3.-2.*u):u;
 return vec3(sin(angle)*r,.04+max(climb,0.)*high*mix(.3,1.35,c*c),cos(angle)*r);
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 int k=int(fx.x+.5);
 vec3 foot=MODEL_MATRIX[3].xyz;
 float reach=length(MODEL_MATRIX[0].xyz),high=length(MODEL_MATRIX[1].xyz)*2.1;
 float id=VERTEX.z+fx.x*131.;
 float d=random2(vec2(id,1.9));
 float life=WAY[k].x*mix(.7,1.4,d);
 float turn=clock/life+random2(vec2(id,8.3))*9.;
 float lap=mod(floor(turn),89.),u=fract(turn);
 float a=random2(vec2(id+lap,3.1)),b=random2(vec2(id-lap,.77)),c=random2(vec2(id+lap*1.7,5.3));
 vec3 go=vec3(fx.z,0.,fx.w)*life;
 float v=max(0.,u-(k==1||k==6||k==7?.16:k==4?.09:.045)/life);
 vec3 p=foot+place(k,u,a,b,c,reach,high)-go*u;
 vec3 q=foot+place(k,v,a,b,c,reach,high)-go*v;
 float rise=elevation(p.xz)-foot.y;
 p.y+=rise;
 q.y+=rise;
 vec4 head=VIEW_MATRIX*vec4(p,1.),tail=VIEW_MATRIX*vec4(q,1.);
 vec2 dir=normalize(head.xy-tail.xy+vec2(1e-5));
 float w=(.018+.05*d*d*d)*WAY[k].w*clamp(high*.16,.7,2.);
 // Never thinner than a pixel and a half, or it flickers from afar.
 float least=1.1*-head.z/(abs(PROJECTION_MATRIX[1][1])*VIEWPORT_SIZE.y)*2.;
 float thin=clamp(w/least,.35,1.);
 w=max(w,least);
 vec4 at=mix(tail,head,UV.y);
 at.xy+=vec2(-dir.y,dir.x)*(UV.x-.5)*2.*w+dir*(UV.y-.5)*2.*w;
 POSITION=PROJECTION_MATRIX*(fx.y<.03?vec4(0.,-900.,0.,1.):at);
 vec3 ink=mix(MID[k],HOT[k],k==11?step(.5,a):.25+.5*d);
 if(k==11&&a<.5)ink=vec3(2.,.7,.1);
 if(k==4)ink=d>.7?vec3(1.5,.06,.06):vec3(1.7,1.,.32);
 float shine=smoothstep(0.,.12,u)*(1.-smoothstep(.55,1.,u))*(.65+.35*sin(clock*(3.+7.*a)+b*40.));
 tone=ink*shine*min(fx.y,1.5)*thin;
}
void fragment(){
 float x=length(UV*2.-1.);
 ALBEDO=tone*square(unit(1.-x))*2.4;
 ALPHA=1.;
}
