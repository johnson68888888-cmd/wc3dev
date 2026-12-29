# The shared model lab runs real fights and lists the exhibits still due to be ported.
extends "res://ui/parts.gd"
# The town of the endless plains beside whose woods the glade is looked for.
const HOME=Vector2(76.5,-65.5)
const DOING=[["idle","待机"],["walk","移动"],["attack","普攻"],["hurt","受击"],["die","死亡"]]
# Bodies of one side at most, as in src/lab/melee.rs.
const MOST=2000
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
var skills
var grab:=Vector2(-1,-1)
var moved:=false
# Two sides against each other instead of one that shows its moves.
var arena:=false
# How many times the men of a big fight, and whether its time runs three times as fast.
var masses:=1.
var fast:=false
# The big fights whose opening was run through already, and whether one is being run through now.
var rehearsed:={}
var curtain:=false
# The camera keeps the fight in the middle until the player moves it.
var following:=true
# Whoever turned or zoomed the picture keeps it so until another exhibit is chosen or the camera is called back.
var steered:=false
var foe:=-1
var friends:=1
var foes:=1
var gap:=9.
var sturdy:=false
# A move is shown once. With this it comes again and again.
var looped:=false
var skills_on:=true
# Heavy blows shake the picture as they do in a match.
var shaking:=false
# Where the targets of a shown move stand, and which kind they are.
var stance:=""
var dummy:=""
var index_of:={}
var site_of:={}
var warmer=preload("res://lab/warm.gd").new()

func setup(host)->void:
 game=host
 root=host.folder
 catalog=host.catalog
 prepare_kit()
 # The portraits the battle panels loaded.
 photos=host.hud.photos
 book=JSON.parse_string(FileAccess.get_file_as_string("res://lab/catalog.json"))
 book.append(brawls())
 book.append(preload("res://skills/book.gd").page())
 for k in catalog.units.size():index_of[catalog.units[k].uid]=k
 for k in catalog.buildings.size():site_of[catalog.buildings[k].uid]=k

# The page of the big fights: two armies of many kinds, to be watched rather than measured.
func brawls()->Dictionary:
 var items:Array=JSON.parse_string(FileAccess.get_file_as_string("res://lab/melee.json"))
 return {"id":"melee","name":"混战","groups":[{"name":"两军对阵","items":items}]}

func brawl()->bool:
 return seen().has("theirs")

func army(side:String)->Array:
 var rows:Array=seen()[side]
 var men:=0
 for a in rows:men+=a[1]
 # Beyond the greatest army every kind gives up its share, so none of them is missing.
 var many:=minf(masses,(MOST-rows.size())/float(men))
 return rows.map(func(a):return [index_of["core:"+a[0]],1 if a[1]==1 else maxi(1,roundi(a[1]*many))])

func seen()->Dictionary:
 return book[leaf].groups[shelf].items[item]

func unit()->Dictionary:
 var d:=seen()
 return catalog.units[index_of[d.unit]] if d.has("unit") else {}

func site_plan()->Dictionary:
 return catalog.buildings[site_of[seen().site]] if seen().has("site") else {}

# Whether its birth is shown.
func hatching()->bool:
 return play=="cast" and seen().get("moves",[]).any(func(m):return m.name=="诞生" and m.get("slot",-1)==slot)

# What the core is asked to stage.
func request()->Dictionary:
 var d:=seen()
 if d.has("glade"):return {"mode":"map","key":5,"p":[HOME.x,HOME.y],"level":1.,"fog":false,"sky":0,"waves":true,
  "split":false,"rivals":false,"towns":[{"human":true,"team":1,"color":[60,120,220],"level":1,"start":0}]}
 if brawl():return {"mode":"lab","play":"duel","armies":[army("ours"),army("theirs")],"gap":gap,
  "sturdy":sturdy,"skills":skills_on,"once":not looped,"night":night}
 var out:={"mode":"lab","play":play if d.has("unit") or play=="build" else "idle","slot":slot,
  "level":level,"once":not looped,"live":live,"night":night,"life":.22 if worn else 1.}
 if d.has("unit") and index_of.has(d.unit):out.unit=index_of[d.unit]
 if d.has("site") and site_of.has(d.site):out.site=site_of[d.site]
 if dueling():
  out.merge({"play":"duel","foe":rival(),"foes":foes,"friends":friends,"gap":gap,"sturdy":sturdy,"skills":skills_on},true)
 elif out.has("unit") and play in ["attack","cast"]:
  if dummy!="":out.foe=index_of[dummy]
  if stance=="near":out.gap=.05
  if stance=="edge":out.gap=maxf(0.,edge-float(unit().body)-.05)
 return out

# Whether a hero takes part in the fight.
func led()->bool:
 var kinds:Array=(army("ours")+army("theirs")).map(func(a):return a[0]) if brawl() else [index_of[seen().unit],rival()]
 return kinds.any(func(k):return game.world.Ids.hero_index(k)>=0)

func dueling()->bool:
 return arena and seen().has("unit") and not seen().has("missing")

# Whoever was chosen, or an ordinary opponent: the horde for the city, the city for the horde.
func rival()->int:
 if foe>=0:return foe
 var id:String=book[leaf].id
 return index_of["core:guardsman"] if id in ["legion","calamity"] else index_of["core:walker-a"]

# The reach of the shown fighter, as the core gave it last.
var edge:=0.

func choose(p:int,g:=0,i:=0)->void:
 leaf=p
 shelf=clampi(g,0,book[p].groups.size()-1)
 item=clampi(i,0,book[p].groups[shelf].items.size()-1)
 play="idle"
 slot=0
 level=int(seen().get("level",0))
 worn=false
 stance=""
 scroll_to()
 if game.world:warmer.setup(game.world,soon(p))
 if skills and skills.visible and seen().has("effect") and not busy:
  var compare:bool=skills.key in skills.Book.AURAS and seen().effect in skills.Book.AURAS
  var moment:float=skills.player.seconds
  skills.select(seen().effect,night)
  if not compare:skills.look()
  elif game.paused:skills.player.jump_to(moment,skills)
  queue_redraw()
  return
 stage(true)

# Who may be asked for next: the open list, then whoever opens each other page.
func soon(p:int)->Array:
 var list:=[]
 for d in book[p].groups[shelf].items:list.append(d)
 if brawl():
  for a in seen().ours+seen().theirs:list.append({"unit":"core:"+a[0]})
 for q in book:list.append(q.groups[0].items[0])
 return list.map(func(d):return index_of.get(d.get("unit",""),-1)).filter(func(k):return k>=0)

func scroll_to()->void:pass
func rehearse()->void:pass
func look()->void:pass
func monument()->void:pass

# Quick clicks do not pile up: only the last wish is staged. A click is a wish to see it, so a halted clock goes on.
func stage(frame_it:=false)->void:
 if frame_it:steered=false
 if game.paused and not busy:game.set_pause(false)
 queue_redraw()
 warmer.touched()
 if busy:
  again=true
  return
 busy=true
 if skills:skills.player.stop()
 # The battle clock would take the answer meant for this start.
 game.mode="loading"
 if brawl():await warmer.whole()
 warmer.held=seen().has("effect") or brawl() or dueling() or play!="idle"
 var ok:bool=await game.launch_world(request())
 busy=false
 if not ok:return
 if again:
  again=false
  stage(frame_it)
  return
 game.enter()
 game.world.calm=not shaking
 if brawl() and not rehearsed.has([item,night]):
  await rehearse()
  stage(frame_it)
  return
 if brawl() and fast:game.set_speed(3)
 monument()
 if skills and skills.visible and not skills.warmed:
  busy=true
  game.mode="loading"
  queue_redraw()
  await skills.prime()
  game.mode="battle"
  busy=false
  game.reset_window()
 if not steered:look()
 else:game.world.camera_update()
 queue_redraw()
