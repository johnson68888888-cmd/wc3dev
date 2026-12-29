// Low plates of rime crystallise outwards into six-armed dendrites. No point rises towards the bearer.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
#include "res://skills/auras/clearance.gdshaderinc"
varying vec4 ice;
varying vec3 key;
varying vec3 stain;
varying vec2 at;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float i=floor(VERTEX.z/30.);
 float branch=mod(VERTEX.z,5.);
 float j=floor(mod(VERTEX.z,30.)/5.);
 float a=random2(vec2(i,3.1+fx.z));
 float b=random2(vec2(i,1.81+fx.z));
 float c=random2(vec2(i,6.53+fx.z));
 float angle=i*PI/3.+TAU*fx.z*.1271+.317*b;
 vec2 center=vec2(cos(angle),sin(angle))*(.725+.139*a);
 float birth=smoothstep(.023*c,.237+.16*b,fx.x);
 float melt=smoothstep(.514+.171*c,.99,fx.x);
 float root=angle+j*PI/3.+.673*c;
 vec2 from=vec2(sin(root),cos(root));
 float side=mod(branch,2.)>.5?1.:-1.;
 float far=step(2.5,branch);
 float twig=step(.5,branch);
 float u=UV.x;
 float v=UV.y*2.-1.;
 float theta=root+side*twig*1.018;
 vec2 ray=vec2(sin(theta),cos(theta));
 float size=(.058+.074*b*b+.033*c)*birth*(1.-melt);
 float past=smoothstep(.157,.733,length(MODEL_MATRIX[1].xz)/MODEL_MATRIX[0].x);
 size*=1.-.556*past;
 float reach=(1.-.573*twig-.16*far)*u;
 float breadth=(.096-.048*twig-.013*far)*(.556+.429*sin(PI*u))*(1.-.731*u*u);
 vec2 blade=from*twig*(.341+.289*far)+ray*reach+vec2(-ray.y,ray.x)*v*breadth;
 vec3 p=terrain_space(vec3(center.x,0.,center.y),MODEL_MATRIX);
 float clear=open_ground(p.xz,MODEL_MATRIX);
 p.xz+=blade*size*clear*MODEL_MATRIX[0].x;
 float h=.137+.093*(1.-abs(v))+.076*b*sin(u*PI)+.017*twig+.129*u*c+.027*v*side;
 p.y=terrain_at(p.xz)+.023+size*h*MODEL_MATRIX[0].x;
 VERTEX=p;
 MODELVIEW_MATRIX=VIEW_MATRIX;
 float glint=.51+.49*cos(6.411*fx.y+7.1*c+theta*.73);
 ice=vec4(glint,b,fx.w*clear,twig);
 key=normalize(mat3(VIEW_MATRIX)*vec3(.387,.754,.53));
 stain=COLOR.rgb;
 at=p.xz;
}
void fragment(){
 if(ice.z<.036)discard;
 float v=abs(UV.y*2.-1.);
 float u=UV.x;
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 NORMAL=n*sign(dot(n,VIEW));
 float glint=pow(unit(dot(NORMAL,normalize(VIEW+key))),17.);
 float grain=surf(at*23.71);
 float vein=exp(-v*11.)+.587*smoothstep(.747,.987,v);
 float sky=unit(reflect(-VIEW,NORMAL).y*.64+.5);
 float flare=pow(unit(.37*grain+.77*ice.x-.081),8.)*smoothstep(.47,.96,u);
 float rim_light=pow(1.-abs(dot(VIEW,NORMAL)),2.);
 float frost=.297*grain+.219*ice.x+.131*ice.y+.217*u+.239*sky;
 vec3 rim=vec3(.267,.863,1.663)*(.53*glint+.591*vein+.117*frost+.37*rim_light);
 rim+=vec3(1.32,2.13,2.81)*(flare+.31*glint);
 vec3 base=mix(vec3(.002,.022,.087),vec3(.067,.371,.574),frost*frost);
 ALBEDO=stain*base;
 ROUGHNESS=.171;
 METALLIC=.532;
 SPECULAR=.111;
 EMISSION=stain*(rim+base*.341)*(ice.z+.19*ice.w);
}
