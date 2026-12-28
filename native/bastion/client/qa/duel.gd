# One hero's casts on the training ground at chosen seconds, between two steps where asked, near and from battle height.
# duel hero=2 slots=0,1,4 at=0.1,0.3 zoom=9,26 effects=windNova:3.5:.55 shows a passive effect beside the hero.
extends "res://qa.gd"
var w

func list(id:String,other:Array)->Array:
 for a in OS.get_cmdline_user_args():
  if a.begins_with(id+"="):return Array(a.trim_prefix(id+"=").split(","))
 return other

func run(host,path:String)->void:
 game=host
 out=path+"/"
 for i in 400:
  await frames(1)
  if game.mode=="menu":break
 var hero:=int(list("hero",["2"])[0])
 action("choose")
 await frames()
 action("drill"+str(Ids.heroes[hero]))
 for i in 200:
  await frames(1)
  if game.mode=="battle":break
 w=game.world
 game.controls.action("talents")
 await frames()
 game.controls.action("talents")
 var e:=InputEventKey.new()
 e.pressed=true
 e.keycode=KEY_F10
 game._input(e)
 await frames(3)
 var start:String=game.sim.snapshot()
 var beats:=list("at",["0.1","0.3","0.6"]).map(func(v):return float(v))
 for slot in list("slots",["0"]) if list("effects",[]).is_empty() else []:
  game.sim.restore(start)
  game.enter()
  game.paused=true
  var goal:Array=[game.s.leader.x+float(list("goal",["4.6"])[0]),game.s.leader.z+float(list("ahead",["4"])[0])]
  game.order({"op":"cast","slot":int(slot),"p":goal})
  if not list("walk",[]).is_empty():
   game.sim.advance(8)
   var troop:=PackedInt32Array([int(game.s.leader.id)])
   check(game.order({"op":"order","ids":troop,"mode":"move","p":[game.s.leader.x-9.,game.s.leader.z+6.],"add":false}),"walk")
  await series("cast"+str(slot),beats)
 for row in list("effects",[]):
  var part:Array=Array(str(row).split(":"))
  await passive(part[0],float(part[1]),float(part[2]),beats)
 print("DUEL failures=",failed)
 game.shutdown(0 if failed==0 else 1)

func series(id:String,beats:Array)->void:
 var from:int=game.s.step
 for t in beats:
  var to:float=from+t*20.
  while game.s.step<ceili(to-.001):
   game.sim.advance(1)
   game.refresh(true)
  await view("%s-%03d"%[id,roundi(t*100.)],game.s.step-to)

func passive(key:String,r:float,life:float,beats:Array)->void:
 var h:Dictionary=game.s.leader
 var way:=Vector2(sin(h.yaw),cos(h.yaw))
 for t in beats:
  var step:=ceili(t*20.-.001)
  var p:=Vector2(h.x,h.z)
  var q:=p+way*(2.2 if key!="bloodFront" else 4.)
  if key in ["bladeWave","windNova"]:p=q
  game.s.effects=[{"id":77,"key":key,"p":[p.x,p.y],"q":[q.x,q.y],"radius":r,"start":int(game.s.step)-step,"life":ceili(life*20.),"seat":0}]
  w.current.effects=game.s.effects
  await view("%s-%03d"%[key,roundi(t*100.)],step-t*20.)

func view(id:String,back:float)->void:
 var h:Dictionary=game.s.leader
 for z in list("zoom",["9","26"]):
  w.focus=Vector2(h.x,h.z)
  w.zoom=float(z)
  game.hud.follow=-1
  game.controls.aim()
  await frames(2)
  # The frame loop would draw the newest step.
  game.mode="still"
  game.hud.hide()
  w.signs.hide()
  w.animate(back)
  await frames(2)
  check(get_viewport().get_texture().get_image().save_jpg(out+id+"-z"+str(z)+".jpg",.94)==OK,id)
  game.mode="battle"
