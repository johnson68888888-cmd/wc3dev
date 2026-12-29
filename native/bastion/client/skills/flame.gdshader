// Ropes of fire accelerate and break up as they shear away from the outside of the rotating column.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,blend_premul_alpha,shadows_disabled,fog_disabled;
#include "res://skills/furnace.gdshaderinc"
varying flat vec4 f;
varying flat vec3 hue;
varying flat vec2 seed;
varying float altitude;
void vertex(){
 f=INSTANCE_CUSTOM;
 hue=COLOR.rgb;
 float id=VERTEX.z;
 float a=random2(vec2(id+f.z,2.1));
 float b=random2(vec2(id,5.13));
 float c=random2(vec2(11.37,id));
 float u=fract(a+f.y*(.49+c*.36));
 float h=u*(.71+.43*c)-UV.x*(.14+.24*b);
 float th=id*2.39+h*(4.89+2.91*b)-f.y*(4.61+c*2.5);
 float v=UV.y-.5;
 float noise=broad(vec2(UV.x*2.13-f.y*1.41,id));
 float radius=.76+.47*a+.26*(noise-.49)+.12*sin(14.12*h+id);
 h+=v*(.013+.143*b*b)*(1.-UV.x*.81);
 vec3 p=pyre(h,th,radius,f.y,f.x);
 p.y*=.21+.86*f.w;
 VERTEX=p;
 seed=vec2(c,a);
 altitude=h;
}
void fragment(){
 float t=f.y;
 float n=surf(vec2(UV.x*3.13-t*4.42,UV.y*.79+seed.x*39.7));
 float torn=smoothstep(.061,.418,n-.36*abs(2.*UV.y-1.)-.167*UV.x);
 float heat=.573+.83*(n-.49)+.303*seed.y-.073*UV.x-altitude*.239;
 float k=windowed(altitude,.24)*windowed(UV.x,.172)*torn*f.w;
 float alpha=k*windowed(UV.y,.26)*(.43+.47*seed.x);
 ALBEDO=coals(heat)*hue*alpha*.97;
 ALPHA=alpha;
}
