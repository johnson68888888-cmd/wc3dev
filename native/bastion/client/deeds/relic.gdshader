// The solid things great moves are made of. Light only plays on them: in the burning colours of their own paint.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D bump:hint_normal,filter_linear_mipmap_anisotropic;
// Which colours burn: their weights, and between which values.
uniform vec3 burns;
uniform vec2 between;
uniform vec3 light;
uniform float rim;
varying flat float heat;
void vertex(){
 heat=INSTANCE_CUSTOM.x;
}
void fragment(){
 vec3 ink=texture(paint,UV).rgb;
 float hot=smoothstep(between.x,between.y,dot(ink,burns));
 ALBEDO=ink;
 ROUGHNESS=.55;
 METALLIC=.25;
 // Some triangles of these meshes are wound the wrong way round: trust the side that is seen.
 vec3 px=dFdx(VERTEX),py=dFdy(VERTEX),n=normalize(NORMAL),face=normalize(cross(py,px));
 face*=sign(dot(face,VIEW));
 if(dot(n,face)<0.)n=-n;
 vec3 b=texture(bump,UV).xyz*2.-1.;
 b.xy*=.45;
 vec2 ux=dFdx(UV),uy=dFdy(UV);
 float area=sign(ux.x*uy.y-ux.y*uy.x);
 vec3 side=(px*uy.y-py*ux.y)*area;
 side=normalize(side-n*dot(n,side)+vec3(1e-6,0.,0.));
 vec3 across=cross(n,side)*area*sign(dot(cross(px,py),n));
 NORMAL=normalize(side*b.x+across*b.y+n*sqrt(max(0.,1.-dot(b.xy,b.xy))));
 float edge=pow(1.-abs(dot(normalize(NORMAL),VIEW)),2.5)*rim;
 // Light lives in the thick of it and in its veins; its faces stay readable.
 float vein=smoothstep(.35,.95,dot(ink,vec3(.33)));
 EMISSION=light*(hot*(.16+.75*vein*vein)+edge)*heat;
}
