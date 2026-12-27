// A tapering turbulent jet, concentrated arrow, or sweeping edge in a basis aligned with the strike.
shader_type spatial;
render_mode blend_add, unshaded, cull_disabled, depth_draw_never, shadows_disabled;
#include "res://hero/grain.gdshaderinc"
varying vec4 fx;
varying vec2 coord;
void vertex(){
 fx=INSTANCE_CUSTOM;
 coord=vec2(VERTEX.x,VERTEX.z*.5+.5);
 float f=coord.y;
 float m=fx.x;
 if(m<.5){
  VERTEX.x*=.08+f*.91;
  VERTEX.y+=.055*sin(f*18.-fx.y*39.)*sin(PI*f);
 }else if(m<2.5){
  VERTEX.x*=.51+.49*sin(f*PI);
  VERTEX.y+=sin(f*18.-fx.y*41.)*(m<1.5?.017:.07);
 }else{
  float w=1.-f;
  float arc=m<3.5?1.93:(m<4.5?1.84:2.04);
  float angle=f*arc+fx.w+fx.y*(m<3.5?12.:5.5);
  float radius=(1.-.21*f+.133*coord.x*(.38+w))*(1.+.051*sin(f*4.2+fx.w));
  VERTEX=vec3(sin(angle)*radius,.54*sin(angle*1.3+fx.w)+.74*f,cos(angle)*radius);
 }
}
void fragment(){
 float m=fx.x,t=fx.y;
 float phase=clamp(t/fx.z,0.,1.);
 float x=coord.x,f=clamp(coord.y,.0,1.);
 float n=turbulence(vec2(x*1.92,f*8.1-t*15.)+fx.w);
 float edge=1.-abs(x);
 float v=pow(max(.0,edge),3.);
 float fade=(1.-smoothstep(.28,1.,phase));
 if(m<.5){
  float fray=smoothstep(.07,.76,edge+(n-.5)*1.15);
  ALBEDO=mix(vec3(.08,.54,1.12),vec3(1.34,2.49,3.2),v);
  ALPHA=fray*(.29+.71*n)*(.14+.86*sin(PI*phase))*(1.-.34*f);
 }else if(m<2.5){
  ALBEDO=m<1.5?vec3(2.45,1.19,.22):vec3(2.85,.72,.16);
  float hot=pow(max(0.,1.-abs(x+(n-.5)*.23)),9.);
  ALPHA=(v*.15+hot*1.02)*(.16+.84*pow(max(0.,1.-f),.72))*fade*smoothstep(.0,.055,f)*(1.-smoothstep(.84,1.,f));
 }else{
  float body=v*.49+edge*edge*.81*n;
  ALBEDO=m<3.5?mix(vec3(.042,.34,.51),vec3(.46,1.8,2.67),v):(m<4.5?vec3(2.4,1.36,.38):heat(.41+.56*n)*1.84);
  ALPHA=body*smoothstep(.0,.2,f)*(1.-smoothstep(.47,1.,f))*fade;
 }
}
