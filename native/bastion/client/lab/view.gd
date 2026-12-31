# Where the camera of the laboratory stands, and the buildings it raises itself.
extends "res://lab/exhibits.gd"
const Scenery=preload("res://frontier/scenery.gd")
const House=preload("res://colony/house.gd")
const Still=preload("res://lab/still.gd")
# Where the towers of the camp aim, one shot after another, as a share of their reach and an angle.
const TARGETS=[[.55,.5],[.62,-.45],[.5,.1]]

func monument()->void:
 game.world.watch.exhibit.clear()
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
   # No expedition is active on the stand. Use the same mount and light as its map fire.
   var mount:Dictionary=stand.flame(d.skin)
   if not mount.is_empty():game.world.watch.exhibit=[stand.figures[0].global_position,mount]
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
 if id=="D02" or id in House.Hall.GATES:return [["idle","关门"],["work","开门"]]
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
  var high:float=unit().height*float(unit().scale[0])*(grown if grown>0. else 1.)*spirit
  # A crawler is far wider than high.
  return high if high>1.2 else maxf(high,unit().body*2.6)
 if d.has("site"):return site_plan().height
 if d.has("still"):return stand.extent if stand else 1.7
 return maxf(bounds().size.y,bounds().size.x*.62) if stand else 4.5

func bounds()->AABB:
 var box:=AABB()
 var from:Node3D=stand if seen().has("colony") else stand.figures[0]
 for m:MeshInstance3D in from.find_children("*","MeshInstance3D",true,false):
  if m.mesh and m.visible:box=box.merge(Transform3D(Basis(),-from.global_position)*m.global_transform*m.get_aabb())
 if seen().has("colony") and stand.good.has("hover"):
  box.position.y+=float(stand.good.hover)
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
 if seen().has("land") and stand:
  landmark()
  return
 if seen().has("colony") and stand and stand.good.has("hover"):
  suspended()
  return
 if brawl():
  overlook()
  return
 frame_one()

# Orbit a floating relic around its actual centre, including the clearance under a book or staff.
func suspended()->void:
 var w=game.world
 var box:=bounds()
 var at:=box.get_center()
 var size:=box.size
 var away:=maxf(size.y*2.5,maxf(size.x,size.z)*1.85)+1.25
 w.stand(Vector2(at.x,at.z),away,.5,-.2)
 w.target_height=at.y
 w.zoom=away
 w.focus+=clearing()
 following=false
 w.camera_update()

# The first instance keeps the orientation of its map. Orbit towards its door instead of moving the mesh.
const APPROACH={"gem-mine":-21.,"resin-works":-62.,"warden-lodge":161.,"forest-depot":72.,
 "court-stele":-74.,"court-temple":-60.,"court-palace":162.,"court-spring":65.,"court-vault":-66.,
 "sky-hive":69.,"sky-vault":159.,"arcane-palace":110.,"arcane-college":158.,"arcane-mine":146.}
func landmark()->void:
 var w=game.world
 var box:=bounds()
 var at:=box.get_center()
 var size:=box.size
 var angle:=deg_to_rad(float(APPROACH.get(seen().land[1],28.)))
 var away:=maxf(maxf(size.x,size.z)*1.92,size.y*2.55)+2.6
 w.stand(Vector2(at.x,at.z),away,angle,-.2)
 w.target_height=at.y+size.y*.07
 w.zoom=away
 w.focus+=clearing()
 following=false
 w.camera_update()

# Both armies from the side, from high enough to see over the first rank.
func overlook()->void:
 var men:=0
 for a in army("ours")+army("theirs"):men+=a[1]
 survey(Vector2.ZERO,clampf(15.+sqrt(men)*2.1+gap*.5,26.,130.),1.2,-.12)

# Where the fight is: the middle of everybody on the field.
func midst()->Vector2:
 return game.sim.middle()

func survey(at:Vector2,away:float,turn:float,lean:float)->void:
 var w=game.world
 w.stand(at,away,turn,lean)
 w.zoom=away
 w.focus+=clearing()
 following=false
 w.camera_update()

# Height of the body in the standing pose, including the air under wings and hovering robes.
func centre_height()->float:
 var u:=unit()
 var g:Dictionary=game.world.meshes.get(u.get("model",u.key),{})
 var h:=stature()
 if play=="die":return h*.34
 if not g.has("min") or u.height<=0.:return h*.5
 var mid:float=(g.min[1]+g.max[1])*.5/u.height
 return h*clampf(mid,.43,1.24)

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
 if seen().has("unit") and not duel:
  # Aim directly at the model so orbiting a giant never pushes its crown out of view.
  var angle:=-.76 if seen().unit=="core:ram" else .5
  w.stand(Vector2.ZERO,far,angle,-.2)
  w.target_height=centre_height()
 else:
  w.stand(Vector2(0.,ahead)+up,far,1.05 if duel else .5,-.2)
  if seen().has("unit"):w.target_height+=maxf(0.,centre_height()-h*.54)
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
 # Five times as fast. Every blow and every cast still reaches the picture, only fewer steps of each.
 game.set_speed(4)
 var from:=Time.get_ticks_msec()
 while game.world.current.step<OPENING and Time.get_ticks_msec()-from<3000:
  await RenderingServer.frame_post_draw
 AudioServer.set_bus_mute(0,false)
 curtain=false
 busy=false
