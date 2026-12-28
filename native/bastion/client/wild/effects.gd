# The wild lords, whether they are wild, hired or on show: what stands round them all the time, and their six casts.
extends "res://wild/rigs.gd"
const SAP=preload("res://wild/sap.gdshader")
const Kit=preload("res://wild/kit.gd")
const Caldera=preload("res://wild/caldera.gd")
const Stag=preload("res://wild/stag.gd")
const Brutes=preload("res://wild/brutes.gd")
const NAMES=["rift","bolides","volcano","tide","bloom","rush"]
var wild:Dictionary
var brutes:=Brutes.new()
# The heroes' pool of parts. It is made by whoever stands on this script.
var pool

func prepare_wild()->void:
 if not wild.is_empty():return
 wild=world.rules.wild
 pool=get("rites")
 Kit.setup(pool)
 for piece in ["arch","spire","creeper","crown"]:
  var key:String="stag-thorn-"+piece
  group(key,world.mesh_for(key),SAP,{"spire":420,"creeper":200}.get(piece,120),3)

func near(p:Vector3,margin:float)->bool:
 return world.focus.distance_squared_to(Vector2(p.x,p.z))<=pow(world.zoom*1.23+margin,2.)

func wild_aura(state:Dictionary,back:float)->void:
 if state.ancients.is_empty() and Kit.past.is_empty() and brutes.idle():return
 prepare_wild()
 var now:float=(state.step-back)*.05
 Kit.wipe()
 brutes.draw(pool,self,now,back)
 var here:={}
 for a in state.ancients:
  var id:int=a.id
  here[id]=true
  var points:=body_points(a,back)
  var p:=ground(a.p) if points.is_empty() else ground([stands.x,stands.z])
  if not near(p,21.):continue
  aim(p,id)
  if a.kind=="core:caldera":Caldera.stand(pool,self,a,points,p,axes,way,now)
  else:Stag.stand(pool,self,a,points,p,axes,way,now)
  Kit.past[id].fire=a.kind=="core:caldera"
 # The ground forgets the fallen slowly.
 for id in Kit.past.keys():
  if here.has(id):continue
  var m:Dictionary=Kit.past[id]
  if id<0 and now-m.now<1.5:continue
  if now<m.now or now-m.now>6.:
   Kit.past.erase(id)
   continue
  if not near(m.p,21.):continue
  aim(m.p,id)
  if m.get("fire",false):Caldera.leave(pool,m,now)
  else:Stag.leave(pool,self,m,now)
 Kit.write()

func aim(p:Vector3,seed:int)->void:
 pool.salt=posmod(seed*37,65521)
 pool.tint=Color.WHITE
 pool.distant=world.cam.position.distance_to(p)>52.

func wild_effect(e:Dictionary,p:Vector3,q:Vector3,t:float)->void:
 prepare_wild()
 if not near(p,30.):return
 var index:=NAMES.find(e.key)
 var d:Dictionary=wild.fire[index] if index<3 else wild.stag[index-3]
 var age:float=t-d.contact
 var dir:=p.direction_to(Vector3(q.x,p.y,q.z))
 var axis:=Basis(Vector3.UP,atan2(dir.x,dir.z))
 var id:int=e.id
 var now:float=e.start*.05+t
 aim(p,id)
 match index:
  0:Caldera.rift(pool,self,p,axis,d.duration,age,id,now)
  1:Caldera.shower(pool,self,p,axis,d.duration,age,id,now)
  2:Caldera.erupt(pool,self,p,heart_of(p),d.duration,age,id,now)
  3:Stag.tide(pool,self,p,axis,d,age,id,now)
  4:Stag.bloom(pool,self,p,d,age,id,now)
  5:Stag.rush(pool,self,p,axis,d,e.radius,age,id,now)
 pool.tint=Color.WHITE

## The heart of whoever casts at `p`.
func heart_of(p:Vector3)->Vector3:
 for a in world.current.ancients:
  if Vector2(a.p[0]-p.x,a.p[1]-p.z).length_squared()>1.:continue
  var points:=body_points(a,0.)
  if points.size()>4:return points[2]
 return p+Vector3.UP*5.
