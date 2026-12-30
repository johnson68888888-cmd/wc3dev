// A hoof or paw breaks surface dust loose. Gravel bounces once, then the smaller airborne grains catch the light.
shader_type spatial;
render_mode cull_disabled,unshaded,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying flat vec4 haze;
varying flat vec4 grain;

void vertex(){
 float i=VERTEX.z;
 vec4 data=INSTANCE_CUSTOM;
 float a=random2(vec2(i,data.y+2.));
 float b=random2(vec2(i,4.691));
 float c=random2(vec2(i,1.17));
 float d=random2(vec2(i,8.19+data.y));
 float dust=1.-step(11.5,i);
 float age=max(.0,data.x-.059*c*c);
 float f=clamp(age/(.431+.429*a),.0,1.);
 float push=1.-exp(-4.9*age);
 float turn=i*2.399+.43*data.y;
 vec2 ray=vec2(cos(turn),sin(turn));
 float size=length(MODEL_MATRIX[0].xyz);
 vec3 local=vec3(ray.x,.0,ray.y-.731)*(.113+b*b*.872)*push;
 vec3 world=(MODEL_MATRIX*vec4(local,1.)).xyz;
 float lifetime=.213+a*.36;
 float u=age/lifetime;
 float v=mix(min(1.,u),clamp((u-1.)*3.,0.,1.),step(1.,u));
 float height=v*(1.-v)*lifetime*lifetime*4.91*mix(1.,.119,step(1.,u));
 world.y=terrain_at(world.xz)+.014+mix(height,size*(.063+.41*push*d),dust);
 vec4 view=VIEW_MATRIX*vec4(world,1.);
 float radius=mix(.004+.022*c*c*c,(.12+.349*b)*(.407+1.03*push),dust)*size;
 view.xy+=(UV-.5)*2.*radius;
 POSITION=PROJECTION_MATRIX*view;
 float fall=(1.-smoothstep(.42,1.,f))*smoothstep(.0,.068,age);
 float energy=mix(.82,.136+.073*c,dust)*data.z*fall;
 vec3 tint=mix(vec3(.08,.054,.041),vec3(.279,.209,.148),b);
 vec3 glint=COLOR.rgb*(.076+d*d*.72)*exp(-5.81*age);
 haze=vec4(tint+glint*(1.-.76*dust),energy);
 grain=vec4(a,dust,age,c);
}
void fragment(){
 vec2 p=UV*2.-1.;
 float r=dot(p,p);
 if(r>=1.)discard;
 float a=1.-smoothstep(.28,.93,r);
 if(grain.y>.5){
  vec2 turbulent=p*1.73+grain.x*72.+vec2(.62,-1.51)*grain.z;
  float d=surf(turbulent);
  a=pow(1.-r,1.62)*smoothstep(.107,.733,d);
 }else{
  a*=1.-smoothstep(.4,.86,abs(p.y-p.x*grain.w));
 }
 ALBEDO=haze.rgb*(1.-p.y*.213);
 ALPHA=haze.a*a;
}
