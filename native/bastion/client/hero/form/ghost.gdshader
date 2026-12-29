// A body or a weapon made of light: the frost knight's guardian and the swords of blood that hang behind the
// blademaster.
// Reads the same baked poses as the living ones. A first layer lays its depth, so that no inner side shines through.
// fx: pose, strength, kind (0 frost, 1 blood), seed. Instances stand at `foot` height for the mist that eats them.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_back,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://threads.gdshaderinc"
#include "res://rim.gdshaderinc"
#include "res://hero/form/ghost.gdshaderinc"
uniform sampler2D back:hint_screen_texture,filter_linear_mipmap,repeat_disable;
// A light in the sky of the picture: how much of a small, hard one this side throws back.
float glint(vec3 m,vec3 v,vec3 light,float hard){return pow(max(dot(reflect(-v,m),normalize(light)),0.),hard);}
void fragment(){
 float n;
 if(worn(n))discard;
 vec3 v=normalize(VIEW),m=normalize(NORMAL);
 float face=abs(dot(m,v));
 float rim=pow(1.-face,2.2);
 float line=smoothstep(.0,.16,abs(n-eaten(own))) ;
 vec3 paint_=texture(paint,UV).rgb;
 float grain_=dot(paint_,vec3(.3,.5,.2));
 vec3 c;
 float a;
 float n1=cloud(own.xy*2.3+own.z*1.7),n2=cloud(own.yz*6.1+n1*2.2),n3=cloud(own.xy*17.+n2*2.);
 vec3 w=normalize(m+vec3(n2-.5,n1-.5,0.)*.55);
 vec3 seen=textureLod(back,clamp(SCREEN_UV+w.xy*vec2(.028,-.05)*(.4+face),vec2(.002),vec2(.998)),1.2).rgb;
 float cold=glint(w,v,vec3(-.5,.75,.45),38.)+.5*glint(w,v,vec3(.75,.35,.4),16.);
 vec3 calm=normalize(m+vec3(n1-.5,n2-.5,0.)*.16);
 if(fx.z<.5){
  // Old ice: what stands behind it is seen through it, bent and blue, dark in its depth. Light only on its edges, on
  // hard glints and in hairlines that ran through it when it froze.
  float vein=filament(n1*.75+n2*.25-.5,30.,2.);
  float frost=smoothstep(.5,.72,n3)*smoothstep(.42,.62,n2);
  vec3 deep=seen*vec3(.12,.36,.62)*(.5+.5*face)+vec3(.006,.05,.13)+vec3(.02,.13,.27)*smoothstep(-.3,1.,calm.y);
  c=deep+vec3(.05,.13,.2)*grain_*.6+vec3(.08,.22,.4)*frost*.3;
  vec3 frost_edge=vec3(.14,.72,1.6)*pow(rim_light(calm,v),1.7)*(.6+.5*n1);
  c+=frost_edge+vec3(.7,1.3,1.9)*glint(calm,v,vec3(-.5,.75,.45),20.)*.5+vec3(.2,.9,1.9)*vein*.22;
  c+=vec3(.5,1.6,2.7)*(1.-line)*.3;
  a=.9;
 }else{
  // Blood that has set to glass: black in its middle, one hard light along its shoulder, embers that crawl in it.
  float vein=filament(n1*.5+n2*.5-.5+.03*sin(clock*2.+own.y*9.),21.,2.);
  c=seen*vec3(.3,.012,.014)+vec3(.012,.0004,.001)+vec3(.16,.003,.008)*grain_;
  c+=vec3(2.6,.16,.08)*pow(1.-face,3.6)*(.5+.8*n2)+vec3(2.2,.75,.6)*cold*.8+vec3(2.3,.17,.05)*vein*(.4+.6*n3);
  a=.96;
 }
 ALBEDO=c*fx.y;
 ALPHA=a*fx.y;
}
