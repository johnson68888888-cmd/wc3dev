# The shared laboratory: draws its panels and routes mouse and keys to the exhibit or the fight on the field.
extends "res://lab/panels.gd"

func _process(dt:float)->void:
 # Portraits that the battle panels never asked for.
 while pictures.publish():queue_redraw()
 if skills and skills.visible and not busy:skills.player.update(skills,self)
 if stand and game.world.current and not busy:
  if seen().has("colony"):train()
  stand.animate(maxf(0.,game.world.current.step-game.world.rewind)*.05)
 if game.world and game.mode=="battle" and not busy:
  warmer.step()
  var n:=lab_state()
  if n.has("reach"):edge=n.reach
  # It paces up and down. The camera walks beside it.
  if play=="walk" and following and not dueling() and n.has("p"):
   game.world.focus=game.world.focus.lerp(spot(n)+clearing(),1.-exp(-dt*7.))
   game.world.camera_update()
  if dueling() and following and n.get("mark")!=null:
   var goal:=(spot(n)+spot(n.mark))*.5-Vector2(sin(game.world.bearing),cos(game.world.bearing))*stature()*.45+clearing()
   game.world.focus=game.world.focus.lerp(goal,1.-exp(-dt*2.5))
   game.world.camera_update()
  if brawl() and not steered:
   game.world.focus=game.world.focus.lerp(midst()+clearing(),1.-exp(-dt*1.5))
   game.world.camera_update()
 clock_frame(dt)
 freshen()

# The first picture is the city. What the other pages need is fetched while it is looked at (warm.gd).
var priming:=true
func prime()->void:
 priming=true
 choose(0)
 await get_tree().process_frame
 while busy or game.mode!="battle":await get_tree().process_frame
 for j in 2:await RenderingServer.frame_post_draw
 priming=false
 queue_redraw()

func _exit_tree()->void:
 warmer.finish()
 pictures.finish()

func scroll_to()->void:
 scroll=maxf(0.,item-6.)

func _draw()->void:
 begin()
 buttons.clear()
 tip=[]
 if priming or game.mode=="loading" and (not game.world or not game.world.current):
  draw_rect(get_viewport_rect(),Color("#0b0909"))
  tx("测试地图",wide*.5,tall*.47,30,TITLE,title,true)
  tx("正在准备模型与特效",wide*.5,tall*.47+38.,14,DIM,body,true)
  return
 if skills and skills.visible and not skills.warmed:
  draw_rect(get_viewport_rect(),Color("#0b0909"))
  tx("技能仓库",wide*.5,tall*.49,28,TITLE,title,true)
  tx("准备光影与粒子",wide*.5,tall*.49+39.,14,DIM,body,true)
  return
 if curtain:draw_rect(get_viewport_rect(),Color("#0b0909"))
 if bare:return
 var effect:=seen().has("effect")
 catalogue()
 var x:=LEFT+18.
 var room:=wide-x-8.
 if not effect and seen().has("unit"):
  var box:=Rect2(wide-RIGHT-8.,8.,RIGHT,452. if dueling() else 176.)
  note("block",box)
  readout(box)
 if brawl():
  var side:=Rect2(wide-RIGHT-8.,8.,RIGHT,minf(tall-190.,150.+16.*(seen().ours.size()+seen().theirs.size())+160.))
  note("block",side)
  tide(side)
 console(x,room)
 if choosing and dueling():chooser()
 if busy:tx("载入中…",wide*.5+LEFT*.5,24.,15,DIM,body,true)
 if tip.size()>1 and tip[1].size():words(tip[1])

# Where the last note was drawn.
var told:=Rect2()
func words(list:Array)->void:
 var lines:=list.filter(func(s):return s!="")
 if lines.is_empty():return
 var w:=0.
 for s in lines:w=maxf(w,width_of(s,13))
 w=minf(w,wide-LEFT-60.)
 var high:=lines.size()*20.+14.
 # Beside the panel it belongs to, never over its buttons.
 var of:Rect2=tip[0]
 var box:=Rect2(clampf(of.get_center().x-w*.5-12.,LEFT+16.,wide-w-32.),0.,w+24.,high)
 if of.position.y>dock.position.y-1. and of.position.x>LEFT:box.position.y=dock.position.y-high-6.
 elif of.position.x<LEFT:box.position=Vector2(LEFT+16.,clampf(of.position.y,8.,tall-high-8.))
 else:box.position.y=of.end.y+6. if of.end.y+high+14.<tall else of.position.y-high-6.
 told=box
 frame(box)
 for i in lines.size():tx(fit(lines[i],w,13),box.position.x+12.,box.position.y+17.+i*20.,13,TITLE if i==0 else INK)

func swap()->void:
 var mine:int=index_of[seen().unit]
 var theirs:=rival()
 for p in book.size():
  for g in book[p].groups.size():
   for i in book[p].groups[g].items.size():
    if index_of.get(book[p].groups[g].items[i].get("unit",""),-1)!=theirs:continue
    foe=mine
    choose(p,g,i)
    return

# How many fight, and from how far.
func amount(id:String)->void:
 if id.begins_with("count"):
  friends=COUNTS[int(id.trim_prefix("count"))][0]
  foes=COUNTS[int(id.trim_prefix("count"))][1]
 elif id.begins_with("mass"):masses=MASSES[int(id.trim_prefix("mass"))][0]
 else:gap=GAPS[int(id.trim_prefix("gap"))][0]
 stage(true)

# To the place where the watcher saw something odd.
func visit(place:int)->void:
 if place>=places.size():return
 steered=true
 game.world.focus=places[place]+clearing()*.4
 game.world.zoom=18.
 game.world.camera_update()

func act(id:String)->void:
 queue_redraw()
 if id.begins_with("page"):choose(int(id.trim_prefix("page")))
 elif id.begins_with("shelf"):choose(leaf,int(id.trim_prefix("shelf")))
 elif id.begins_with("item"):choose(leaf,shelf,int(id.trim_prefix("item")))
 elif id.begins_with("mode:"):
  arena=id=="mode:duel"
  choosing=false
  stage(true)
 elif id.begins_with("count") or id.begins_with("mass") or id.begins_with("gap"):amount(id)
 elif id.begins_with("odd"):
  visit(int(id.trim_prefix("odd")))
 elif id.begins_with("other"):other=int(id.trim_prefix("other"))
 elif id.begins_with("rival"):
  foe=int(id.trim_prefix("rival"))
  choosing=false
  stage(true)
 elif id.begins_with("stand:"):
  stance=id.trim_prefix("stand:")
  stage(true)
 elif id.begins_with("body:"):
  dummy=id.trim_prefix("body:")
  stage(true)
 elif id.begins_with("do:"):
  play=id.trim_prefix("do:")
  worn=false
  stage()
 elif id.begins_with("chore:"):
  play=id.trim_prefix("chore:")
  if play=="idle":worn=false
  toil()
  look()
 elif id.begins_with("move"):
  slot=int(seen().moves[int(id.trim_prefix("move"))].slot)
  play="attack" if slot<0 else "cast"
  slot=maxi(slot,0)
  stage()
 elif id.begins_with("level"):
  level=int(id.trim_prefix("level"))
  stage(true)
 if skills and skills.visible and skills.player.action(self,id):return
 match id:
  "pause":game.set_pause(not game.paused)
  "slow":game.set_speed(1 if game.speed==0 else 0)
  "replay":stage()
  "looped":
   looped=not looped
   stage()
  "marks":marks=not marks
  "foes":
   choosing=not choosing
   other=leaf
  "swap":swap()
  "fast":
   fast=not fast
   game.set_speed(3 if fast else 1)
  "sturdy":
   sturdy=not sturdy
   stage()
  "skills_on":
   skills_on=not skills_on
   stage()
  "shaking":
   shaking=not shaking
   game.world.calm=not shaking
  "look":look()
  "bare":toggle_panels()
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

func toggle_panels()->void:
 bare=not bare
 if skills and skills.visible:skills.draw_at(skills.last_time)
 queue_redraw()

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
 if priming:return
 var w=game.world
 var casting:bool=skills!=null and skills.visible
 if e is InputEventMouseMotion:
  if target(e.position)!=target(pointer):queue_redraw()
  pointer=e.position*1.
  if casting and skills.player.dragging and e.button_mask&MOUSE_BUTTON_MASK_LEFT:
   skills.player.drag(self,e.position.x)
   return
  if grab.x>=0.:
   if skills and skills.adjust(e.relative,e.button_mask):return
   if e.button_mask&MOUSE_BUTTON_MASK_LEFT:
    steered=true
    w.bearing=wrapf(w.bearing-e.relative.x*.006,-PI,PI)
    w.tilt=clampf(w.tilt+e.relative.y*.004,-.62,.5)
   elif e.button_mask&MOUSE_BUTTON_MASK_RIGHT:
    following=false
    steered=true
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
   if e.position.x<LEFT+8. and not bare:
    scroll=clampf(scroll+(-1. if e.button_index==MOUSE_BUTTON_WHEEL_UP else 1.),0.,most)
    queue_redraw()
    return
   var factor:=.9 if e.button_index==MOUSE_BUTTON_WHEEL_UP else 1.11
   if skills and skills.adjust(Vector2.ZERO,0,factor):return
   steered=true
   w.zoom=clampf(w.zoom*factor,3.,150.)
   w.camera_update()
 elif e is InputEventKey and e.pressed and not e.echo:
  keyboard(e.keycode,casting)

func keyboard(key:Key,casting:bool)->void:
 if casting:
  if skills.flight.visible and key>=KEY_1 and key<=KEY_6:
   act("chapter%d"%(key-KEY_1+1))
   return
  if key>=KEY_1 and key<=KEY_9 and skills.key in skills.Book.AURAS:
   if key-KEY_1<skills.Book.AURAS.size():choose(leaf,shelf,key-KEY_1)
   return
  match key:
   KEY_PERIOD:act("next")
   KEY_COMMA:act("prev")
   KEY_A:act("auto")
   KEY_M:act("mute")
   KEY_F:act("quiet")
   KEY_G:act("stay")
 elif key>=KEY_1 and key<=KEY_9 and key-KEY_1<hotkeys.size():act(hotkeys[key-KEY_1])
 match key:
  KEY_UP,KEY_LEFT:step_item(-1)
  KEY_DOWN,KEY_RIGHT:step_item(1)
  KEY_V:act("marks")
  KEY_D:
   if seen().has("unit"):act("mode:show" if arena else "mode:duel")
  KEY_SPACE:act("pause")
  KEY_R:act("replay")
  KEY_H:act("bare")
  KEY_L:act("looped")
  KEY_C:act("studio")
  KEY_F11:
   var full:=get_window().mode==Window.MODE_FULLSCREEN
   get_window().mode=Window.MODE_WINDOWED if full else Window.MODE_FULLSCREEN
  KEY_ESCAPE:
   if choosing:act("foes")
   else:game.close()
