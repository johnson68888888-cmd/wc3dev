// Distort a wound front at two scales without shifting its mean height.
float wound_front(float distance_left,vec3 point,vec2 scale,vec2 weight){
 return distance_left+swell(point*scale.x)*weight.x+swell(point*scale.y)*weight.y;
}
