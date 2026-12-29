// Cold air rolls away from the ice. Feather eddies lift dust. Vapour gathers underneath the spirits.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/auras/matter.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
#include "res://skills/auras/clearance.gdshaderinc"
varying vec4 stream;
varying vec3 colour;
varying vec2 clocking;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 int k=int(fx.x+.5);
 float i=VERTEX.z;
 float r=length(MODEL_MATRIX[0].xyz);
 vec3 at=MODEL_MATRIX[3].xyz;
 float a=random2(vec2(i,53.)+at.xz);
 float b=random2(vec2(i,.39)+at.zx);
 float c=random2(vec2(.71,i)+at.xz);
 float age=fract(fx.y*(.631+.209*b)+c);
 float spin=k==5?1.831:k==2?.197:-.674;
 float yaw=a*TAU+spin*age+.39*fx.y;
 float reach=k==7?.23+.49*b+.076*age:.13+.486*b+.283*age;
 if(k==2)reach=.697+.081*b+.117*age;
 vec3 drift=radius_at(yaw);
 at+=r*reach*drift;
 float h=k==7?.29+.31*c:k==2?.094+.111*b:.093+.168*b;
 float span=k==7?.389:k==2?.218:.306;
 float width=r*span*(.689+.41*a+.157*age);
 at.y=terrain_at(at.xz)+-.036+r*(.049+.097*c)*age;
 vec3 right=normalize(vec3(INV_VIEW_MATRIX[0].x,.0,INV_VIEW_MATRIX[0].z)+vec3(.0001,.0,.0));
 vec2 uv=UV*2.-1.;
 float lean=.563*(a-.5)*sin(3.91*age+TAU*c);
 vec3 across=normalize(right+.683*drift);
 at+=across*(width*uv.x)+drift*(.147*r*uv.y);
 at.y+=r*h*(1.-UV.y+.37*uv.x*lean);
 VERTEX=at;
 MODELVIEW_MATRIX=VIEW_MATRIX;
 float weight=smoothstep(.0,.928,fx.w)*(.817+.183*unit(fx.w*.5));
 if(k==2)weight*=open_ground(at.xz,MODEL_MATRIX);
 float spin_sign=sign(dot(right,drift));
 stream=vec4(float(k),a,weight*windowed(age,.29),spin_sign*spin*age);
 clocking=vec2(fx.y,age);
 colour=COLOR.rgb;
}
void fragment(){
 vec2 p=UV*2.-1.;
 float t=clocking.x;
 vec2 flow=vec2(.738*stream.w,clocking.y*.76);
 vec2 uv=p*vec2(1.437,.783)+vec2(stream.y*31.,t*.473)-flow;
 float body=surf(uv+vec2(.193*flow.y,.211*sin(p.x*4.71)));
 float roll=surf(uv*2.391+vec2(-.931*t,2.54*body));
 float gas=cloud(uv*7.639+roll*1.931);
 float shape=dot(p,p)+.891*(body-.51)+.764*(roll-.5)+.436*(gas-.51);
 float lift=smoothstep(.043,.64,body*.37+roll*.63);
 float smoke=(1.-smoothstep(-.294,.994,shape))*lift*lift;
 vec3 paint;
 if(stream.x<3.){
  paint=mix(vec3(.087,.232,.438),vec3(.431,.68,.892),roll);
  smoke*=.214;
 }else if(stream.x<6.){
  paint=mix(vec3(.093,.104,.103),vec3(.462,.791,.643),gas);
  smoke*=.33;
 }else{
  paint=mix(vec3(.012,.002,.037),vec3(.24,.065,.503),pow(roll,2.31));
  smoke*=.713;
 }
 ALBEDO=colour*paint;
 ALPHA=stream.z*smoke*windowed(UV.x,.19)*windowed(UV.y,.216);
}
