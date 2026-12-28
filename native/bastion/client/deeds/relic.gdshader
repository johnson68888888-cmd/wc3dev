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
// Another tone for its painting.
uniform vec3 tone=vec3(1.);
uniform vec3 lift=vec3(0.);
// A tooth of stone in the ice spire's shape, molten at the root.
uniform bool fang;
varying float high;
varying flat float heat;
void vertex(){
 high=VERTEX.y;
 heat=INSTANCE_CUSTOM.x;
}
void fragment(){
 vec3 ink=texture(paint,UV).rgb;
 float hot=fang?1.-smoothstep(-.42,.02,high):smoothstep(between.x,between.y,dot(ink,burns));
 ALBEDO=fang?vec3(.5,.43,.36)*(ink.g*ink.g*.75+.06):ink*tone+lift;
 ROUGHNESS=.55;
 METALLIC=.25;
 if(!fang){
  vec3 px=dFdx(VERTEX),py=dFdy(VERTEX),n=normalize(NORMAL),b=texture(bump,UV).xyz*2.-1.;
  vec2 ux=dFdx(UV),uy=dFdy(UV);
  float area=sign(ux.x*uy.y-ux.y*uy.x);
  vec3 side=(px*uy.y-py*ux.y)*area;
  side=normalize(side-n*dot(n,side)+vec3(1e-6,0.,0.));
  vec3 across=cross(n,side)*area*sign(dot(cross(px,py),n));
  NORMAL=normalize(side*b.x+across*b.y+n*sqrt(max(0.,1.-dot(b.xy,b.xy))));
 }
 float edge=pow(1.-abs(dot(normalize(NORMAL),VIEW)),2.5)*rim;
 EMISSION=light*(hot*.7+edge)*heat;
}
