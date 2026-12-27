# A five-way closing arc. The moving teeth and the back plates follow the curved surface.
extends RefCounted
const up=Vector3.UP
const radius:=3.96
static func configure(bank,actors)->void:
 var wedge:=BoxMesh.new()
 wedge.subdivide_width=11
 wedge.subdivide_height=27
 var mat:=ShaderMaterial.new()
 mat.shader=preload("res://jaw.gdshader")
 mat.set_shader_parameter("rock",actors.picture("schist"))
 bank.group("fin",wedge,mat,5,true)

static func fold(t:float,i:int)->Vector3:
 var u:=clampf((t-.42-i*.041)/.78,0.,1.)
 var rise:=pow(u,2.1)*(1.+.55*sin(PI*u)*u)
 var strain:=smoothstep(1.2,1.78,t)
 var wide:=1.72+.2*strain+.018*sin(t*47.+i*2.)*strain
 var snap:=pow(clampf((t-1.82)/.1,0.,1.),2.4)
 var chew:=0.
 for when:float in [2.36,2.72]:
  chew+=sin(PI*clampf((t-when+.13)/.29,0.,1.))
 var stand:=Vector3(wide*rise,.38*rise,1.+.16*rise)
 var bite:=Vector3(1.44-.2*chew,-1.44+.1*chew,1.44-.1*chew)
 return stand.lerp(bite,snap).lerp(Vector3(0.,0.,1.),pow(clampf((t-3.5-i*.041)/.75,0.,1.),2.))

static func render(bank,o:Vector3,b:Basis,t:float)->void:
 if t<.42 or t>4.8:return
 var center:=o+up*(.1-.8*smoothstep(4.1,4.8,t))
 var grown:=smoothstep(.54,1.19,t)*smoothstep(4.1,3.6,t)
 for i in 5:
  var a:=b*Basis(up,TAU*(i+.5)/5.)
  var f:=fold(t,i)
  bank.shape("fin",center,a,Vector3.ONE*radius,f,float(i))
  if grown<.01:continue
  for j in 7:row(bank,center,a,f,.16+j*.115,grown,j)

static func row(bank,o:Vector3,a:Basis,f:Vector3,v:float,grown:float,j:int)->void:
 var q:=f.x+f.y*v
 var reach:=(sin(q)-sin(f.x))/f.y if absf(f.y)>.001 else cos(f.x)*v
 var high:=(cos(f.x)-cos(q))/f.y if absf(f.y)>.001 else sin(f.x)*v
 var back:=up*cos(q)+a.z*sin(q)
 var tip:=up*sin(q)-a.z*cos(q)
 var w:=radius*.746*pow(1.-v,.86)
 var pos:=o+radius*(up*high*f.z+a.z*(1.-reach*f.z))
 var stone:=pos+a.x*w*sin(j*39.)*.41+back*.04
 var length:=radius*(.36-.021*j)*grown
 bank.shape("shale",stone,Basis(a.x,back,tip),Vector3(1.56,.91,1.64)*length,Vector3(.31,.125,.042),.38)
 for side:float in [-1.,1.]:
  var point:=pos+a.x*side*w*.9-back*w*.26
  var dir:=(-back+side*.46*a.x+.35*tip).normalized()
  var right:=dir.cross(tip).normalized()
  var size:=length*(.99+.18*sin(j*15.+side))
  bank.shape("tooth",point+dir*size*.35,Basis(right,dir,right.cross(dir)),Vector3(.86,1.,.81)*size,Vector3(.96,.34,.09),.47)
