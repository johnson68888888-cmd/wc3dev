// A burn follows the actor's own coordinates. None of these material changes affect its movement or health.
uniform vec4 injury=vec4(.0);
void etch(vec3 pos,inout vec3 pigment,inout vec3 light){
 float t=injury.y;
 float k=injury.z;
 float pulse=injury.w;
 float grain=speck(pos*18.47);
 float n=.67*speck(pos*4.31)+.23*grain+.1*speck(pos*62.3);
 float line=exp(-abs(n-.489)*71.);
 if(injury.x<1.5){
  float spread=distance(pos,vec3(.0,1.22,.12));
  float vein=exp(-abs(n-.487)*36.);
  float burn=smoothstep(.0,.86,k)*smoothstep(spread,spread+.11,1.51*k+.57*grain);
  pigment*=vec3(1.,.69,.77);
  light+=vec3(2.79,.026,.537)*burn*((.674+1.14*pulse)*vein+.27*grain);
 }else if(injury.x<2.5){
  float height=1.49*k-pos.y+.58*n;
  float wet=smoothstep(-.083,.11,height)*k;
  pigment=mix(pigment,pigment*vec3(.47,.79,.218),wet);
  light+=vec3(.451,1.47,.061)*wet*(line+.117*grain+.34*exp(-abs(height)*17.));
 }else if(injury.x<3.5){
  float breakage=n+pos.y*.33-1.65*k+.19;
  if(breakage<.0)discard;
  float seam=exp(-breakage*6.37);
  pigment*=1.-.89*min(1.,seam*4.);
  light+=vec3(3.147,.656,.063)*(1.13*seam+.61*line+.216*grain)*pulse;
 }else{
  float wound=distance(pos,vec3(-.13,1.26,.14))-.084*grain;
  float split=(1.-smoothstep(.09,.61,wound))*k;
  pigment*=vec3(1.,1.-.91*split,1.-.814*split);
  light+=vec3(2.21,.045,.016)*(line+.061)*split;
  light+=vec3(.146,1.11,1.59)*pulse*exp(-abs(pos.y-2.*k)*12.);
 }
}
