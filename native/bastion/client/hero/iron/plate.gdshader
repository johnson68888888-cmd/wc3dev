// The guard's own shield, taller than he is: its painting, relief and finish are those of the one on his arm.
// Custom: heat of its runes and rim. The colour is their light.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D bump:filter_linear_mipmap_anisotropic;
uniform sampler2D surface:filter_linear_mipmap_anisotropic;
uniform sampler2D runes:source_color,filter_linear_mipmap_anisotropic;
varying vec3 dye;
varying float heat;
varying float low;
void vertex(){
 dye=COLOR.rgb;
 heat=INSTANCE_CUSTOM.x;
 low=VERTEX.y+.5;
}
void fragment(){
 vec3 own=texture(paint,UV).rgb;
 vec3 made=texture(surface,UV).rgb;
 vec3 px=dFdx(VERTEX),py=dFdy(VERTEX),n=normalize(NORMAL);
 vec2 ux=dFdx(UV),uy=dFdy(UV);
 float area=sign(ux.x*uy.y-ux.y*uy.x);
 vec3 side=(px*uy.y-py*ux.y)*area;
 side=normalize(side-n*dot(n,side)+vec3(1e-6,0.,0.));
 vec3 across=cross(n,side)*area*sign(dot(cross(px,py),n));
 vec3 b=texture(bump,UV).xyz*2.-1.;
 b.z=sqrt(max(0.,1.-dot(b.xy,b.xy)));
 NORMAL=normalize(side*b.x+across*b.y+n*b.z);
 // Old bronze and steel: the gilding is worn, and earth clings to the foot it stands on.
 float grey=dot(own,vec3(.3,.55,.15));
 float soil=1.-smoothstep(.02,.2,low+.1*(grey-.3));
 ALBEDO=mix(mix(vec3(grey),own,.74)*.8,vec3(.07,.05,.035),soil*.8);
 ROUGHNESS=mix(clamp(made.g*1.05,.3,1.),.95,soil);
 METALLIC=made.b*.86*(1.-soil);
 float rim=pow(1.-abs(dot(n,normalize(VIEW))),2.8);
 EMISSION=dye*(dot(texture(runes,UV).rgb,vec3(.34))*1.6+rim*.22)*heat;
}
