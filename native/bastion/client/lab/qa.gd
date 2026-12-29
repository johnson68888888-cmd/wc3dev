# A tour through the laboratory. "all" shows every model that has been brought over, "acts" the moves of the page's names.
extends Node
const GUNS=["core:tower","core:frost","core:ballista","core:catapult","core:spike"]
const SPIRES=["core:arcane-well","core:frost-obelisk","core:storm-obelisk","core:ember-obelisk","core:arcane-lance","core:arcane-barrier","core:doom-obelisk"]
const FORGE=["mech-cannon","storm-gun","sabot-gun","rocket-rack","thunder-spire","chain-spire","rail-lance","rain-battery","siege-launcher","dragon-wrath","steam-plant","storm-reactor","repair-station","overloader","shock-pylon","aegis-spire"]
var game
var folder:String
var failures:=0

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
    var plays:=[["do:walk",1.6],["do:attack",2.2],["do:die",2.6]]
    for m in d.get("moves",[]).size():
     if (only.is_empty() or str(m) in only) and not d.moves[m].has("missing") and not lab.is_passive(d.moves[m]):plays.append(["move%d"%m,2.3])
    for a in plays:
     if args.has("deaths") and a[0]!="do:die":continue
     # One click is one blow and over before the picture stands. loop shows it blow after blow.
     if args.has("loop"):lab.looped=true
     lab.act(a[0])
     await settled()
     vantage(lab)
     if beats.is_empty():
      await wait(a[1])
      await shot(id+"-"+a[0].replace("do:",""))
      continue
     # deaths, walks and swings look at those instead of at its moves.
     var theme:String="do:die" if args.has("deaths") else "do:walk" if args.has("walks") else "do:attack" if args.has("swings") else "move"
     if not a[0].begins_with(theme):continue
     var from:float=await opening() if theme=="move" else world_time()
     for b in beats:
      while game.world.current.step*.05-from<b:await get_tree().process_frame
      await shot("%s-%s-%03d"%[id,a[0].replace("do:",""),int(b*100)])
 print("MEASURE lab exhibits=",n," seconds=",(Time.get_ticks_msec()-began)*.001)
 print("LAB failures=",failures)
 game.shutdown(1 if failures else 0)

## `night` shows all of it by night, `far=1.6` moves are seen from that many times as far.
func dressed():
 game.lab.night=OS.get_cmdline_user_args().has("night")
 return game.lab

func frame_exhibit()->void:
 distance_factor()
 await wait(.5)

func vantage(lab)->void:
 lab.look()
 distance_factor()

func distance_factor()->void:
 for a in OS.get_cmdline_user_args():
  if a.begins_with("far="):
   game.world.zoom*=float(a.trim_prefix("far="))
   game.world.camera_update()
