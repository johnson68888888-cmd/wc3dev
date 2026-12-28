// Polar position of the moving edge, including the changing attack plane of each turn.
uniform vec4 contact;
uniform vec2 swing;
float carved(float t){
 return smoothstep(swing.x,swing.y,t);
}
float blade_angle(float u,float n,float t){
 return contact[int(n+.5)]+TAU*(u-carved(.0))+.71*smoothstep(.031,.87,t);
}
float arc_width(float u,float a,float n){
 float sweep=.098+.174*pow(unit(.52+.48*cos(a+n*1.67-.37)),1.176);
 return sweep*(.41+.681*sin(u*PI))*(1.-.39*smoothstep(.84,1.,u));
}
vec3 arc_point(float a,float n,float u,float w){
 vec3 axis=vec3(sin(a),0.,cos(a));
 float tilt=n==3.?.271:.096;
 float up=.536+tilt*sin(a)+(.164*cos(n*2.41))*cos(a)+.027*sin(a*3.+n*4.);
 up+=.084*(u-.5)+.036*cos(a*2.41+n*1.26);
 float radius=.991+.018*sin(a*3.+n)+.021*sin(a*2.-.55)-(.031+.023*sin(a*3.41+n))*w;
 float v=arc_width(u,a,n);
 return axis*(radius+.032*(1.-w*w))+vec3(0.,up+v*w*.851,0.);
}
