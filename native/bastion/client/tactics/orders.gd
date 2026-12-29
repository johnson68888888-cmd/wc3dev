# Pass four inward-facing planes for a drag selection. Camera rotation and height stay outside gameplay.
extends "res://tactics/hover.gd"
const SECOND_CLICK_MS=350
const CLICK_RADIUS=5.
const TWICE=400
var clicked:=0
var last_pick:=0
var clicked_at:=Vector2.INF
var bookmarks:={}
var tap:={"id":"","at":-9999}
var called:=-9999

func triple(p:Vector3)->Array:
 return [p.x,p.y,p.z]

func cone(rect:Rect2)->Dictionary:
 var cam:Camera3D=game.world.cam
 var middle:=cam.project_ray_normal(rect.get_center())
 var a:=rect.position
 var b:=rect.end
 var tips:=[a,Vector2(b.x,a.y),b,Vector2(a.x,b.y)]
 var edges:=[]
 for i in 4:
  var normal:=cam.project_ray_normal(tips[i]).cross(cam.project_ray_normal(tips[(i+1)%4])).normalized()
  if normal.dot(middle)<0:normal=-normal
  edges.append(triple(normal))
 return {"eye":triple(cam.global_position),"edges":edges}

func twice(id:String)->bool:
 var now:=Time.get_ticks_msec()
 var again:bool=tap.id==id and now-tap.at<TWICE
 tap={"id":id,"at":now}
 return again

# A second click close by within 350 ms takes everything of the same kind on the screen.
func press_select(p:Vector2)->void:
 var now:=Time.get_ticks_msec()
 ui.double_pick=now-clicked<SECOND_CLICK_MS and p.distance_to(clicked_at)<CLICK_RADIUS
 clicked_at=Vector2.INF
 clicked=now
 ui.drag=true
 ui.origin=p

func select_at(p:Vector2,add:bool)->void:
 var box:=Rect2(ui.origin,p-ui.origin).abs()
 if ui.boxing():
  game.order({"op":"drag","window":cone(box.grow_individual(.5,.5,.5,.5)),"add":add})
  return
 p=ui.origin
 var cmd:={"op":"pick","add":add}
 var actor:=actor_at(p)
 var id:=absi(actor) if actor!=0 else int(site_at(p).get("id",0))
 if id!=0:
  cmd.id=id
  if not add:
   if ui.double_pick and last_pick==id:cmd.window=cone(Rect2(Vector2.ZERO,ui.span))
   else:clicked_at=p
  last_pick=id
  game.order(cmd,selected_voice if actor>0 else Callable())
 elif not add:clear_selection()

func selected_voice()->void:
 game.world.scape.say("select")

func clear_selection()->void:
 var c:=chosen()
 if c[0]>0 or c[1]!=0 or c[2]!=0:game.order({"op":"clear"})

func end_follow()->void:
 ui.trailing=false
 ui.follow=-1
 ui.roving=false

func accepted_action(id:String)->void:
 if id=="home" or id=="hero":
  end_follow()
  game.world.halt()
 super.accepted_action(id)

func tracking(p:Array)->void:
 end_follow()
 game.world.halt()
 game.world.focus=Vector2(p[0],p[1])
 aim()

# Ctrl stores, Shift adds, a plain digit recalls. An empty number does nothing.
func squad(n:int,store:bool,add:bool)->void:
 var c:=chosen()
 if store or add:
  if c[0]>0 or c[1]!=0:game.order({"op":"squad","number":n,"store":true,"add":add and not store})
  return
 if game.s.orders.groups[n-1]==0:return
 cancel()
 var again:=twice("squad%d"%n)
 game.order({"op":"squad","number":n,"store":false,"add":false},squad_center if again else Callable())

func squad_center()->void:
 var p=middle()
 if p!=null:tracking([p.x,p.y])

# The middle of what is selected, or null.
func middle():
 var c:=chosen()
 if c[0]>0 and game.s.count>0:return Vector2(game.s.orders.center[0],game.s.orders.center[1])
 var sum:=Vector2.ZERO
 var n:=0
 for b in game.s.sites:
  if c.find(int(b.id),3)>=0 or b.id==c[2]:
   sum+=Vector2(b.x,b.z)
   n+=1
 if n>0:return sum/n
 var look=game.s.orders.inspect
 return Vector2(look.pos[0],look.pos[1]) if look!=null else null

# F looks at the selection. Shift, or a second tap, stays with it until the camera is moved by hand.
func focus_key(shift:bool)->void:
 var was:bool=ui.trailing
 var again:=twice("focus")
 var p=middle()
 if p==null:return
 tracking([p.x,p.y])
 ui.trailing=not was if shift else again

func home_key()->void:
 var w=game.world
 var p:=Vector2(game.s.home[0],game.s.home[1])
 var news:Array=w.signs.alerts
 if not news.is_empty() and game.s.step-news.back()[1]<=400:p=news.back()[0]
 tracking([p.x,p.y])

func bookmark(n:int,keep:bool)->void:
 var w=game.world
 if keep:
  bookmarks[n]=[w.focus,w.zoom,w.bearing,w.tilt]
  ui.say(tr("镜头位置 {0} 已记录").format([int(n)]))
 elif bookmarks.has(n):
  var b:Array=bookmarks[n]
  end_follow()
  w.stand(b[0],b[1],b[2],b[3])
  aim()
 else:ui.say(tr("镜头位置 {0} 为空").format([int(n)]))

# The selected buildings of the same kind as the one whose card is open.
func alike()->Array:
 var c:=chosen()
 var list:=[]
 var kind:=-1
 for b in game.s.sites:
  if b.id==c[1]:kind=int(b.k)
 for b in game.s.sites:
  if int(b.k)==kind and c.find(int(b.id),3)>=0:list.append(b)
 return list

func trains(b:Dictionary)->bool:
 return b.progress>=1. and not game.world.rules.buildings[b.k].train.is_empty()

func strategic(id:String)->bool:
 if id=="deputy":
  var show:bool=not ui.deputy_open
  cancel()
  ui.deputy_open=show
  return true
 if id.begins_with("pref_") or id.begins_with("hand_") or id.begins_with("plan_"):
  aide_action(id)
  return true
 if id=="duty3":
  game.order({"op":"hero_pilot","on":not game.s.aide.pilot})
  return true
 if id.begins_with("duty"):
  var i:=int(id.right(1))
  game.order({"op":"delegate","module":ui.DUTIES[i],"enabled":not game.s.deputy[i]})
  return true
 if id=="north":
  game.world.turning=false
  game.world.bearing=0.
  game.world.tilt=0.
  aim()
  return true
 if id.begins_with("squad"):
  squad(int(id.right(1)),Input.is_key_pressed(KEY_CTRL),Input.is_key_pressed(KEY_SHIFT))
  return true
 if id in ["move","assault","patrol"]:
  cancel()
  if men()>0:ui.intent=id
  return true
 if id in ["idle","idle_all"]:
  cancel()
  game.order({"op":"idle","all":id=="idle_all"})
  return true
 if id=="inspect_center":
  if game.s.orders.inspect!=null:tracking(game.s.orders.inspect.pos)
  return true
 return false

# The worker checks all queues before permitting demolition.
func undo_key()->void:
 if chosen()[1]!=0:
  cancel()
  game.order({"op":"undo"})

func deputy_key(all:bool)->void:
 if not ui.deputy_live():return
 var a:Dictionary=game.s.aide
 var n:int=a.units.size()+a.sites.size()
 if all:ui.set_deputy(4)
 elif n:aide_action("hand_give" if a.manual==n else "hand_take")
 else:strategic("deputy")

func aide_action(id:String)->void:
 var a:Dictionary=game.s.aide
 var policy:Dictionary=game.catalog.deputy
 match id:
  "hand_all":game.order({"op":"control","all":true,"ai":true})
  "hand_take","hand_give":
   game.order({"op":"control","units":a.units.map(func(x):return int(x)),
    "sites":a.sites.map(func(x):return int(x)),"ai":id=="hand_give"})
  "hand_choose":game.order({"op":"hero_pilot","choose":not a.choose})
  "hand_heal":game.order({"op":"priest_heal","units":a.medics.map(func(x):return int(x)),"on":not a.healing})
  "plan_edit":
   cancel()
   game.order({"op":"clear"})
   ui.drafting=true
   ui.tab=0
  "plan_end":cancel()
  "plan_suggest","plan_adopt":
   var op:="recommend" if id=="plan_suggest" else "accept"
   game.order({"op":"blueprint","draft":{"action":op}},aim)
  _:
   var parts:=id.split("_")
   var i:=int(parts[2])
   var command:={"op":"deputy"}
   match parts[1]:
    "style":command.style=policy.styles[i].id
    "keep":command.keep=i
    "reserve":command.reserve=int(policy.privateGold[i])
    "delay":
     var v=policy.delays[i]
     command.delay=v if v is String else int(v)
    _:return
   game.order(command)
