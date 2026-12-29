// The first wingbeat after impact scatters cinders. Each vane tumbles around its own shaft and lands on the terrain.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,shadows_disabled,depth_draw_never;
#include "res://skills/furnace.gdshaderinc"
#include "res://skills/quill.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 ink;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z+f.z;
 float a=random2(vec2(id,1.42));
 float b=random2(vec2(1.81,id));
 float c=random2(vec2(4.77,id));
 float t=max(.0,f.x-.221*b);
 float phi=id*2.39996+.32*sin(4.31*t);
 vec2 axis=vec2(cos(phi),sin(phi));
 float r=(.21+.83*c)*(1.-exp(-2.44*t));
 float h=(1.143+1.187*a)*t-1.669*t*t;
 float k=smoothstep(.0,.289,h);
 vec3 pos=vec3(axis.x*r,.0,axis.y*r);
 float roll=phi+t*(4.7+3.42*b)*k;
 vec3 tangent=normalize(vec3(cos(roll),k*sin(roll*1.53),sin(roll)));
 vec3 z=normalize(cross(tangent,vec3(.0,1.,.0)));
 vec3 crosswise=mix(z,cross(tangent,z),k*(.61+.39*cos(roll)));
 float width=.364*shape(UV.x);
 pos+=(.067+.132*b)*((UV.x-.5)*tangent+width*(UV.y-.5)*crosswise);
 vec2 coord=(MODEL_MATRIX*vec4(pos,1.)).xz;
 pos.y+=max(.0,h)+(terrain_at(coord)-MODEL_MATRIX[3].y+.047)/length(MODEL_MATRIX[0].xyz);
 VERTEX=pos;
 ink=vec4(COLOR.rgb*coals(.337+.363*a-.21*f.y),smoothstep(.0,.093,t)*(1.-smoothstep(.38,.876,f.y)));
}
void fragment(){
 vec3 filaments=feather(UV,vec3(.457,.31,.79),.6);
 ALBEDO=ink.rgb*(.31+filaments)+vec3(.92,.32,.023)*exp(-abs(UV.y-.5)*29.);
 ALPHA=ink.a*windowed(UV.y,.119);
}
