// The glow filaments travel over the same bent surface as each veil, even when seen edge-on.
vec3 stardust(vec2 uv,float l,vec4 fx,out vec2 coord){
 float u=uv.x;
 float v=uv.y;
 float w=2.*v-1.;
 float t=fx.x;
 float taper=pow(unit(sin(PI*pow(u,.92))),.768);
 float ripple=sin(7.28*u+2.46*t+l)*.021+sin(15.1*u-3.57*t+l)*.013;
 float y=.012+(.73-.517*l)*u+(.089*sin(PI*1.91*u+.39*l)+ripple)*smoothstep(.0,.27,u);
 float wide=taper*(.264-.054*l)*(.79+u*.52);
 float barb=pow(unit(sin(PI*1.5+u*19.9+1.61*l)),3.)*.052;
 y+=w*wide-barb*(1.-v)*taper;
 float x=u*(.921+.261*step(.58,l)-.402*step(1.4,l));
 x+=wide*w*.24*smoothstep(.34,.79,u);
 vec3 p=vec3(.021+x,y,-.027-.116*u-.133*l*u);
 p.z+=taper*(.073*w*w+.098*sin(9.6*u+3.11*t+.71*l));
 p=sail(p,fx,.59,.17*l);
 coord=vec2(x,y);
 return p;
}
