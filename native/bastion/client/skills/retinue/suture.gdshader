// Oblique iris and braided filaments. Works in any plane, including a gate viewed over the shoulder.
shader_type spatial;
render_mode unshaded,cull_disabled,shadows_disabled,blend_add,depth_draw_never;
#include "res://skills/fibre.gdshaderinc"
varying flat vec4 event;
varying flat vec3 ink;
void vertex(){
 event=INSTANCE_CUSTOM;
 ink=COLOR.rgb;
 VERTEX.xy*=2.;
}
void fragment(){
 vec2 p=(UV-.5)*2.;
 float t=event.x;
 float r=length(p);
 if(r>1.)discard;
 float a=atan(p.y,p.x+.00001);
 vec2 radial=vec2(cos(a),sin(a));
 float whirl=surf(radial*3.67+p*(8.-5.*r)+vec2(t*.96,-t*.41));
 float curl=surf(radial*7.07+vec2(t*2.1,14.7*r+t*1.23));
 float calibre=.707+.021*sin(6.*a-3.14*t)+.047*(whirl-.5);
 float s=abs(r-calibre);
 float fine=abs(r-.807-.014*sin(a*11.+t*3.97));
 float k=event.y;
 float light=(.29+1.83*curl)*exp(-s*63.);
 float plasma=exp(-s*9.)*pow(whirl,1.37);
 float thread=exp(-fine*171.)*smoothstep(.31,.65,whirl);
 float orbit=exp(-abs(r-.623)*211.)*pow(abs(cos(4.*a-2.9*t)),6.);
 if(event.z>.5){
  float x=mod(60.*(a-.11*t)/TAU+.5,1.)-.5;
  float tick=exp(-abs(x)*17.)*step(.618,r)*step(r,.666+.048*step(.92,cos(12.*(a-.11*t))));
  thread+=tick*1.37+exp(-abs(r-.59)*177.);
 }
 vec3 gold=mix(ink,vec3(1.73),exp(-s*139.)*.56);
 ALBEDO=gold*(light+plasma*.84+thread*.83+orbit)*k*(1.-smoothstep(.89,1.,r));
 ALPHA=1.;
}
