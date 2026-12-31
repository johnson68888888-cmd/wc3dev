# Present the current battle and apply each delivered frame once.
extends "res://stream.gd"

const News=preload("res://tactics/news.gd")

# The panel as the core last told it, without what this side adds for the screen.
var board={}
var lab
var blurred:=false

func initial_view(id:String,start:Dictionary)->bool:
 if id!="load":world.stand(Vector2.ZERO,42.,0.,0.)
 if id=="load":
  if not threaded and not restore_game():
   menu()
   hud.say(tr("存档无法读取"))
   return false
 elif id=="review":
  var first:Dictionary=JSON.parse_string(sim.summary())
  world.zoom=149. if first.war.mode>0 else Prefs.of("camDefault")
  world.focus=Vector2(first.home[0],first.home[1])+Vector2(0.,1.4)
 elif id=="found":
  var problem:String="" if threaded else sim.council(JSON.stringify(start))
  if problem!="":
   menu()
   hud.say(problem)
   return false
  world.zoom=Prefs.of("camDefault")
  world.focus=Vector2(start.p[0],start.p[1])+Vector2(0.,1.4)
 elif id in ["five","invasion"]:
  var packet:=PackedFloat32Array()
  if not threaded:packet=FileAccess.get_file_as_bytes(folder+"formation.bin").to_float32_array()
  if not threaded and not sim.five(packet,1 if id=="five" else 2,level):
   menu()
   hud.say(tr("无法读取围城阵型"))
   return false
  world.focus=Vector2(0.,8.)
  world.zoom=149.
 elif id.begins_with("drill"):
  var drill:=start
  var opponent:int=drill.opponent
  hud.opponent=opponent
  if not threaded:
   if opponent:sim.encounter(drill.hero,opponent)
   else:sim.trial(drill.hero)
  world.zoom=37. if opponent else 29.
  if opponent:world.bearing=2.37
  world.focus=Vector2(1.2,15.35) if opponent else Vector2(0.,12.)
 else:
  var heavy:bool=id=="mass"
  if not threaded:sim.begin(3,levels[level].v,heavy)
  world.zoom=115. if heavy else Prefs.of("camDefault")
  world.focus=Vector2(.5,0. if heavy else 1.85)
 return true

func enter()->void:
 await world.load_land(JSON.parse_string(sim.summary()).trip)
 mode="battle"
 dialog=false
 world.show()
 world.camera_update()
 hud.company_open=true
 hud.tab=0
 hud.reset_reports()
 hud.fresh_gear()
 hud.minimum=int(Prefs.of("lootMin"))
 hud.sheet=""
 Prefs.scale()
 Prefs.apply("sound")
 Prefs.marks()
 blurred=false
 hud.topic=0
 hud.clear_view=false
 world.hide_marks=false
 controls.end_follow()
 controls.bookmarks.clear()
 controls.cancel()
 controls.interrupt()
 debt=0.
 owed=0
 alert_until=0
 reset_window()
 s={}
 world.voices.stop()
 refresh(true)
 if viewing():
  hud.scrubbing=false
  Engine.max_fps=0
  stamp=Time.get_ticks_usec()
  hud.queue_redraw()
  return
 speed=int(s.clock.speed)
 paused=s.clock.paused
 # Synchronous fixtures withhold clock permits, then manually advance exact step counts.
 if qa and not live_qa:paused=true
 elif not lab and not paused and (qa or (s.step==0 and (s.trial or s.war.mode>0))):set_pause(true)
 selection_tab()
 Prefs.apply("salvage")
 Engine.max_fps=0
 stamp=Time.get_ticks_usec()
 hud.queue_redraw()

func current_run()->String:
 if s.war.mode>0:return "five" if s.war.mode==1 else "invasion"
 if s.trial:return "drill%d-%d"%[s.hero,s.matchup]
 return "mass" if s.heavy else ("arena" if s.trip==null else "found")

func siege_camera(index:int)->void:
 hud.follow=index
 hud.trailing=false
 world.halt()
 world.zoom=149. if index<0 else [38.,29.,32.,38.,44.][index]
 if index<0:world.focus=Vector2(0.,8.)
 else:hud.follow_lord()
 controls.aim()

func menu()->void:
 if writing:return
 var watched:=viewing()
 if watched:review({"action":"stop"})
 controls.cancel()
 mode="menu"
 dialog=false
 paused=false
 if world:
  world.silence()
  world.hide()
 Engine.max_fps=60
 hud.sheet=""
 Prefs.scale()
 Input.mouse_mode=Input.MOUSE_MODE_VISIBLE
 if watched:controls.action("page_reels")
 elif not qa:controls.action("new")
 hud.queue_redraw()

func reset_window()->void:
 stamp=Time.get_ticks_usec()
 done=0
 due=0
 window=0.

func selected()->Dictionary:
 if s.selected!=0:
  for site in s.sites:
   if site.id==s.selected:return site
 return {}

func refresh(force:=false,packet:=false)->void:
 if not force and not packet and last_status>=0 and steps<=0:return
 for news in JSON.parse_string(sim.news()):board=News.merged(board,news)
 var latest:Dictionary=board.duplicate()
 var watching:=latest.has("replay")
 var shifted:=watching and playback_clock(latest)
 deliver(latest,watching)
 if force or shifted or last_status<0 or (fresh_map if threaded else latest.step>=last_status+4):
  world.tiny_map()
  world.update_trees()
  last_status=int(latest.step)
 world.daylight(latest)
 if s.is_empty() or shifted or latest.cargo!=s.cargo:
  latest.items=JSON.parse_string(sim.cargo())
  if not watching:hud.collect(latest)
 else:latest.items=s.items
 if not watching and latest.company.watch and (s.is_empty() or not s.company.watch):
  controls.cancel()
  hud.company_open=true
 s=latest
 world.current=latest
 if not watching and s.status!=0:
  if not dialog or hud.sheet!="":hud.sheet=""
  dialog=true
  hud.honour(s)
 world.works.update(s.sites)
 world.dens.update(s.dens)
 if hud.placing>=0:controls.aim()
 hud.follow_lord()
 world.troops()
 hud.queue_redraw()

func playback_clock(latest:Dictionary)->bool:
 var playback:Dictionary=latest.replay
 var shifted:=s.is_empty() or int(playback.revision)!=int(s.replay.revision)
 if shifted or speed!=int(playback.index) or paused!=playback.paused:
  paused=playback.paused
  speed=int(playback.index)
  debt=0.
  owed=0
  reset_window()
 if shifted:
  hud.reset_reports()
  # Crossing an input boundary backwards also undoes felled trees, construction and previous shots.
  if not s.is_empty():
   world.load_land(latest.trip)
   world.works.layout=0
   world.signs.ground_changed()
   world.watch.amount=-1.
  world.floats.clear()
  world.silence()
  world.signs.dirty=true
  if not s.is_empty() and playback.eye!=null and playback.eye!=s.replay.eye:
   world.halt()
   world.focus=Vector2(latest.home[0],latest.home[1])+Vector2(0.,1.4)
   world.camera_update()
 return shifted

func deliver(latest:Dictionary,watching:bool)->void:
 var batch:String=sim.events()
 latest.effects=[]
 if not batch.is_empty():
  var delivery:Dictionary=JSON.parse_string(batch)
  latest.effects=delivery.active
  if not watching:hud.dispatches.append_array(delivery.news)
  if delivery.wave!=null:alert_until=int(latest.step)+115
  world.floats.strike(delivery.wounds)
  world.impacts.strike(delivery.strikes)
  for sample in delivery.sounds:
   world.play(sample[0])
   if sample[0]=="crash":world.jolt(world.focus,.35)
  for voice in delivery.voices:world.felt(voice)
  world.voices.pending.append_array(delivery.voices)

func selection_tab()->void:
 var b:=selected()
 if not b.is_empty() and b.k==Ids.site("shop"):
  hud.tab=4
  return
 if hud.picked_hero():
  hud.tab=3
  return
 hud.tab=1 if not b.is_empty() else (2 if s.count>0 or s.orders.inspect!=null else 0)
