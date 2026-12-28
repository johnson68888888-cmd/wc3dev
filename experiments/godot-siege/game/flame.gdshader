// Rising torn filaments, a ground rupture, a wandering column of soot, or a luminous ballistic wake.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_disabled,depth_draw_never,shadows_disabled;
uniform float clock;
varying vec4 energy;
varying float seed;
float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
 a+=dot(a,a.yzx+19.19);
 return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 f=fract(p);f=f*f*(3.-2.*f);
 vec2 i=floor(p);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
void vertex(){energy=INSTANCE_CUSTOM;seed=float(INSTANCE_ID)*19.71;}
void fragment(){
 vec2 p=2.*UV-1.;
 float k=energy.w;
 vec3 color=energy.rgb;
 float mask=0.;
 float gain=1.;
 float blend=.25;
 if(k<.5){
  // Torn filaments that rise and split. No outline of a flame, no white heart.
  float y=1.-UV.y;
  float sway=(noise(vec2(y*2.1-clock*1.3,seed))-.5)*1.1*y;
  float x=p.x+sway;
  float broad=noise(vec2(x*3.1+seed,y*1.5-clock*1.9));
  float thin=1.-abs(2.*noise(vec2(x*9.+broad*2.2+seed*1.7,y*2.3-clock*3.1))-1.);
  float fine=noise(vec2(x*23.-seed,y*6.-clock*5.2));
  float body=.5*broad+.42*thin+.2*fine;
  float wear=.36+.5*y*y+.62*pow(abs(p.x),1.6);
  mask=smoothstep(wear,wear+.2,body)*smoothstep(0.,.12,y+.08*broad)*(1.-smoothstep(.72,1.,abs(p.x)))*(1.-smoothstep(.8,1.,y));
  float heat=clamp((body-wear)*2.4,0.,1.)*(1.-.55*y);
  gain=.3+1.05*heat;
  color=mix(color*vec3(.75,.5,.6),color,heat);
  blend=.55;
 }else if(k<1.5){
  float r=length(p);float a=atan(p.y,p.x);
  float d=noise(p*5.+seed);
  float f=abs(sin(5.*a+d*.84+noise(p*19.)*.7));
  float crack=(1.-smoothstep(.0,.21,f))*smoothstep(1.,.31,r);
  mask=smoothstep(.97,.15,r+.08*d);
  gain=.16+crack*2.3+pow(1.-min(r,1.),3.);
  // A dying rupture must take its dark ground with it.
  blend=.93*clamp(max(color.r,max(color.g,color.b))*2.5,0.,1.);
 }else if(k<2.5){
  float d=noise(3.25*p+vec2(seed,clock*.88))+.55*noise(p*6.4-seed+clock*.54);
  mask=smoothstep(1.,.22,length(p)+.42*(d-.9));
  gain=.4+d*.33;
  blend=.63;
 }else{
  float t=abs(p.x);
  float core=exp(-t*25.);
  mask=smoothstep(1.,.35,abs(p.y))*(core+exp(-t*4.6)*.36);
  gain=1.7+.4*noise(vec2(p.y*15.,clock*13.));
  blend=.14;
 }
 ALBEDO=color*mask*gain;
 ALPHA=clamp(blend*mask,0.,1.);
 PREMUL_ALPHA_FACTOR=1.;
}
