// A cap oriented to the point of impact. Refracted fronts chase the glint, then run into a web of fine fractures.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 dye;
varying vec4 fx;
varying vec2 coords;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 coords=VERTEX.xz;
 float angle=length(coords)*1.33;
 VERTEX=vec3(normalize(coords+.00001)*sin(angle),cos(angle))*1.006;
}
void fragment(){
 float t=fx.y;
 float d=length(coords);
 vec2 dir=coords/(d+.001);
 float m=surf(coords*5.2+fx.x);
 float grain=cloud(dir*6.6+m*1.46+fx.x);
 float angle=atan(dir.y,dir.x+.00001)+fx.x;
 float shard=angle*2.71+.414*m+.29*grain;
 float long_edge=abs(sin(shard*3.));
 float face=abs(sin(angle*5.5+d*24.+m*7.41));
 float split=exp(-long_edge*27.)+.58*exp(-face*39.)*smoothstep(.26,.62,grain);
 float r=d+.084*(m-.5);
 float spread=1.-exp(-t*4.21);
 float lane=r-spread;
 float edge=exp(-abs(lane)*71.)+.47*exp(-abs(lane+.094)*46.);
 float light=(.63+.74*m)*exp(-abs(lane)*18.);
 float glass=1.84*split*unit(1.-d*1.21)*smoothstep(.0,.093,spread-r);
 float flash=pow(unit(1.-d),3.)*exp(-t*5.44);
 ALBEDO=dye*(vec3(1.25,.42,.054)*(flash+light)+vec3(2.23,1.31,.39)*(edge+glass));
 ALPHA=(1.-smoothstep(.63,1.,d))*(1.-smoothstep(.58,1.39,t))*(1.-smoothstep(.047,.22,fx.z));
}
