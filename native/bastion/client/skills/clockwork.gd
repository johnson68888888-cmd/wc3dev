# Fixed chapter ring, a meshing train, a bridge and a hand stack under glass. It lands whole and leaves in pieces.
extends "res://skills/arts.gd"
const Case=preload("res://skills/clockcase.gd")
const Works=preload("res://skills/movement.gd")
const GOLD=preload("res://skills/brass.gdshader")
const CENTRE=32
const WHEELS=[26,34,26,34,26]
const HANDS=["hour","minute","second"]
# Pieces of the breaking dial. dialbreak.gdshader cuts the same three rings.
const PIECES=24
const GONE=.56

static func pivot(i:int)->Vector2:
 var spacing:float=.0246*(CENTRE+WHEELS[i])/TAU
 return Vector2(.0,spacing).rotated(TAU*i/WHEELS.size())

static func setup(b)->void:
 var face=preload("res://skills/dial.gdshader")
 var glass=preload("res://skills/hourwork.gdshader")
 b.layer("dial",Case.new().make(false),face,28,0,Case.new().make(true))
 b.layer("dialbreak",Case.new().make(true),preload("res://skills/dialbreak.gdshader"),PIECES*8)
 b.layer("crystal",Case.new().crystal(false),glass,28,1,Case.new().crystal(true))
 var film:=QuadMesh.new()
 film.size=Vector2(1.86,1.86)
 b.layer("handsweep",film,preload("res://skills/handsweep.gdshader"),28,2)
 var points:=[]
 for i in WHEELS.size():points.append(pivot(i))
 for teeth:int in [CENTRE,26,34]:
  var key:="cog-"+str(teeth)
  b.layer(key,Works.new().cog(teeth,false),GOLD,86,0,Works.new().cog(teeth,true))
 b.layer("bridge",Works.new().bridge(false,points),GOLD,28,0,Works.new().bridge(true,points))
 for i in HANDS.size():
  b.layer(HANDS[i],Works.new().hand(i,false),GOLD,28,0,Works.new().hand(i,true))
 b.layer("pivot",Works.new().button(false),GOLD,28,0,Works.new().button(true))

# Thrown wheels keep turning. Age zero is the running train.
static func mesh_train(b,at:Vector3,m:Basis,spin:float,f:Color,age:=.0)->void:
 var centre:=at-m.z*.019
 var fly:=1.-exp(-age*3.7)
 var fall:=UP*4.9*age*age
 b.emit("cog-32",centre+m.z*fly*.94-fall,m*Basis(Vector3(.4,.7,.6).normalized(),age*5.1)*Basis(Vector3.BACK,spin),f)
 for i in WHEELS.size():
  var p:=pivot(i)
  var phi:=TAU*i/WHEELS.size()
  var angle:float=phi+PI+((phi-spin)*CENTRE-PI)/WHEELS[i]
  var out:=m*Vector3(p.x,p.y,.0)*(1.+fly*(3.1+.9*sin(i*2.4)))+m.z*fly*(.51+.37*cos(i*1.9))
  var tumble:=Basis(Vector3(p.y,-p.x,.1).normalized(),age*(4.+1.7*i))
  b.emit("cog-"+str(WHEELS[i]),centre+out-fall,m*tumble*Basis(Vector3.BACK,angle),f)

# It stands behind the runner with its foot in the ground. Leave parallax on the case as spectators orbit it.
static func stand(b,p:Vector3,q:Vector3,r:float)->Transform3D:
 var eye:Camera3D=b.world.cam
 var axes:=wings(p,q)
 var ray:=axes.transposed()*eye.global_basis.z
 var angle:=atan2(ray.x,ray.z)
 var follow:=angle-.59*sin(angle)-.073*sin(2.*angle)
 var tilt:=.153+.57*smoothstep(.371,1.,ray.y)
 var frame:=axes*Basis(UP,follow+.297)*Basis(Vector3.RIGHT,-tilt)
 var away:=Vector3(frame.z.x,.0,frame.z.z).normalized()
 return Transform3D(frame.scaled_local(Vector3.ONE*r*1.075),p.lerp(q,.5)+UP*r*.71-away*r*.932)

static func show(b,p:Vector3,q:Vector3,r:float,turn:float,land:float,drive:float,sweep:float)->void:
 var xf:=stand(b,p,q,r)
 var drop:=pow(1.-land,2.)
 var at:=xf.origin+UP*r*.63*drop
 var m:=xf.basis.scaled_local(Vector3.ONE*(1.+.24*drop))
 var f:=Color(turn/TAU,.31+.69*minf(1.,land*1.7),drive,turn)
 b.emit("dial",at,m,f)
 b.emit("crystal",at,m,f)
 f.a=.917
 mesh_train(b,at,m,turn*.297,f)
 f.a=.73
 b.emit("bridge",at,m,f)
 pointers(b,at,m,turn,f)
 if sweep>.09:b.emit("handsweep",at+m.z*.23,m,Color(turn,sweep,minf(1.,sweep*.61),b.salt%89))
 # The rim bites into the ground where its plane meets the floor.
 var foot:=at-m.y*(at.y-p.y)/maxf(.2,m.y.y)
 if land>.6:filings(b,foot,r*.94,r*.31,.17*land,BRASS,b.salt+41,1.4)
 b.lamp(at+m.z*.71,Color("#619ef2")*b.tint,r*2.41,1.1+.9*drive)

static func pointers(b,at:Vector3,m:Basis,turn:float,f:Color)->void:
 for i in HANDS.size():
  var angle:float=[turn/12.,turn,turn*2.718][i]
  f.a=.924 if i==2 else 1.18
  b.emit(HANDS[i],at+m.z*(.106+.038*i),m*Basis(Vector3.BACK,angle),f)
 f.a=.96
 b.emit("pivot",at+m.z*.199,m,f)

# The spent spring lets go: the dial splits along its rings, the train scatters, the hands go out at twelve.
static func shatter(b,p:Vector3,q:Vector3,r:float,age:float)->void:
 if age>=GONE:return
 var xf:=stand(b,p,q,r)
 for i in PIECES:b.emit("dialbreak",xf.origin,xf.basis,Color(age,i,b.salt%83,GONE))
 var k:=1.-smoothstep(.21,GONE,age)
 if k>.01:mesh_train(b,xf.origin,xf.basis,-age*9.,Color(age,k,1.,.97),age)
 var last:=1.-smoothstep(.0,.27,age)
 if last>.01:pointers(b,xf.origin,xf.basis,.0,Color(.0,last,1.,1.))
 b.lamp(xf.origin+xf.basis.z*.71,Color("#8fc0ff")*b.tint,r*2.41,3.1*exp(-age*7.))
