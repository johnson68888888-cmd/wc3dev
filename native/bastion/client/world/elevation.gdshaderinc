// Sample the vertex grid, which has one more row and column than the tile map.
float elevation(vec2 p){return textureLod(height_map,p/(span+1.)+.5,0.).r;}
