# Use the actual click targets and the threaded launcher on every lobby preset.
extends "res://thread_qa.gd"

func edit(i:int,column:int,j:int)->void:
 action("edit%d%d"%[i,column])
 await frames()
 action("opt"+str(j))
 await frames()

func configure()->void:
 var ui=game.hud
 await shot("lobby-title")
 action("new")
 await frames()
 await shot("lobby-solo")
 action("format1")
 await frames()
 check(ui.participants().size()==3 and ui.active_format()==1,"recommended coalition")
 ui.towns[1].kind=1
 check(not ui.allowed_to_start() and ui.table_problem(1)!="","damaged lineup cannot set two players")
 ui.towns[1].kind=2
 await shot("lobby-coop")
 await edit(1,2,0)
 check(not ui.allowed_to_start() and ui.hit(Vector2(1400,800))=="block","duplicate flag disables launch")
 await shot("lobby-duplicate")
 await edit(1,2,1)
 await edit(2,3,4)
 await edit(2,1,3)
 check(ui.active_format()==3 and ui.towns[2].skill==4,"teams and skills")
 await edit(1,0,1)
 check(ui.local_town()==1,"change player")
 click(ui.on_chart(ui.location(2)))
 await frames()
 check(ui.towns[1].spot==2 and ui.towns[2].spot==1,"exchange towns on map")
 await edit(2,0,0)
 check(ui.participants().size()==2 and ui.allowed_to_start(),"close city")
 action("double")
 await frames()
 action("rivals")
 await frames()
 ui.remember_table()
 action("format0")
 await frames()
 ui.prepare_lobby(true)
 await frames()
 check(ui.local_town()==1 and ui.towns[1].spot==2 and ui.towns[2].kind==0,"remember settings")
 check(ui.rival_columns and ui.split_columns,"remember split rivals")
 action("plot6")
 await frames()
 check(ui.towns.size()==3,"small map capacity")
 action("format2")
 await frames()
 await shot("lobby-small")
 action("plot0")
 await frames()
 await capacity()

func capacity()->void:
 action("format1")
 await frames()
 var ui=game.hud
 for i in range(3,8):await edit(i,0,2)
 check(ui.allowed_to_start() and ui.participants().size()==8,"eight cities")
 action("double")
 await frames()
 await shot("lobby-eight")
 action("found")
 if not await wait_for(arrived,"eight castles and both columns"):return
 await frames()
 check(game.s.company.allies.size()==8 and game.s.company.columns.size()==2,"eight allies and two directors")
 await shot("army-eight")
 await result_table()
 action("jump7")
 check(game.world.focus.is_equal_approx(ui.location(7)),"last contact clickable")
 game.menu()
 await frames()
 action("new")
 await frames()

# The longest result: eight lords under the figures.
func result_table()->void:
 var kept:Dictionary=game.s
 var rows:=[]
 for i in 8:rows.append({"id":i,"kills":1204-90*i,"deaths":18+7*i,"ruins":4+i,"time":24360-900*i,"dead":i>5,"won":i<6})
 await wait_for(settled,"opening orders")
 await result_page(1,rows)
 await shot("result-eight")
 game.dialog=false
 game.s=kept
 game.hud.queue_redraw()
 await frames()

func launch(preset:int)->void:
 var ui=game.hud
 action("format"+str(preset))
 await frames()
 if preset==3:
  await edit(2,0,1)
  action("side0")
  await frames()
  action("fog_1")
  action("double")
  await frames()
  action("rivals")
  await frames()
  await shot("lobby-columns")
 if preset==2:await shot("lobby-skirmish")
 action("found")
 if not await wait_for(arrived,"deploy "+str(preset)):return
 await frames()
 var own:=false
 for b in game.s.sites:
  if b.own and b.k==Ids.site("cc"):own=Vector2(b.x,b.z)==ui.home
 check(own,"player town position")
 if preset==3:
  check(game.s.sites.filter(func(b):return b.k==Ids.site("cc")).size()==3,"three human cities without mist")
  check(game.s.sites.filter(func(b):return b.k==Ids.site("hive")).size()==2,"two rival hives")
  check(game.s.sites.filter(func(b):return b.k==Ids.site("nest")).size()==4,"four guarded nests")
 if preset==1:await coalition()
 if preset==3:
  var list:Array=game.s.company.columns
  check(list.size()==2 and list[1].next-list[0].next==300,"separate wave timers")
  if list.size()==2:
   var flags:Array=game.s.company.flags
   check(flags[list[0].seat].team!=flags[list[1].seat].team,"rival hordes")
  await shot("columns")
  await target()
 action("speed4")
 # A right-click order has already started a paused battle.
 if game.paused:action("pause")
 await wait_for(func():return game.s.step>=100,"active match")
 action("pause")
 await wait_for(settled,"quiescent")
 game.menu()
 await frames()
 action("new")
 await frames()

func coalition()->void:
 await shot("lobby-play")
 var ui=game.hud
 var w=game.world
 var old_gold:int=game.s.gold
 var old_wood:int=game.s.wood
 action("give_g1")
 action("give_w1")
 action("grant1")
 await wait_for(settled,"allied orders committed")
 check(game.s.gold==old_gold-50 and game.s.wood==old_wood-20,"gift debits")
 check(game.s.company.allies[1].grant,"allied leadership")
 action("jump1")
 var q:Array=game.s.company.allies[1].p
 check(w.focus==Vector2(q[0],q[1]),"ally camera")
 action("point_call")
 click(ui.MAP.get_center())
 await wait_for(settled,"mark delivered")
 var mark=game.s.company.allies[0].ping
 check(mark!=null and not mark.help and mark.p[0]==0,"minimap signal")
 action("aid_call")
 await wait_for(settled,"help delivered")
 check(game.s.company.allies[0].ping.help,"help signal")
 w.focus+=Vector2(0.,5.)
 w.zoom=10.
 game.controls.aim()
 await shot("ally-army")
 w.bearing=1.08
 w.tilt=-.27
 game.controls.aim()
 await shot("ally-side")
 w.bearing=0.
 w.tilt=0.
 action("grant1")
 action("company")
 await wait_for(settled,"revoke")
 check(not ui.company_open and not game.s.company.allies[1].grant,"fold and revoke")
 action("company")
 await frames()
 action("jump0")
 w.zoom=30.
 game.controls.aim()
 await shot("team-call")

func target()->void:
 var w=game.world
 var town:Dictionary=game.s.sites.filter(func(b):return b.hostile and b.k==Ids.site("cc")).front()
 var point:=Vector2(town.x,town.z)
 w.focus=point
 game.controls.aim()
 await frames()
 click(w.pixel(point,1.4))
 await wait_for(settled,"inspect tower")
 var b=game.s.orders.inspect
 check(b!=null and b.id==town.id,"building details")
 await shot("enemy-detail")
 game.controls.action("all")
 await wait_for(settled,"select army")
 w.focus=point
 game.controls.aim()
 var pos:Vector2=w.pixel(point,1.6)
 var motion:=InputEventMouseMotion.new()
 motion.position=pos
 game._input(motion)
 await frames()
 click(pos,MOUSE_BUTTON_RIGHT)
 await wait_for(settled,"order fire on building")
 check(game.s.orders.target==town.id,"right-click hostile city")
 await shot("enemy-order")

func frames(n:=3)->void:await preload("res://qa/campaign.gd").wait_frames(self,n)

func navigation()->void:
 var ui=game.hud
 var t:=Time.get_ticks_usec()
 action("new")
 var chart:=Time.get_ticks_usec()
 await frames(1)
 print("MENU chart_us=",chart-t," first_draw_us=",Time.get_ticks_usec()-chart," boot_ms=",Time.get_ticks_msec())
 check(over("found").x>0 and not game.saved,"first start ready")
 for page in ui.pages.slice(1):
  await button(page)
  hotkey(KEY_ESCAPE)
  await frames(1)
  check(ui.sheet_open and ui.page_open=="" and over("found").x>0,"Esc to deployment from "+page)
  if not ui.sheet_open:await button("new")
 await button("format1")
 hotkey(KEY_ESCAPE)
 check(not ui.lords_page,"Esc from lords")
 await button("format0")
 action("own_map")
 game.controls.action("plot0")
 await wait_for(func():return ui.asked=="","old sketch retired")
 check(ui.region==0 and ui.settled(),"latest map wins")
 ui.region_select(0)
 check(ui.chart.get_width()==ui.chart_pixels(),"chart fits display")
 var sizes:={}
 for h in range(900,2161):sizes[ui.chart_pixels(Vector2i(3840,h))]=true
 check(sizes.size()<=4,"resize uses at most four chart sizes, got %d"%sizes.size())
 check(ui.card_picture(0)==ui.chart,"selected thumbnail reuses the chart")
 await button("open_settings")
 await button("page:keys")
 await button("rebind:move")
 hotkey(KEY_BRACKETLEFT)
 check(game.Prefs.key("move")==KEY_M,"building shortcuts stay reserved")
 game.Prefs.keys={}
 await button("page:sound")
 await button("flip:sound")
 check(ui.changed_on("sound")==1,"mute counts for reset")
 await button("flip:sound")
 hotkey(KEY_ESCAPE)
 await button("open_saves")
 ui.asking="drop:1"
 hotkey(KEY_ESCAPE)
 check(ui.sheet=="saves" and ui.asking=="","cancel the question before closing slots")
 ui.open_page("")

func damage()->void:
 var ui=game.hud
 var file:=FileAccess.open(game.slot,FileAccess.WRITE)
 file.store_line('{"meta":{"time":123},"camera":[]}')
 file.close()
 await button("open_saves")
 check(over("slot:load:0").x<0 and over("slot:drop:0").x>0,"broken slot can only be deleted in the launcher")
 hotkey(KEY_ESCAPE)
 check(not game.saved,"broken header cannot be continued")
 game.drop_slot(0)
 ui.news.clear()
 file=FileAccess.open(ui.table_path(),FileAccess.WRITE)
 file.store_string("{")
 file.close()
 ui.prepare_lobby(true)
 check(ui.toast!="","broken lobby file warns")
 ui.news.clear()
 ui.remember_table()
 var path:String=ui.table_path()
 var original:=FileAccess.get_file_as_bytes(path)
 var block:=path+".tmp"
 check(DirAccess.make_dir_absolute(block)==OK,"block settings replacement")
 ui.fog_enabled=not ui.fog_enabled
 ui.remember_table()
 check(original==FileAccess.get_file_as_bytes(path) and ui.toast!="","failed setup write warns and keeps file")
 DirAccess.remove_absolute(block)

func run(host,path:String)->void:
 game=host
 out=path+"/"
 print("READY ",Time.get_ticks_msec())
 await frames()
 if OS.get_cmdline_user_args().has("flow"):
  await navigation()
  await frames(2)
  await damage()
  print("RETURN failures=",failed)
  game.shutdown(int(failed>0))
  return
 await configure()
 for i in 4:await launch(i)
 print("LOBBY QA failures=",failed)
 game.shutdown(0 if not failed else 1)
