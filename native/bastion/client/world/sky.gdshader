// Never drawn. It lights the shade and reflects in metal: pale from above, earthy from below, bright round the sun.
shader_type sky;
uniform vec3 above;
uniform vec3 below;
uniform vec3 sun_way=vec3(0.,1.,0.);
uniform vec3 sun_glow;
uniform float sun_focus;
void sky(){
 float h=EYEDIR.y*.5+.5;
 COLOR=mix(below,above,h)+sun_glow*pow(max(dot(EYEDIR,sun_way),0.),sun_focus);
}
