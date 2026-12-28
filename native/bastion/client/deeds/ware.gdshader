// The court's floating gear in its own painted surface: its stones burn with the wearer's power. An image is half there.
shader_type spatial;
render_mode cull_disabled;
global uniform float dusk;
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D surface_map:filter_linear_mipmap_anisotropic;
uniform sampler2D bumps:filter_linear_mipmap_anisotropic;
varying flat vec2 fire;
void vertex(){fire=INSTANCE_CUSTOM.xy;}
void fragment(){
 float graze=1.-min(abs(dot(normalize(NORMAL),VIEW)),1.);
 if(fire.y>.5&&fract(52.9829189*fract(dot(FRAGCOORD.xy,vec2(.06711056,.00583715))))>graze*.5+.36)discard;
 vec3 ink=texture(paint,UV).rgb;
 vec3 orm=texture(surface_map,UV).rgb;
 ALBEDO=ink;
 ROUGHNESS=max(orm.g,.34);
 METALLIC=orm.b;
 vec3 px=dFdx(VERTEX),py=dFdy(VERTEX),n=normalize(NORMAL);
 vec2 b=texture(bumps,UV).xy*2.-1.;
 vec2 ux=dFdx(UV),uy=dFdy(UV);
 float area=sign(ux.x*uy.y-ux.y*uy.x);
 vec3 side=(px*uy.y-py*ux.y)*area;
 side=normalize(side-n*dot(n,side)+vec3(1e-6,0.,0.));
 vec3 across=cross(n,side)*area*sign(dot(cross(px,py),n));
 NORMAL=normalize(side*b.x+across*b.y+n*sqrt(max(0.,1.-dot(b,b))));
 float stone=smoothstep(.14,.4,ink.b-ink.r*.92)*smoothstep(.25,.6,max(ink.b,ink.g));
 EMISSION=ink*stone*fire.x*(dusk*.9+.6);
 if(fire.y>.5)EMISSION+=vec3(.42,.3,1.25)*(graze*graze*1.1+.1);
}
