// Centerline shared by shoots, leaf nodes and blooms. u measures growth from the root collar to the tip.
vec3 branch(float id,float u,vec4 f){
 float a=random2(vec2(id,f.z*.31));
 float b=random2(vec2(id,11.17));
 float at=smoothstep(.33,.91,u);
 float signum=mix(-1.,1.,step(.512,b));
 float rise=f.w<0.?u:.053+u*(.98+.14*a)-u*u*u*.217;
 float th=2.399963*id+signum*(u*(f.w<0.?5.81:1.046+2.73*a)+.223*sin(7.37*u+id));
 float r=1.;
 if(f.w<0.){
  r=1.16+.22*a+.21*sin(7.1*u+id)-.41*f.y+.71*pow(1.-u,11.);
  rise*=.477+.417*b;
 }else{
  r=.793+.121*b+.107*sin(u*14.26+id)-at*(.17+f.y*.711);
  float front=smoothstep(.264,.731,.86*cos(th)-.51*sin(th));
  rise=mix(rise,rise*(.29+.544*b)+.21*smoothstep(.27,.43,u),front);
  rise+=.069*sin(id+u*12.16)*u;
 }
 th+=sin(id*14.+f.x*3.17)*.097*u;
 return vec3(sin(th)*r,rise,cos(th)*r);
}
