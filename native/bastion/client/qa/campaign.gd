# Nine full waves in the live packaged game. Send ordinary input and save the actual accepted command order.
extends "res://thread_qa.gd"
var accepted:=0
var exported:=false
var waves:=0
var started:=0
var sent:=0
var due_at:=0
var retry:=0
var latest:=0

func accepted_order()->void:
 accepted+=1
 latest=maxi(latest,int(game.s.step)-int(due_at))

func recorded()->void:
 exported=true

# One order at a time, in the recorded sequence. Like a player, ask again when the wood has not come in yet,
# because the step an order lands on depends on the machine. Ten seconds of battle late is a failure.
func issue(orders:Array)->void:
 if not game.pending_orders.is_empty():return
 if accepted<sent:
  if game.s.step>due_at+200:
   check(false,"rejected order "+str(sent)+" at "+str(game.s.step)+" "+JSON.stringify(orders[accepted])+" "+
    game.hud.toast)
   return
  if game.s.step<retry:return
  sent=accepted
 if sent>=orders.size() or game.s.step<orders[sent][0]:return
 due_at=int(orders[sent][0])
 retry=int(game.s.step)+4
 var cmd:Dictionary=orders[sent][1]
 for key in ["site","pick"]:
  if cmd.get(key)!=null:cmd[key]=int(cmd[key])
 if cmd.has("units"):
  for i in cmd.units.size():cmd.units[i]=int(cmd.units[i])
 if not game.order(cmd,accepted_order):
  check(false,"could not submit order "+str(sent))
  return
 sent+=1

func report()->void:
 var s:Dictionary=game.s
 print("CAMPAIGN wave=",s.wave," step=",s.step," kills=",s.kills," foes=",s.foes,
  " base=",s.sites[0].hp," orders=",accepted," speed=",game.speed," ms=",Time.get_ticks_msec()-started)

func play(orders:Array)->void:
 check(game.paused and game.s.step==0 and game.s.trip.seed==2026,"opening")
 check(game.s.difficulty==1. and game.s.trip.fog and game.s.trip.sky==0,"normal difficulty and fog")
 while accepted<orders.size() and orders[accepted][0]==0 and not failed:
  var before:=accepted
  issue(orders)
  await wait_for(settled,"initial placement")
  if accepted==before:
   check(false,"opening commands rejected")
   return
 game.controls.action("speed4")
 game.controls.action("pause")
 started=Time.get_ticks_msec()
 while arrived() and not failed and game.s.status==0 and game.s.step<26000:
  await frames(1)
  if not arrived() or Time.get_ticks_msec()-started>500000:break
  issue(orders)
  if game.s.wave>waves:
   check(game.s.wave==waves+1,"wave order "+str(waves+1))
   waves=int(game.s.wave)
   report()
   if waves==9:await shot("wave-nine")
 if not arrived():
  check(false,"battle thread")
  return
 report()
 print("CAMPAIGN latest order, steps behind the recording: ",latest)
 check(accepted==orders.size(),"accepted all recorded inputs")
 check(waves==9 and game.s.status==1 and game.s.foes==0,
  "victory within 26000 steps, waves=%d foes=%d"%[waves,game.s.foes])
 var ticket:int=game.sim.write_replay(out+"campaign.json")
 game.pending_orders[ticket]={"op":"record","success":recorded}
 await wait_for(func():return exported,"export accepted recording")
 if game.s.status==1:await shot("victory")

# The dummy renderer never announces a drawn frame.
static func wait_frames(driver:Node,n:int)->void:
 var clock:=driver.get_tree().process_frame if driver.headless() else RenderingServer.frame_post_draw
 for i in n:await clock

func frames(n:=3)->void:await wait_frames(self,n)

func start_match()->bool:
 var ui=game.hud
 var t:=Time.get_ticks_usec()
 game.controls.action("new")
 var opened:=Time.get_ticks_usec()
 await frames(1)
 print("MENU chart_us=",opened-t," draw_us=",Time.get_ticks_usec()-opened," usable_ms=",Time.get_ticks_msec())
 var start:=over("found")
 check(start.x>0 and ui.settled(),"ready to start")
 t=Time.get_ticks_usec()
 click(start)
 click(start)
 var previous:=t
 var draws:=0
 var motion:={}
 while game.mode=="loading" and previous-t<30000000:
  await frames(1)
  var now:=Time.get_ticks_usec()
  if game.mode=="loading":
   draws+=1
   if ui.opened_at:motion[ui.activity]=true
  var share:float=game.world.share if game.world else 0.
  print("PHASE ",game.mode," share=",share," worker=",game.threaded," hud=",ui.draw_us," us=",now-previous)
  previous=now
 check(arrived() and game.s.step==0 and game.opening.id=="found","double press opens one paused campaign")
 if not arrived():return false
 await frames(1)
 print("PLAY us=",Time.get_ticks_usec()-t," loading frames=",draws," activity=",motion.size())
 # The page is drawn thirty times a second, so a short wait may well show it only once.
 if draws>=12:check(motion.size()>=6,"loading activity moves")
 return await battle()

var home_nodes:=0
func at_menu(i:int)->void:
 game.menu()
 game.controls.action("new")
 await frames(12 if i==0 else 3)
 # The rest of the army is still made ready between frames after the first match.
 while i==0 and game.world.is_processing():await frames(1)
 if i==0:home_nodes=get_tree().get_node_count()
 check(home_nodes==get_tree().get_node_count(),"no leftover nodes")
 var voices:=0
 for node in game.world.find_children("*","",true,false):
  if (node is AudioStreamPlayer or node is AudioStreamPlayer3D) and node.playing:voices+=1
 print("HOME ",i," bytes=",OS.get_static_memory_usage()," nodes=",get_tree().get_node_count()," voices=",voices)
 check(voices==0,"silent at menu")

func quick_cast()->void:
 game.controls.action("choose")
 await frames(2)
 action("drill"+str(Ids.heroes[0]))
 if not await battle():return
 hotkey(game.Prefs.key("skill0"))
 if game.hud.casting>=0:click(game.world.pixel(Vector2(4.6,13.75)))
 await wait_for(settled,"cast")
 var cast=game.s.leader.cast
 check(game.s.leader.locked and cast!=null,"cast in progress")
 hotkey(game.Prefs.key("save"))
 await wait_for(settled,"quicksave")
 check(game.saved and not game.writing,"saved during cast")
 var saved:=FileAccess.open(game.slot,FileAccess.READ)
 saved.get_line()
 var at:int=JSON.parse_string(saved.get_line()).state.step
 saved.close()
 await play_steps(12)
 hotkey(game.Prefs.key("load"))
 if not await battle():return
 check(game.s.step==at and game.s.leader.cast==cast and game.s.leader.locked,"restored during cast")
 var before:=FileAccess.get_file_as_bytes(game.slot)
 var block:String=game.slot+".tmp"
 check(DirAccess.make_dir_absolute(block)==OK,"block quick save")
 game.hud.news.clear()
 hotkey(game.Prefs.key("save"))
 await wait_for(settled,"refused save")
 check(not game.writing and game.hud.toast!="" and before==FileAccess.get_file_as_bytes(game.slot),"good save kept")
 DirAccess.remove_absolute(block)
 game.menu()

func broken_save()->void:
 game.controls.action("open_saves")
 await frames(2)
 await button("slot:save:1")
 var path:String=game.slot_path(1)
 var good:=FileAccess.get_file_as_bytes(path)
 check(not good.is_empty(),"manual save")
 var header:Dictionary=game.local_state()
 var truncated:String=game.slot_path(2)
 check(save_fixture(truncated,"{"),"cut off the state after its header")
 game.controls.action("open_saves")
 game.hud.news.clear()
 await frames(2)
 action("slot:load:2")
 if not await battle():return
 check(game.dialog and game.hud.toast!="" and header.camera==game.local_state().camera,"load failure keeps battle")
 check(FileAccess.get_file_as_bytes(path)==good,"other slot unchanged")
 check(game.s.step==0 and game.s.status==0,"still at the same boundary")
 game.drop_slot(2)
 game.controls.action("resume")

func settings_in_play()->void:
 game.controls.action("open_settings")
 var ui=game.hud
 var p=game.Prefs
 for i in p.CHOICES.gfx.size():
  ui.settings_act("set:gfx:%d"%i)
  var q:Dictionary=p.STEPS[p.step]
  check(is_equal_approx(get_viewport().scaling_3d_scale,q.scale) and get_viewport().msaa_3d==q.msaa,"gfx %d"%i)
 p.put("gfx","ultra")
 for v in p.CHOICES.uiScale:
  p.put("uiScale",v)
  check(is_equal_approx(game.get_window().content_scale_factor,v),"scale %.2f"%v)
 p.put("uiScale",1.)
 hotkey(KEY_F11)
 check(not p.now.get("full",true),"F11 updates preference")
 hotkey(KEY_F11)
 hotkey(KEY_ESCAPE)
 hotkey(KEY_ESCAPE)
 check(not game.dialog,"resume from settings")

func endings()->void:
 for outcome in [-1,1]:
  if not await start_match():return
  if outcome==1:settings_in_play()
  await result_page(outcome)
  hotkey(KEY_ESCAPE)
  check(game.mode=="menu","Esc from verdict %d"%outcome)
  if game.mode!="menu":game.menu()
  await frames(3)

func chart_cost()->void:
 for i in 3:
  for n in [900,game.hud.chart_pixels()]:
   var t:=Time.get_ticks_usec()
   game.hud.picture_of(game.sim.map_chart(0,n),n)
   print("CHART ",n," us=",Time.get_ticks_usec()-t)

func round_trips()->void:
 for i in 11:
  if not await start_match():return
  if i==0:
   check(game.hud.toast.contains(game.hud.key_text("tab0")),"first campaign names the build key")
   await play_steps(6)
   game.controls.action("menu")
   game.controls.action("ask:restart")
   game.controls.action("sure:restart")
   if not await battle():return
   check(game.s.step==0,"restart")
   await broken_save()
  else:
   var key:String=game.hud.key_text("tab0")
   check(not game.hud.chronicle.any(func(row):return row[1].begins_with(key)),"opening hint only once")
   await play_steps(4)
  await at_menu(i)
 chart_cost()
 await endings()
 await quick_cast()

func quit_from(where:String)->void:
 if where=="loading":
  game.controls.action("new")
  game.controls.action("found")
 elif where!="menu":
  if not await start_match():
   game.shutdown(1)
   return
  match where:
   "pause":game.controls.action("menu")
   "settings":game.controls.action("open_settings")
   "saves":game.controls.action("open_saves")
   "won","lost":await result_page(1 if where=="won" else -1)
   "replay":
    await play_steps(4)
    var path:=out+"quit.b3r"
    game.write_record(path)
    await wait_for(settled,"record")
    game.menu()
    game.hud.open_reel(path)
    await wait_for(game.viewing,"watch replay")
   "saving":game.save_game()
   "battle":game.set_pause(false)
  if where!="saving":await frames(2)
 print("RETURN ",where," ",game.mode," ",game.hud.sheet)
 game.close()
 if game.mode=="menu":
  print("CLOSE returned to menu")
  game.shutdown(0)

func run(host,path:String)->void:
 game=host
 out=path+"/"
 for arg in OS.get_cmdline_user_args():
  if arg.begins_with("quit="):
   await quit_from(arg.substr(5))
   return
 if OS.get_cmdline_user_args().has("flow"):
  await round_trips()
  print("RETURN failures=",failed)
  game.shutdown(int(failed>0))
  return
 var orders:Array=JSON.parse_string(FileAccess.get_file_as_string("res://qa/defense.json"))
 check(orders.size()==72,"campaign fixture")
 await frames()
 game.hud.Prefs.rules={"preset":"core:standard","options":{"horde":"off"}}
 action("new")
 await frames()
 action("found")
 if await wait_for(arrived,"campaign launch"):
  await frames()
  await play(orders)
 print("CAMPAIGN failures=",failed)
 game.shutdown(0 if not failed else 1)
