// A torn flame sheet, a ground rupture, a wandering column of soot, or a luminous ballistic wake.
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
  float y=1.-UV.y;
  vec2 q=vec2(p.x*2.5,UV.y*3.+clock*4.);
  float n=noise(q+seed)+.48*noise(q*2.17+seed)+.22*noise(q*4.78-seed);
  float h=1.-y+.76*(n-.73)-abs(p.x+.23*sin(y*8.-clock*6.+seed));
  mask=smoothstep(.0,.45,h)*smoothstep(0.,.14,y)*(1.-smoothstep(.5,1.,y))*(1.-smoothstep(.75,1.,abs(p.x)));
  gain=.35+1.65*max(0.,h);
  color=mix(color,vec3(3.9,2.85,1.75)*color.g*.6,smoothstep(.78,1.4,h)*.55);
  blend=.8;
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
