// Subsidence and spectral vapour around the buried foundations. Both banks cool after the door closes.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 coord;
varying vec4 f;
varying vec3 dye;
void vertex(){
 f=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 vec2 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(at)+.042-MODEL_MATRIX[3].y;
 coord=vec4(VERTEX.xz,at);
}
void fragment(){
 vec2 p=coord.xy;
 float n=surf(coord.zw*1.74+f.z);
 float m=cloud(coord.zw*8.13);
 float r=length(p*vec2(1.,1.81));
 float fall=1.-smoothstep(.51,.98,r);
 float gap=abs(p.y+.18*(n-.52));
 float d=gap+.11*(m-.61)+.271*pow(abs(p.x),3.);
 float bank=exp(-abs(d-.219*f.x)*21.);
 float dirt=pow(unit(1.-abs(n+.184*m-.56)*13.),4.);
 vec3 spectral=vec3(.043,1.32,.89)*(bank*(.24+m)+dirt*1.11);
 ALBEDO=dye*(vec3(.007,.014,.012)+spectral*fall*(1.-smoothstep(.09,.54,d)));
 ALPHA=unit(fall*(.49+n+.53*bank))*f.w;
}
