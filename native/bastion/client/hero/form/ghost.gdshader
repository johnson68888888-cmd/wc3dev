// A body or a weapon made of light: the frost knight's guardian and the swords of blood that hang behind the blademaster.
// Reads the same baked poses as the living ones. A first layer lays its depth, so that no inner side shines through.
// fx: pose, strength, kind (0 frost, 1 blood), seed. Instances stand at `foot` height for the mist that eats them.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_back,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://hero/form/ghost.gdshaderinc"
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
 if(fx.z<.5){
  float flow=smoothstep(.5,.74,cloud(own.xy*3.1+vec2(own.z,-clock*.5)));
  c=vec3(.003,.014,.04)+vec3(.02,.09,.22)*grain_+vec3(.16,.72,1.7)*rim+vec3(.02,.12,.32)*flow*.6;
  c+=vec3(.5,1.6,2.7)*(1.-line)*.3;
  a=.3+.25*rim;
 }else{
  float run=smoothstep(.06,.0,abs(cloud(own.xy*6.+vec2(own.z*6.,clock*.5))-.5));
  c=vec3(.07,.002,.006)+vec3(.55,.012,.03)*grain_+vec3(2.5,.2,.12)*rim+vec3(1.9,.08,.05)*run*.45;
  a=.86;
 }
 ALBEDO=c*fx.y;
 ALPHA=a*fx.y;
}
