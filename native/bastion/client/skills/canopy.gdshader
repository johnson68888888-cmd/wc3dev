// Cloud banks with dark undersides, backlit rims and flash light transmitted through the thinner rolls.
shader_type spatial;
render_mode unshaded,blend_mix,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying flat vec4 data;
varying flat vec3 dye;
varying flat vec3 light;
varying flat vec3 seed;
void vertex(){
 data=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float id=VERTEX.z;
 float a=random2(vec2(id,2.42+data.z));
 float b=random2(vec2(id+1.37,8.129));
 float c=random2(vec2(id,4.91));
 float d=random2(vec2(17.89,id));
 float th=2.399963*id+.53*b+data.y*(.138+.07*c);
 float rad=.24+sqrt(a)*.73-.23*smoothstep(0.,.41,data.w);
 vec3 hub=vec3(cos(th)*rad,.247*(c-.3)-.078*a+.043*sin(3.71*th),sin(th)*rad);
 vec4 eye=MODELVIEW_MATRIX*vec4(hub,1.);
 float r=length(MODEL_MATRIX[0].xyz);
 float size=.26+.53*b*b+.17*c;
 light=vec3((MODELVIEW_MATRIX[3].xy-eye.xy)/max(.01,r),rad);
 eye.xy+=VERTEX.xy*size*vec2(1.371,.69)*r;
 seed=vec3(b,c,d);
 POSITION=PROJECTION_MATRIX*eye;
}
void fragment(){
 vec2 p=UV*2.-1.;
 float inv=1.-dot(p,p);
 if(inv<.016)discard;
 vec2 where=p*(1.16+seed.y)+seed.xz*38.7;
 float t=data.y;
 float k=cloud(where+vec2(-.81*t,.04*t));
 float fine=cloud(where*3.22+vec2(k*2.1,.93*t));
 float roll=cloud(where*8.43+vec2(.63*t,fine*2.24));
 float mass=k*.61+fine*.28+roll*.11;
 float depth=inv+(mass-.618)*1.39;
 float rim=pow(unit(1.-abs(depth-.078)*3.12),2.);
 float fill=unit(depth*2.7)*(.79+.21*seed.z);
 float scatter=pow(unit(.4+.6*dot(normalize(light.xy+vec2(.0,.16)),p)),2.);
 float inner=1.-smoothstep(.17,1.,light.z);
 float flame=(.17+.83*inner)*(1.67-1.24*mass)*(.16+1.36*scatter+rim*.67);
 vec3 c=vec3(.004,.006,.012)+dye*(.016+.048*fill+.052*mass+.071*seed.z);
 c+=dye*flame*(.264+.87*data.x);
 c+=dye*rim*(.07+.38*data.x)*(.17+.83*seed.x);
 ALBEDO=c;
 ALPHA=unit(smoothstep(-.008,.57,depth)*smoothstep(.01,.43,inv)*data.w)*.87;
}
