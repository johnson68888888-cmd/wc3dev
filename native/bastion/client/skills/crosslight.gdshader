// Small anamorphic diffraction spikes at actual points of contact. No post effect on the rest of the view.
shader_type spatial;
render_mode fog_disabled,unshaded,blend_add,depth_draw_never,cull_disabled,shadows_disabled;
varying vec3 dye;
varying float power;
void vertex(){
 float a=INSTANCE_CUSTOM.x;
 vec2 d=vec2(cos(a),sin(a));
 vec4 eye=MODELVIEW_MATRIX[3];
 eye.xy+=mat2(d,vec2(-d.y,d.x))*VERTEX.xy*length(MODEL_MATRIX[0].xyz)*2.;
 POSITION=PROJECTION_MATRIX*eye;
 power=INSTANCE_CUSTOM.y;
 dye=COLOR.rgb;
}
void fragment(){
 vec2 d=abs(UV*2.-1.);
 float r=length(d);
 float m=exp(-r*19.)+exp(-d.y*137.-d.x*3.6)+.6*exp(-d.x*181.-d.y*6.);
 float w=exp(-r*62.);
 ALBEDO=dye*(m+.16*exp(-r*6.8))+vec3(3.74,3.57,2.96)*w;
 ALPHA=power*(1.-smoothstep(.64,1.,r));
}
