# Opens every exhibit and every move of the laboratory and reports what a visitor would stumble over: buttons on top of
# one another or outside the window, notes that are cut off, bodies out of the picture or behind the panels.
extends "res://lab/qa.gd"
var said:={}

func complain(what:String,where:String)->void:
 failures+=1
 if not said.has(what):said[what]=[]
 said[what].append(where)

func panels(id:String)->void:
 var lab=game.lab
 var view:Rect2=lab.get_viewport_rect().grow(.5)
 var real:Array=lab.buttons.filter(func(b):return b[1]!="block")
 for i in real.size():
  var a:Rect2=real[i][0]
  if not view.encloses(a):complain("outside "+real[i][1],id)
  for j in i:
   if a.grow(-1.).intersects(real[j][0].grow(-1.)):complain("overlap %s/%s"%[real[i][1],real[j][1]],id)
 for m in lab.seen().get("moves",[]):
  if m.has("note") and lab.shows(m) and lab.lines_of(m.note).size()>2:complain("note too long",id)

# A note that explains one button must not lie on another.
func notes(id:String)->void:
 var lab=game.lab
 var held:Vector2=lab.pointer
 for b in lab.buttons.filter(func(b):return b[1].begins_with("move") or b[1] in ["looped","shaking"]):
  lab.told=Rect2()
  lab.pointer=b[0].get_center()
  lab.queue_redraw()
  await RenderingServer.frame_post_draw
  await RenderingServer.frame_post_draw
  if lab.told.size.x<1.:continue
  if not lab.get_viewport_rect().encloses(lab.told):complain("note outside",id+" "+b[1])
  for c in lab.buttons:
   if c[1]!="block" and lab.told.intersects(c[0]):complain("note on "+c[1],id+" "+b[1])
  if not said.has("pictured"):
   said["pictured"]=[id]
   await shot("note")
 lab.pointer=held

# The body from sole to crown must stand in the free part of the picture.
func framing(id:String)->void:
 var lab=game.lab
 var n:Dictionary=lab.lab_state()
 if not n.has("p"):
  if lab.seen().has("unit"):complain("nobody there",id)
  return
 var p:Vector2=lab.spot(n)
 var ground:float=game.world.elevation(p)
 var eye:Camera3D=game.world.cam
 var foot:=eye.unproject_position(Vector3(p.x,ground,p.y))
 var head:=eye.unproject_position(Vector3(p.x,ground+lab.stature(),p.y))
 var low:float=lab.tall
 for b in lab.buttons:
  if b[1]=="block" and b[0].position.x>lab.LEFT and b[0].position.y>lab.tall*.4:low=minf(low,b[0].position.y)
 var share:=(foot.y-head.y)/low
 if foot.y>low or head.y<0. or foot.x<lab.LEFT+8. or foot.x>lab.wide:complain("out of the picture",id+" foot=%s head=%s"%[foot.round(),head.round()])
 elif share<.12:complain("tiny",id+" %.2f"%share)
 elif share>.85:complain("too close",id+" %.2f"%share)

func look_at_it(id:String)->void:
 await RenderingServer.frame_post_draw
 await RenderingServer.frame_post_draw
 panels(id)
 framing(id)

func run(host,path:String)->void:
 game=host
 folder=path
 while game.lab==null or game.lab.priming or game.mode!="battle":await get_tree().process_frame
 var lab=game.lab
 var began:=Time.get_ticks_msec()
 var only:=""
 for a in OS.get_cmdline_user_args():
  if a.begins_with("page="):only=a.trim_prefix("page=")
  if a.begins_with("scale="):lab.get_window().content_scale_factor=float(a.trim_prefix("scale="))
 var count:=0
 for p in lab.book.size():
  if only!="" and lab.book[p].id not in only.split(","):continue
  for g in lab.book[p].groups.size():
   for i in lab.book[p].groups[g].items.size():
    var d:Dictionary=lab.book[p].groups[g].items[i]
    if d.has("missing") or d.has("effect"):continue
    var id:String="%s.%d.%d %s"%[lab.book[p].id,g,i,d.name]
    lab.arena=false
    lab.choose(p,g,i)
    await settled()
    await look_at_it(id)
    await notes(id)
    count+=1
    if not d.has("unit"):continue
    var todo:=["do:walk","do:attack","do:die"]
    for m in d.get("moves",[]).size():
     if not d.moves[m].has("missing") and not lab.is_passive(d.moves[m]):todo.append("move%d"%m)
    todo.append("mode:duel")
    for a in todo:
     lab.act(a)
     await settled()
     await look_at_it(id+" "+a)
     count+=1
 for what in said:print("CRAWL ",what," x",said[what].size(),": "," | ".join(said[what].slice(0,14)))
 print("MEASURE crawl views=",count," seconds=",(Time.get_ticks_msec()-began)*.001," window=",lab.get_viewport_rect().size)
 game.shutdown(0)
