# Check the anchored stone vertex and the guard's contact, motion and responses against the prepared draw lists.
extends RefCounted
const Lion=preload("res://hero/iron/lion.gd")
const March=preload("res://hero/iron/march.gd")
const HOME=Vector3.ZERO
const LIFE=4.
const EPS=.0001

## A corner exactly on the rotation axis stays buried at every pitch. Sinking can only lower it.
static func hinges(qa,r:float)->void:
 var k=qa.b.fracture.course
 var mesh:Mesh=qa.b.lists.course.mesh
 var a:=mesh.surface_get_arrays(0)
 var positions:PackedVector3Array=a[Mesh.ARRAY_VERTEX]
 var stride:int=1+k.SIDES*k.SKIN.size()
 qa.check(positions.size()==92*stride,"four courses in one batch")
 for i in range(0,positions.size(),stride):
  var corner:=positions[i+1]
  var size:float=a[Mesh.ARRAY_TEX_UV2][i].x
  var d:=clampf(r*a[Mesh.ARRAY_TEX_UV][i].y,k.CLEAR+size*1.16,r-size)
  qa.check(size<=.5 and d-size>=k.CLEAR and d+size<=r+EPS,"inside annulus")
  qa.check(corner==Vector3.ZERO and k.BITE>0.,"hinge on a real corner")
  var crown:=lerpf(.445,1.,smoothstep(1.6,r-.88,d-size))
  var tilt:=asin(minf(1.,crown/((1.+k.HINGE)*size)))
  for j in 101:
   var u:=tilt*j*.01
   var low:=corner.y*cos(u)*.41-corner.z*sin(u)
   qa.check(low*size-k.BITE<=0.,"lowest corner below ground for the whole stroke")
   qa.check((1.+k.HINGE)*size*sin(u)<=crown+EPS,"top clears the guard")

static func relief(qa)->void:
 var full:Array=qa.b.lists.lion.mesh.surface_get_arrays(0)
 var far:Array=qa.b.lists["far-lion"].mesh.surface_get_arrays(0)
 var sparks:=0
 var profile:=0
 var cells:PackedVector2Array=full[Mesh.ARRAY_TEX_UV2]
 for i in cells.size():
  if cells[i].y<0.:sparks+=1
  elif full[Mesh.ARRAY_VERTEX][i].z>=-Lion.DEPTH*2.:profile+=1
 qa.check(sparks==Lion.SPARKS*6,"one spark fan per full relief")
 var path:PackedVector3Array=far[Mesh.ARRAY_VERTEX]
 var uv:PackedVector2Array=far[Mesh.ARRAY_TEX_UV]
 var stride:=Lion.RAIL.size()*6
 qa.check(profile==path.size() and profile==2*(Lion.EDGE.size()-1)*stride,"full and far profiles match")
 for i in range(0,path.size(),stride):
  var low:=false
  var high:=false
  for j in range(i,i+stride):
   if uv[j].x<.5:continue
   low=low or path[j].z < -Lion.DEPTH
   high=high or path[j].z > Lion.DEPTH
  qa.check(low and high,"a crest on either side of each segment")

static func wall(qa)->void:
 relief(qa)
 var b=qa.b
 var e:Dictionary=qa.event("bulwark",9.)
 var guard=b.guard
 guard.seen=qa.w.current.step
 guard.rows=qa.guard_row()
 qa.begin()
 b.draw(qa.event("focus",guard.WALL),HOME,HOME,.1,.2,HOME)
 qa.check(not b.live.lion and not b.live.ingot,"nothing before release")
 qa.check(not b.live.has("aegis") and not b.live.has("phalanx") and not b.live.has("gorget"),"no solid shields")
 b.finish()
 for key in ["bulwark","unbowed"]:
  var n:=int(b.defs.wall[key].n)
  var mark:Dictionary=qa.event(key,9.,n)
  for i in n:
   var land:float=b.defs.shield.land+i*b.defs.wall.gap
   qa.begin()
   b.iron.wall(b,mark,HOME,land-EPS,LIFE)
   var falling:=mini(n,ceili((land-EPS)/b.defs.wall.gap))-i
   qa.check(b.live.ingot==falling and b.live.lion==i,"before contact "+key)
   b.finish()
   qa.begin()
   b.iron.wall(b,mark,HOME,land,LIFE)
   qa.check(b.live.lion==i+1 and b.live.crack==i+1,"strike at rule beat "+key)
   b.finish()
  qa.begin()
  b.iron.wall(b,mark,HOME,b.defs.shield.land+March.Landing.GRIT,LIFE)
  qa.check(b.live.stones==n-1,"first grit ends on the beat")
  b.finish()
  responses(qa,guard.follows[n],mark)
 qa.begin()
 b.iron.wall(b,e,HOME,1.15,LIFE)
 qa.check(b.live.lion==5 and not b.live.counter,"five reliefs")
 b.iron.wall(b,qa.event("unbowed",12.,6),HOME,3.83,LIFE)
 b.iron.wall(b,qa.event("bulwark",9.,8),HOME,3.83,LIFE)
 qa.check(b.live.counter and b.live.lion==12,"seven more and counter-rotating ground stamps")
 qa.check(guard.full==guard.FULL and b.live["far-lion"]==5 and not b.live.has("lion-sparks"),"two full rings")
 guard.rows=qa.guard_row(.4)
 var track=guard.track(b,e,HOME,.5)
 qa.check(is_equal_approx(track.home.x,.2),"interpolated wall")
 b.finish()
 qa.begin()
 b.iron.wall(b,e,HOME,LIFE,LIFE)
 b.finish()
 qa.check(not b.used,"no armour at expiry")

static func motion(qa,e:Dictionary,t:float)->Vector2:
 qa.begin()
 qa.b.iron.wall(qa.b,e,HOME,t,LIFE)
 var p:Vector3=qa.b.shield
 qa.b.finish()
 return Vector2(p.x,p.z)

static func responses(qa,m:March,e:Dictionary)->void:
 var t:=1.2
 var before:=motion(qa,e,t-.6)
 var now:=motion(qa,e,t)
 qa.check(is_equal_approx(before.angle_to(now),-.6*m.speed) and qa.b.flare==0.,"quiet march")
 var r:=float(qa.b.defs.wall["unbowed" if m.great else "bulwark"].out)+.35
 var row:PackedFloat32Array=qa.guard_row()
 row[3]=sin(m.turn(t))*r
 row[11]=cos(m.turn(t))*r
 var dots:=PackedFloat32Array([row[3],row[11],1.])
 m.meet(row,dots,[{"team":1},{"team":1}],0,r,t)
 m.meet(row,dots,[],0,r-1.,t)
 row[12]=42.
 m.meet(row,dots,[],0,r,t)
 row[12]=0.
 m.meet(row,PackedFloat32Array(),[],0,r,t)
 qa.check(m.pulse(0,t)==March.ANSWER,"no ally, dead, distant or hidden response")
 m.meet(row,dots,[],0,r,t)
 var rush:=motion(qa,e,t+.08).length()-now.length()
 qa.check(rush>.3 and rush<.5 and qa.b.flare>0.,"flare and outward motion at the rim")
 qa.check(m.pulse(0,t)==0. and March.swing(m.pulse(0,t+.08))>.9,"nearest shield answers")
 m.meet(row,dots,[],0,r,t+.22)
 qa.check(is_equal_approx(m.starts[0],t),"one push per cooldown")
 qa.check((m.pulse(1,t+.16)<March.ANSWER)==m.great,"only Unbowed propagates")
