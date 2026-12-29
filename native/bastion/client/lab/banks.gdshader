// Eddies are attached to a hollow band, beyond the playing area. Depth tests hide those behind outcrops.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform float age;
uniform float density;
uniform vec3 tint;
uniform vec3 sun;
varying vec3 world;
varying vec4 seed;
void vertex(){
 float i=float(INSTANCE_ID);
 float a=random2(vec2(i,13.4));
 float b=random2(vec2(i,6.3));
 float c=random2(vec2(i,9.73));
 float azimuth=i*2.39996+.313*a;
 vec2 n=vec2(cos(azimuth),sin(azimuth));
 vec2 tangent=vec2(n.y,-n.x);
 float radius=15.+b*22.;
 vec2 point=radius*n+tangent*(UV.x-.5)*(11.+13.*c);
 float altitude=(.28+3.43*c*c)+(1.-UV.y-.5)*(2.21+5.43*a);
 altitude+=.6*sin(azimuth*5.+UV.x*2.73+age*.071);
 world=vec3(point.x,altitude,point.y);
 seed=vec4(c,azimuth,a,b);
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(world,1.);
}
void fragment(){
 float high=smoothstep(-.19,.88,world.y);
 vec2 place=vec2(UV.x*5.71+7.11*seed.x-age*(.027+seed.z*.051),world.y*.49+1.74*seed.y);
 float n=cloud(place);
 float v=surf(place*1.741+vec2(n*.916,n*.821+age*.062));
 float storm=unit(.29*n+.66*v+.097*cloud(place.yx*4.93));
 float shadow=smoothstep(.15,.83,storm);
 float edge=pow(unit(1.-abs(storm-.634)*4.1),2.);
 vec3 ray=normalize(world-CAMERA_POSITION_WORLD);
 float towards=max(.0,dot(ray,normalize(vec3(-.46,.14,-.91))));
 float light=pow(towards,15.);
 float fall=windowed(UV.x,.43)*windowed(UV.y,.44);
 float band=smoothstep(.04,.746,1.-abs(ray.y));
 vec3 glow=sun*(.053+.049*edge)*(.29+light*2.3);
 ALBEDO=tint*(.431+1.19*shadow)+glow;
 ALPHA=unit(density*fall*band*shadow*(1.16-.53*high));
}
