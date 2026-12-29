// A mottled lunar sphere and a thin rim of coronal light around the advancing umbra.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying flat vec4 data;
varying flat vec3 ink;
varying vec2 pos;
void vertex(){
 data=INSTANCE_CUSTOM;
 ink=COLOR.rgb;
 vec4 eye=MODELVIEW_MATRIX[3];
 pos=VERTEX.xy*4.58;
 eye.xy+=pos*length(MODEL_MATRIX[0].xyz);
 POSITION=PROJECTION_MATRIX*eye;
}
float pits(vec2 p){
 vec2 cell=floor(p);
 vec2 at=fract(p);
 float sum=.0;
 for(int i=-1;i<=1;i++){
  for(int j=-1;j<=1;j++){
   vec2 id=vec2(float(i),float(j));
   float n=random2(cell+id+.57);
   vec2 delta=at-id-.127-.731*vec2(n,random2(cell+id+4.217));
   float r=length(delta)/(.057+.327*pow(n,2.4));
   float rim=exp(-abs(r-1.)*8.37)*(.57+delta.y);
   sum+=rim*.53-.227*(1.-smoothstep(.7,1.,r));
  }
 }
 return sum;
}
vec3 surface(vec2 p,float t){
 float z=sqrt(unit(1.-dot(p,p)));
 vec3 normal=vec3(p,z);
 float light=unit(dot(normal,normalize(vec3(-.74,.47,.61))));
 vec2 map=vec2(atan(p.x,z+.0001),asin(clamp(p.y,-1.,1.)))+vec2(t*.041,.0);
 vec2 uv=map*2.493;
 float shelf=surf(uv);
 float plate=surf(uv*2.83+vec2(shelf,-shelf)*1.34);
 float mineral=ridges(map*42.13+plate*2.47);
 float grain=cloud(map*121.67);
 float holes=pits(map*7.)+.47*pits(map*28.63);
 float slope=unit(shelf*.769+plate*.71+.14*mineral+.18*grain-.316+.29*holes);
 float dark=smoothstep(.37,.619,slope);
 float ribs=smoothstep(.71,.84,slope);
 float shade=smoothstep(.391,1.26,length(p-vec2(.411,-.273)*(.84+.46*data.w)));
 float lava=.039+.18*plate+.46*dark+1.18*ribs+.39*holes;
 float value=unit(.036+light*.373+shade*.738)*max(.0,lava);
 vec3 rock=mix(vec3(.02,.0005,.0007),vec3(.592,.0045,.012),value);
 rock+=vec3(.366,.041,.017)*value*value*(.21+.79*shade);
 return rock*(.77+.19*data.z);
}
void fragment(){
 float r=length(pos);
 if(r>2.28)discard;
 float t=data.x;
 float th=atan(pos.y,pos.x+.00001);
 vec2 dir=pos/max(.002,r);
 float n=surf(dir*3.71+vec2(t*.17,-t*.37));
 float veil=cloud(dir*14.82+vec2(.42*t,3.71*r));
 float rays=cloud(dir*56.13+r*.319+vec2(.0,-t*.581));
 float glare=.14+.43*n+.32*veil+.17*rays;
 float edge=abs(r-1.);
 float disk=1.-smoothstep(.998,1.002,r);
 float crescent=unit(.5+.46*cos(th-2.47+t*.24));
 float white=exp(-edge*143.)*(.23+1.92*crescent)*(.23+veil);
 float flame=exp(-edge*(21.-16.*n))*(.31+.27*crescent+.363*rays);
 vec3 face=vec3(.0);
 if(r<1.01)face=surface(pos,t);
 vec3 ember=vec3(1.33,.013,.029);
 vec3 corona=ember*glare*(.31*exp(-edge*3.14)+flame*.749);
 corona+=vec3(1.74,.132,.043)*white;
 float k=1.-smoothstep(.41,.91,abs(INV_VIEW_MATRIX[2].y))*.67;
 ALBEDO=ink*(face+corona*(.83+.23*data.z));
 float behind=dot(normalize(MODEL_MATRIX[2].xyz),INV_VIEW_MATRIX[2].xyz);
 k*=.39+.61*smoothstep(-.94,-.03,behind);
 ALPHA=data.y*unit(disk+exp(-edge*3.11)*glare*1.79)*k;
}
