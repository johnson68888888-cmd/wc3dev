// Broad tears with fine notches along the edge of a dissolving body.
float torn_edge(float coarse,float fine,vec2 weight){
 return coarse*weight.x+fine*weight.y+.5;
}
