# A tour through the laboratory. "all" shows every model that has been brought over, "acts" the moves of the page's names.
extends Node
const GUNS=["core:tower","core:frost","core:ballista","core:catapult","core:spike"]
const SPIRES=["core:arcane-well","core:frost-obelisk","core:storm-obelisk","core:ember-obelisk","core:arcane-lance","core:arcane-barrier","core:doom-obelisk"]
const FORGE=["mech-cannon","storm-gun","sabot-gun","rocket-rack","thunder-spire","chain-spire","rail-lance","rain-battery","siege-launcher","dragon-wrath","steam-plant","storm-reactor","repair-station","overloader","shock-pylon","aegis-spire"]
var game
var folder:String
var failures:=0
var lens:=preload("res://lab/pose_focus.gd").new()

# What stands behind `key=` on the command line, its parts divided by commas.
func asked(key:String)->Array:
 for a in OS.get_cmdline_user_args():
  if a.begins_with(key+"="):return Array(a.trim_prefix(key+"=").split(","))
 return []

# Every exhibit of these pages as [page, group, item], or of all of them.
func exhibits(pages:Array)->Array:
 var out:=[]
 var book:Array=game.lab.book
 for p in book.size():
  if not pages.is_empty() and book[p].id not in pages:continue
  for g in book[p].groups.size():
   for i in book[p].groups[g].items.size():
    if not book[p].groups[g].items[i].has("missing"):out.append([p,g,i])
 return out

func opened()->void:
 while game.lab==null or game.lab.priming or game.mode!="battle":await get_tree().process_frame

func wait(seconds:float)->void:
 await get_tree().create_timer(seconds).timeout

func shot(id:String)->void:
 if not asked("detail").is_empty() and game.lab.seen().has("unit"):
  follow(id)
  await get_tree().process_frame
 await RenderingServer.frame_post_draw
 get_viewport().get_texture().get_image().save_jpg(folder.path_join(id+".jpg"),.9)

func settled()->void:
 await get_tree().process_frame
 while game.lab.busy or game.mode!="battle":await get_tree().process_frame
 # The lab restarts the clock for each action. Reapply its half-speed control before sampling that action.
 if "half" in OS.get_cmdline_user_args():
  if game.speed!=0:game.lab.act("slow")
  print("MEASURE lab speed ",game.Hud.SPEEDS[game.speed])
  if game.speed!=0:failures+=1

# The second at which a calamity begins its move, or the present one for everybody else.
func opening()->float:
 var world=game.world
 for i in 600:
  var lords:Array=world.current.war.actors
  if lords.is_empty():break
  if lords[0].clip>=3:return lords[0].start*.05
  await get_tree().process_frame
 return world.current.step*.05

func world_time()->float:
 return game.world.current.step*.05

func run(host,path:String)->void:
 game=host
 folder=path
 var args:=OS.get_cmdline_user_args()
 var pages:=[]
 var who:=[]
 var sets:=[]
 # Seconds of a move at which it is looked at.
 var beats:=[]
 # Which of its moves, by their place in the row.
 var only:=[]
 # Bearings and tilts in degrees from which it is looked at besides: bearing=0:-20,90:0.
 var rounds:=[]
 for a in args:
  if a.begins_with("bearing="):rounds=Array(a.trim_prefix("bearing=").split(",")).map(func(v):return v.split(":"))
  if a.begins_with("who="):who=Array(a.trim_prefix("who=").split(","))
  if a.begins_with("set="):sets=Array(a.trim_prefix("set=").split(","))
  if a.begins_with("at="):beats=Array(a.trim_prefix("at=").split(",")).map(func(v):return float(v))
  if a.begins_with("moves="):only=Array(a.trim_prefix("moves=").split(","))
  if a.begins_with("page="):pages=Array(a.trim_prefix("page=").split(","))
 while game.lab==null or game.lab.priming or game.mode!="battle":await get_tree().process_frame
 var lab=dressed()
 var began:=Time.get_ticks_msec()
 var n:=0
 for p in lab.book.size():
  if not pages.is_empty() and lab.book[p].id not in pages:continue
  for g in lab.book[p].groups.size():
   if not sets.is_empty() and str(g) not in sets:continue
   for i in lab.book[p].groups[g].items.size():
    var d:Dictionary=lab.book[p].groups[g].items[i]
    if d.has("missing") or not who.is_empty() and str(i) not in who:continue
    if args.has("brief") and (g>0 or i>1):continue
    lab.choose(p,g,i)
    await settled()
    if args.has("awake"):
     lab.act("level1")
     await settled()
    if args.has("worn"):
     lab.act("worn")
     await settled()
    n+=1
    var id:String="%s-%d-%d"%[lab.book[p].id,g,i]
    await frame_exhibit()
    await shot(id)
    if args.has("stages"):
     await stages(lab,d,id)
     continue
    var w=game.world
    var held:=Vector2(w.bearing,w.tilt)
    for r in rounds:
     w.bearing=deg_to_rad(float(r[0]))
     w.tilt=deg_to_rad(float(r[1])) if r.size()>1 else 0.
     w.camera_update()
     await wait(.3)
     await shot("%s-round%s"%[id,r[0]])
    if rounds.size():
     w.bearing=held.x
     w.tilt=held.y
     w.camera_update()
    if args.has("acts") and lab.chores().size():
     lab.act("chore:work")
     if not asked("detail").is_empty():vantage(lab)
     var start:float=world_time()
     for b in beats if beats.size() else [2.]:
      while world_time()-start<b:await get_tree().process_frame
      await shot("%s-move1-%03d"%[id,int(b*100)])
    # A tower fires by itself. The shot is counted from the moment the first missile is in the air.
    var gun:String="core:"+str(d.get("site","")).trim_prefix("core:")
    if args.has("acts") and gun in GUNS:
     for flying in [false,true]:
      for tries in 900:
       if game.world.fx[0].visible==flying:break
       await get_tree().process_frame
    if args.has("acts") and (gun in GUNS or gun in SPIRES+FORGE.map(func(k):return "core:"+k)):
     var stood:float=world_time()
     for b in beats:
      while world_time()-stood<b:await get_tree().process_frame
      await shot("%s-move0-%03d"%[id,int(b*100)])
    if not args.has("acts") or not d.has("unit"):continue
    for a in buttons(lab,d,only):
     if not captured(a[0],args,beats.is_empty()):continue
     # One click is one blow and over before the picture stands. loop shows it blow after blow.
     if args.has("loop"):lab.looped=true
     lab.act(a[0])
     await settled()
     vantage(lab)
     if beats.is_empty():
      await wait(a[1])
      await shot(id+"-"+a[0].replace("do:",""))
      continue
     var from:float=await opening() if a[0].begins_with("move") else world_time()
     for b in beats:
      while game.world.current.step*.05-from<b:await get_tree().process_frame
      await shot("%s-%s-%03d"%[id,a[0].replace("do:",""),int(b*100)])
 print("MEASURE lab exhibits=",n," seconds=",(Time.get_ticks_msec()-began)*.001)
 print("LAB failures=",failures)
 game.shutdown(1 if failures else 0)

## `night` shows all of it by night, `far=1.6` moves are seen from that many times as far.
func dressed():
 var args:=OS.get_cmdline_user_args()
 game.lab.night=args.has("night")
 if args.has("plain"):
  game.lab.bare=true
  game.lab.marks=false
  game.lab.queue_redraw()
 return game.lab

func frame_exhibit()->void:
 distance_factor()
 await wait(.5)

func vantage(lab)->void:
 lab.look()
 distance_factor()

func distance_factor()->void:
 if "plain" in OS.get_cmdline_user_args():game.world.markers(true)
 if not asked("detail").is_empty():detail_view()
 if not asked("look").is_empty():close_look()
 for a in OS.get_cmdline_user_args():
  if a.begins_with("far="):
   game.world.zoom*=float(a.trim_prefix("far="))
   game.world.camera_update()

# A face or a hand: look=<height of the point>,<width of view>, both as shares of the body's height, and a bearing.
func close_look()->void:
 var spot:=asked("look")
 var w=game.world
 var h:float=game.lab.stature()
 w.tilt=-.24
 w.target_height=h*float(spot[0])
 w.zoom=h*float(spot[1])
 if spot.size()>2:w.bearing=deg_to_rad(float(spot[2]))
 game.lab.following=false
 w.camera_update()

# Set the lens once, then follow the subject on every sample without losing a requested bearing.
func detail_view()->void:
 var lab=game.lab
 var d:Dictionary=lab.seen()
 if not d.has("unit") and not d.has("site") and not d.has("colony") and not d.has("land"):return
 var w=game.world
 w.bearing=deg_to_rad(float(asked("detail")[0]))
 w.tilt=-.24
 if d.has("unit"):
  w.zoom=lab.stature()*2.02+.2
  w.target_height=lab.centre_height()
 else:facade(w,lab)
 lab.following=false
 w.camera_update()

# Aim at the model even when a tower's targets are many tiles away.
func facade(w,lab)->void:
 var plan:Dictionary=lab.site_plan()
 var size:=Vector3.ZERO
 if not plan.is_empty():
  size=Vector3(plan.width,plan.height,plan.depth)
  if plan.uid in ["core:wall","core:swall"]:size.x=5.
  w.focus=Vector2(int(plan.width)%2,int(plan.depth)%2)*.5
  w.target_height=size.y*.45
 else:
  var box:AABB=lab.bounds()
  var at:=box.get_center()
  size=box.size
  w.focus=Vector2(at.x,at.z)
  w.target_height=at.y
 w.zoom=maxf(size.y*2.12,maxf(size.x,size.z)*1.68)+.6

func follow(id:String)->void:
 var lab=game.lab
 var n:Dictionary=lab.lab_state()
 var w=game.world
 var target:=lens.locate(lab,n)
 w.focus=Vector2(target.x,target.z)
 w.target_height=target.y
 w.camera_update()
 if not "trace" in OS.get_cmdline_user_args():return
 var data:=[n.get("time"),n.get("swing"),n.get("dealt"),lens.frame,n.get("p"),n.get("yaw"),w.target_height,w.zoom]
 print("MEASURE pose ",id," ",JSON.stringify(data))

# Ordinary actions start immediately. Only a special move waits for the opening of a lord's skill.
func captured(play:String,args:PackedStringArray,all_plays:bool)->bool:
 if args.has("hurts"):return play=="do:hurt"
 if play=="do:hurt":return false
 if args.has("deaths"):return play=="do:die"
 if args.has("walks"):return play=="do:walk"
 if args.has("swings"):return play=="do:attack"
 return all_plays or args.has("cycle") or play.begins_with("move")

# Only request actions available from the panel. A summoner has no ordinary attack.
func buttons(lab,d:Dictionary,only:Array)->Array:
 var actions:=[]
 var times:={"do:walk":1.6,"do:attack":2.2,"do:die":2.6,"do:hurt":1.28}
 for button in lab.show_bar(d):
  var key:String=button[0]
  if times.has(key):actions.append([key,times[key]])
  elif key.begins_with("move") and (only.is_empty() or key.trim_prefix("move") in only):
   actions.append([key,2.3])
 return actions

# Inspect the available upgrade silhouettes and the building both under construction and damaged.
func stages(lab,d:Dictionary,id:String)->void:
 if not d.has("site") and not lab.lair():return
 var choices:Array=lab.show_bar(d).map(func(item):return item[0])
 for state in choices:
  if not state.begins_with("level") or state=="level"+str(d.get("level",0)):continue
  await variant(lab,id,state)
 if "do:build" in choices:await variant(lab,id,"do:build")
 if "worn" in choices:await variant(lab,id,"worn")

func variant(lab,id:String,state:String)->void:
 lab.act(state)
 await settled()
 vantage(lab)
 await wait(.9 if state=="do:build" else .4)
 await shot(id+"-"+state.trim_prefix("do:"))
