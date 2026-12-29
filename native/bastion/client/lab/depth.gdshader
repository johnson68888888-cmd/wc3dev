// Resolve the distant opaque set before any alpha. An airborne wing must not inherit the depth of the sky.
shader_type spatial;
render_mode blend_mix,unshaded,depth_draw_never,depth_test_disabled,fog_disabled,shadows_disabled,cull_disabled;
uniform sampler2D colour:hint_screen_texture,filter_linear_mipmap,repeat_disable;
uniform sampler2D depth:hint_depth_texture,filter_nearest,repeat_disable;
uniform float focus;
void vertex(){
 POSITION=vec4(VERTEX.xy,1.,1.);
}
void fragment(){
 float z=textureLod(depth,SCREEN_UV,0.).r;
 vec4 eye=INV_PROJECTION_MATRIX*vec4(0.,0.,z,1.);
 float d=-eye.z/max(eye.w,.000001);
 float blur=smoothstep(focus,focus+15.,d);
 if(blur<.002)discard;
 float radius=blur*VIEWPORT_SIZE.y*.0034;
 float mip=clamp(log2(max(1.,radius))-.24,.0,4.);
 vec2 shift=radius/VIEWPORT_SIZE;
 vec2 a=vec2(.831,.293)*shift;
 vec2 b=vec2(-.293,.831)*shift;
 vec3 glow=textureLod(colour,SCREEN_UV,mip).rgb*.292;
 glow+=.177*textureLod(colour,SCREEN_UV+a,mip).rgb;
 glow+=.177*textureLod(colour,SCREEN_UV-a,mip).rgb;
 glow+=.177*textureLod(colour,SCREEN_UV+b,mip).rgb;
 glow+=.177*textureLod(colour,SCREEN_UV-b,mip).rgb;
 ALBEDO=glow;
 ALPHA=smoothstep(.0,.371,blur);
}
