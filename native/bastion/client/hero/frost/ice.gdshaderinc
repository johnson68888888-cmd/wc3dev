// The body of the knight's ice: dark and clear inside, white where it is cracked, bright on thin edges. Needs `fibre`.
#include "res://rim.gdshaderinc"
void glacier(vec3 world,vec3 view_dir,vec3 n,float seed,float thin,float birth,float frost_in,
 out vec3 paint_out,out float rough,out vec3 shine){
 vec3 into=normalize(view_dir-n*.55);
 float crack=0.,milk=0.;
 for(int i=1;i<=4;i++){
  vec3 q=world+into*float(i)*.075+seed*3.7;
  float f=field(q*3.9);
  crack+=pow(max(0.,1.-abs(f-.5)*17.),2.)*(1.15-.23*float(i));
  milk+=field(q*1.9+4.)*.25;
 }
 crack=min(crack,1.);
 float graze=rim_light(n,-view_dir);
 float frost=smoothstep(.52,.86,frost_in*.45+milk*.62)*(.3+.55*thin);
 paint_out=mix(vec3(.012,.075,.17),vec3(.32,.52,.66),clamp(frost+crack*.5,0.,1.));
 paint_out=mix(paint_out,vec3(.05,.24,.4),(1.-milk)*.35);
 rough=mix(.07,.46,frost);
 shine=mix(vec3(.006,.05,.13),vec3(.24,.58,.88),pow(max(graze,0.),2.6))*(.2+milk*.5+birth*1.7);
 shine+=vec3(.12,.34,.5)*crack*(.16+birth*.7)+vec3(.02,.1,.17)*thin*milk;
}
