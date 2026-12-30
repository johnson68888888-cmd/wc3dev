# A cut across the paving at the foot of the case. Bake the loosened setts once, in dial radii.
extends "res://skills/lathe.gd"
const SLABS=23
const CHIPS=46
const SIDES=5
const LINE=.206
const HALF=.71
const COVER=4
const SEED=1529
var dice:=RandomNumberGenerator.new()

func setup(b)->void:
 var earth:=PlaneMesh.new()
 earth.size=Vector2(1.8,.84)
 earth.subdivide_width=18
 earth.subdivide_depth=7
 b.layer("furrow",earth,preload("res://deeds/father/furrow.gdshader"),COVER,-3)
 b.layer("setts",load("res://deeds/father/parts.gd").taken("setts"),preload("res://deeds/father/setts.gdshader"),COVER)

func make()->ArrayMesh:
 dice.seed=SEED
 for i in SLABS+CHIPS:
  var big:=i<SLABS
  var x:=HALF*(2.*(i+.5)/SLABS-1.) if big else dice.randf_range(-HALF,HALF)
  var z:=LINE+dice.randf_range(-.039,.045) if big else dice.randf_range(-.12,.32)
  var size:=dice.randf_range(.031,.056) if big else dice.randf_range(.009,.023)
  block(Vector3(x,.0,z),size,big)
 return mesh()

func block(p:Vector3,size:float,big:bool)->void:
 var rim:=PackedVector3Array()
 var slant:=Vector2.from_angle(dice.randf()*TAU)*dice.randf_range(.18,.78)
 var cap:=p+Vector3.UP*size
 var tag:=Vector2(dice.randf(),float(big))
 for i in SIDES:
  var a:=TAU*(i+dice.randf_range(-.17,.17))/SIDES
  var q:=Vector2.from_angle(a)*size*dice.randf_range(.74,1.21)
  rim.append(cap+Vector3(q.x,slant.dot(q)-size*.24,q.y))
 for i in SIDES:
  var a:=rim[i]
  var c:=rim[(i+1)%SIDES]
  var down:=Vector3.DOWN*size*1.54
  var start:=coat.size()
  quad(a,c,cap,cap,0)
  quad(a,a+down,c+down,c,0)
  for j in range(start,coat.size()):coat[j]=tag
