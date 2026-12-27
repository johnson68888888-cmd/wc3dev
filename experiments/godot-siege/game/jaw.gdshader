// Each wedge bends about its hinge. The analytic spine is also used for teeth and crust placement.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D rock : source_color,filter_linear_mipmap_anisotropic;
varying vec3 gum;
varying float inner_side;
varying float vein;
void vertex(){
 float u=VERTEX.x*2.;
 float v=(VERTEX.y+.5)*1.14-.14;
 float lift=INSTANCE_CUSTOM.x;
 float bend=INSTANCE_CUSTOM.y;
 float extent=INSTANCE_CUSTOM.z;
 float seed=INSTANCE_CUSTOM.w;
 float q=lift+bend*v;
 float c=cos(q),s=sin(q);
 float reach=abs(bend)>.001?(s-sin(lift))/bend:cos(lift)*v;
 float height=abs(bend)>.001?(cos(lift)-c)/bend:sin(lift)*v;
 float w=.746*pow(max(0.,1.-max(v,0.)),.86);
 float jag=1.+.062*sin(v*23.+seed*3.+u)+.037*sin(53.*v+seed);
 float cup=.3*u*u*w*min(1.,abs(lift));
 inner_side=step(VERTEX.z,0.);
 float ripple=sin(v*46.+u*u*2.6);
 float ridge=.034*(cos(v*12.+seed+u*7.)+sin(v*26.+u*9.));
 float bulge=mix(ridge,-.15*(1.+.14*ripple)*(1.-.72*v),inner_side);
 vec3 dir=vec3(0.,c,s);
 VERTEX=vec3(u*w*jag,extent*height,1.-reach*extent)+dir*(bulge*(1.-pow(abs(u),4.))-cup);
 NORMAL=normalize(dir+vec3(.46*u,.07*ripple,.03*jag))*(1.-2.*inner_side);
 UV=vec2(u+seed,v*1.31);
 vein=smoothstep(.68,.99,ripple);
 gum=mix(vec3(.12,.009,.011),vec3(.6,.045,.018),vein);
}
void fragment(){
 vec3 soil=texture(rock,UV).rgb;
 ALBEDO=mix(soil*vec3(.74,.63,.48)+.027,gum,inner_side);
 ROUGHNESS=mix(.84,.29,inner_side);
 EMISSION=gum*inner_side*(.15+.56*vein);
}
