// Each wedge bends about its hinge. The analytic spine is also used for teeth and crust placement.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D rock : source_color,filter_linear_mipmap_anisotropic;
varying vec3 gum;
varying float inner_side;
varying float vein;
varying vec3 tissue;
float cell(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 vec4 n=i.x+i.y*57.+vec4(0.,1.,57.,58.);
 vec4 a=fract(sin(n)*43758.5);
 return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y);
}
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
 tissue=vec3(u,v,seed);
 gum=mix(vec3(.055,.007,.008),vec3(.2,.022,.015),vein);
}
void fragment(){
 vec3 soil=texture(rock,UV).rgb;
 // Wet muscle: dark folds, torn fibres along the petal and a few vessels lit from the throat.
 float fibre=cell(vec2(tissue.x*17.+tissue.z*7.,tissue.y*5.))*.6+cell(vec2(tissue.x*43.,tissue.y*13.+tissue.z))*.4;
 float vessel=1.-smoothstep(.0,.07,abs(cell(vec2(tissue.x*4.+tissue.z*3.,tissue.y*7.))-.5));
 float throat=1.-smoothstep(.0,.62,tissue.y);
 vec3 flesh=gum*(.35+1.35*fibre);
 ALBEDO=mix(soil*vec3(.74,.63,.48)+.027,flesh,inner_side);
 ROUGHNESS=mix(.84,.26+.34*fibre,inner_side);
 EMISSION=inner_side*(gum*.06+vec3(1.1,.19,.03)*vessel*throat*(.25+.75*fibre)*.8);
}
