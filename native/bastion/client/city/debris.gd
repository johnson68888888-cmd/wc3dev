# Only the renderer owns these two short-lived piles. A new foundation removes overlapping rubble before drawing.
extends RefCounted
const Batches=preload("res://world/batches.gd")
const LIMIT=48
const LIFE=6.
const WOOD=["wall","house","saw","warehouse","ballista","catapult","barracks","shop","mercenaryCamp"]
var batches:=[]
var scraps:=[]
var field_id:=0

static func area(view,b:Dictionary)->Rect2:
 var d:Dictionary=view.rules.buildings[b.k]
 var span:=Vector2(d.width,d.depth)
 if b.vertical:span=Vector2(span.y,span.x)
 return Rect2(Vector2(b.x,b.z)-span*.5,span)

func ready(view)->void:
 if view.field.get_instance_id()==field_id:return
 field_id=view.field.get_instance_id()
 batches.clear()
 scraps.clear()
 var stock=view.field.salvage
 for id in ["timber","stone"]:
  var m:=Batches.instances(false,false)
  m.mesh=stock.mesh(view,id)
  var node:=Batches.particles(m,LIMIT)
  node.material_override=stock.material(view,id)
  node.lod_bias=.6
  node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  view.field.add_child(node)
  batches.append(m)

func leave(view,r:Dictionary)->void:
 ready(view)
 var bounds:Rect2=r.area
 var width:=minf(bounds.size.x,bounds.size.y)
 var size:=minf(3.1,width*.77)
 var height:=minf(.64,.36*size)
 var up:float=view.elevation(bounds.get_center())
 var axis:=Basis(Vector3.UP,r.way).scaled(Vector3(size,height,size))
 var pose:=Transform3D(axis,Vector3(r.b.x,up-.035,r.b.z))
 if scraps.size()>=LIMIT:scraps.pop_front()
 scraps.append({"area":bounds,"pose":pose,"kind":int(r.model not in WOOD),"age":0.})

func clear()->void:
 scraps.clear()
 for m in batches:m.visible_instance_count=0

func press(site:Rect2)->void:
 for i in range(scraps.size()-1,-1,-1):
  if site.intersects(scraps[i].area):scraps.remove_at(i)

func draw(dt:float)->void:
 if not batches:return
 var n:=[0,0]
 for i in range(scraps.size()-1,-1,-1):
  var s:Dictionary=scraps[i]
  s.age+=dt
  if s.age>=LIFE:
   scraps.remove_at(i)
   continue
  var base:Transform3D=s.pose
  var settle:=maxf(1.-smoothstep(0.,.22,s.age),smoothstep(LIFE-1.15,LIFE,s.age))
  base.origin.y-=settle*.54
  var m:MultiMesh=batches[s.kind]
  m.set_instance_transform(n[s.kind],base)
  n[s.kind]+=1
 for k in 2:batches[k].visible_instance_count=n[k]
