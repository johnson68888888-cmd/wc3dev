# The model laboratory: every leaf, model and move of the web lab in the same order. An exhibit is a real battle with one
# fighter or building in it, so its motion, blows and effects are the ones of a match. What is still to be brought over
# stays in the list, marked, and the counts at the top come from that list.
extends "res://ui/parts.gd"
const Scenery=preload("res://frontier/scenery.gd")
const House=preload("res://colony/house.gd")
# Where the towers of the camp aim, one shot after another, as a share of their reach and an angle.
const TARGETS=[[.55,.5],[.62,-.45],[.5,.1]]
const LEFT=176.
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
var grab:=Vector2(-1,-1)
var moved:=false

func setup(host)->void:
 game=host
 root=host.folder
 catalog=host.catalog
 prepare_kit()
 book=JSON.parse_string(FileAccess.get_file_as_string("res://lab/catalog.json"))

func seen()->Dictionary:
 return book[leaf].groups[shelf].items[item]

func unit()->Dictionary:
 var d:=seen()
 return catalog.units.filter(func(u):return u.uid==d.unit)[0] if d.has("unit") else {}

func site_plan()->Dictionary:
 return catalog.buildings.filter(func(b):return b.uid==seen().site)[0] if seen().has("site") else {}

# What the core is asked to stage.
func request()->Dictionary:
 var d:=seen()
 var out:={"mode":"lab","play":play if d.has("unit") or play=="build" else "idle","slot":slot,"level":level,"live":live,"night":night,"life":.22 if worn else 1.}
 for k in catalog.units.size() if d.has("unit") else 0:
  if catalog.units[k].uid==d.unit:out.unit=k
 for k in catalog.buildings.size() if d.has("site") else 0:
  if catalog.buildings[k].uid==d.site:out.site=k
 return out

func choose(p:int,g:=0,i:=0)->void:
 leaf=p
 shelf=clampi(g,0,book[p].groups.size()-1)
 item=clampi(i,0,book[p].groups[shelf].items.size()-1)
 play="idle"
 slot=0
 level=int(seen().get("level",0))
 worn=false
 stage(true)

# Quick clicks do not pile up: only the last wish is staged.
func stage(frame_it:=false)->void:
 queue_redraw()
 if busy:
  again=true
  return
 busy=true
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
 monument()
 if frame_it or play in ["attack","cast"] or seen().has("site"):look()
 queue_redraw()

func monument()->void:
 if stand:
  stand.queue_free()
  stand=null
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
 if id=="D02":return [["idle","关门"],["work","开门"]]
 if id in ["D03","D04","D05"]:return [["idle","待命"],["work","攻击"]]
 return [["idle","待机"],["work","生产"]] if id.length()==3 and id[1].is_valid_int() and id[0]!="D" else []

func toil()->void:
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
 if d.has("unit"):return unit().height*float(unit().scale[0])
 if d.has("site"):return site_plan().height
 return maxf(bounds().size.y,bounds().size.x*.62) if stand else 4.5

func bounds()->AABB:
 var box:=AABB()
 var from:Node3D=stand if seen().has("colony") else stand.figures[0]
 for m:MeshInstance3D in from.find_children("*","MeshInstance3D",true,false):
  if m.mesh and m.visible:box=box.merge(Transform3D(Basis(),-from.global_position)*m.global_transform*m.get_aabb())
 return box

# Blows are seen from the side, with the fighter and its targets in the picture.
func look()->void:
 var h:=stature()
 # The towers of the court work by themselves.
 var spire:bool=seen().has("site") and site_plan().model.begins_with("spire-")
 var duel:bool=play in ["attack","cast"] or spire
 var gap:=reach() if duel else 0.
 if seen().has("colony") and stand.row.has("shot") and play=="work":gap=stand.row.shot.range*.55
 var far:=clampf(maxf(h*(2.9 if duel else 2.3),gap*1.7)+(2. if seen().has("unit") or stand and seen().has("colony") and not stand.good.is_empty() else 4.5),2.6,95.)
 var ahead:=gap*.45-h*.12
 # A dome is seen from outside.
 if spire and site_plan().uid=="core:arcane-barrier":far=48.
 # The greatest fill far more ground than they stand on.
 if duel and h>7.:
  far=maxf(far,minf(h*4.2,60.))
  ahead=maxf(ahead,8.)
 var w=game.world
 var up:=-Vector2(sin(1.05),cos(1.05))*h*.45 if duel else Vector2.ZERO
 # What hangs in the air is looked at where it hangs.
 if stand and seen().has("colony") and stand.good.has("hover"):up=-Vector2(sin(.5),cos(.5))*(h*.5+.7)
 w.stand(Vector2(0.,ahead)+up,far,1.05 if duel else .5,-.2)
 w.zoom=far
 w.camera_update()

# How far away the targets stand.
func reach()->float:
 var most:=0.
 for k in game.sim.active_batches():
  var rows:PackedFloat32Array=game.sim.batch(k)
  for i in range(0,rows.size(),16):most=maxf(most,Vector2(rows[i+3],rows[i+11]).length())
 return minf(most,40.)

func _process(_dt:float)->void:
 if stand and game.world.current:
  if seen().has("colony"):train()
  stand.animate(maxf(0.,game.world.current.step-game.world.rewind)*.05)
 if not bare:queue_redraw()

# Chips from left to right, on as many rows as they need. Returns the lower edge.
func row(list:Array,x:float,y:float,most:float)->float:
 var cx:=x
 for c in list:
  var w:=width_of(c[1],12)+20.
  if cx+w>x+most and cx>x:
   cx=x
   y+=25.
  var gone:bool=c.size()>3 and c[3]
  var box:=Rect2(cx,y,w,22.)
  note(c[0],box,c[4] if c.size()>4 else [])
  plate(box,box.has_point(pointer),c[2])
  tx(c[1],box.get_center().x,box.get_center().y,12,MISSING if gone else (LIGHT if c[2] else INK),body,true)
  cx+=w+4.
 return y+25.

func tally(items:Array)->Array:
 var out:=[0,items.size(),0,0]
 for i in items:
  if not i.has("missing"):out[0]+=1
  for m in i.get("moves",[]):
   out[3]+=1
   if not m.has("missing"):out[2]+=1
 return out

func _draw()->void:
 begin()
 buttons.clear()
 tip=[]
 if bare:return
 frame(Rect2(8,8,LEFT,tall_page()))
 var y:=30.
 tx("模型测试地图",20,y,17,TITLE,title)
 y+=26.
 var last:=""
 for i in book.size():
  var p:Dictionary=book[i]
  if p.side!=last:
   last=p.side
   tx(last,20,y+4,11,DIM)
   y+=17.
  var n:=[]
  for g in p.groups:n.append_array(g.items)
  var t:=tally(n)
  var box:=Rect2(16,y-5,LEFT-16,25)
  note("page%d"%i,box,["%s：模型 %d/%d，招式 %d/%d"%[p.name,t[0],t[1],t[2],t[3]]])
  plate(box,box.has_point(pointer),i==leaf)
  tx(p.name,25,y+7.5,12,LIGHT if i==leaf else INK)
  rtx("%d/%d"%[t[0]+t[2],t[1]+t[3]],LEFT-7,y+7.5,11,UP if t[0]+t[2]==t[1]+t[3] else MISSING,numbers)
  y+=28.
 y+=8.
 for words in ["数字：已移植 / 全部","橙色：还没有移植","拖动旋转，右键平移，滚轮缩放","←→ 换展品　空格 暂停","R 重播　H 隐藏界面"]:
  tx(words,20,y,11,MISSING if words.begins_with("橙") else DIM)
  y+=17.
 var x:=LEFT+22.
 var room:=wide-x-14.
 var groups:Array=book[leaf].groups
 var below:=row(range(groups.size()).map(func(i):return ["shelf%d"%i,groups[i].name,i==shelf]),x,10.,room)
 var items:Array=groups[shelf].items
 row(range(items.size()).map(func(i):return ["item%d"%i,items[i].name,i==item,items[i].has("missing")]),x,below+3.,room)
 console(x,room)

func tall_page()->float:
 var h:=30.+26.+book.size()*28.+8.+5*17.
 var sides:={}
 for p in book:sides[p.side]=1
 return h+sides.size()*17.

func console(x:float,room:float)->void:
 var d:=seen()
 var foot:=get_viewport_rect().size.y-34.
 var tools:=[["pause","继续" if game.paused else "暂停",game.paused],["slow","半速",game.speed==0],["replay","重播",false],["night","夜晚",night],
  ["live","靶子会还手",live],["look","镜头归位",false],["bare","隐藏界面 H",false]]
 row(tools,x,foot,room)
 if d.has("missing"):
  tx(d.name+"：模型还没有移植到 Godot",x+2,foot-18.,14,MISSING)
  if d.has("moves"):row(d.moves.map(func(m):return ["none",m.name,false,true,[m.name,m.get("note","")]]),x,foot-60.,room)
  return
 var acts:=[]
 if d.has("unit"):
  for a in DOING:acts.append(["do:"+a[0],a[1],play==a[0]])
 elif d.has("site"):
  acts.append(["do:idle","完好",play=="idle" and not worn])
  acts.append(["do:build","施工",play=="build"])
  acts.append(["worn","残血",worn])
  var k:int=request().site
  for i in catalog.designs[k].size()+1 if not catalog.designs[k].is_empty() else 0:acts.append(["level%d"%i,"%d 级"%(i+1),level==i])
 for a in chores():acts.append(["chore:"+a[0],a[1],play==a[0]])
 var line_y:=foot-32.
 if d.has("moves"):
  for i in d.moves.size():
   var m:Dictionary=d.moves[i]
   var idle:bool=is_passive(m)
   acts.append(["move%d"%i if not m.has("missing") and not idle else "none",m.name+("（被动）" if idle else ""),shows(m),m.has("missing"),[m.name,m.get("note","")+("（还没有移植）" if m.has("missing") else "")]])
 row(acts,x,line_y-(25. if chips_wide(acts)>room else 0.),room)
 for m in d.get("moves",[]):
  if shows(m) and m.has("note"):tx(fit(m.note,room-8.,13),x+2,line_y-(41. if chips_wide(acts)>room else 16.),13,DIM)

func chips_wide(list:Array)->float:
 var w:=0.
 for c in list:w+=width_of(c[1],12)+24.
 return w

func shows(m:Dictionary)->bool:
 if m.has("missing"):return false
 return play=="attack" if m.slot<0 else play=="cast" and m.slot==slot

func is_passive(m:Dictionary)->bool:
 if m.has("missing") or not unit().has("role"):return false
 var h:int=Ids.hero_index(request().unit)
 return h>=0 and catalog.champion.spells[h*5+int(m.slot)].passive

func act(id:String)->void:
 if id.begins_with("page"):choose(int(id.trim_prefix("page")))
 elif id.begins_with("shelf"):choose(leaf,int(id.trim_prefix("shelf")))
 elif id.begins_with("item"):choose(leaf,shelf,int(id.trim_prefix("item")))
 elif id.begins_with("do:"):
  play=id.trim_prefix("do:")
  worn=false
  stage()
 elif id.begins_with("chore:"):
  play=id.trim_prefix("chore:")
  toil()
  look()
 elif id.begins_with("move"):
  slot=int(seen().moves[int(id.trim_prefix("move"))].slot)
  play="attack" if slot<0 else "cast"
  slot=maxi(slot,0)
  stage()
 elif id.begins_with("level"):
  level=int(id.trim_prefix("level"))
  stage()
 match id:
  "pause":game.set_pause(not game.paused)
  "slow":game.set_speed(1 if game.speed==0 else 0)
  "replay":stage()
  "look":look()
  "bare":
   bare=not bare
   queue_redraw()
  "night":
   night=not night
   stage()
  "live":
   live=not live
   stage()
  "worn":
   worn=not worn
   play="idle"
   stage()

func step_item(by:int)->void:
 var i:=item+by
 if i<0:
  if shelf>0:choose(leaf,shelf-1,999)
 elif i>=book[leaf].groups[shelf].items.size():
  if shelf+1<book[leaf].groups.size():choose(leaf,shelf+1)
 else:choose(leaf,shelf,i)

func handle(e:InputEvent)->void:
 var w=game.world
 var scale_by:=get_viewport_rect().size.y/float(get_window().size.y)
 if e is InputEventMouseMotion:
  pointer=e.position*1.
  if grab.x>=0.:
   if e.button_mask&MOUSE_BUTTON_MASK_LEFT:
    w.bearing=wrapf(w.bearing-e.relative.x*.006,-PI,PI)
    w.tilt=clampf(w.tilt+e.relative.y*.004,-.62,.5)
   elif e.button_mask&MOUSE_BUTTON_MASK_RIGHT:
    w.focus-=Vector2(e.relative.x,e.relative.y*1.4).rotated(-w.bearing)*w.zoom*.0011
   w.camera_update()
 elif e is InputEventMouseButton:
  pointer=e.position
  if e.button_index in [MOUSE_BUTTON_LEFT,MOUSE_BUTTON_RIGHT]:
   if not e.pressed:grab=Vector2(-1,-1)
   else:
    var id:=hit(e.position)
    if id=="":grab=e.position
    elif e.button_index==MOUSE_BUTTON_LEFT:act(id)
  elif e.pressed and e.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN]:
   w.zoom=clampf(w.zoom*(.9 if e.button_index==MOUSE_BUTTON_WHEEL_UP else 1.11),3.,150.)
   w.camera_update()
 elif e is InputEventKey and e.pressed and not e.echo:
  match e.keycode:
   KEY_LEFT:step_item(-1)
   KEY_RIGHT:step_item(1)
   KEY_SPACE:act("pause")
   KEY_R:stage()
   KEY_H:act("bare")
   KEY_F11:game.get_window().mode=Window.MODE_WINDOWED if game.get_window().mode==Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN
   KEY_ESCAPE:game.close()
