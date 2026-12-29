// Pool the light at the feet of the vault, broken where rock and cracks interrupt it.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 fx;
varying vec3 dye;
varying vec2 ground;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 VERTEX.xz*=1.31;
 ground=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(ground)+.029-MODEL_MATRIX[3].y;
}
void fragment(){
 vec2 p=(UV*2.-1.)*1.31;
 float d=length(p);
 vec2 n=p/(.001+d);
 float dust=cloud(ground*17.31);
 float f=surf(ground*1.81-fx.y*.17);
 float k=cloud(n*5.3+fx.y*.37+f*.9);
 float wave=exp(-abs(d-.98+.081*(f-.5))*12.6)*(.14+1.76*k*k);
 float flow=pow(unit(1.-abs(k-.44)*4.17),3.)*smoothstep(.39,.72,f);
 vec3 sun=vec3(1.52,.721,.131);
 ALBEDO=dye*sun*(wave+flow+.063);
 ALPHA=(.14+.78*f*dust)*fx.w*(1.-smoothstep(.99,1.26,d));
}
