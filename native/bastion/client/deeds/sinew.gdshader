// Twisted red fibres, wet. Its own numbers: how hard they are pulled 0..1, and their seed.
shader_type spatial;
render_mode cull_disabled;
uniform float clock;
varying vec3 own;
varying flat vec2 run;
void vertex(){own=VERTEX;run=INSTANCE_CUSTOM.xy;}
void fragment(){
 float strand=sin(atan(own.x,own.z)*4.+own.y*38.+run.y)*.5+.5;
 float beat=sin(own.y*9.-clock*11.+run.y)*.5+.5;
 ALBEDO=mix(vec3(.05,.004,.005),vec3(.42,.03,.025),strand);
 ROUGHNESS=.38;
 EMISSION=vec3(.75,.05,.012)*strand*(beat*beat*.5+.1)*(run.x+.15);
}
