// A wall of shields that are only light: they stand edge over edge between the real ones, rise one after another, and a
// blow of force runs round them. fx: age since they stand, how much is left 0..1, how many in a rank, seed.
// COLOR: its light.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying flat vec4 fx;
varying flat vec3 dye;
varying float near;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 // It leans outwards like the shields it joins, and the half towards the eye gives way so that he is seen.
 VERTEX.xz*=1.+.16*VERTEX.y;
 vec3 w=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz-MODEL_MATRIX[3].xyz;
 vec3 eye=CAMERA_POSITION_WORLD-MODEL_MATRIX[3].xyz;
 near=dot(normalize(w.xz),normalize(eye.xz));
}
// Below zero inside a shield: flat brow, straight flanks, a long point. p.x -1..1, p.y 0 at the point to 1.
float shield(vec2 p){
 float flank=.94*min(1.,.16+1.75*pow(max(p.y,0.),.72)*(1.-.24*p.y));
 float brow=.93+.055*(1.-abs(p.x))*(1.-abs(p.x))-.03*smoothstep(.6,1.,abs(p.x));
 return max(abs(p.x)-flank,(p.y-brow)*1.8);
}
void fragment(){
 float n=fx.z;
 vec3 light=vec3(0.);
 float cover=0.;
 // Two ranks, the second a step behind and higher in the gaps of the first.
 for(int i=0;i<2;i++){
  float u=UV.x*n+.5*float(i);
  float id=mod(floor(u),n)+n*float(i);
  float r=random2(vec2(id,fx.w));
  float wait=.03*mod(id*3.,n)+.14*float(i);
  float up=1.-pow(1.-clamp((fx.x-wait)*4.5,0.,1.),3.);
  float gone=smoothstep(0.,.55,fx.y*1.5-.5*r);
  vec2 p=vec2((fract(u)*2.-1.)*(i==0?1.12:1.3),(UV.y-(i==0?0.:.2)-(1.-up)*.35-.02*sin(fx.x*2.1+r*20.))/(i==0?.82:.68));
  if(p.y<0.||p.y>1.1||abs(p.x)>1.05)continue;
  float d=shield(p);
  float aa=max(fwidth(d),.004);
  float in_=smoothstep(aa,-aa,d);
  float line=smoothstep(.03+aa,.03-aa,abs(d+.03));
  float inner=smoothstep(.012+aa,.012-aa,abs(d+.15))*.4;
  float halo=exp(-max(d,0.)*20.)*(1.-in_)*.22;
  // A boss with eight rays, as on the shield he carries.
  vec2 q=(p-vec2(0.,.62))*vec2(1.,1.25);
  float ray=smoothstep(.55,.95,cos(atan(q.x,q.y)*8.))*smoothstep(.17,.22,length(q))*smoothstep(.44,.26,length(q));
  float boss=smoothstep(.03,.0,abs(length(q)-.15));
  // Force runs through them from the point up, and a gleam goes round the ring.
  float flow=smoothstep(.5,.8,cloud(vec2(id*3.1+p.x*1.6,p.y*2.4-fx.x*1.3)));
  float gleam=pow(.5+.5*cos(TAU*(UV.x-fx.x*.42)),14.);
  float k=line*.9+halo+in_*(inner+(boss+ray)*.38+.035+.16*flow);
  k*=(1.+1.5*gleam+2.*exp(-max(fx.x-wait,0.)*7.))*up*gone*(i==0?1.:.55);
  light+=dye*k;
  cover=max(cover,in_*.16*up*gone);
 }
 float open=mix(1.,.42,smoothstep(.1,.8,near));
 ALBEDO=light*open*.75;
 ALPHA=cover*open;
}
