# Decide which order fits the target and show its marker in the input frame.
extends "res://tactics/orders.gd"

# The marker shows at once. The simulation may still be busy with the last step.
func go_to(p:Vector2,queued:=false,kind:="move",friend:=0)->void:
 var c:=chosen()
 if c[0]==0:
  var list:=alike().filter(trains)
  if list.is_empty():return
  var cmd:={"op":"rally","p":[p.x,p.y]}
  if friend>0:cmd.unit=friend
  if not game.order(cmd,after_order()):return
 elif not game.order({"op":"move","p":[p.x,p.y],"kind":kind,"queued":queued},after_order()):return
 game.world.signs.order(p,kind=="assault")

func strike(id:int,p:Vector2,queued:bool)->void:
 if not game.order({"op":"attack","id":id,"queued":queued},after_order()):return
 game.world.signs.order(p,true)

# Submission is not acceptance. Only an accepted order made during pause may restart the clock.
func after_order()->Callable:
 return resume if game.paused else Callable()

# A direct order starts a paused battle again.
func resume()->void:
 if not game.paused or game.qa and not game.live_qa:return
 game.set_speed(1)
 game.set_pause(false)

func issue_at(p:Vector2,queued:bool)->void:
 var w=game.world
 var kind:String=ui.intent
 if not queued:ui.intent=""
 var target:Vector2=w.ground(p)
 var many:=men()
 var foe:=-actor_at(p,true) if kind in ["","assault"] else 0
 if foe>0 and many>0:
  var at:Vector2=game.sim.whereabouts(foe)
  strike(foe,at if at.is_finite() else target,queued)
  return
 if kind=="" and foe==0:
  var drop:=drop_at(p)
  if drop>=0 and ui.picked_hero():
   gear_event("loot%d"%drop)
   resume()
   return
 var b:={}
 var friend:=actor_at(p) if kind=="" and many==0 else 0
 if kind in ["","assault"]:
  if friend>0:
   var at:Vector2=game.sim.whereabouts(friend)
   if at.is_finite():target=at
  else:b=site_at(p)
 if not b.is_empty() and many>0:
  if b.hostile:
   strike(int(b.id),Vector2(b.x,b.z),queued)
   return
  if kind=="" and b.own and b.seats>0:target=Vector2(b.x,b.z)
 var i:int=w.field.monuments.pick(p) if w.field.monuments else -1
 if i>=0 and many>0 and b.is_empty():
  var d:Dictionary=w.field.monuments.rows[i]
  target=Vector2(d.x,d.z)
 go_to(target,queued,"move" if kind.is_empty() else kind,friend)

# Everybody on the player's side sees where to look.
func call_out(p:Vector2)->void:
 var now:=Time.get_ticks_msec()
 if now-called<3000:return
 called=now
 game.world.signs.alerts.append([p,game.s.step])
 game.world.signs.order(p,false)
 if game.s.company.multiple:game.order({"op":"signal","p":[p.x,p.y],"help":false},ui.say.bind(tr("你发出了信号")))
 else:ui.say(tr("你发出了信号"))
