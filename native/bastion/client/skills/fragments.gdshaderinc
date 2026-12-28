// Compute displacement and rotation from absolute time so a paused replay can seek either way.
uniform sampler2D samples:filter_nearest,repeat_disable;
uniform sampler2D terrain:filter_linear,repeat_disable;
uniform int stride;
struct Rock {
 vec3 at;
 mat3 turn;
 vec3 scale;
 vec2 detail;
};

vec4 draw_sample(int index){
 return texelFetch(samples,ivec2(index%textureSize(samples,0).x,0),0);
}
mat3 spin(vec3 d,float a){
 float s=sin(a),c=cos(a);
 vec3 k=d*(1.-c);
 return mat3(k*d.x+vec3(c,s*d.z,-s*d.y),
             k*d.y+vec3(-s*d.z,c,s*d.x),
             k*d.z+vec3(s*d.y,-s*d.x,c));
}
const vec3 UP=vec3(0.,1.,0.);

// Thin the smallest chips first. Heavy pieces keep their trajectory across distance changes.
bool scatter(inout Rock o,int j,int seed,float t,float life,vec3 args,float element){
 vec4 v=draw_sample(j*43+seed);
 vec4 w=draw_sample(j*81+seed+23);
 float r=args.x;
 float mass=1.-min(1.,float(j)*(2.1/96.));
 mass=mass*mass*mass;
 float u=(t-v.z*.142)/(.44+.58*w.z+(element==1.?.088:.29)*mass);
 if(u<=0.||u>1.52)return false;
 float k=(1.-smoothstep(life*.64,life,t))*smoothstep(0.,.07,u)*(1.-smoothstep(1.16,1.52,u));
 if(k<=.005)return false;
 float extent=r*(.019+.041*v.w+mass*(.088+.121*w.w))*k*args.z;
 vec3 d=vec3(v.x,0.,v.y);
 float y=u<1.?4.*u*(1.-u):1.37*(u-1.)*(1.46-u);
 o.at=d*r*(.1+.21*v.w+(.32+.83*v.z)*(1.-exp(-u*1.79)));
 o.at.y=r*(.27+.8*w.z)*args.y*y+extent*.19;
 o.turn=spin(d,(u*8.+w.w*5.)*(.24+v.z))*spin(UP,u*4.31+float(j)*.91);
 o.scale=(j%3==1?vec3(1.47,2.11,.91):vec3(1.,1.21+.83*w.w,.49+.58*w.z))*extent;
 o.detail=vec2(exp(-t*4.31),v.w);
 return true;
}

// Slabs thrown from the moving edge skip once before sinking.
bool heave(inout Rock o,int i,int seed,float t,float r){
 vec4 v=draw_sample(31*i+seed);
 vec4 w=draw_sample(27*i+seed+53);
 float age=t-.046-.146*v.z;
 float flight=.53+.61*w.w;
 float u=age/flight;
 if(age<=0.||u>=1.49)return false;
 float a=TAU*(v.w+.093*w.z);
 vec3 d=vec3(sin(a),0.,cos(a));
 o.at=d*r*(.637+.241*w.z+(.82+.971*v.z)*(1.-exp(-1.04*u)));
 float extent=r*(.027+.096*v.w*v.w*v.w)*smoothstep(.0,.124,u)*(1.-smoothstep(1.163,1.49,u));
 float arc=u<1.?u*(1.-u):(u-1.)*(1.42-u)*.714;
 o.at.y=4.91*flight*flight*max(.0,arc)+extent*.34;
 o.turn=spin(d,age*(7.21+v.z*8.67))*spin(UP,a+.72*age);
 o.scale=vec3(.91+.62*w.z,.471+.31*v.z,.67+w.w)*extent;
 o.detail=vec2(exp(-age*6.81),v.w);
 return true;
}

bool ridge(inout Rock o,int i,int seed,float t,float life,vec3 args){
 vec4 v=draw_sample(i*37+seed);
 vec4 d=draw_sample(i*67+seed);
 float u=t-.073*v.z;
 float fade=1.-smoothstep(life*.77,life,t);
 float k=smoothstep(.0,.147,u)*fade;
 if(k<.01)return false;
 float a=TAU*fract(float(i)*.38196601125+v.w*.037);
 float shelf=.58+.23*sin(a*4.18+v.w)+.17*cos(a*7.+d.x);
 float extent=args.x*args.z*(.087+.164*v.z)*(.46+.65*d.z)*(.52+.81*shelf);
 o.at=vec3(sin(a),0.,cos(a))*args.x*(.327+.396*d.w+.077*k+.063*cos(a*4.+v.w));
 o.at.y=extent*(k-1.06+.29*d.z+.21*shelf+.21*exp(-square((u-.19)*11.))-.48*(1.-fade));
 o.turn=spin(UP,a+.42*d.x)*spin(vec3(1.,0.,0.),-.36-.92*v.w*k);
 o.scale=vec3(.81+v.w,1.19+1.14*v.w,.74+d.z)*extent*smoothstep(.0,.43,k);
 o.detail=vec2(k*(.51+.49*d.w),v.w);
 return true;
}
