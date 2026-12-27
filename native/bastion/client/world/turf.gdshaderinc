// Tiled soil and grass, stored as square roots with height in alpha. Used by the drill field and every map.
uniform sampler2D grass : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D dirt : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D road : filter_linear_mipmap_anisotropic,repeat_enable;
vec2 turned(vec2 p){return mat2(vec2(.6,.8),vec2(-.8,.6))*p;}
vec4 two_sizes(sampler2D map,vec2 a,vec2 b,float k){return mix(texture(map,a),texture(map,b),k);}
/* Meadow and bare earth meet along the higher of the two surfaces: blades overhang, pebbles poke through. */
vec4 meadow_and_earth(vec2 x,float amount,float broad,float herbs){
 vec2 warp=vec2(broad,herbs)-.5;
 vec4 g=two_sizes(grass,turned(x)*.163+warp*.05,x*.34+warp*.1,.5);
 vec4 d=two_sizes(dirt,turned(x)*.21+warp*.05,x*.47,.36);
 float lush=smoothstep(.28,.74,herbs+.35*(broad-.5));
 float blades=g.g*g.g;
 vec3 turf=mix(vec3(.047,.055,.027),vec3(.058,.076,.032),lush)*(.42+blades*4.9);
 turf=mix(turf,vec3(.097,.085,.046)*(.45+blades*4.2),.5*smoothstep(.56,.85,broad+.2*(herbs-.5)));
 vec3 earth=d.rgb*d.rgb*vec3(.47,.5,.5);
 // Pale pebbles read as white dots from the air. Bed them into the soil.
 earth*=mix(1.,.42,smoothstep(.38,.6,d.a));
 earth*=.62+.62*broad;
 float w=clamp((amount-.5)*2.7+(g.a-d.a)*1.25+(herbs-.5)*.95+.5,0.,1.);
 w=smoothstep(.18,.82,w);
 float rim=w*(1.-w)*4.;
 vec3 c=mix(earth,turf,w)*(1.-.24*rim);
 return vec4(c,mix(d.a*.6,.25+g.a*.75,w));
}
/* Bend the light with the baked height. It fades before the texels are smaller than a pixel. */
vec3 raised(vec3 view_normal,vec3 view_pos,float h,float strength){
 vec3 dx=dFdx(view_pos),dy=dFdy(view_pos);
 vec3 r1=cross(dy,view_normal),r2=cross(view_normal,dx);
 float det=dot(dx,r1);
 vec3 grad=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
 return normalize(abs(det)*view_normal-strength*grad);
}
