// What hangs in the air over the leaders' great moves, facing the eye: the black sun, the cut in the air, the heart of
// stolen souls and its end. Raw row: middle, size, clock and three numbers of its own.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform int kind;
varying vec2 at;
varying flat float t;
varying flat vec3 own;
void vertex(){
 vec3 mid=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 float size=MODEL_MATRIX[3][0];
 t=MODEL_MATRIX[0][1];
 own=vec3(MODEL_MATRIX[1][1],MODEL_MATRIX[2][1],MODEL_MATRIX[3][1]);
 vec2 wide=kind==0?vec2(3.9):kind==1?vec2(4.79,7.21/sqrt(max(size,.001))):kind==2?vec2(3.38):vec2(2.);
 at=VERTEX.xy*2.;
 VERTEX=(VIEW_MATRIX*vec4(mid,1.)).xyz+vec3(VERTEX.xy*wide*size,0.);
 // The sun hangs behind its king: farther from the eye, and as much larger.
 if(kind==0)VERTEX*=1.+2.2/max(1.,-VERTEX.z);
}
// Fire races round a dark disc; it cracks and falls apart.
vec4 sun(){
 vec2 p=at*1.95;
 float r=max(length(p),.001);
 vec2 n=p/r;
 float curl=surge(vec3(p*3.8,t*.55));
 float hot=surge(vec3(n*8.+p*1.7+curl*1.28,r*3.8-t*2.7));
 float ash=swell(vec3(p*34.+hot*3.,t*1.25));
 float dist=r-1.+hot*.043+ash*.009;
 float outer=max(dist,0.);
 float edge=exp(-42.*abs(dist));
 float field=hot*.74+curl*.65+ash*.105;
 float flare=smoothstep(-.33,.34,field-outer*.84)*exp(-3.9*outer);
 float plasma=(flare*2.35+exp(-8.*outer)*.44)*smoothstep(-.047,.021,dist);
 float crust=smoothstep(-.12,.34,field)*smoothstep(.33,1.,r);
 float fog=exp(-3.4*outer)*smoothstep(.97,1.12,r)*ebb(1.91,1.37,r);
 float cracks=abs(surge(vec3(p*3.5,.51)))+ash*.017;
 float tear=own.x*1.05-cracks-r*.23;
 float broken=exp(-39.*abs(tear))*smoothstep(.001,.155,own.x);
 vec3 c=vec3(1.62,.17,.012)*plasma+vec3(3.8,1.73,.31)*edge+vec3(.095,.006,.001)*crust
  +vec3(.66,.075,.004)*fog+vec3(3.,1.19,.19)*broken*ebb(1.12,.94,r);
 float body=min(ebb(.025,-.015,dist)+flare*.57,1.);
 return vec4(c*own.y,body*pow(own.y,.45))*ebb(.075,-.02,tear*ebb(1.42,.98,r))*ebb(1.92,1.57,r);
}
// A ragged upright cut, charcoal within, its lips shearing light.
vec4 rift(){
 vec2 p=at;
 float warp=surge(vec3(p*4.7,t*.73));
 float mist=surge(vec3(p.x*9.+warp,p.y*3.+t*2.4,t*.64));
 float y=abs(p.y),x=abs(p.x+warp*.21+p.y*.23);
 float d=x+pow(y,1.42)*.61-.39+mist*.097;
 float dark=ebb(.038,-.01,d);
 float hot=exp(-41.*abs(d));
 float veil=exp(-6.1*abs(d))*smoothstep(-.29,.29,mist+warp);
 float strand=exp(-16.*abs(d+warp*.12));
 float inner=ebb(.23,.01,x)*ebb(.73,.05,y);
 vec3 c=vec3(.46,.047,1.24)*(veil*2.73+strand)+vec3(1.35,1.28,3.62)*hot+vec3(.15,.01,.26)*inner*(mist+.49);
 return vec4(c,min(dark+veil*.4,1.))*ebb(1.,.78,y)*ebb(1.,.77,abs(p.x))*own.x;
}
// A rolling shell with a funnel in its middle. Strands dive towards the pupil.
vec4 orb(){
 vec2 p=at*1.69;
 float r=max(length(p),.001);
 vec2 n=p/r;
 float z=sqrt(max(1.-r*r,.001));
 float twist=r*2.4+t*2.84+z*.38;
 vec3 flow=vec3(n,0.)*cos(twist)+vec3(-n.y,n.x,0.)*sin(twist);
 float eddy=surge(flow*2.32+vec3(p*1.85,r*5.+t*3.9));
 float vein=surge(flow*5.31+vec3(p*4.6,z*2.4-t*5.7)+eddy*1.63);
 float clouds=surge(vec3(p*4.9,t*2.75));
 float d=r-1.+clouds*.127+vein*.026;
 float rim=exp(-23.*abs(d)),halo=exp(-4.9*abs(d));
 float shell=ebb(.014,-.037,d);
 float sparks=smoothstep(.07,.45,vein+eddy*.8);
 float iris=smoothstep(.09,.61,r+eddy*.18);
 float stream=exp(-19.*abs(vein+eddy*.63))*smoothstep(-.2,.31,eddy);
 float hot=(stream*1.46+sparks*.59)*shell*iris;
 float haze=halo*smoothstep(-.25,.45,clouds+vein*.48)*1.03;
 float pupil=exp(-24.*abs(r+eddy*.062-.27));
 vec3 c=vec3(.023,.004,.108)*shell+vec3(.18,.052,.65)*iris*shell*smoothstep(-.37,.42,eddy)
  +vec3(.085,.86,1.81)*hot*smoothstep(-.5,.13,clouds)+vec3(.69,.13,1.66)*(haze+pupil*shell)
  +vec3(.72,1.54,3.3)*rim*(sparks+.18)+vec3(1.82,.93,3.)*own.y*shell;
 return vec4(c,min(shell+haze*.37,1.))*ebb(1.67,1.33,r)*(own.x*.34+.66);
}
// The flash tears into uneven fans.
vec4 rupture(){
 vec2 p=at;
 float r=max(length(p),.001),f=clamp(t/.46,0.,1.);
 float rays=surge(vec3(p/r*12.,1.26)),torn=surge(vec3(p*9.,f*2.));
 float d=r-((1.-pow(1.-f,3.))*.69+.15)+torn*.116+rays*.08;
 float fire=exp(-24.*abs(d))*smoothstep(-.1,.48,rays+torn*.48);
 float fan=smoothstep(.03,.48,rays)*ebb(.03,-.24,d)*exp(-3.*r);
 float flash=exp(-6.*r)*exp(-14.*f);
 vec3 c=vec3(1.21,.23,2.33)*fire*2.9+vec3(.36,.72,1.65)*fan*6.+vec3(12.,11.,20.)*flash;
 return vec4(c,min(fire*.48+flash,1.))*smoothstep(-.435,-.19,p.y+torn*.055)*ebb(1.,.76,r)*(1.-f)*(1.-f);
}
void fragment(){
 vec4 c=kind==0?sun():kind==1?rift():kind==2?orb():rupture();
 if(max(max(c.r,c.g),max(c.b,c.a))<.002)discard;
 ALBEDO=max(c.rgb,vec3(0.));
 ALPHA=clamp(c.a,0.,1.);
}
