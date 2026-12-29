// A shallow crystal vault. A moving window reflection skims the edge and leaves the hands legible.
shader_type spatial;
render_mode cull_disabled,unshaded,blend_premul_alpha,shadows_disabled,depth_draw_never;
#include "res://skills/enamel.gdshaderinc"
void fragment(){
 float reveal=emerge();
 float r=length(point.xy);
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 vec3 ray=reflect(-VIEW,n);
 vec2 spot=point.xy+ray.xy*.31;
 float t=escapement.x;
 float across=spot.x-.611*spot.y+.361*cos(t*6.63);
 float broad=exp(-abs(across+.282)*9.);
 float thin=exp(-abs(across+.493)*61.);
 float lip=smoothstep(.42,.919,r);
 float mist=(.19*broad+.142*thin+.071*window_light(ray.x,ray.y))*(.083+.917*lip);
 float glint=exp(-abs(r-.921)*319.)*(.091+.627*thin+.317*broad);
 float streak=pow(unit(.5+.49*cos(atan(point.y,point.x+.0001)-t*10.19)),9.);
 float k=(mist+glint+lip*streak*escapement.z*.181)*escapement.y;
 ALBEDO=stain*vec3(.571,1.18,1.69)*k;
 ALPHA=.53*k;
}
