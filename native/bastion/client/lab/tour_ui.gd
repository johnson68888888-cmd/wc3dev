# Pictures of the laboratory's own screens after a list of clicks: steps=page0,item1,move0,wait2,shot,...
extends "res://lab/qa.gd"
func run(host,path:String)->void:
 game=host
 folder=path
 while game.lab==null or game.lab.priming or game.mode!="battle":await get_tree().process_frame
 var n:=0
 for a in OS.get_cmdline_user_args():
  if not a.begins_with("steps="):continue
  for s in a.trim_prefix("steps=").split(","):
   if s.begins_with("wait"):await wait(float(s.trim_prefix("wait")))
   elif s=="shot":
    await shot("ui%02d"%n)
    n+=1
   else:
    game.lab.act(s)
    await settled()
 game.shutdown(0)
