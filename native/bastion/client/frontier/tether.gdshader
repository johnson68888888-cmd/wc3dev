// Animate the strands that hold the floating temple.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, shadows_disabled;
uniform float clock;
uniform float duty;
void fragment(){
 float h=1.-UV.y;
 float roll=UV.x*TAU*3.+h*4.-clock*2.3;
 float crest=pow(max(cos(roll+.48*sin(h*9.+clock*3.)),0.),14.);
 float surge=pow(max(0.,cos(h*8.-clock*5.)),8.);
 float glow=(.24+.4*surge+crest*(.6+.4*surge))*(1.+1.1*duty);
 ALBEDO=mix(vec3(.03,.52,1.24),vec3(.38,1.05,1.46),crest);
 ALPHA=glow*(.45+smoothstep(.25,.5,abs(h-.5))*.35);
}
