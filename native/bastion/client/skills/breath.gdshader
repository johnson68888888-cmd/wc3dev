// Warm dirt, cold vapour and electric haze. A rolling edge catches light from the interior.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/palette.gdshaderinc"
varying vec4 fx;
varying vec3 dye;
varying vec2 patch;
varying vec3 light;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float id=VERTEX.z+fx.z*.71;
 float a=random2(vec2(id,.38));
 float b=random2(vec2(id,.82));
 float c=random2(vec2(id,3.17));
 float d=random2(vec2(id,9.55));
 float e=random2(vec2(id,6.11));
 float f=unit(fx.w-.126*b);
 float t=max(.0,fx.y-b*.124);
 float phase=TAU*a;
 float expansion=1.-exp(-3.91*t);
 float reach=(.071+(.21+1.01*c)*expansion);
 float height=.025+(.063+.52*d*d)*expansion+.18*f;
 vec3 p=vec3(sin(phase)*reach,height,cos(phase)*reach);
 if(fx.x==6.){
  float distance_out=.431+(.49+.368*c)*(1.-exp(-4.7*t));
  p.xz=vec2(sin(phase),cos(phase))*distance_out;
  p.y=.069+.148*d+.381*d*f+.071*sin(phase*3.+2.7*t);
 }
 if(fx.x==4.){
  p*=.67;
  p.y=.86*(b-.54);
 }
 vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
 float r=length(MODEL_MATRIX[0].xyz);
 float span=r*(.13+.36*expansion+.57*e+.34*f);
 vec2 ratio=vec2(1.23,mix(.51,1.,d));
 if(fx.x==6.)ratio=vec2(.679,.24+.154*b);
 at.xy+=VERTEX.xy*span*ratio;
 POSITION=PROJECTION_MATRIX*at;
 float angle=TAU*e+t*(b-.5)*1.61;
 patch=mat2(vec2(cos(angle),sin(angle)),vec2(-sin(angle),cos(angle)))*VERTEX.xy*2.;
 float entry=smoothstep(.0,.07,t);
 light=vec3((.104+.145*e)*entry*(1.-smoothstep(.21,1.,fx.w)),e*94.-t*.32,c);
}
void fragment(){
 float d=length(patch);
 float n=surf(patch*1.93+light.y);
 float m=surf(patch*4.43-n*1.29+light.y*.78);
 float veil=smoothstep(.04,.8,1.-d+.93*(n-.5)+.418*(m-.5));
 float core=smoothstep(.37,.77,n+.26*m);
 float kind=fx.x;
 vec3 smoke=vec3(.064,.049,.051);
 if(kind>1.5)smoke=kind<2.5?vec3(.107,.17,.29):vec3(.11,.089,.184);
 float flick=.46+.47*core+.57*m;
 vec3 glow=heat(kind)*(.39+.41*core)*exp(-fx.y*3.48)*(.81-.58*light.z);
 ALBEDO=dye*(smoke*(.19+.81*core)+glow*flick);
 if(kind==4.)ALBEDO=dye*vec3(.46,.17,.043)*(.21+.56*core);
 if(kind==5.)ALBEDO=dye*vec3(.273,.211,.58)*(.11+.66*core);
 if(kind==6.){
  float burn=exp(-fx.y*4.16);
  vec3 dust=vec3(.072,.046,.047)*(.31+.69*core);
  ALBEDO=dye*(dust+vec3(.87,.37,.103)*burn*(.14+core*(.98-d)));
 }
 ALPHA=(kind==4.?.192:(kind==5.?.211:1.))*light.x*veil*(1.-smoothstep(.58,1.,d));
}
