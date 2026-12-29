// Effects pack four independent values into each row of the instance transform.
vec4 instance_row(mat4 model,int row){
 return vec4(model[0][row],model[1][row],model[2][row],model[3][row]);
}
