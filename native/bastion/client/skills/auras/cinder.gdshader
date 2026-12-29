// Volatile fuel clings to the ground. A low rolling flame separates into curling tips, then dwindles to coals.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_premul_alpha,depth_draw_never,shadows_disabled;
#include "res://skills/auras/hearth.gdshaderinc"
varying vec3 tint;
varying vec4 fire;
varying vec2 noise_at;
varying float over;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 vec3 seed;
 vec3 p=fissure(VERTEX.z,f.z,MODEL_MATRIX,seed);
 float a=seed.x;
 float b=seed.y;
 float c=seed.z;
 float t=f.y;
 float s=UV.x;
 float v=UV.y*2.-1.;
 float heat=smoothstep(.0,.164+.14*a,f.x)*(1.-smoothstep(.353+.198*b,.951,f.x));
 float h=(.079+.136*pow(b,3.19)+.041*c)*(.17+.86*heat);
 vec3 outwards=normalize(vec3(p.x,.0,p.z));
 vec3 side=vec3(outwards.z,.0,-outwards.x);
 float clearance=open_ground(terrain_space(p,MODEL_MATRIX).xz,MODEL_MATRIX);
 heat*=clearance;
 float w=(.041+.066*c)*(.24+.76*heat)*(1.-.619*s)*(.51+.49*smoothstep(.0,.227,s));
 vec2 at=vec2(s*2.64-t*4.39+b*27.3,v*.41+c*3.77);
 float n=vl(at)-.5;
 float tip=s*s;
 p+=side*(v*w+(.71*n+.097*sin(t*8.73+a*13.))*s*w);
 p+=outwards*(.29+.316*n+.16*v*v)*h*s;
 p+=side*(1.48+.327*c)*h*tip;
 p+=side*(.047*sin(6.71*s-5.17*t+TAU*c)+.061*sin(11.3*s-8.41*t+TAU*b))*h*s;
 p.y+=(s-.031)*h*(.88+.69*n+.12*sin(t*11.43+a*28.7));
 vec3 world=terrain_space(p,MODEL_MATRIX);
 over=world.y-terrain_at(world.xz);
 VERTEX=world;
 MODELVIEW_MATRIX=VIEW_MATRIX;
 fire=vec4(heat*open_ground(world.xz,MODEL_MATRIX),b,c,n);
 tint=COLOR.rgb;
 noise_at=at;
}

void fragment(){
 float s=UV.x;
 float v=abs(UV.y*2.-1.);
 float n=surf(noise_at+vec2(.0,fire.w*.84));
 float fine=surf(noise_at*2.67+1.14*n+fire.z);
 float hot=cloud(noise_at*5.61+.79*fine);
 float foot=smoothstep(.0,.039,over)*smoothstep(.0,.163,s);
 float fuel=.391+.37*fire.x-.483*v-.421*s+.83*(n-.49)+.41*(fine-.51);
 float curl=fuel+.069*(hot-.51);
 float edge=smoothstep(.129,.421,curl);
 float a=edge*windowed(UV.y,.293)*foot*(1.-smoothstep(.57,.993,s))*fire.x;
 float rim=exp(-abs(.316-curl)*17.)*smoothstep(.19,.641,s);
 float tinder=exp(-v*3.7-s*6.81)*(.47+.88*fine);
 float g=.119+curl*.73-.154*s+.193*fire.y+.043*hot;
 vec3 flame=coals(g);
 flame+=vec3(2.231,.372,.014)*rim*(.34+.62*n)+vec3(1.79,1.18,.219)*tinder;
 flame+=vec3(.149,.031,.311)*exp(-v*v*2.7-s*11.)*fire.z;
 ALBEDO=tint*flame*a;
 ALPHA=a;
}
