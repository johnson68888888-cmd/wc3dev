# The shared model lab runs real fights and lists the exhibits still due to be ported.
extends "res://ui/parts.gd"
const Scenery=preload("res://frontier/scenery.gd")
const House=preload("res://colony/house.gd")
const Still=preload("res://lab/still.gd")
# The town of the endless plains beside whose woods the glade is looked for.
const HOME=Vector2(76.5,-65.5)
# Where the towers of the camp aim, one shot after another, as a share of their reach and an angle.
const TARGETS=[[.55,.5],[.62,-.45],[.5,.1]]
const DOING=[["idle","待机"],["walk","移动"],["attack","普攻"],["hurt","受击"],["die","死亡"]]
const MISSING=Color("#c9764f")
var book:Array
var catalog:Dictionary
var leaf:=0
var shelf:=0
var item:=0
var play:="idle"
var slot:=0
var level:=0
var worn:=false
var live:=false
var night:=false
var bare:=false
var busy:=false
var again:=false
var stand
var skills
var grab:=Vector2(-1,-1)
var moved:=false
# Two sides against each other instead of one that shows its moves.
var arena:=false
# The camera keeps the fight in the middle until the player moves it.
var following:=true
# Whoever turned or zoomed the picture keeps it so until another exhibit is chosen or the camera is called back.
var steered:=false
var foe:=-1
var friends:=1
var foes:=1
var gap:=9.
var sturdy:=false
# A move is shown once. With this it comes again and again.
var looped:=false
var skills_on:=true
# Heavy blows shake the picture as they do in a match.
var shaking:=false
# Where the targets of a shown move stand, and which kind they are.
var stance:=""
var dummy:=""
var index_of:={}
var site_of:={}
var warmer=preload("res://lab/warm.gd").new()

func setup(host)->void:
 game=host
 root=host.folder
 catalog=host.catalog
 prepare_kit()
 # The portraits the battle panels loaded.
 photos=host.hud.photos
 book=JSON.parse_string(FileAccess.get_file_as_string("res://lab/catalog.json"))
 book.append(preload("res://skills/book.gd").page())
 for k in catalog.units.size():index_of[catalog.units[k].uid]=k
 for k in catalog.buildings.size():site_of[catalog.buildings[k].uid]=k

func seen()->Dictionary:
 return book[leaf].groups[shelf].items[item]

func unit()->Dictionary:
 var d:=seen()
 return catalog.units[index_of[d.unit]] if d.has("unit") else {}

func site_plan()->Dictionary:
 return catalog.buildings[site_of[seen().site]] if seen().has("site") else {}

# Whether its birth is shown.
func hatching()->bool:
 return play=="cast" and seen().get("moves",[]).any(func(m):return m.name=="诞生" and m.get("slot",-1)==slot)

# What the core is asked to stage.
func request()->Dictionary:
 var d:=seen()
 if d.has("glade"):return {"mode":"map","key":5,"p":[HOME.x,HOME.y],"level":1.,"fog":false,"sky":0,"waves":true,
  "split":false,"rivals":false,"towns":[{"human":true,"team":1,"color":[60,120,220],"level":1,"start":0}]}
 var out:={"mode":"lab","play":play if d.has("unit") or play=="build" else "idle","slot":slot,
  "level":level,"once":not looped,"live":live,"night":night,"life":.22 if worn else 1.}
 if d.has("unit") and index_of.has(d.unit):out.unit=index_of[d.unit]
 if d.has("site") and site_of.has(d.site):out.site=site_of[d.site]
 if dueling():
  out.merge({"play":"duel","foe":rival(),"foes":foes,"friends":friends,"gap":gap,"sturdy":sturdy,"skills":skills_on},true)
 elif out.has("unit") and play in ["attack","cast"]:
  if dummy!="":out.foe=index_of[dummy]
  if stance=="near":out.gap=.05
  if stance=="edge":out.gap=maxf(0.,edge-float(unit().body)-.05)
 return out

func dueling()->bool:
 return arena and seen().has("unit") and not seen().has("missing")

# Whoever was chosen, or an ordinary opponent: the horde for the city, the city for the horde.
func rival()->int:
 if foe>=0:return foe
 var id:String=book[leaf].id
 return index_of["core:guardsman"] if id in ["legion","calamity"] else index_of["core:walker-a"]

# The reach of the shown fighter, as the core gave it last.
var edge:=0.

func choose(p:int,g:=0,i:=0)->void:
 leaf=p
 shelf=clampi(g,0,book[p].groups.size()-1)
 item=clampi(i,0,book[p].groups[shelf].items.size()-1)
 play="idle"
 slot=0
 level=int(seen().get("level",0))
 worn=false
 stance=""
 scroll_to()
 if game.world:warmer.setup(game.world,soon(p))
 if skills and skills.visible and seen().has("effect") and not busy:
  skills.select(seen().effect,night)
  skills.look()
  queue_redraw()
  return
 stage(true)

# Who may be asked for next: the open list, then whoever opens each other page.
func soon(p:int)->Array:
 var list:=[]
 for d in book[p].groups[shelf].items:list.append(d)
 for q in book:list.append(q.groups[0].items[0])
 return list.map(func(d):return index_of.get(d.get("unit",""),-1)).filter(func(k):return k>=0)

func scroll_to()->void:pass

# Quick clicks do not pile up: only the last wish is staged. A click is a wish to see it, so a halted clock goes on.
func stage(frame_it:=false)->void:
 if frame_it:steered=false
 if game.paused and not busy:game.set_pause(false)
 queue_redraw()
 warmer.touched()
 if busy:
  again=true
  return
 busy=true
 if skills:skills.player.stop()
 # The battle clock would take the answer meant for this start.
 game.mode="loading"
 var ok:bool=await game.launch_world(request())
 busy=false
 if not ok:return
 if again:
  again=false
  stage(frame_it)
  return
 game.enter()
 game.world.calm=not shaking
 monument()
 if skills and skills.visible and not skills.warmed:
  busy=true
  game.mode="loading"
  queue_redraw()
  await skills.prime()
  game.mode="battle"
  busy=false
  game.reset_window()
 if not steered:look()
 else:game.world.camera_update()
 queue_redraw()

func monument()->void:
 if seen().has("effect") and not skills:
  skills=preload("res://lab/skills.gd").new()
  game.world.add_child(skills)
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

# What a building of the camp can be told to do.
func chores()->Array:
 var id:String=seen().get("colony","")
 if seen().get("still","")=="yak":return [["idle","站立"],["work","行走"]]
 if id=="D02":return [["idle","关门"],["work","开门"]]
 if id in ["D03","D04","D05"]:return [["idle","待命"],["work","攻击"]]
 return [["idle","待机"],["work","生产"]] if id.length()==3 and id[1].is_valid_int() and id[0]!="D" else []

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
  game.world.stand(Vector2(-1.,-7.),46.,.62,-.1)
  game.world.zoom=46.
  game.world.focus+=clearing()
  following=false
  game.world.camera_update()
  return
 var h:=stature()
 # The towers of the court work by themselves.
 var spire:bool=seen().has("site") and (site_plan().model.begins_with("spire-") or site_plan().model.begins_with("mech-"))
 var duel:bool=play in ["attack","cast"] or spire or dueling()
 var gap:=reach() if duel else 0.
 if seen().has("colony") and stand.row.has("shot") and play=="work":gap=stand.row.shot.range*.55
 var far:=clampf(maxf(h*(2.9 if duel else 2.5),gap*1.7)+(2. if seen().has("unit") or stand and seen().has("colony") and not stand.good.is_empty() else 4.5),2.6,95.)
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
