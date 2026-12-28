// Loose rock and slabs of the floor. Heat 0..1 shows in the seams, up to 2 a falling piece burns on its leading face.
shader_type spatial;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/embers.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
// A slab of the floor: worn stone on top, darker where it broke.
uniform bool slab=false;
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
 if(slab){
  float grain=surge(own*vec3(5.,16.,5.));
  float fine=swell(own*vec3(23.,31.,23.));
  float top=smoothstep(.02,.055,own.y);
  ALBEDO=mix(vec3(.082,.068,.054),vec3(.215,.192,.163),top)*(1.+grain*.45+fine*.16);
 }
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
