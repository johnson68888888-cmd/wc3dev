# Where the camera of the laboratory stands, and the buildings it raises itself.
extends "res://lab/exhibits.gd"
const Scenery=preload("res://frontier/scenery.gd")
const House=preload("res://colony/house.gd")
const Still=preload("res://lab/still.gd")
# Where the towers of the camp aim, one shot after another, as a share of their reach and an angle.
const TARGETS=[[.55,.5],[.62,-.45],[.5,.1]]

func monument()->void:
 if seen().has("effect") and not skills:
  skills=preload("res://lab/skills.gd").new()
  game.world.add_child(skills)
  skills.lens.menu=self
  skills.setup(game.world)
 if skills:skills.select(seen().get("effect",""),night)
 if stand:
  stand.queue_free()
  stand=null
 if seen().has("still"):
  stand=Still.new()
  game.world.add_child(stand)
  stand.raise(game.world,seen().still)
  toil()
  return
 if seen().has("colony"):
  stand=House.new()
  game.world.add_child(stand)
  stand.raise(game.world,seen().colony,Vector2.ZERO)
  toil()
  return
 if not seen().has("land"):return
 for map in catalog.maps:
  if "core:"+str(map.id).trim_prefix("core:")!=seen().land[0]:continue
  for row in map.layer.sites:
   if row.skin!=seen().land[1]:continue
   var d:Dictionary=row.duplicate()
   d.x=0.
   d.z=0.
   stand=Scenery.new()
   game.world.add_child(stand)
   stand.stock(game.world,[d])
   stand.figures[0].show()
   stand.masts[0][0].show()
   return

# Whether it is a building of the camp. Carts, staffs and plants know no work and no wear.
func lair()->bool:
 var id:String=seen().get("colony","")
 return id.length()==3 and id[1].is_valid_int()

# What a building of the camp can be told to do.
func chores()->Array:
 var id:String=seen().get("colony","")
 if seen().get("still","")=="yak":return [["idle","站立"],["work","行走"]]
 if id=="D02":return [["idle","关门"],["work","开门"]]
 if id in ["D03","D04","D05"]:return [["idle","待命"],["work","攻击"]]
 return [["idle","待机"],["work","生产"]] if lair() and id[0]!="D" else []

func toil()->void:
 if seen().has("colony"):stand.wear(.78 if worn else 0.)
 stand.busy=play=="work"
 stand.open=play=="work"
 stand.target=null

func train()->void:
 if not stand.row.has("shot"):return
 if play!="work":
  stand.target=null
  return
 var goal:Array=TARGETS[stand.fired%TARGETS.size()]
 var p:=Vector2(sin(goal[1]),cos(goal[1]))*float(goal[0])*float(stand.row.shot.range)
 stand.target=Vector3(p.x,game.world.elevation(p),p.y)

func stature()->float:
 var d:=seen()
 if d.has("unit"):
  var grown:float=unit().get("factor",0.)
  # The guardian of an awakened knight stands over him.
  var spirit:=2.1 if level>0 and str(d.unit).ends_with("frost-knight") else 1.
  return unit().height*float(unit().scale[0])*(grown if grown>0. else 1.)*spirit
 if d.has("site"):return site_plan().height
 if d.has("still"):return 3.8 if d.still=="yak" else 1.7
 return maxf(bounds().size.y,bounds().size.x*.62) if stand else 4.5

func bounds()->AABB:
 var box:=AABB()
 var from:Node3D=stand if seen().has("colony") else stand.figures[0]
 for m:MeshInstance3D in from.find_children("*","MeshInstance3D",true,false):
  if m.mesh and m.visible:box=box.merge(Transform3D(Basis(),-from.global_position)*m.global_transform*m.get_aabb())
 return box

# Blows are seen from the side, with the fighter and its targets in the picture.
func look()->void:
 steered=false
 if seen().has("glade"):
  game.world.stand(game.world.field.extras.glade(HOME),15.,.56,.1)
  game.world.camera_update()
  return
 if seen().has("effect"):
  skills.look()
  return
 if hatching():
  # The whole lair and the ground before it.
  survey(Vector2(-1.,-7.),46.,.62,-.1)
  return
 if brawl():
  overlook()
  return
 frame_one()

# Both armies from the side, from high enough to see over the first rank.
func overlook()->void:
 var men:=0
 for a in army("ours")+army("theirs"):men+=a[1]
 survey(Vector2.ZERO,clampf(15.+sqrt(men)*2.1+gap*.5,26.,130.),1.2,-.12)

# Where the fight is: the middle of everybody on the field.
func midst()->Vector2:
 var sum:=Vector2.ZERO
 var n:=0
 for k in game.sim.active_batches():
  if k<0:continue
  var rows:PackedFloat32Array=game.sim.batch(k)
  for i in range(0,rows.size(),16):
   sum+=Vector2(rows[i+3],rows[i+11])
   n+=1
 return sum/maxi(n,1)

func survey(at:Vector2,away:float,turn:float,lean:float)->void:
 var w=game.world
 w.stand(at,away,turn,lean)
 w.zoom=away
 w.focus+=clearing()
 following=false
 w.camera_update()

func frame_one()->void:
 var h:=stature()
 # The towers of the court work by themselves.
 var plan:=site_plan()
 var spire:bool=plan.has("model") and (plan.model.begins_with("spire-") or plan.model.begins_with("mech-"))
 var duel:bool=play in ["attack","cast"] or spire or dueling()
 var gap:=reach() if duel else 0.
 if seen().has("colony") and stand.row.has("shot") and play=="work":gap=stand.row.shot.range*.55
 var small:bool=seen().has("unit") or stand and seen().has("colony") and not stand.good.is_empty()
 var far:=clampf(maxf(h*(2.9 if duel else 2.5),gap*1.7)+(2. if small else 4.5),2.6,95.)
 var ahead:=gap*.45-h*.12
 # A dome is seen from outside.
 if spire and site_plan().uid in ["core:arcane-barrier","core:aegis-spire"]:far=48.
 # The greatest fill far more ground than they stand on.
 if duel and h>7.:
  far=maxf(far,minf(h*4.2,60.))
  ahead=maxf(ahead,8.)
 var w=game.world
 var up:=-Vector2(sin(1.05),cos(1.05))*h*.45 if duel else -Vector2(sin(.5),cos(.5))*maxf(0.,h-2.5)*.62
 # What hangs in the air is looked at where it hangs.
 if stand and seen().has("colony") and stand.good.has("hover"):up=-Vector2(sin(.5),cos(.5))*(h*.5+.7)
 w.stand(Vector2(0.,ahead)+up,far,1.05 if duel else .5,-.2)
 w.zoom=far
 w.focus+=clearing()
 following=true
 w.camera_update()

# The panels cover the left and the lower edge. What is looked at belongs in the middle of the rest.
func clearing()->Vector2:
 var w=game.world
 return Vector2.ZERO if bare else -Vector2(14.,-90.).rotated(-w.bearing)*w.zoom*.0011

# How far away the targets stand.
func reach()->float:
 var most:=0.
 for k in game.sim.active_batches():
  var rows:PackedFloat32Array=game.sim.batch(k)
  for i in range(0,rows.size(),16):most=maxf(most,Vector2(rows[i+3],rows[i+11]).length())
 return minf(most,40.)

# Much is only made or compiled when it is first seen, and the picture stands still for it. So the opening of a big
# fight runs once behind a curtain, without a sound, before it is shown from the start.
const OPENING=60
func rehearse()->void:
 rehearsed[[item,night]]=true
 busy=true
 curtain=true
 AudioServer.set_bus_mute(0,true)
 look()
 game.set_speed(3)
 var from:=Time.get_ticks_msec()
 while game.world.current.step<OPENING and Time.get_ticks_msec()-from<3000:
  await RenderingServer.frame_post_draw
 AudioServer.set_bus_mute(0,false)
 curtain=false
 busy=false
