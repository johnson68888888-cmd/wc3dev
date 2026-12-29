// The solid things great moves are made of. Light only plays on them: in the burning colours of their own paint.
shader_type spatial;
render_mode cull_disabled;
#include "res://rim.gdshaderinc"
#include "res://two_sided.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D bump:hint_normal,filter_linear_mipmap_anisotropic;
// Which colours burn: their weights, and between which values.
uniform vec3 burns;
uniform vec2 between;
uniform vec3 light;
uniform float rim;
varying flat float heat;
void vertex(){
 heat=INSTANCE_CUSTOM.x;
}
void fragment(){
 vec3 ink=texture(paint,UV).rgb;
 float hot=smoothstep(between.x,between.y,dot(ink,burns));
 ALBEDO=ink;
 ROUGHNESS=.55;
 METALLIC=.25;
 // Some triangles of these meshes are wound the wrong way round: trust the side that is seen.
 vec2 relief_xy=texture(bump,UV).xy*2.-1.;
 relief_xy*=.45;
 NORMAL=visible_relief(VERTEX,normalize(NORMAL),VIEW,UV,relief_xy,0.);
 float edge=pow(rim_light(normalize(NORMAL),VIEW),2.5)*rim;
 // Light lives in the thick of it and in its veins; its faces stay readable.
 float vein=smoothstep(.35,.95,dot(ink,vec3(.33)));
 EMISSION=light*(hot*(.16+.75*vein*vein)+edge)*heat;
}
