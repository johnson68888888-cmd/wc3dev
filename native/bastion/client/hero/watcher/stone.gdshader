// A broken rock out of the fire: black crust in plates, cracks open to the melt, a dull glow where it meets the air.
// fx: heat, age, seed, front glow. dye: the way it flies.
shader_type spatial;
render_mode cull_back;
uniform sampler3D eddies:filter_linear,repeat_enable;
varying vec3 pos;
varying vec3 out_way;
varying flat vec4 fx;
varying flat vec3 fly;
float eddy(vec3 p){return textureLod(eddies,abs(fract(p*.5)*2.-1.)*.96+.02,0.).r;}
vec3 hash3(vec3 p){
 p=fract(p*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yxz+33.33);
 return fract((p.xxy+p.yxx)*p.zyx);
}
// How far the nearest seam between two plates is.
float seam_at(vec3 p){
 vec3 cell=floor(p);
 float a=9.;
 float b=9.;
 for(int i=0;i<27;i++){
  vec3 c=cell+vec3(float(i%3),float((i/3)%3),float(i/9))-1.;
  float d=length(c+hash3(c+7.)-p);
  if(d<a){b=a;a=d;}else b=min(b,d);
 }
 return b-a;
}
void vertex(){
 fx=INSTANCE_CUSTOM;
 fly=COLOR.rgb;
 pos=VERTEX;
 out_way=normalize(mat3(MODEL_MATRIX)*NORMAL);
}
void fragment(){
 vec3 c=pos*.55+fx.z*.21;
 float n=eddy(c);
 float m=eddy(c*2.7+n*.4);
 float k=eddy(c*7.3);
 float gap=seam_at(pos*1.55+fx.z*1.7+(m-.5)*.7);
 float wide=.035+.1*smoothstep(.4,.7,n);
 float crack=1.-smoothstep(wide*.35,wide,gap);
 float halo=exp(-gap*8.)*smoothstep(.35,.7,n);
 float face=smoothstep(.25,1.,dot(normalize(out_way),fly)+.5*(m-.5))*fx.w;
 vec3 bump=vec3(eddy(c*5.+vec3(.03,0.,0.)),eddy(c*5.+vec3(0.,.03,0.)),eddy(c*5.+vec3(0.,0.,.03)))-eddy(c*5.);
 NORMAL=normalize(NORMAL-(VIEW_MATRIX*vec4(bump,0.)).xyz*2.6);
 ALBEDO=mix(vec3(.03,.026,.025),vec3(.115,.098,.09),smoothstep(.3,.75,m*.6+k*.4))*(1.-.8*crack);
 ROUGHNESS=.82;
 SPECULAR=.25;
 vec3 melt=mix(vec3(1.1,.09,.006),vec3(6.,2.1,.22),clamp(fx.x*(.35+.9*n),0.,1.));
 EMISSION=melt*crack*fx.x+vec3(.75,.075,.005)*halo*fx.x*fx.x+vec3(.8,.12,.012)*face*face*smoothstep(.4,.68,m+.15*n);
}
