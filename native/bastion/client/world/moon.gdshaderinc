// Keep the moon on the broad planes of the posed mesh so normal-map grain cannot sparkle at a distance.
global uniform vec3 moon_direction;
global uniform vec3 moon_tone;
varying float moon_facing;

float moon_side(mat3 to_world,vec3 n){
 return dot(normalize(to_world*n),moon_direction);
}

vec3 moon_edge(vec3 n,vec3 eye,vec3 paint_color){
 float graze=1.-min(1.,abs(dot(n,eye)));
 float lit=max(0.,moon_facing)*graze*graze;
 return moon_tone*lit*(1.+paint_color);
}
