// Crushing stress splits the floor along warped radial faults. Tiny hot specks linger in their broken edges.
shader_type spatial;
render_mode unshaded,blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec3 dye;
varying vec4 fx;
varying vec2 at;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 VERTEX.xz*=1.31;
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(at)+.038-MODEL_MATRIX[3].y;
}
void fragment(){
 vec2 p=(UV*2.-1.)*1.31;
 float d=length(p);
 vec2 j=normalize(p+vec2(.0001,.0));
 float t=fx.y;
 float a=t-fx.x*d;
 float n=surf(at*3.11);
 float v=cloud(at*22.41);
 float stone=cloud(at*1.3+fx.z);
 float f=field(vec3(j*4.13,d*2.1)+n*.67+.21*v);
 float crack=abs(f-.48);
 float branch=smoothstep(.23,.68,n*.69+stone*.42+v*.21);
 float seam=1.-smoothstep(.004,.022,crack);
 float sparks=smoothstep(.56,.84,stone*.46+v*.71);
 float glow=(.158+.54*exp(-max(.0,a)*3.1))*(1.-smoothstep(.36,.98,fx.w));
 float line=exp(-52.*crack)*(branch+.065);
 float jet=exp(-abs(a)*35.)*(.57+n*1.13);
 float front=smoothstep(-.042,.018,a)*(1.-smoothstep(.84,1.18,d+.31*(n-.51)));
 vec3 coal=vec3(.016,.009,.011)*(.16+.94*v);
 vec3 heat=vec3(3.7,.79,.061)*(line*2.03+sparks*.24+jet*(seam+.152));
 heat+=vec3(5.6,2.6,.8)*seam*branch*branch;
 ALBEDO=coal+dye*heat*glow;
 ALPHA=front*unit(.31+branch*.41+line*1.76+jet)*(1.-smoothstep(.69,1.,fx.w));
}
