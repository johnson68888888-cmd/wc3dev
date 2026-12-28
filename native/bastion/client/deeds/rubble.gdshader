// Loose rock and slabs of the floor. Heat 0..1 shows in the seams, up to 2 a falling piece burns on its leading face.
shader_type spatial;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/embers.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
varying vec3 own;
varying flat float heat;
void vertex(){
 own=VERTEX;
 heat=INSTANCE_CUSTOM.x;
}
void fragment(){
 // Fresh breaks have hard edges.
 NORMAL=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 if(dot(NORMAL,VIEW)<0.)NORMAL=-NORMAL;
 ALBEDO=texture(paint,UV).rgb*.9;
 ROUGHNESS=.94;
 if(heat>.02){
  vec3 p=own*2.1;
  float rough=surge(p*2.1);
  float seam=border(p.xy+p.z*.63+rough*.5);
  float crack=ebb(.07,0.,seam)*smoothstep(-.1,.3,rough+heat*.3-.2)*smoothstep(.05,.6,heat);
  float down=(INV_VIEW_MATRIX*vec4(NORMAL,0.)).y;
  float under=ebb(.35,-.7,down)*min(heat,1.)*.3;
  float k=max(crack*min(heat,1.)*.85,under);
  EMISSION=blaze(k)*smoothstep(.02,.25,k)*1.5;
 }
}
