// Extruded glyphs. The face catches a soft gradient, the sheared extrusion is the shadow.
shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled;
uniform vec4 metal:source_color;
uniform float base;
uniform float middle;
uniform float highlight;
uniform float side;
varying vec3 shade;
void vertex(){
 float y=clamp(VERTEX.y+.5,0.,1.);
 shade=metal.rgb;
 if(NORMAL.z<.5) shade*=side;
 else if(y<middle) shade*=mix(base,1.,y/middle);
 else shade=mix(shade,vec3(1.),highlight*(y-middle)/(1.-middle));
}
void fragment(){
 ALBEDO=shade;
}
