# End screens use a private finished fixture. No human profile or save slot is imported.
extends "res://qa/rewards.gd"

func point_at(id:String,key:String)->void:
 for pair in game.hud.buttons:
  if pair[1]!=id:continue
  await pointer(pair[0].get_center())
  await capture_tip(key)
  return
 check(false,"tooltip "+id)

func finish()->Dictionary:
 game.sim.trial(Ids.heroes[0])
 game.enter()
 await frames(4)
 gear_order({"act":"practice"})
 var doc:Dictionary=JSON.parse_string(game.sim.snapshot())
 var owner:Dictionary=doc.state.seats[0]
 for d in owner.kit.drops:d.p=owner.leader.p
 if not await resume_private(doc,"drill rewards"):return {}
 gear_order({"act":"sweep","min":0})
 game.refresh(true)
 await frames(6)
 var saved:Dictionary=JSON.parse_string(game.sim.snapshot())
 saved.state.trial=false
 saved.state.end=1
 saved.state.seats[0].kills=1650
 saved.state.journey={"king":true}
 saved.state.waves[0].number=game.catalog.waves
 if not await resume_private(saved,"last wave won"):return {}
 return saved

func at_home()->void:
 game.menu()
 await frames(6)
 await button("page_legacy")
 await frames()

func playbook()->void:
 var ui=game.hud
 if not await enter(0,false):return
 game.paused=true
 await frames(6)
 var saved:=await finish()
 if saved.is_empty() or ui.account.is_empty():return
 var reward=ui.account.result
 check(reward!=null and reward.unlocked==1,"unlock after win")
 if reward==null:return
 await picture("result")
 var index:int=reward.eligible[0]
 await button("vault:gear:%d"%index)
 await point_at("vault:gear:%d"%index,"choose-heir")
 await button("vault:store")
 check(ui.account.result.stored==0 and ui.records.vault.size()==1,"keep one heir")
 await picture("stored")
 var profile:Dictionary=ui.export_records().duplicate(true)
 profile.shards=600
 profile.trial=10
 var item:Dictionary=profile.vault[0]
 var second:Dictionary=saved.state.seats[0].kit.slots[reward.eligible[1]].duplicate(true)
 second.lv=item.lv
 second.heir={"level":7,"values":second.aff.map(func(a):return a.v)}
 profile.vault.append(second)
 profile.vault.append(item.duplicate(true))
 check(ui.adopt_records(profile),"import three heirlooms")
 await purchases(ui)
 await button("found")
 for j in 120:
  await frames(1)
  if game.mode=="battle":break
 check(game.mode=="battle","start from vault")
 if game.mode!="battle":return
 await frames(6)
 var current:Dictionary=JSON.parse_string(game.sim.snapshot())
 check(current.state.get("journey",{}).get("tier")==7 and game.s.gold==400,"trial and starting treasury in world")
 var slot:int=game.catalog.stores.bases[second.base].slot
 check(game.s.items.slots[slot]!=null and game.s.items.slots[slot].heir==7,"carry reaches battle")
 await replacement(ui,saved,index)

func purchases(ui)->void:
 await at_home()
 await button("vault:pick:1")
 await button("vault:buy:0")
 await button("vault:buy:0")
 await button("vault:buy:2")
 await button("vault:buy:4")
 await button("vault:trial:7")
 check(ui.account.choice.carry==1 and ui.records.tree==[2.,0.,1.,0.,1.] and ui.account.choice.trial==7,
  "carry, talents and trial")
 await picture("treasury")
 await button("vault:ask:0")
 await picture("confirm-drop")
 await button("vault:cancel")
 await button("vault:pure")
 check(ui.account.choice.pure and ui.account.choice.trial==7,"pure preserves trials")
 await picture("pure")
 await button("vault:pure")
 await button("page_archive")
 await picture("gallery")
 await button("page_legacy")

func replacement(ui,saved:Dictionary,index:int)->void:
 var book:Dictionary=ui.export_records()
 var belt:Array=saved.state.seats[0].kit.slots
 for i in belt.size():
  if belt[i]!=null:continue
  var spare:Dictionary=belt[index].duplicate(true)
  if i<6:
   spare.base=game.catalog.stores.bases.find_custom(func(b):return b.slot==i)
   spare.set=null
   spare.q=1
   spare.holes=[]
  belt[i]=spare
 if not await resume_private(saved,"win with a full vault"):return
 check(ui.account.result!=null,"settled after replaying a private result")
 if ui.account.result==null:return
 await button("vault:gear:%d"%index)
 check(ui.account.result.eligible.size()==12,"two full rows")
 await button("vault:old:1")
 await picture("replace")
 await button("vault:store")
 check(ui.account.result.stored==1 and ui.account.choice.carry==null and ui.records.vault.size()==3,
  "replace chosen heir")
 check(book.vault[1].base!=ui.records.vault[1].base,"different item")
 await at_home()
 await button("vault:ask:2")
 await button("vault:drop:2")
 check(ui.records.vault.size()==2,"discard")
 ui.records_read=false
 ui.read_records()
 check(ui.records.vault.size()==2 and ui.records.tree[0]==2,"reopen profile")
 var path:=out+"backup.json"
 ui.write_backup(path)
 check(ui.adopt_records({}) and ui.records.vault.is_empty(),"blank private profile")
 ui.read_backup(path)
 check(ui.records.vault.size()==2 and ui.records.tree[0]==2 and ui.records.trial==10,"settings restore the vault")

func waited(ok:Callable,why:String)->bool:
 for j in 450:
  await frames(1)
  if ok.call():
   check(true,why)
   return true
 check(false,why)
 return false

func worker_start()->void:
 var ui=game.hud
 # One bow from a previously won practice game, with its original and reduced rolls.
 var heir:={"heir":{"level":10,"values":[17,6,.7,2.5]},"base":3,"q":3,"lv":3,"set":[0,0],"holes":[null],"keep":false,
  "aff":[{"k":2,"v":11,"t":1},{"k":11,"v":4,"t":3},{"k":7,"v":.45,"t":1},{"k":9,"v":1.5,"t":3}]}
 check(ui.adopt_records({"trial":8,"tree":[1,1,1,1,1],"vault":[heir]}),"load QA career")
 ui.queue_redraw()
 await frames(4)
 await button("vault:trial:5")
 await button("vault:pick:0")
 if not await enter(0,false):return
 game.set_pause(true)
 await frames(6)
 check(game.s.gold==350 and game.s.wood==210,"worker application")
 check(game.s.items.slots[0]!=null and game.s.items.slots[0].heir==10,"worker receives the bow")
 await picture("opening")
 game.set_speed(4)
 game.set_pause(false)
 if not await waited(func():return game.s.step>=105,"worker checkpoint"):return
 game.set_pause(true)
 if not await waited(func():return game.pending_orders.is_empty() and game.sim.outstanding()==0, \
  "pause after checkpoint"):return
 var clock:int=game.s.step
 var gold:int=game.s.gold
 var movie:=out+"found.b3r"
 game.write_record(movie)
 if not await waited(func():return FileAccess.file_exists(movie) and game.pending_orders.is_empty(), \
  "saved with its opening command"):return
 check(game.save_game(0,game.menu),"store campaign")
 if not await waited(func():return game.mode=="menu","back to launcher"):return
 check(ui.adopt_records({}),"empty today's profile")
 game.controls.action("load")
 if not await waited(func():return game.mode=="battle","restore veteran save"):return
 await frames(4)
 check(game.s.step==clock and game.s.gold==gold and game.s.items.slots[0].heir==10,"loaded once without another award")
 game.menu()
 await frames(4)
 ui.open_reel(movie)
 if not await waited(func():return game.viewing(),"launch private replay"):return
 key_event(KEY_5)
 if not await waited(func():return game.s.replay.end,"veteran replay reaches the end"):
  print("clock ",game.s.step," ",game.s.replay)
  return
 check(game.s.replay.error==null and game.s.step==clock and game.s.gold==gold and game.s.items.slots[0].heir==10,
  "profile-independent playback")
 check(ui.records.vault.is_empty() and ui.records.shards==0,"replay leaves archive alone")
 await picture("replayed")

func run(host,path:String)->void:
 game=host
 out=path+"/"
 game.Prefs.put("gfx","ultra")
 game.level=1
 await frames()
 await button("page_legacy")
 check(get_viewport().size==Vector2i(3840,2160) and game.Prefs.now.gfx=="ultra","4K ultra")
 await picture("empty")
 if game.live_qa:await worker_start()
 else:await playbook()
 print("VAULT failures=",failed)
 game.shutdown(0 if not failed else 1)
