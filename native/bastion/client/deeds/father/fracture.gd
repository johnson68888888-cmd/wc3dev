# Cast the father's case, train and hands from the same alloys in both states.
extends "res://skills/clockcase.gd"
const Clock=preload("res://skills/clockwork.gd")
const NUMERAL=9
const WHEEL=10

class Hands extends "res://skills/movement.gd":
 var joining:=false

 # The running train is one submission. Keep the same shafts when it breaks.
 func bridge(low:bool,mounts:Array)->Mesh:
  joining=true
  super.bridge(low,mounts)
  for i in Clock.WHEELS.size()+1:
   var first:=coat.size()
   angle=.0
   super.cog(Clock.CENTRE if not i else Clock.WHEELS[i-1],low)
   for j in range(first,coat.size()):
    coat[j]=Vector2(coat[j].x+WHEEL,i+1)
    vertices[j].z-=Clock.DEPTH
  for i in [0,2,3]:
   var first:=coat.size()
   angle=.0
   offset=Vector2.ZERO
   if i==3:super.button(low)
   else:super.hand(i,low)
   var depth:float=Clock.PIVOT if i==3 else Clock.HAND_Z+Clock.GAP*i
   for j in range(first,coat.size()):
    if i!=3:coat[j].y=Clock.WHEELS.size()+(2 if i==0 else 3)
    vertices[j].z+=depth
  joining=false
  return mesh()

 func mesh()->ArrayMesh:
  if joining:return null
  for i in coat.size():
   if coat[i].x==LUME:coat[i].x=RUBY
  return super.mesh()

static func train(mat:ShaderMaterial)->void:
 var shafts:=PackedVector4Array([Vector4(.0,.0,.0,Clock.DRIVE)])
 for i in Clock.WHEELS.size():
  var p:=Clock.pivot(i)
  var phi:=TAU*i/Clock.WHEELS.size()
  var teeth:float=Clock.WHEELS[i]
  var phase:=phi+PI+(phi*Clock.CENTRE-PI)/teeth
  shafts.append(Vector4(p.x,p.y,phase,-Clock.DRIVE*Clock.CENTRE/teeth))
 shafts.append(Vector4(.0,.0,.0,1./Clock.HOURS))
 shafts.append(Vector4(.0,.0,.0,Clock.SECOND))
 mat.set_shader_parameter("shafts",shafts)

func numeral(text:String)->void:
 var start:=coat.size()
 super.numeral(text)
 for i in range(start,coat.size()):coat[i].x=NUMERAL

func mesh()->ArrayMesh:
 for i in coat.size():
  if coat[i].x==LUME:coat[i].x=BRASS
  elif coat[i].x==INK:coat[i].x=BLACK
 return super.mesh()
