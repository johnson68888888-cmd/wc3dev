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

func run(host,path:String)->void:
 game=host
 out=path+"/"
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
