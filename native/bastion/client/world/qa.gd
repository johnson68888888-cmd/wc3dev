# Walk the native selection screen, found on all maps, then load from the opposite end of the size range.
extends "res://city/qa.gd"

func inspect_map(key:int)->bool:
 action("new")
 await frames()
 var ui=game.hud
 action("plot"+str(key))
 await frames()
 var d:Dictionary=ui.sheet_maps[key]
 check(ui.region==key and ui.valid_home(ui.home),"recommend "+str(key))
 await map_options(key,ui,d)
 var stamp:=Time.get_ticks_msec()
 action("found")
 for j in 100:
  await frames(1)
  if game.mode=="battle":break
 if game.mode!="battle" or game.s.trip==null:
  check(false,"enter "+str(key))
  return false
 var w=game.world
 var s=game.s
 await map_opening(d,stamp,w,s,key,ui)
 w.zoom=81. if key!=5 else 138.
 game.controls.aim()
 await frames()
 if key in [0,1,2,3,4,5,8]:await shot("map-wide-"+str(key))
 var mini:Rect2=ui.MAP
 click(mini.get_center()+Vector2(.22,-.2)*mini.size)
 await frames()
 check(w.focus.distance_to(Vector2(.22,-.2)*d.n)<1.,"minimap "+str(key))
 hotkey(KEY_SPACE)
 await frames()
 check(w.focus.distance_to(ui.home)<2.,"home key")
 if key==5:check(game.save_game(),"saved vast")
 if key==6:
  hotkey(KEY_L)
  await frames(6)
  check(w.span==512 and game.s.trip.key==5 and game.s.trip.fog,"restored vast")
  await shot("map-read")
 game.menu()
 await frames()
 return true

func map_options(key:int,ui,d:Dictionary)->void:
 if key==0:
  var previous:Vector2=ui.home
  click(ui.CHART.position+Vector2.ONE)
  check(ui.home==previous,"no edge founding")
  await shot("atlas")
 if key==2:
  var pick:=Vector2(91.5,4.5)
  click(ui.CHART.get_center()+pick*ui.CHART.size/d.n)
  check(ui.home==pick,"coastal site")
  action("weather1")
 if key==4:action("weather3")
 if ui.fog_enabled!=(key in [0,5,6]):action("fog_1" if ui.fog_enabled else "fog_0")
 await frames()

func map_opening(d:Dictionary,stamp:int,w,s,key:int,ui)->void:
 print("Map ",d.name," spawn_ms=",Time.get_ticks_msec()-stamp," width=",w.span," trees=",w.field.trunks.size())
 check(s.trip.key==key and w.span==d.n and w.field.trunks.size()==d.trunks,"map and trees "+str(key))
 var base=s.sites.filter(func(b):return b.own and b.k==Ids.site("cc")).front()
 check(ui.home==Vector2(base.x,base.z),"command centre")
 check(ui.fog_enabled==(game.sim.fog().size()>0),"vision flag")
 check(w.minimap.get_width()==d.n,"raster width")
 check(absf(w.elevation(ui.home)-base.y)<.01,"ground height")
 await play(6)
 if key in [0,2,3,5,7]:
  await shot("map-"+str(key))
 if key==2:await dock()
 if key==1 or key==3:
  w.focus+=Vector2(11.,-8.)
  w.zoom=16.
  game.controls.aim()
  await shot("map-detail-"+str(key))

func dock()->void:
 var w=game.world
 w.focus+=Vector2(5.,0.)
 game.controls.aim()
 await frames()
 var shore:=Vector2.ZERO
 for j in range(-9,10):
  for x in range(5,13):
   var p:Vector2=game.hud.home+Vector2(x,j)
   if game.sim.check_site(Ids.site("dock"),p.x,p.y,false)=="":
    shore=p
    break
  if shore!=Vector2.ZERO:break
 check(shore!=Vector2.ZERO,"harbor footprint")
 if shore==Vector2.ZERO:return
 check(game.order({"op":"build","k":Ids.site("dock"),"p":[shore.x,shore.y]}),"construct dock")
 await play(165)
 check(game.s.sites.size()==2 and game.s.sites[1].progress==1.,"completed dock")
 w.focus=shore
 w.zoom=19.
 game.controls.aim()
 await shot("map-pier")

func voyage()->void:
 action("new")
 await frames()
 action("plot5")
 await frames()
 action("fog_1" if game.hud.fog_enabled else "fog_0")
 await frames()
 action("found")
 for j in 60:
  await frames(1)
  if game.mode=="battle":break
 if game.mode!="battle":
  check(false,"tour boot")
  return
 var view=game.world
 var viewport:=get_viewport().get_viewport_rid()
 RenderingServer.viewport_set_measure_render_time(viewport,true)
 for y in [22.,48.,120.,28.]:
  view.zoom=y
  game.controls.aim()
  await frames(6)
 game.order({"op":"skip"})
 var rows:=["us,dt_us,steps,sim_packet_us,render_cpu_ms,render_gpu_ms,tick,x,z,zoom,aim_us"]
 var t0:=Time.get_ticks_usec()
 var last:=t0
 game.paused=false
 game.reset_window()
 while last-t0<12000000:
  var u:float=(last-t0)/12000000.
  var a:=Time.get_ticks_usec()
  view.focus=Vector2(-100.+210.*u,38.*sin(3.*TAU*u))
  view.zoom=20.+99.*(.5+.5*sin(2.*TAU*u-PI*.5))
  game.controls.aim()
  var aim:=Time.get_ticks_usec()-a
  await RenderingServer.frame_post_draw
  var now:=Time.get_ticks_usec()
  var cpu:=RenderingServer.viewport_get_measured_render_time_cpu(viewport)
  var gpu:=RenderingServer.viewport_get_measured_render_time_gpu(viewport)
  rows.append("%d,%d,%d,%d,%.4f,%.4f,%d,%.2f,%.2f,%.2f,%d"%[now-t0,now-last,game.steps,game.cpu_usec,cpu,gpu,
   game.s.step,view.focus.x,view.focus.y,view.zoom,aim])
  last=now
 game.paused=true
 var file:=FileAccess.open(out+"tour-frames.csv",FileAccess.WRITE)
 file.store_string("\n".join(rows)+"\n")
 file.close()
 print("TOUR frames=",rows.size()-1," step=",game.s.step," us=",last-t0," enemies=",game.s.foes)
 check(game.s.step>=215 and game.s.wave==1,"map tour time")

func run(host,path:String)->void:
 game=host
 out=path+"/"
 await frames(5)
 if OS.get_cmdline_user_args().has("tour"):
  await voyage()
 else:
  for j in 9:
   if not await inspect_map(j):break
 print("WORLD QA failures=",failed)
 game.shutdown(0 if not failed else 1)
