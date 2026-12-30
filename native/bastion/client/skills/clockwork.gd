# Fixed chapter ring, a meshing train, a bridge and a hand stack under glass. It lands whole and leaves in pieces.
extends "res://skills/arts.gd"
const Case=preload("res://skills/clockcase.gd")
const Works=preload("res://skills/movement.gd")
const GOLD=preload("res://skills/brass.gdshader")
const DRIVE=.297
const DEPTH=.019
const CENTRE=32
const WHEELS=[26,34,26,34,26]
const HAND_Z=.106
const GAP=.038
const PIVOT=.199
const SECOND=2.718
const HOURS=12.
const HANDS=["hour","minute","second"]
# Pieces of the breaking dial. dialbreak.gdshader cuts the same three rings.
const PIECES=24
const GONE=.56

static func pivot(i:int)->Vector2:
 var spacing:float=.0246*(CENTRE+WHEELS[i])/TAU
 return Vector2(.0,spacing).rotated(TAU*i/WHEELS.size())

static func setup(b,shell=Case,works=Works,alloy:Shader=GOLD)->void:
 var face=preload("res://skills/dial.gdshader") if alloy==GOLD else alloy
 var glass=preload("res://skills/hourwork.gdshader")
 b.layer("dial",shell.new().make(false),face,28,0,shell.new().make(true))
 if alloy==GOLD:b.layer("dialbreak",shell.new().make(true),preload("res://skills/dialbreak.gdshader"),PIECES*8)
 b.layer("crystal",shell.new().crystal(false),glass,28,1,shell.new().crystal(true))
 var film:=QuadMesh.new()
 film.size=Vector2(1.86,1.86)
 b.layer("handsweep",film,preload("res://skills/handsweep.gdshader"),28,2)
 var points:=[]
 for i in WHEELS.size():points.append(pivot(i))
 if alloy==GOLD:
  for teeth:int in [CENTRE,26,34]:
   var key:="cog-"+str(teeth)
   b.layer(key,works.new().cog(teeth,false),alloy,86,0,works.new().cog(teeth,true))
 b.layer("bridge",works.new().bridge(false,points),alloy,28,0,works.new().bridge(true,points))
 for i in HANDS.size():
  if alloy!=GOLD and HANDS[i]!="minute":continue
  b.layer(HANDS[i],works.new().hand(i,false),alloy,28,0,works.new().hand(i,true))
 if alloy==GOLD:b.layer("pivot",works.new().button(false),alloy,28,0,works.new().button(true))

# Thrown wheels keep turning. Age zero is the running train.
static func mesh_train(b,at:Vector3,m:Basis,spin:float,f:Color,age:=.0)->void:
 var centre:=at-m.z*DEPTH
 var fly:=1.-exp(-age*3.7)
 var fall:=UP*4.9*age*age
 var tilt:=Basis(Vector3(.4,.7,.6).normalized(),age*5.1) if age>0. else Basis.IDENTITY
 b.emit("cog-32",centre+m.z*fly*.94-fall,m*tilt*Basis(Vector3.BACK,spin),f)
 for i in WHEELS.size():
  var p:=pivot(i)
  var phi:=TAU*i/WHEELS.size()
  var angle:float=phi+PI+((phi-spin)*CENTRE-PI)/WHEELS[i]
  var out:=m*Vector3(p.x,p.y,.0)
  var axis:=m
  if age>0.:
   out=out*(1.+fly*(3.1+.9*sin(i*2.4)))+m.z*fly*(.51+.37*cos(i*1.9))-fall
   axis*=Basis(Vector3(p.y,-p.x,.1).normalized(),age*(4.+1.7*i))
  b.emit("cog-"+str(WHEELS[i]),centre+out,axis*Basis(Vector3.BACK,angle),f)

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
 mechanism(b,at,m,turn,.31+.69*minf(1.,land*1.7),drive,sweep)
 # The rim bites into the ground where its plane meets the floor.
 var foot:=at-m.y*(at.y-p.y)/maxf(.2,m.y.y)
 if land>.6:filings(b,foot,r*.94,r*.31,.17*land,BRASS,b.salt+41,1.4)
 b.lamp(at+m.z*.71,Color("#619ef2")*b.tint,r*2.41,1.1+.9*drive)

static func mechanism(b,at:Vector3,m:Basis,turn:float,shown:float,drive:float,sweep:float,
 glass:=Color.WHITE,integrated:=false)->void:
 var f:=Color(turn/TAU,shown,drive,turn)
 b.emit("dial",at,m,f)
 var keep:Color=b.tint
 b.tint*=glass
 b.emit("crystal",at,m,f)
 b.tint=keep
 f.a=.917
 if not integrated:mesh_train(b,at,m,turn*DRIVE,f)
 f.a=.73
 b.emit("bridge",at,m,f)
 if integrated:b.emit("minute",at+m.z*(HAND_Z+GAP),m*Basis(Vector3.BACK,turn),f)
 else:pointers(b,at,m,turn,f)
 if sweep>.09:
  b.tint*=glass
  b.emit("handsweep",at+m.z*.23,m,Color(turn,sweep,minf(1.,sweep*.61),b.salt%89))
  b.tint=keep

static func pointers(b,at:Vector3,m:Basis,turn:float,f:Color)->void:
 for i in HANDS.size():
  var angle:=turn/HOURS if i==0 else turn if i==1 else turn*SECOND
  f.a=.924 if i==2 else 1.18
  b.emit(HANDS[i],at+m.z*(HAND_Z+GAP*i),m*Basis(Vector3.BACK,angle),f)
 f.a=.96
 b.emit("pivot",at+m.z*PIVOT,m,f)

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
