// A stone out of the fire: black crust, cracks open to the melt, and a face that glows where it meets the air.
// fx: heat, age, seed, front glow. dye: the way it flies.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler3D eddies:filter_linear,repeat_enable;
varying vec3 pos;
varying vec3 out_way;
varying flat vec4 fx;
varying flat vec3 fly;
float eddy(vec3 p){return textureLod(eddies,abs(fract(p*.5)*2.-1.)*.96+.02,0.).r;}
float unit_heat(float a){return clamp(a,0.,1.);}
void vertex(){
 fx=INSTANCE_CUSTOM;
 fly=COLOR.rgb;
 pos=VERTEX;
 VERTEX*=1.+.34*(eddy(VERTEX*.42+fx.z*.21)-.5);
 out_way=normalize(mat3(MODEL_MATRIX)*NORMAL);
}
void fragment(){
 vec3 c=pos*.34+fx.z*.21;
 float n=eddy(c);
 float m=eddy(c*2.3+n*.4);
 float k=eddy(c*6.1+m*.3);
 float wide=1.-smoothstep(.0,.05+.05*k,abs(n-.5));
 float thin=1.-smoothstep(.0,.045,abs(m-.5));
 float crack=max(wide,thin*.62*smoothstep(.35,.6,k));
 float face=smoothstep(.1,.95,dot(normalize(out_way),fly)+.55*(m-.5))*fx.w;
 float gray=dot(texture(paint,UV).rgb,vec3(.33,.5,.17));
 ALBEDO=vec3(.085,.073,.068)*(.3+1.3*gray)*(.6+.8*k)*(1.-.7*crack);
 ROUGHNESS=.9;
 SPECULAR=.18;
 vec3 seam=mix(vec3(.9,.07,.004),vec3(4.6,1.5,.12),unit_heat(fx.x*(.55+.9*k)));
 EMISSION=seam*crack*fx.x+mix(vec3(.5,.035,.002),vec3(2.6,.62,.05),face*(.2+.8*n))*face*face*smoothstep(.36,.66,m+.2*n);
}
