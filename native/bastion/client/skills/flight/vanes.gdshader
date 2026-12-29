// A paired hinge cut from the same enamelled armature as the returning glaive. The swords seat behind it.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/flight/armature.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
varying vec4 state;
varying vec3 tint;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float s=unit((.381-VERTEX.z)/.737);
 float level=UV2.x;
 float scale=1.-.091*level;
 float lower=.41*level;
 float height=VERTEX.y*scale-(.013+.631*s)*lower;
 float offset=VERTEX.x-.033*level;
 vec3 p=rail_at(s*scale,height,offset,f.x,f.z);
 // Rotate the painted normals into the bent plate using the local derivatives of the same hinge.
 vec3 xx=rail_at(s*scale,height,offset+.01,f.x,f.z)-p;
 vec3 yy=rail_at(s*scale,height+scale*.01,offset,f.x,f.z)-p;
 vec3 zz=rail_at((s-.01357)*scale,height+.00856*lower,offset,f.x,f.z)-p;
 mat3 cofactors=mat3(cross(yy,zz),cross(zz,xx),cross(xx,yy));
 NORMAL=normalize(cofactors*NORMAL);
 VERTEX=clearance(p*f.y,MODEL_MATRIX);
 state=vec4(s,f.x,f.y,level);
 tint=COLOR.rgb;
}
void fragment(){
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 n*=sign(dot(n,VIEW));
 vec3 smooth_face=normalize(NORMAL)*sign(dot(NORMAL,VIEW));
 NORMAL=normalize(mix(smooth_face,n,.427));
 vec3 plate=texture(paint,UV).rgb;
 float value=dot(plate,vec3(.31,.61,.08));
 float seam=smoothstep(.024,.173,plate.b-plate.r);
 float alloy=smoothstep(.051,.391,value);
 float key=unit(dot(NORMAL,normalize(vec3(.49,.82,.49))));
 float rim=pow(unit(1.-abs(dot(NORMAL,VIEW))),3.19);
 float wear=smoothstep(.87,.99,state.x)*smoothstep(.21,.87,alloy);
 float bright=pow(unit(.47+.53*dot(NORMAL,normalize(vec3(.45,-.2,.68)))),9.);
 float flash=pow(unit(.53+.47*cos(state.x*10.37-3.73*state.y)),5.);
 vec3 gold=mix(vec3(.076,.021,.004),vec3(1.117,.454,.076),alloy);
 vec3 enamel=vec3(.003,.034,.067)+vec3(.059,.171,.229)*plate.b;
 float under=smoothstep(.0,1.537,state.w);
 vec3 coat=.036*gold+mix(vec3(.003,.016,.047),vec3(.061,.173,.291),alloy);
 ALBEDO=mix(mix(gold,enamel,seam),coat,under)*mix(.61,.93,alloy);
 METALLIC=.639;
 ROUGHNESS=.351-.057*seam+.059*under;
 SPECULAR=.17;
 vec3 arc=vec3(.051,.531,1.38)*(.117+.681*flash+.39*rim)*seam;
 vec3 edge=vec3(.043,.374,.671)*(.318*rim+.138*flash)*under*alloy;
 vec3 fillet=gold*(.159+.417*key+.214*rim+.117*flash);
 vec3 gloss=vec3(.39,.741,1.391)*(.013+.251*bright+.067*rim)*under*alloy;
 EMISSION=tint*(fillet*(1.-.904*under)+arc+edge+gloss+.059*wear)*state.z;
}
