# UI clicks and keyboard shortcuts use the same actions. Consume a press before interpreting it as map input.
extends "res://gear/touch.gd"
const Ids=preload("res://identity.gd")
var mini_drag:=false
var pan:=false
var orbiting:=false

func cancel()->void:
 ui.intent=""
 ui.placing=-1
 ui.academy=false
 ui.deputy_open=false
 ui.marking=false
 ui.queried=-1
 ui.laying=false
 ui.vertical=false
 ui.casting=-1
 ui.gifts=false
 ui.inventory=false
 ui.swapping=-1
 ui.smith=-1
 ui.pending=""
 ui.carry_from=-1
 ui.drag=false
 mini_drag=false
 pan=false
 orbiting=false
 if game.world:game.world.signs.hold(-1,Vector2.ZERO,Vector2.ZERO,false)
 ui.queue_redraw()

func aim()->void:
 var w=game.world
 w.camera_update()
 if w.stale():w.troops()
 if w.far_halls!=(w.zoom>w.PLAIN):w.buildings(game.s.sites)
 if ui.placing>=0:
  var off:Vector2=ui.dims(w.rules.buildings[ui.placing],ui.vertical)*.5
  ui.snap=(w.ground(ui.pointer)-off).round()+off
  if ui.laying and ui.placing==Ids.site("gate"):
   var v:Vector2=ui.snap-ui.start_wall
   if v.length_squared()>.5:ui.vertical=absf(v.y)>absf(v.x)
   ui.snap=ui.start_wall
  w.signs.hold(ui.placing,ui.start_wall if ui.laying else ui.snap,ui.snap,ui.vertical)
  ui.denied=w.signs.plan.reason
 ui.queue_redraw()

func ability(slot:int)->void:
 var h=game.s.leader
 if h==null or h.id==0:return
 var sp=game.world.rules.champion.spells[(Ids.hero_index(h.k))*5+slot]
 cancel()
 if h.learned[slot]==0:
  game.order({"op":"learn","slot":slot})
 elif sp.point and h.cd[slot]==0 and h.mp>=sp.mana and not h.locked:
  ui.casting=slot
  aim()
 else:game.order({"op":"cast","slot":slot})

func action(id:String)->void:
 if id in ["block",""]:return
 if game.mode=="menu" and ui.map_act(id):
  ui.queue_redraw()
  return
 if id.begins_with("level"):game.level=int(id.right(1))
 elif id=="quit":game.close()
 elif id.begins_with("matchup"):ui.opponent=int(id.right(1))
 elif id in ["choose","siege","back"]:
  ui.opponent=0
  ui.sheet_open=false
  game.choosing=id=="choose"
  game.apocalypse=id=="siege"
 elif id in ["mass","five","invasion"] or id.begins_with("drill"):game.open_game(id)
 elif id=="load" and game.saved:
  if game.mode=="menu" or game.threaded:game.open_game("load")
  elif game.restore_game():
   game.enter()
   ui.say("已读取战役进度")
  else:ui.say("存档无法读取")
 elif id=="full":
  var win:Window=game.get_window()
  win.mode=Window.MODE_WINDOWED if win.mode==Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN
 elif game.mode=="battle":
  if ui.company_action(id) or game.controls.strategic(id) or goods(id):
   ui.queue_redraw()
   return
  match id:
   "talents":
    var active:bool=not ui.gifts
    cancel()
    ui.gifts=active
   "academy":
    var show:bool=not ui.academy
    cancel()
    ui.academy=show
   "prior_roster":ui.roster_page-=1
   "next_roster":ui.roster_page+=1
   "catalog":
    cancel()
    ui.tab=0
    ui.build_page=(ui.build_page+1)%ceili(Ids.plans.size()/float(ui.PAGE))
   "upgrade","unload":game.order({"op":id})
   "abandon":
    game.order({"op":"abandon","key":ui.topic})
    ui.queried=-1
   "save":game.save_game()
   "exit":game.menu()
   "save_exit":
    if game.save_game(true) and not game.threaded:game.menu()
   "retry":game.open_game(game.current_run())
   "panout":game.siege_camera(-1)
   "resume","menu":
    cancel()
    game.dialog=id=="menu"
    game.stamp=Time.get_ticks_usec()
   "pause":
    game.set_pause(not game.paused)
   "audio":
    game.world.muted=not game.world.muted
    if game.world.muted:game.world.silence()
   "home","hero","all","hold","stop","cancel","skip","repair","remove":
    cancel()
    ui.follow=-1
    game.order({"op":id},accepted_action.bind(id))
   _:
    if id.begins_with("pact"):ui.allegiance=id.substr(4)
    elif id.begins_with("boss"):game.siege_camera(int(id.right(1)))
    elif id.begins_with("unload"):game.order({"op":"unload","slot":int(id.right(1))})
    elif id.begins_with("topic"):ui.topic=int(id.substr(5))
    elif id.begins_with("project"):
     cancel()
     ui.academy=true
     ui.topic=int(id.substr(7))
    elif id.begins_with("study"):
     var cmd:={"op":"study","key":ui.topic}
     if id.length()>5:cmd.pick=int(id.right(1))
     game.order(cmd)
     ui.queried=-1
    elif id.begins_with("skill"):ability(int(id.right(1)))
    elif id.begins_with("learn"):game.order({"op":"learn","slot":int(id.right(1))})
    elif id.begins_with("gift"):game.order({"op":"gift","tier":int(id[4]),"pick":int(id[5])})
    elif id.begins_with("tab"):
     cancel()
     ui.tab=int(id.right(1))
    elif id.begins_with("speed"):
     game.set_speed(int(id.right(1)))
     ui.say("速度 ×%s"%String.num(ui.SPEEDS[int(id.right(1))]))
    elif id.begins_with("build"):
     # The same key puts it back.
     var k:=int(id.substr(5))
     var again:bool=ui.placing==k
     cancel()
     if again:return
     game.order({"op":"clear"})
     ui.placing=k
     aim()
    elif id.begins_with("roster"):
     game.order({"op":"filter","k":int(id.substr(6))})
    elif id.begins_with("train"):
     game.order({"op":"train","k":int(id.substr(5))})
 ui.queue_redraw()

func accepted_action(id:String)->void:
 if id=="home":
  game.world.focus=Vector2(game.s.home[0],game.s.home[1])+Vector2(0.,1.35).rotated(-game.world.bearing)
  aim()
 if id=="hero":
  if game.s.unit==null:ui.say("尚无可用英雄")
  else:
   game.world.focus=Vector2(game.s.unit.x,game.s.unit.z)
   aim()
