// A wing from the frost wyrm. Magma reaches the knuckle first and branches into the flexible fingers.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/flight/motion.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
varying vec3 stone;
varying vec3 hue;
varying flat vec4 fx;
void vertex(){
 fx=INSTANCE_CUSTOM;
 hue=COLOR.rgb;
 vec3 p=VERTEX-vec3(1.02,.42,.04);
 stone=p;
 float span=unit(p.x/4.43);
 float membrane=unit((1.64-p.y)*.43);
 float delay=fx.x*6.37-4.29*span;
 float cloth=sin(delay+p.y*2.17)*.49+sin(delay*1.65-3.82*p.x)*.18;
 p.z=p.z*.45-.3*smoothstep(.0,1.,p.x)+membrane*cloth*(.3+abs(fx.z)*.3);
 p.y+=.19*membrane*sin(4.17*span-fx.x*3.)+.143*span;
 p=vec3(p.x*.251,p.y*.211,p.z*.27);
 p=sail(p,fx,1.02,-.164);
 p.x=max(.009,p.x);
 p.y=max(-.335,p.y);
 VERTEX=clearance(p*(.24+.76*fx.y),MODEL_MATRIX);
}
void fragment(){
 vec3 plate=texture(paint,UV).rgb;
 float grey=dot(plate,vec3(.317,.512,.171));
 vec2 at=stone.xy+stone.z*.19;
 float n=surf(at*3.8+UV*.13);
 float dist=length(stone.xy)*.21;
 float onset=fx.y*1.37-dist-.21+(n-.5)*.37;
 if(onset<0.)discard;
 vec2 d=at-vec2(1.83,2.07);
 float spoke=atan(d.y,d.x)*3.76+.16*surf(at*1.98)+.27*cloud(at*1.33)+.03*n;
 float bone=1.-smoothstep(.036,.164,abs(sin(spoke*PI))*length(d));
 float joint=1.-smoothstep(.024,.143,abs(at.y-1.2*at.x+.16));
 float shaft=max(joint,bone*smoothstep(.84,1.63,at.x));
 float crust=cloud(at*4.1+vec2(n,-n)*1.22);
 float fracture=1.-smoothstep(.012,.075,abs(crust-.483));
 float blood=surf(at*vec2(1.91,2.96)+vec2(-2.1*fx.x,.69*fx.x));
 float front=1.-smoothstep(.0,.23,abs(dist-1.297*(fx.w+.527)));
 float heat=impact(fx.w)*.66+front*.88;
 vec3 face=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 NORMAL=face*sign(dot(face,VIEW));
 float rim=pow(1.-clamp(dot(NORMAL,VIEW),0.,1.),3.);
 float vein=smoothstep(.21,.68,grey)*.39+shaft*.78+fracture*max(.0,.61-blood*.64);
 float hot=vein*(.32+1.11*blood+heat)+heat*.33;
 hot+=1.-smoothstep(.0,.11,onset);
 vec3 ember=mix(vec3(.21,.008,.002),vec3(1.39,.047,.003),n);
 vec3 magma=mix(ember,vec3(4.82,1.13,.074),smoothstep(.63,1.25,hot));
 ALBEDO=vec3(.045,.026,.031)*(.25+grey*1.67)+.019*plate;
 METALLIC=.44;
 ROUGHNESS=.57;
 EMISSION=hue*(magma*hot+vec3(.4,.016,.003)*rim+vec3(.08,.006,.002)*blood);
}
