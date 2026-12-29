// The tapered vanes split at a few barbs. Filter fine fibres out at battle distance.
float shape(float u){
 return pow(unit(sin(PI*pow(u,1.17))),.532)*(1.42-.86*u);
}
vec3 feather(vec2 uv,vec3 seed,float gleam){
 float u=uv.x;
 float x=uv.y*2.-1.;
 float w=abs(x);
 float n=seed.x;
 float band=seed.y;
 float split=seed.z;
 float barb=u-.079*w-.048*w*w+.02*sin(9.31*u+n*7.7);
 float line=barb*(161.+63.*n);
 float visible=1.-smoothstep(.117,.61,fwidth(line));
 float thread=.5+.5*cos(line*TAU);
 float silk=exp(-abs(x+.036)*16.);
 float spine=exp(-abs(x)*67.);
 float gold=smoothstep(.781,.99,u+.024*sin(x*3.7+1.61));
 float ridge=smoothstep(.87,1.,w);
 float gap=smoothstep(.564,.98,w)*step(.97,sin(barb*76.+n*128.)*.64+.36);
 float face=unit(.687+.36*u+.15*n-.21*w-.14*step(.0,x)+.13*band);
 float v=unit(.49+split*.41+.24*sin(7.65*u+2.67*n)+.11*thread*visible);
 vec3 ochre=vec3(.163,.058,.016);
 vec3 pearl=mix(vec3(.214,.147,.098),vec3(1.48,1.18,.793),v);
 vec3 body=mix(ochre,pearl,face);
 body*=.52+.47*u-.316*ridge-gap*.47+.43*(thread-.5)*visible;
 body+=vec3(1.42,.813,.192)*(.49*spine+.23*silk+gold*.269);
 body+=vec3(1.18,.673,.089)*(gleam*(.117+.24*u+ridge*.32+spine)+.41*gold*ridge);
 return body;
}
