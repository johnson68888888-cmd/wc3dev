# Test the shipped menu and board. Only private checkpoints shorten the wait for the last wave.
extends "res://qa/brief.gd"

func frames(n:=3)->void:await preload("res://qa/campaign.gd").wait_frames(self,n)

func genes(doc:Dictionary)->void:
 var pools:Array=doc.state.sites.filter(func(b):return b.k=="core:nest")
 check(not pools.is_empty(),"horde colony")
 if pools.is_empty():return
 var b:Dictionary=pools[0]
 b.k="core:pool"
 b.hp=game.world.rules.buildings[Ids.site("pool")].hp
 b.p=[roundf(b.p[0]),roundf(b.p[1])]
 var seat:Dictionary=doc.state.seats[int(b.seat)]
 seat.colony.rot=seat.colony.rot.filter(func(f):return f.owner!=b.id)
 doc.state.waves[0].next=20
 seat.colony.research={"done":["hide"],"jobs":[{"pool":b.id,"kind":"siege","end":doc.state.step+175}],"lost":0,
  "born":[]}
 if not await resume_private(doc,"study at a visible pool"):return
 var pos:=Vector2(b.p[0],b.p[1])
 await centre(pos+Vector2(0.,2.),22.)
 click(game.world.pixel(pos,1.))
 await frames(6)
 var info=game.s.orders.inspect
 check(info!=null and info.has("study") and info.study.left==175,"inspect research timer")
 await picture("pool")
 await play(175)
 check(game.hud.chronicle.any(func(a):return "尸潮变异" in a[1]),"visible mutation complete")
 await picture("learned")
 var save:Dictionary=JSON.parse_string(game.sim.snapshot())
 var candidates:=0
 for a in save.state.units:
  if a.seat!=b.seat or a.hp<=0:continue
  candidates+=1
  if candidates>20:break
  var at:=Vector2(a.pos[0],a.pos[1])
  await centre(at,26.)
  var pixel:Vector2=game.world.pixel(at,.8)
  if game.controls.actor_at(pixel)!=-int(a.id):continue
  click(pixel)
  await frames(5)
  var u=game.s.orders.inspect
  check(u!=null and u.get("mutations",[]).size()==2,"two active traits on a living soldier")
  await picture("strains")
  return
 check(false,"horde soldier in view")

func clock_layer(key:String)->bool:
 var bank=game.world.horde.borrowed
 var node:MultiMeshInstance3D=bank.batches[key]
 return node.is_visible_in_tree() and bank.live[key]>0 and node.multimesh.visible_instance_count>0

func check_clock(open:bool)->void:
 var b=game.world.horde.borrowed
 var v=b.vigil
 var xf:Transform3D=v.clock.mount
 var row:PackedFloat32Array=v.packet if not game.threaded else game.sim.raid_rows(game.world.horde.layers.size())
 var face:=clock_layer("dial") or clock_layer("far-dial")
 var hands:=clock_layer("minute") or clock_layer("far-minute")
 var broken:=clock_layer("dialbreak") or clock_layer("far-dialbreak")
 var train:=clock_layer("bridge") or clock_layer("far-bridge")
 var outside:bool=b.outside(xf.origin,xf.basis)
 print("VIGIL row=",row," step=",game.s.step," paused=",game.paused," held=",game.s.chapter.kneeling,
  " rewound=",game.s.chapter.rewound," who=",v.who," winding=",v.winding," broke=",v.broke,
  " outside=",outside," dial=",face," minute=",hands," train=",train," dialbreak=",broken)
 check(not outside and train and hands and (broken and not face if open else face and not broken),
  "dial breaks at the seal" if open else "clock and hands behind kneeling father")

func rewind(doc:Dictionary)->void:
 doc=await pair_at_dusk(doc)
 if doc.is_empty():return
 var fathers:Array=doc.state.units.filter(func(a):return a.k=="core:horde-father")
 check(fathers.size()==1,"father enters on wave twelve")
 if fathers.is_empty():return
 var u:Dictionary=fathers[0]
 var p:=Vector2(u.pos[0],u.pos[1])
 await centre(p,33.)
 game.hud.herald.clear()
 await picture("father")
 u.hp=0.
 if not await resume_private(doc,"father falls"):return
 await play(32)
 check(game.s.chapter.kneeling and not game.s.chapter.rewound,"kneeling")
 await centre(p,33.)
 check_clock(false)
 await picture("kneel")
 await play(32)
 var a:Dictionary=game.s.chapter
 check(a.kneeling and a.rewound and a.final and a.rows.size()==5,"five lairs rise on rewind")
 check(game.hud.chronicle.any(func(e):return "逆转时间" in e[1]),"time reversal dispatch")
 check_clock(true)
 await picture("rewind")
 if a.rows.size()!=5:return
 await play(140)
 check(not game.s.chapter.kneeling and game.s.chapter.rows.any(func(row):return row.fate=="grows"), \
  "first free birth ordered")
 var almost:Dictionary=JSON.parse_string(game.sim.snapshot())
 await clocks()
 await clear_chapter(almost)

func clear_chapter(doc:Dictionary)->void:
 var s:Dictionary=doc.state
 # These nests were destroyed before their clocks expired. Leave the last
 # soldier on the ground, so the real outcome and award code must finish.
 s.sites=s.sites.filter(func(b):return not b.has("shell"))
 for c in s.seal.lairs:
  c.sunken=c.site
  c.site=0
  c.sank=s.step
  c.start=0
  c.due=0
 var id:=int(s.seal.seat)
 s.seats[id].colony.hatch=[]
 for u in s.units:
  if u.seat==id and u.camp==0 and not u.asleep and u.hp>0:u.hp=0.
 if not await resume_private(doc,"clear the last host"):return
 await play(2)
 check(game.s.status==1 and game.hud.records.ach.has("hell"),"the final dawn unlocks only after victory")
 await picture("dawn")

func pair_at_dusk(doc:Dictionary)->Dictionary:
 doc.state.step=1000
 var w:Dictionary=doc.state.waves[0]
 w.number=9
 w.king_at=1001
 w.start=1000
 if not await resume_private(doc,"the king's wave"):return {}
 await play(1)
 var middle:Dictionary=JSON.parse_string(game.sim.snapshot())
 w=middle.state.waves[0]
 check(w.has("throne") and w.throne.king!=0,"king enters on wave nine")
 if not w.has("throne"):return {}
 for u in middle.state.units:
  if u.id==w.throne.king:u.hp=0.
 # The shortcut skips the dawn that would have cleared the old night.
 middle.state.land.erase("vigil")
 w.number=12
 w.start=1001
 w.king_at=1002
 if not await resume_private(middle,"twelfth wave"):return {}
 await play(1)
 return JSON.parse_string(game.sim.snapshot())

func endless_trial()->void:
 game.menu()
 await frames(6)
 check(game.hud.adopt_records({}),"isolated endless record")
 await button("new")
 await button("level4")
 await button("page_rules")
 await button("rule:endless:1")
 if not await enter(0,false):return
 await frames(4)
 check(game.s.endless,"endless game")
 var doc:Dictionary=await pair_at_dusk(JSON.parse_string(game.sim.snapshot()))
 if doc.is_empty():return
 var w:Dictionary=doc.state.waves[0]
 for a in doc.state.units:
  if a.id==w.throne.father:a.hp=0.
 doc.state.land.erase("vigil")
 w.number=13
 var homes:Array=doc.state.sites.filter(func(b):return b.k=="core:hive")
 var nests:Array=doc.state.sites.filter(func(b):return b.k=="core:nest")
 if homes.is_empty() or nests.is_empty():
  check(false,"hive and altar location")
  return
 var hive:Dictionary=homes[0]
 var at:=Vector2(hive.p[0],hive.p[1])
 var altar:Dictionary=nests[0]
 var seat:Dictionary=doc.state.seats[int(hive.seat)]
 seat.colony.rot=seat.colony.rot.filter(func(f):return f.owner!=altar.id)
 seat.colony.goods=[1000,1000,1000]
 altar.k="core:T03"
 altar.hp=game.world.rules.buildings[Ids.site("T03")].hp
 if not await resume_private(doc,"funded altar"):return
 await play(162)
 check(game.s.chapter.kills==[1.,1.] and game.s.chapter.rites.size()==1,"a single revival after both deaths")
 await centre(at+Vector2(0.,2.),34.)
 click(game.world.pixel(at,1.))
 await frames(6)
 game.hud.herald.clear()
 check(game.s.orders.inspect!=null and game.s.orders.inspect.id==hive.id,"revival at the selected hive")
 await picture("rite")
 await lose_altar(altar,hive)

func lose_altar(altar:Dictionary,hive:Dictionary)->void:
 var doc:Dictionary=JSON.parse_string(game.sim.snapshot())
 for b in doc.state.sites:
  if b.id==altar.id:b.hp=0.
 if not await resume_private(doc,"altar lost"):return
 await play(22)
 game.hud.herald.clear()
 check(game.s.chapter.rites.size()==1 and game.s.chapter.rites[0].paused,"rite pauses")
 await picture("suspended")
 doc=JSON.parse_string(game.sim.snapshot())
 for b in doc.state.sites:
  if b.id==hive.id:b.hp=0.
 var colony:Dictionary=doc.state.seats[int(hive.seat)].colony
 colony.hatch=colony.hatch.filter(func(order):return order.door!=hive.id)
 if not await resume_private(doc,"endless hive falls"):return
 await play(2)
 check(game.s.status==1 and not game.hud.records.ach.has("hell"),"endless wins do not grant the ending")
 await picture("trial-end")

func locate(row:Dictionary)->void:
 var p:=Vector2(row.at[0],row.at[1])
 var id:="recall%d_%d"%[roundi(p.x*2),roundi(p.y*2)]
 for pair in game.hud.buttons:
  if pair[1]!=id:continue
  await pointer(pair[0].get_center())
  check(not game.hud.tip.is_empty(),"inspect pending birth")
  await capture_tip("clock")
  await button(id)
  check(game.world.focus.distance_to(p)<1.,"locate the right lair")
  return
 check(false,"locate button")

func clocks()->void:
 var doc:Dictionary=JSON.parse_string(game.sim.snapshot())
 var state:Dictionary=doc.state
 for i in state.seal.lairs.size():
  var c:Dictionary=state.seal.lairs[i]
  c.start=state.step-1000
  c.due=state.step+[1,11,24,59,170][i]*20+1
  c.share=1.
  c.told=0
 if not await resume_private(doc,"staggered incubation"):return
 await play(1)
 game.hud.herald.clear()
 var row:Dictionary=game.s.chapter.rows[0]
 if row.at==null:
  check(false,"visible lair")
  return
 await locate(row)
 for i in 5:
  var p:Array=game.s.chapter.rows[i].at
  var k:Dictionary=state.seal.lairs[i]
  game.world.bearing=k.yaw+.23
  await centre(Vector2(p[0],p[1])+Vector2(sin(k.yaw),cos(k.yaw))*2.5,[81.,61.,88.,68.,95.][i])
  await picture("lair"+str(i+1))
 await play(20)
 check(game.s.chapter.rows[0].fate=="out","emergence")
 doc=JSON.parse_string(game.sim.snapshot())
 for c in doc.state.seal.lairs:
  if c.due>0:c.due=doc.state.step+1
 if not await resume_private(doc,"four more births"):return
 await play(8)
 check(game.s.chapter.active==5,"five living calamities")
 await picture("born")
 await play(100)
 var beast=game.s.chapter.rows[4].beast
 if beast!=null:
  game.hud.herald.clear()
  await centre(Vector2(beast[0],beast[1]+2.),47.)
  await picture("march")
 await button("messages")
 await picture("dispatch")

func run(host,path:String)->void:
 game=host
 out=path+"/"
 game.Prefs.put("gfx","ultra")
 await frames()
 await button("page_archive")
 for section in ["gear","siege","machines","power","dead","lords","mutations"]:
  await button("book:"+section)
  check(game.hud.book==section,"open "+section+" in the archive")
  await picture(section)
 await button("new")
 await button("level4")
 await button("page_rules")
 await button("rule:endless:1")
 var opts:Dictionary=game.hud.world_rules().options
 check(opts.get("endless",false) and opts.get("horde")=="full","endless includes a full colony")
 await picture("endless")
 await button("rule:endless:0")
 await button("rule:horde:3")
 if not await enter(0,false):
  game.shutdown(1)
  return
 game.paused=true
 await frames(6)
 check_display()
 var pack:Dictionary=game.world.read_json("director")
 check(pack.works.has("T03"),"model T03")
 for d in game.world.rules.unsealed.seal.sites:
  var key:String=game.world.rules.buildings[d.site].uid.trim_prefix("core:")
  check(pack.works.has(key),"model "+key)
 var doc:Dictionary=JSON.parse_string(game.sim.snapshot())
 await genes(doc.duplicate(true))
 await rewind(doc)
 await endless_trial()
 print("CHAPTER failures=",failed)
 game.shutdown(0 if not failed else 1)
