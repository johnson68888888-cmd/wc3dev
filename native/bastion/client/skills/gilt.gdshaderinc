// Loose barbs at the edges give way to denser hairs beside the shaft.
varying vec3 tint_red;
varying vec3 glint;
varying vec4 silk;
varying vec3 lie;
vec3 lacquer(float u,float v,float light,float velvet,float m,float line,float edge){
 float stat=silk.x;
 float sunlit=unit(light*.577+velvet*.491+.123*stat+.16*edge);
 float mist=.67+.37*m+.37*light;
 float root=.272+.821*smoothstep(.05,.71,u+.093*stat);
 float mixv=.052+.67*sunlit+.148*stat+.048*sign(v);
 vec3 ruby=mix(vec3(.039,.002,.012),vec3(.84,.039,.014),unit(mixv));
 vec3 gold=mix(vec3(.761,.076,.003),vec3(2.68,1.139,.086),sunlit);
 return mix(ruby,gold,unit(line))*root*mist;
}
void barbs(vec2 uv,vec3 n,vec3 view,out vec3 pigment,out vec3 ember){
 float u=uv.x;
 float v=uv.y*2.-1.;
 float a=abs(v);
 float seed=silk.x;
 float fine=sin(PI*u);
 float shift=u-a*(.121+.124*fine)+.031*sin(u*6.17+seed*3.37)*v;
 vec2 q=vec2(shift*27.11,seed*73.+.328*v);
 float b=cloud(q);
 float thread=sin(shift*117.7+38.16*seed+sin(shift*23.37+b)*1.73);
 float split=smoothstep(.717,.997,thread+.46*(b-.517))*(1.-smoothstep(.019,.053,fwidth(shift)));
 float edge=1.-split*(.224+.612*seed)*smoothstep(.17,.536,u)-.089*cloud(q*4.61);
 if(a>edge)discard;
 float hair=sin(shift*271.+5.73*b+seed*4.134)*(1.-smoothstep(.004,.016,fwidth(shift)));
 float m=cloud(q*vec2(3.08,.62))+.214*hair;
 float quill=exp(-abs(v)*28.)*(1.-smoothstep(.731,.974,u));
 float seam=smoothstep(.824,.987,a+.37*split);
 float gild=smoothstep(.61,.952,u+seed*.213);
 float flicker=cloud(vec2(6.43*shift-1.92*silk.w,6.73*v+23.*seed));
 float bright=unit(dot(glint,n)*.613+.432);
 float nap=pow(unit(1.-abs(dot(lie,normalize(view+glint))+.206*v)),3.781);
 float vein=exp(-abs(shift-.593-.123*seed)*53.)*.55;
 float line=quill*.788+silk.y*(.23+.46*gild+.318*seam+vein)+.217*seam;
 pigment=lacquer(u,v,bright,nap,m,line,seam)*(.911+.294*sign(v)-.243*a);
 float outer=smoothstep(.427,.948,u+.219*seam+.113*b);
 float e=outer*silk.z*(.783+.246*thread+.152*hair+.387*flicker);
 float temp=.317+.33*e+.273*flicker+.199*seam+.173*quill;
 ember=coals(temp)*e*(.534+.311*seam+.253*seed)+pigment*(.241+.137*nap+.316*quill+.137*silk.y);
 float feather=.64+.38*m+.134*thread+.154*hair+.204*seed+.19*seam;
 float fleck=smoothstep(.419,.924,b+.14*thread+.14*flicker);
 pigment*=tint_red*feather;
 ember*=tint_red*(.519+.467*fleck+.193*hair+.266*seed+.246*seam);
}
void fragment(){
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 NORMAL=n*sign(dot(n,VIEW));
 vec3 pigment;
 vec3 ember;
 barbs(UV,NORMAL,VIEW,pigment,ember);
 ALBEDO=pigment*.593;
 EMISSION=ember;
 METALLIC=.167+.224*silk.y;
 ROUGHNESS=.546-.114*silk.y;
 SPECULAR=.041;
}
