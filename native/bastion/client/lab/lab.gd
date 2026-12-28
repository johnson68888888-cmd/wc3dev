# Draw the shared laboratory and route its controls to the selected exhibit.
extends "res://lab/exhibits.gd"

func _process(_dt:float)->void:
 if skills and skills.visible and not busy:skills.player.update(skills,self)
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
 if skills and skills.visible and not skills.warmed:
  draw_rect(get_viewport_rect(),Color("#0b0909"))
  tx("技能仓库",wide*.5,tall*.49,28,TITLE,title,true)
  tx("准备光影与粒子",wide*.5,tall*.49+39.,14,DIM,body,true)
  return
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
 var hints:=["数字：已移植 / 全部","橙色：还没有移植","拖动旋转，右键平移，滚轮缩放","←→ 换展品　空格 暂停","R 重播　H 隐藏界面"]
 if seen().has("effect"):
  hints[0]="拖动进度条定位，竖线标记触发"
  hints[1]="逗号 / 句号　前一帧 / 后一帧"
 for words in hints:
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
 if d.has("effect") and skills and skills.visible:
  skills.player.controls(self,x,foot,room,tools)
  return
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
 if skills and skills.visible and skills.player.action(self,id):
  queue_redraw()
  return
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
 if seen().has("effect"):
  choose(leaf,shelf,posmod(i,book[leaf].groups[shelf].items.size()))
  return
 if i<0:
  if shelf>0:choose(leaf,shelf-1,999)
 elif i>=book[leaf].groups[shelf].items.size():
  if shelf+1<book[leaf].groups.size():choose(leaf,shelf+1)
 else:choose(leaf,shelf,i)

func handle(e:InputEvent)->void:
 var w=game.world
 var casting:bool=skills!=null and skills.visible
 if e is InputEventMouseMotion:
  pointer=e.position*1.
  if casting and skills.player.dragging and e.button_mask&MOUSE_BUTTON_MASK_LEFT:
   skills.player.drag(self,e.position.x)
   return
  if grab.x>=0.:
   if skills and skills.adjust(e.relative,e.button_mask):return
   if e.button_mask&MOUSE_BUTTON_MASK_LEFT:
    w.bearing=wrapf(w.bearing-e.relative.x*.006,-PI,PI)
    w.tilt=clampf(w.tilt+e.relative.y*.004,-.62,.5)
   elif e.button_mask&MOUSE_BUTTON_MASK_RIGHT:
    w.focus-=Vector2(e.relative.x,e.relative.y*1.4).rotated(-w.bearing)*w.zoom*.0011
   w.camera_update()
 elif e is InputEventMouseButton:
  pointer=e.position
  if e.button_index in [MOUSE_BUTTON_LEFT,MOUSE_BUTTON_RIGHT]:
   if not e.pressed:
    grab=Vector2(-1,-1)
    if casting:skills.player.dragging=false
   else:
    var id:=hit(e.position)
    if id=="time" and casting:skills.player.drag(self,e.position.x)
    elif id=="":grab=e.position
    elif e.button_index==MOUSE_BUTTON_LEFT:act(id)
  elif e.pressed and e.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN]:
   var factor:=.9 if e.button_index==MOUSE_BUTTON_WHEEL_UP else 1.11
   if skills and skills.adjust(Vector2.ZERO,0,factor):return
   w.zoom=clampf(w.zoom*factor,3.,150.)
   w.camera_update()
 elif e is InputEventKey and e.pressed and not e.echo:
  if casting:
   match e.keycode:
    KEY_PERIOD:act("next")
    KEY_COMMA:act("prev")
    KEY_A:act("auto")
    KEY_M:act("mute")
    KEY_F:act("quiet")
  match e.keycode:
   KEY_LEFT:step_item(-1)
   KEY_RIGHT:step_item(1)
   KEY_SPACE:act("pause")
   KEY_R:act("replay")
   KEY_H:act("bare")
   KEY_C:act("studio")
   KEY_F11:game.get_window().mode=Window.MODE_WINDOWED if game.get_window().mode==Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN
   KEY_ESCAPE:game.close()
