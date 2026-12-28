// Stone dust, fragments and sparks are shed from the travelling contact line into its wake.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_premul_alpha,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec4 dust;
varying vec3 tint;
varying vec2 coord;
varying vec3 spark;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*.143;
 float a=random2(vec2(id,.168));
 float b=random2(vec2(id,1.367));
 float c=random2(vec2(id,2.107));
 float d=random2(vec2(id,.321));
 float e=random2(vec2(id,4.1));
 float t=fx.y;
 float cycle=fract(c+t*(1.29+1.42*b));
 float x=(a-.5)*1.93;
 float roll=sin(TAU*cycle);
 float mask=1.-smoothstep(.334,1.14,abs(x));
 float band=cos(5.13*PI*x-2.11*t+e*.83);
 float along=x+.079*(b-.5)+.069*cycle*roll;
 float h=(.031+.341*d*d)*cycle*(1.-cycle)*4.;
 float air=pow(unit(.52+band*.49),1.73);
 float behind=cycle*(.16+.37*e)*(.21+.91*air);
 float radius=length(MODEL_MATRIX[0].xyz);
 float dx=fx.x*along*along+behind+.071*(b-.47);
 vec3 p=vec3(-dx,h*(.39+air)*mask,along);
 vec3 at=(MODEL_MATRIX*vec4(p,1.)).xyz;
 at.y+=textureLod(terrain,at.xz/float(textureSize(terrain,0).x)+.5,0.).r-MODEL_MATRIX[3].y;
 vec4 v=VIEW_MATRIX*vec4(at,1.);
 vec2 uv=VERTEX.xy*2.;
 float alpha=windowed(cycle,.174)*fx.w*mask;
 float rot=c*TAU+cycle*(4.*b-2.);
 float size;
 vec2 aspect;
 if(e<.33){
  size=radius*(.061+.167*d)*(.49+.64*air)*(.53+cycle);
  aspect=vec2(.93,1.26);
 }else if(e<.57){
  size=radius*(.007+.066*d*d)*(.64+air);
  aspect=vec2(.74,1.41);
 }else{
  size=radius*(.0013+.0036*d*d);
  aspect=vec2(.673,1.5+4.7*b*b);
  rot=1.32*(a-.5)+.33*roll;
 }
 mat2 spin=mat2(vec2(cos(rot),sin(rot)),vec2(-sin(rot),cos(rot)));
 v.xy+=spin*(uv*aspect)*size*sqrt(alpha);
 POSITION=PROJECTION_MATRIX*v;
 tint=COLOR.rgb;
 dust=vec4(e,b,alpha,cycle);
 coord=uv;
 spark=vec3(air,d,c);
}
void fragment(){
 float k=dust.z;
 float d=length(coord);
 float erratic=surf(coord*2.34+spark.y*13.11-dust.w);
 float n=cloud(coord*7.61+erratic*1.43+spark.x*3.);
 vec3 col;
 float alpha;
 if(dust.x<.33){
  float body=unit(1.-d+.87*(erratic-.5)+.39*(n-.5));
  float cloudlet=smoothstep(.21,.67,erratic+.19*(n-.5));
  float flash=(.47+1.18*spark.x)*cloudlet*pow(1.-dust.w,2.);
  col=mix(vec3(.079,.064,.131),vec3(1.17,1.11,1.87),flash);
  alpha=body*(1.-smoothstep(.47,.999,d))*(.413+.287*dust.y);
 }else if(dust.x<.57){
  float edge=max(abs(coord.x+.33*coord.y),abs(coord.y-.24*coord.x))+.34*(n-.5);
  float rim=smoothstep(.36,.83,edge)*pow(unit(1.-dust.w),2.);
  col=vec3(.016,.017,.037)*(.14+erratic)+vec3(.94,.73,1.37)*rim;
  alpha=1.-smoothstep(.67,.86,edge);
 }else{
  col=mix(vec3(1.54,1.61,2.61),vec3(2.71,.914,.39),step(.81,spark.z));
  alpha=pow(unit(1.-d),1.69)*(.71+spark.y*1.79);
 }
 ALBEDO=col*tint*alpha*k;
 ALPHA=unit(alpha*k);
}
