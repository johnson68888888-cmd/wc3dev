// The lion of the fourth card. It is made of starlight when it comes and when it goes, and steps out of a card through
// the card's own face. Its poses are baked as those of every fighter are (experiments/godot-siege/game/actor.gdshader).
shader_type spatial;
#include "res://deeds/inlay.gdshaderinc"
#include "res://deeds/tears.gdshaderinc"
#include "res://rim.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D surface_map:filter_linear_mipmap_anisotropic;
#include "res://deeds/held_pose.gdshaderinc"
uniform float pose;
uniform float gone;
uniform float grain;
// What lies behind this plane is still in the card.
uniform vec4 front;
varying vec3 spot;
void vertex(){
 held_pose(VERTEX_ID,pose,VERTEX,NORMAL);
 spot=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
void fragment(){
 vec3 cell=spot*grain;
 float left=torn_edge(swell(cell),swell(cell*3.3),vec2(.34,.16))-gone*1.12+.06;
 float out_=dot(spot,front.xyz)-front.w;
 if(left<0.||out_<0.)discard;
 vec3 ink=texture(paint,UV).rgb;
 // The night of its coat is deep, not bright: only mane and marks are pale.
 ALBEDO=mix(ink*.42,ink,smoothstep(.35,.75,ink.r));
 ROUGHNESS=.78;
 METALLIC=0.;
 float graze=grazing(NORMAL,VIEW);
 float seam=ebb(.12,0.,left)*smoothstep(0.,.05,gone)+min(exp(out_*grain*-3.),1.)*.9;
 float stone=blue_stone(ink);
 EMISSION=ink*stone*(.16+1.4*gone)*(dusk*.9+.6)+vec3(.5,.4,1.3)*pow(graze,3.)*.34+vec3(1.3,1.05,2.3)*seam;
}
