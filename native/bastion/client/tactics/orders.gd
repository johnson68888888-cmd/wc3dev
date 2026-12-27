# Pass four inward-facing planes for a drag selection. Camera rotation and height stay outside gameplay.
extends "res://frontier/actions.gd"
var last_squad:=0
var last_tap:=0

func actor_at(p:Vector2,foes:=false)->int:
 var w=game.world
 return game.sim.hit_actor(w.cam.global_position,w.cam.project_ray_normal(p),w.zoom*.004,foes)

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

func select_at(p:Vector2,add:bool)->void:
 ui.roster_page=0
 var box:=Rect2(ui.origin,p-ui.origin).abs()
 if box.size.length()>6.:
  game.order({"op":"drag","window":cone(box.grow(2.)),"add":add})
  return
 var actor:=actor_at(p)
 if actor!=0:
  var cmd:={"op":"pick","id":absi(actor),"add":add}
  if actor>0 and ui.double_pick:cmd.window=cone(Rect2(0,40,ui.wide,ui.tall-317.))
  game.order(cmd)
  return
 var b:Dictionary=ui.foreign_site(p)
 if not b.is_empty():
  game.order({"op":"pick","id":int(b.id)})
  return
 var point:Vector2=game.world.ground(p)
 game.order({"op":"select","lo":[point.x,point.y],"hi":[point.x,point.y],"add":add})

func tracking(p:Array)->void:
 ui.follow=-1
 game.world.focus=Vector2(p[0],p[1])
 aim()

func squad(n:int,store:bool,add:bool)->void:
 cancel()
 game.order({"op":"squad","number":n,"store":store,"add":add},squad_selected.bind(n,store))

func squad_selected(n:int,store:bool)->void:
 if store:
  var count:int=game.s.orders.groups[n-1]
  ui.say("第 %d 队    %d 名"%[n,count] if count>0 else "已清空第 %d 队"%n)
 else:
  var now:=Time.get_ticks_msec()
  if last_squad==n and now-last_tap<375:tracking(game.s.orders.center)
  last_squad=n
  last_tap=now

func strategic(id:String)->bool:
 if id=="deputy":
  var show:bool=not ui.deputy_open
  cancel()
  ui.deputy_open=show
  return true
 if id.begins_with("duty"):
  var i:=int(id.right(1))
  game.order({"op":"delegate","module":ui.DUTIES[i],"enabled":not game.s.deputy[i]})
  return true
 if id=="north":
  game.world.bearing=0.
  game.world.tilt=0.
  aim()
  return true
 if id.begins_with("squad"):
  squad(int(id.right(1)),false,Input.is_key_pressed(KEY_SHIFT))
  return true
 if id in ["move","assault","patrol"]:
  cancel()
  if game.s.count>0:ui.intent=id
  else:ui.say("请先选中部队")
  return true
 if id in ["idle","idle_all"]:
  cancel()
  game.order({"op":"idle","all":id=="idle_all"},func():tracking(game.s.orders.center))
  return true
 if id=="inspect_center":
  if game.s.orders.inspect!=null:tracking(game.s.orders.inspect.pos)
  return true
 return false

# Digits pick squads first. With the build page open, a free digit places the building in that cell.
const CELL_KEYS=[KEY_1,KEY_2,KEY_3,KEY_4,KEY_5,KEY_6,KEY_7,KEY_8,KEY_9,KEY_0,KEY_BRACKETLEFT,KEY_BRACKETRIGHT,KEY_BACKSLASH,KEY_SEMICOLON,KEY_APOSTROPHE]
func tactics_key(e:InputEventKey,id:String)->bool:
 var code:int=ui.Prefs.code_of(e)
 if e.ctrl_pressed and code==KEY_A:
  action("all")
  return true
 var cell_at:=CELL_KEYS.find(code)
 if cell_at>=0 and cell_at<9 and (e.ctrl_pressed or game.s.orders.groups[cell_at]>0):
  squad(cell_at+1,e.ctrl_pressed,e.shift_pressed)
  return true
 if cell_at>=0 and id=="" and ui.tab==0:
  var place:String=ui.cell_action(cell_at)
  if place.begins_with("build"):action(place)
  return true
 match id:
  "idle":strategic("idle_all" if e.shift_pressed else "idle")
  "move","assault","patrol":strategic(id)
  "focus":
   var spot:Dictionary=game.selected()
   if game.s.count>0:tracking(game.s.orders.center)
   elif not spot.is_empty():tracking([spot.x,spot.z])
  "train0","train1","train2","train3":
   var hire:String=ui.cell_action(int(id.right(1))) if ui.tab==1 else ""
   if hire.begins_with("train"):action(hire)
  "stop","hold","skip","hero","all","home","repair","upgrade","remove":action(id)
  _:return false
 return true

func go_to(p:Vector2,queued:=false,kind:="move")->void:
 game.order({"op":"move","p":[p.x,p.y],"kind":kind,"queued":queued},ping.bind(p,kind=="assault",false))

func ping(p:Vector2,hostile:bool,lock:bool)->void:
 ui.ping=p
 if lock and not game.s.orders.line.is_empty():
  var a:Array=game.s.orders.line[0]
  ui.ping=Vector2(a[1],a[2])
 ui.hostile_ping=hostile
 ui.ping_until=Time.get_ticks_msec()+550

func issue_at(p:Vector2,queued:bool)->void:
 var w=game.world
 var kind:String=ui.intent
 if not queued:ui.intent=""
 if kind in ["","assault"] and game.s.count>0:
  var enemy:=actor_at(p,true)
  if enemy==0:
   var b:Dictionary=ui.foreign_site(p)
   if not b.is_empty() and b.hostile:enemy=-int(b.id)
  if enemy<0:
   game.order({"op":"attack","id":-enemy,"queued":queued},ping.bind(w.ground(p),true,not queued))
   return
 var i:int=w.field.monuments.pick(p) if w.field.monuments else -1
 var target:Vector2=w.ground(p)
 if i>=0 and game.s.count>0:
  var d:Dictionary=w.field.monuments.rows[i]
  target=Vector2(d.x,d.z)
 go_to(target,queued,"move" if kind.is_empty() else kind)
