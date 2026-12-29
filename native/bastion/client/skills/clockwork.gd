# Fixed chapter ring, a meshing train, a bridge and a hand stack under glass.
extends "res://skills/arts.gd"
const Case=preload("res://skills/clockcase.gd")
const Works=preload("res://skills/movement.gd")
const GOLD=preload("res://skills/brass.gdshader")
const CENTRE=32
const WHEELS=[26,34,26,34,26]
const HANDS=["hour","minute","second"]

static func pivot(i:int)->Vector2:
 var spacing:float=.0246*(CENTRE+WHEELS[i])/TAU
 return Vector2(.0,spacing).rotated(TAU*i/WHEELS.size())

static func setup(b)->void:
 var face=preload("res://skills/dial.gdshader")
 var glass=preload("res://skills/hourwork.gdshader")
 b.layer("dial",Case.new().make(false),face,28,0,Case.new().make(true))
 b.layer("crystal",Case.new().crystal(false),glass,28,1,Case.new().crystal(true))
 var points:=[]
 for i in WHEELS.size():points.append(pivot(i))
 for teeth:int in [CENTRE,26,34]:
  var key:="cog-"+str(teeth)
  b.layer(key,Works.new().cog(teeth,false),GOLD,86,0,Works.new().cog(teeth,true))
 b.layer("bridge",Works.new().bridge(false,points),GOLD,28,0,Works.new().bridge(true,points))
 for i in HANDS.size():
  b.layer(HANDS[i],Works.new().hand(i,false),GOLD,28,0,Works.new().hand(i,true))
 b.layer("pivot",Works.new().button(false),GOLD,28,0,Works.new().button(true))

static func mesh_train(b,at:Vector3,m:Basis,spin:float,f:Color)->void:
 var centre:=at-m.z*.019
 b.emit("cog-32",centre,m*Basis(Vector3.BACK,spin),f)
 for i in WHEELS.size():
  var p:=pivot(i)
  var phi:=TAU*i/WHEELS.size()
  var angle:float=phi+PI+((phi-spin)*CENTRE-PI)/WHEELS[i]
  b.emit("cog-"+str(WHEELS[i]),centre+m*Vector3(p.x,p.y,.0),m*Basis(Vector3.BACK,angle),f)
 f.a=.73
 b.emit("bridge",at,m,f)

# The projection floats beyond the recorded path. Leave parallax on the case as spectators orbit it.
static func orientation(eye:Camera3D,p:Vector3,q:Vector3,k:float)->Basis:
 var axes:=wings(p,q)
 var ray:=axes.transposed()*eye.global_basis.z
 var angle:=atan2(ray.x,ray.z)
 var follow:=angle-.59*sin(angle)-.073*sin(2.*angle)
 var tilt:=.153+.57*smoothstep(.371,1.,ray.y)
 return axes*Basis(UP,follow+.381-.084*k)*Basis(Vector3.RIGHT,-tilt)

static func show(b,p:Vector3,q:Vector3,r:float,turn:float,k:float,drive:float)->void:
 var frame:=orientation(b.world.cam,p,q,k)
 var away:=Vector3(frame.z.x,.0,frame.z.z).normalized()
 var at:=p.lerp(q,.5)+UP*r*1.013-away*r*.932
 var s:=r*(.864+.211*k)
 var m:=frame.scaled_local(Vector3.ONE*s)
 var time:=turn/TAU
 var f:=Color(time,k,drive,turn)
 b.emit("dial",at,m,f)
 b.emit("crystal",at,m,f)
 f.a=.917
 mesh_train(b,at,m,turn*.297,f)
 var minute:=-.948+turn
 var hour:=1.042+turn/12.
 var second:=-1.631+turn*2.718
 for i in HANDS.size():
  var angle:float=[hour,minute,second][i]
  f.a=.924 if i==2 else 1.18
  b.emit(HANDS[i],at+m.z*(.106+.038*i),m*Basis(Vector3.BACK,angle),f)
 f.a=.96
 b.emit("pivot",at+m.z*.199,m,f)
 b.lamp(at+m.z*.71,Color("#619ef2")*b.tint,s*2.31,k*1.843)
