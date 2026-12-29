// A travelling cutting edge with opposed chromatic lips and a narrow view into the dark behind.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying flat vec4 age;
varying vec3 dye;
varying vec2 along;
void vertex(){
 age=INSTANCE_CUSTOM;
 float u=UV.x;
 float w=UV.y*2.-1.;
 float jade=float(age.x<.5);
 float reverse=float(age.x>.5&&age.x<1.5);
 vec3 tone=mix(vec3(.53,.25,2.8),vec3(.067,1.81,3.87),jade);
 dye=COLOR.rgb*mix(tone,vec3(3.72,.087,1.38),reverse);
 float bend=(.51+.76*age.x)*sin(u*PI)*.071;
 float tip=smoothstep(-.044,.087,age.y);
 float reach=unit(tip*1.29);
 float x=-1.+2.*u*reach;
 VERTEX=vec3(x*age.w,w+bend+.017*sin(u*52.+age.x),.011);
 along=vec2(u*reach,w);
}
void fragment(){
 float len=along.x;
 float t=age.y;
 float tear=1.-smoothstep(.014,.381,age.z);
 float power=exp(-abs(t-.013)*9.6)+.643*exp(-abs(age.z)*9.72);
 float k=pow(unit(sin(PI*len)),.687)*tear;
 float n=surf(vec2(len*5.74-2.763*t,age.x*8.4));
 float skin=(.074+power*.193+smoothstep(-.367,.09,age.z)*.053)*k;
 float s=along.y+.117*k*(n-.51);
 float x=abs(s);
 float rim=abs(x-skin);
 float line=exp(-rim*149.);
 float glare=exp(-rim*(13.-power*3.3));
 float cut=1.-smoothstep(.0,.023,x-skin);
 float dust=cloud(vec2(len*12.39-t*3.731,along.y*1.71+age.x));
 float ether=unit(dust*2.-.54);
 vec3 edge=mix(dye,vec3(.61,2.31,4.77),step(.0,s)*.54);
 vec3 burn=edge*(.353+2.36*power)*(glare*(.47+ether)+line*1.64)+vec3(4.14)*line;
 vec3 voids=vec3(.002,.001,.013)+dye*.047*ether*ether;
 ALBEDO=mix(burn,voids,cut*(1.-line)*.973);
 ALPHA=unit(k*(cut*3.61+.48*glare+line*3.+.123*ether*glare));
}
