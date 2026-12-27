// One palette for every detail level of the forest, so crossing a camera distance never changes a tree's colour.
float lot(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
 q+=dot(q,q.yzx+19.19);
 return fract((q.x+q.y)*q.z);
}
vec3 crown_normal(vec3 vertex,vec3 normal){
 // Light a crown as one volume. The facets only break up its surface.
 vec3 round_n=normalize(vec3(vertex.x,.55+vertex.y*.14,vertex.z)+vec3(.0001));
 return normalize(mix(normal,round_n,.62));
}
vec3 needles(float value,vec2 base,float height,float dead){
 float a=lot(floor(base*4.));
 float grove=.5+.5*sin(base.x*.061+1.7*sin(base.y*.043))*cos(base.y*.057);
 vec3 cool=vec3(.029,.064,.045),warm=vec3(.066,.092,.036);
 vec3 c=mix(cool,warm,clamp(a*.62+grove*.42,0.,1.));
 c=mix(c,vec3(.088,.064,.043)*(.7+.5*a),dead*.8);
 float depth=mix(.2,1.36,smoothstep(.0,.97,height));
 return c*depth*mix(.52,1.72,value);
}
