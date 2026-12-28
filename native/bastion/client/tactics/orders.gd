# Pass four inward-facing planes for a drag selection. Camera rotation and height stay outside gameplay.
extends "res://tactics/hover.gd"
# A box smaller than this either way is a click whose hand slipped.
const SLIP=13.3
const TWICE=400
var clicked:=0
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
 ui.double_pick=now-clicked<350 and p.distance_to(clicked_at)<5.
 clicked=now
 clicked_at=p
 ui.drag=true
 ui.origin=p

func select_at(p:Vector2,add:bool)->void:
 var box:=Rect2(ui.origin,p-ui.origin).abs()
 if box.size.x>=SLIP or box.size.y>=SLIP:
  game.order({"op":"drag","window":cone(box.grow_individual(.5,.5,.5,.5)),"add":add})
  return
 p=ui.origin
 var cmd:={"op":"pick","add":add}
 var id:=absi(actor_at(p))
 if id==0:id=int(site_at(p).get("id",0))
 if id!=0:
  cmd.id=id
  if ui.double_pick:cmd.window=cone(Rect2(Vector2.ZERO,ui.span))
  game.order(cmd)
 elif not add:clear_selection()

func clear_selection()->void:
 var c:=chosen()
 if c[0]>0 or c[1]!=0 or c[2]!=0:game.order({"op":"clear"})

func tracking(p:Array)->void:
 ui.trailing=false
 ui.follow=-1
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
  ui.say("镜头位置 %d 已记录"%n)
 elif bookmarks.has(n):
  var b:Array=bookmarks[n]
  ui.trailing=false
  ui.follow=-1
  w.stand(b[0],b[1],b[2],b[3])
  aim()
 else:ui.say("镜头位置 %d 为空"%n)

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

# One order for each. A refusal is only heard when all of them refuse.
func each(list:Array,cmd:Dictionary)->void:
 var tally:={"left":list.size(),"ok":false}
 for b in list:
  var one:=cmd.duplicate()
  one.site=int(b.id)
  game.order_each(one,tally)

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
 var c:=chosen()
 if c.size()>4 and (id in ["repair","upgrade","remove"] or id.begins_with("train")):
  cancel()
  var cmd:={"op":id}
  if id.begins_with("train"):cmd={"op":"train","k":int(id.substr(5))}
  var list:=alike()
  if id in ["repair","remove"]:list=game.s.sites.filter(func(b):return c.find(int(b.id),3)>=0)
  each(list,cmd)
  return true
 return false

# Backspace takes back the last fighter in each queue before it pulls anything down.
func undo_key()->void:
 var c:=chosen()
 var list:Array=game.s.sites.filter(func(b):return c.find(int(b.id),3)>=0 and not b.queue.is_empty())
 if list.is_empty():
  if c[1]!=0:action("remove")
 else:each(list,{"op":"cancel"})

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

# The marker shows at once. The simulation may still be busy with the last step.
func go_to(p:Vector2,queued:=false,kind:="move")->void:
 var c:=chosen()
 if c[0]==0:
  var list:=alike().filter(trains)
  if list.is_empty():return
  each(list,{"op":"rally","p":[p.x,p.y]})
 elif not game.order({"op":"move","p":[p.x,p.y],"kind":kind,"queued":queued}):return
 game.world.signs.order(p,kind=="assault")
 resume()

func strike(id:int,p:Vector2,queued:bool)->void:
 if not game.order({"op":"attack","id":id,"queued":queued}):return
 game.world.signs.order(p,true)
 resume()

# A direct order starts a paused battle again.
func resume()->void:
 if not game.paused or game.qa and not game.live_qa:return
 game.set_speed(1)
 game.set_pause(false)

func issue_at(p:Vector2,queued:bool)->void:
 var w=game.world
 var kind:String=ui.intent
 if not queued:ui.intent=""
 var target:Vector2=w.ground(p)
 var many:=men()
 var foe:=-actor_at(p,true) if kind in ["","assault"] else 0
 if foe>0 and many>0:
  var at:Vector2=game.sim.whereabouts(foe)
  strike(foe,at if at.is_finite() else target,queued)
  return
 if kind=="" and foe==0:
  var drop:=drop_at(p)
  if drop>=0 and ui.picked_hero():
   gear_event("loot%d"%drop)
   resume()
   return
 var b:={}
 if kind in ["","assault"]:
  var friend:=actor_at(p) if kind=="" and many==0 else 0
  if friend>0:
   var at:Vector2=game.sim.whereabouts(friend)
   if at.is_finite():target=at
  else:b=site_at(p)
 if not b.is_empty() and many>0:
  if b.hostile:
   strike(int(b.id),Vector2(b.x,b.z),queued)
   return
  if kind=="" and b.own and b.seats>0:target=Vector2(b.x,b.z)
 var i:int=w.field.monuments.pick(p) if w.field.monuments else -1
 if i>=0 and many>0 and b.is_empty():
  var d:Dictionary=w.field.monuments.rows[i]
  target=Vector2(d.x,d.z)
 go_to(target,queued,"move" if kind.is_empty() else kind)

# Everybody on the player's side sees where to look.
func call_out(p:Vector2)->void:
 var now:=Time.get_ticks_msec()
 if now-called<3000:return
 called=now
 game.world.signs.alerts.append([p,game.s.step])
 game.world.signs.order(p,false)
 if game.s.company.multiple:game.order({"op":"signal","p":[p.x,p.y],"help":false},ui.say.bind("你发出了信号"))
 else:ui.say("你发出了信号")
