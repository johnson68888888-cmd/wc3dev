// Seamless band-limited turbulence. Broad eddies and fine grain move in different directions.
uniform sampler2D fibre:filter_linear_mipmap,repeat_enable;
float cloud(vec2 p){return texture(fibre,p*.0625).r;}
float ridges(vec2 p){return 1.-abs(cloud(p)*2.-1.);}
float surf(vec2 p){
 return cloud(p)*.61+.27*cloud(p.yx*2.83+4.71)+.12*cloud(p*7.61);
}
float field(vec3 p){
 return cloud(p.xy+p.z*.46)*.56+cloud(p.zy*1.64+p.x*.28)*.29+.15*cloud(p.xz*3.03+p.y*.54);
}
float vl(vec2 p){return textureLod(fibre,p*.0625,0.).r;}
float broad(vec2 p){return textureLod(fibre,p*.0625,3.2).r;}
float random2(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);
 return fract((v.x+v.y)*v.z);
}
float unit(float a){return clamp(a,0.,1.);}
float square(float f){return f*f;}
float windowed(float x,float w){return smoothstep(0.,w,x)*(1.-smoothstep(1.-w,1.,x));}
