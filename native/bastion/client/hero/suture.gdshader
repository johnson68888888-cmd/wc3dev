// A pulse of light travels from the staff to the shoulder, leaving only a faint thread.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled;
varying vec3 thread;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float u=UV.x*min(1.,fx.x);
 vec4 eye=MODELVIEW_MATRIX*vec4(0.,0.,u,1.);
 eye+=VIEW_MATRIX*vec4(0.,4.*u*(1.-u)*fx.z,0.,0.);
 vec3 path=MODEL_MATRIX[2].xyz+vec3(0.,(4.-8.*u)*fx.z,0.);
 vec2 tangent=(VIEW_MATRIX*vec4(path,0.)).xy;
 vec2 side=normalize(vec2(-tangent.y,tangent.x)+.00001);
 eye.xy+=side*(UV.y-.5)*length(MODEL_MATRIX[0].xyz);
 POSITION=PROJECTION_MATRIX*eye;
 thread=vec3(u,fx.x,fx.y);
}
void fragment(){
 float leading=1.-smoothstep(.0,.39,abs(thread.x-thread.y));
 float tail=1.-smoothstep(.0,.25,abs(thread.x-thread.z*1.22));
 float light=max(leading,.62*tail);
 float fade=smoothstep(.0,.065,thread.z)*(1.-smoothstep(.69,1.,thread.z));
 float edge=1.-abs(UV.y*2.-1.);
 ALBEDO=mix(vec3(.34,.61,.26),vec3(.97,.81,.465),light);
 ALPHA=edge*fade*(.25+.69*light);
}
