// Mirror alternate noise blocks to avoid seams.
uniform sampler3D eddies:filter_linear,repeat_enable;
float eddy(vec3 p){return textureLod(eddies,abs(fract(p*.5)*2.-1.)*.96+.02,0.).r;}
