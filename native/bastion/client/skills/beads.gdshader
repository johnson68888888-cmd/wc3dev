// Heavy drops stretch along the velocity at release, pinch into lobes and throw a moving specular highlight.
shader_type spatial;
render_mode unshaded,blend_mix,depth_draw_never,cull_disabled,shadows_disabled;
#include "res://rim.gdshaderinc"
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/flow.gdshaderinc"
uniform sampler2D under:hint_screen_texture,filter_linear,repeat_disable;
varying vec3 world_at;
varying vec3 skin;
varying vec4 power;
varying vec3 dye;
vec3 point(float id,vec4 fx,vec4 key,float k,float birth){
 float phase=TAU*key.y;
 vec3 start=eddy(phase,.19+.78*key.z,birth,id,fx.x);
 vec3 radial=normalize(vec3(start.x,.0,start.z));
 vec3 spin=vec3(-radial.z,.0,radial.x);
 vec3 p=start+spin*(.19+.39*key.x)*k+radial*(.07+.38*key.w)*k;
 float rise=.079+.48*key.w;
 float fall=fx.x<1.5?.57:1.18;
 p.y+=rise*k-fall*k*k;
 if(fx.x<1.5)p.x+=.47*k*key.y;
 return p;
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*.077;
 vec4 key=vec4(random2(vec2(id,.78)),random2(vec2(id,2.45)),random2(vec2(id,8.74)),random2(vec2(id,6.33)));
 float a=random2(vec2(id,1.37));
 float b=random2(vec2(id,6.75));
 float c=random2(vec2(id,19.11));
 float speed=1.29+.72*key.x;
 float age=fract(a+speed*fx.y);
 float birth=fx.y-age/speed;
 float v=UV.x;
 float s=2.*v-1.;
 float angle=UV.y*TAU;
 float mass=(.00263+.0207*c*c*c)*windowed(age,.127);
 float span=(.024+.034*b+.058*c*c)*(.56+.67*age);
 float u=age+s*span;
 float bead=vl(vec2(3.13*v-age,1.888*id));
 vec3 p=point(id,fx,key,u,birth);
 vec3 h=point(id,fx,key,u+.01,birth);
 vec3 along=normalize(h-p);
 vec3 right=normalize(cross(along,vec3(.0,1.,.0)));
 vec3 normal=normalize(cross(along,right));
 float profile=sqrt(max(.0,1.-s*s));
 vec3 n=normal*sin(angle)+right*cos(angle);
 float pinch=smoothstep(.21,.613,bead+.11*s-.074*age);
 float width=mass*(.117+.91*pinch)*profile;
 p+=right*mass*(.32*sin(s*5.4+id)+.4*(bead-.5));
 p+=normal*mass*(.33*sin(s*4.1-id));
 VERTEX=p+n*width;
 world_at=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 skin=MODEL_NORMAL_MATRIX*normalize(n*profile+along*s*.63);
 power=vec4(fx.w*windowed(age,.149),b,pinch,bead);
 dye=COLOR.rgb;
}
void fragment(){
 vec3 eye=normalize(CAMERA_POSITION_WORLD-world_at);
 vec3 n=normalize(skin);
 float rim=rim_light(n,eye);
 vec3 sky=reflect(-eye,n);
 float peak=pow(unit(dot(sky,normalize(vec3(-.29,.71,.63)))),17.);
 float line=pow(unit(1.-abs(sky.y-.43)),7.);
 float high=smoothstep(-.21,.57,sky.y);
 vec2 uv=SCREEN_UV+.018*(mat3(VIEW_MATRIX)*n).xy;
 vec3 bg=texture(under,uv).rgb;
 vec3 water=bg*vec3(.29,.52,.71)+mix(vec3(.009,.031,.052),vec3(.063,.119,.164),high);
 vec3 glitter=vec3(.61,.87,1.06)*(peak*1.34+line*.58+square(rim)*.59);
 ALBEDO=dye*(water+glitter)*(.71+.63*power.w);
 ALPHA=power.x*(.198+.339*power.z+.334*rim)*(.66+.34*power.y);
}
