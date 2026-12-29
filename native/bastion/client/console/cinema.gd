# Watch without issuing battle orders. The worker owns the playhead, reconstruction and verification.
extends "res://console/build.gd"
var timeline:=Rect2()
var scrubbing:=false
var at_step:=0

func cinema()->void:
 var tape:Dictionary=state.replay
 zoomed(minf(bar_fit(),span.y/900.))
 place((wide-1600.)*.5,0.)
 var index:=-1
 var vessels:Array=tape.cities
 index=replay_seats(tape,vessels,index)
 ink_plate(Rect2(44,12,240,54))
 round_sock(Vector2(75,39),18.)
 roundel("crest",Vector2(75,39),15.,1.)
 tx(tr("战役回放"),104,39,17,TITLE,title)
 var stage:=tr("第 {0} 波").format([int(state.wave)]) if state.wave>0 else tr("开局")
 if state.trial:stage=tr("演练")
 elif not tape.waves:stage=tr("{0} 城混战").format([vessels.size()])
 elif tape.end:stage=tr("终场")
 rtx(stage,265,39,14,DIM)
 btn("reel_exit",tr("退出回放"),Rect2(1410,17,142,43),false,[tr("返回回放列表"),"Esc"])
 place((wide-1600.)*.5,tall-900.)
 radar()
 replay_track(tape)
 var jump:=tr("{0} 秒").format([int((tape.jump/20.))])
 pick("reel_back",tr("后退 {0}").format([jump]),Rect2(358,830,106,37),false,[tr("后退 {0}").format([
  jump]),tr("左方向键")],true,14)
 btn("reel_play",tr("重新播放") if tape.end else (tr("播放") if tape.paused else tr("暂停")),Rect2(474,829,
  120,39),false,[tr("播放或暂停"),tr("空格")],
  true,tape.error==null and tape.until>0)
 pick("reel_forward",tr("前进 {0}").format([jump]),Rect2(604,830,106,37),false,[tr("前进 {0}").format([
  jump]),tr("右方向键")],true,14)
 tx(tr("倍速"),771,848,15,TITLE,title)
 for i in tape.speeds.size():
  var word:=str(tape.speeds[i])+"×"
  pick("rate:%d"%i,word,Rect2(826+73*i,830,66,37),i==int(tape.index),[tr("以 {0} 播放").format([
   word]),tr("数字键 {0}").format([str(i+1)])],
   tape.error==null and tape.until>0,15)
 rtx(tr("已校验 {0} 处").format([int(tape.checked)]),1524,848,14,UP if tape.end else DIM)
 if index>=0:
  ink_plate(Rect2(332,699,417,48))
  tx(tr("城主 {0}").format([int((index+1))]),350,723,15,TITLE,title)
  for j in 3:
   var x:=431.+100*j
   icon(["gold","wood","kills"][j],Rect2(x,712,22,22))
   tx("%d"%[state.gold,state.wood,state.kills][j],x+29,723,15,INK,numbers)
 if tape.error!=null:
  ink_plate(Rect2(332,629,1219,56))
  tx(fit(Words.message(tape.error),1164.,16),358,657,16,EMBER)
 seat(0.,0.)

func replay_seats(tape:Dictionary,vessels:Array,index:int)->int:
 var row_width:=173.+vessels.size()*100.
 var left:=(1600.-row_width)*.5
 ink_plate(Rect2(left,12,row_width,54))
 tx(tr("视角"),left+19,39,15,TITLE,title)
 pick("eye:all",tr("全图"),Rect2(left+67,22,91,34),tape.eye==null,[tr("全图"),tr("显示整张地图的战况")],true,14)
 for i in vessels.size():
  var city:Dictionary=vessels[i]
  var active:bool=city.id==tape.eye
  if active:index=i
  var box:=Rect2(left+166+i*100,22,91,34)
  var label:=tr("城主 {0}").format([int((i+1))])
  note("eye:%d"%city.id,box,[label,(tr("已失守") if city.out else tr("第 {0} 队").format([int(city.team)])),tr("查看这座城的视野")])
  plate(box,box.has_point(pointer),active)
  jewel(box.position.x+15,39,4.2,Color8(city.color[0],city.color[1],city.color[2]))
  tx(label,box.position.x+30,39,14,DIM if city.out else (LIGHT if active else INK))
 return index

func replay_track(tape:Dictionary)->void:
 ink_plate(Rect2(332,754,1219,131))
 var label:=fit(game.review_file.get_file(),530.,15,strong)
 tx(label,358,779,15,TITLE,strong)
 var status:=tr("已播完") if tape.end else (tr("已暂停") if tape.paused else tr("播放中"))
 if tape.goal!=null:status=tr("正在跳转至 {0}").format([reel_clock(tape.goal)])
 if tape.error!=null:status=tr("校验未通过")
 if scrubbing:status=tr("跳转至 {0}").format([reel_clock(at_step)])
 tx(status,910,779,14,EMBER if tape.error!=null else LIGHT)
 rtx(reel_clock(state.step)+"  /  "+reel_clock(tape.until),1525,779,17,INK,numbers)
 var rail:=Rect2(359,804,1164,7)
 timeline=window_box(rail)
 var progress:=float(state.step)/maxf(1.,tape.until)
 var spot:float=rail.position.x+progress*rail.size.x
 well(rail.grow(1.))
 draw_rect(Rect2(rail.position,Vector2(spot-rail.position.x,7.)),GOLD)
 jewel(spot,807.5,7.,LIGHT)
 var hitbox:=rail.grow(10.)
 note("reel_seek",hitbox)
 if scrubbing or hitbox.has_point(pointer):
  var target:float=clampf(pointer.x,rail.position.x,rail.end.x)
  jewel(target,807.5,6.,INK)
  var mark:=reel_clock(step_at(mouse))
  var mark_x:=clampf(target,410.,1472.)
  ink_plate(Rect2(mark_x-46,763,92,31))
  tx(mark,mark_x,779,15,INK,numbers,true)

func step_at(pos:Vector2)->int:
 return roundi(clampf((pos.x-timeline.position.x)/maxf(1.,timeline.size.x),0.,1.)*game.s.replay.until)

func review_action(id:String)->void:
 var tape:Dictionary=game.s.replay
 var cursor:int=int(tape.goal) if tape.goal!=null else int(game.s.step)
 if id=="reel_exit":game.menu()
 elif id=="reel_play":game.set_pause(not tape.paused)
 elif id=="reel_back" or id=="reel_forward":
  game.review({"action":"seek","step":clampi(cursor+int(tape.jump)*(-1 if id=="reel_back" else 1),0,int(tape.until))})
 elif id.begins_with("rate:"):game.set_speed(int(id.get_slice(":",1)))
 elif id.begins_with("eye:"):
  game.review({"action":"eye","seat":null if id=="eye:all" else int(id.get_slice(":",1))})

func review_input(e:InputEvent)->void:
 if e is InputEventKey:
  if not e.pressed or e.alt_pressed or e.ctrl_pressed:return
  if e.keycode==KEY_LEFT:review_action("reel_back")
  elif e.keycode==KEY_RIGHT:review_action("reel_forward")
  elif e.echo:return
  elif e.keycode==KEY_ESCAPE:review_action("reel_exit")
  elif e.keycode==KEY_SPACE:review_action("reel_play")
  elif e.keycode>=KEY_1 and e.keycode<KEY_1+game.s.replay.speeds.size():game.set_speed(e.keycode-KEY_1)
  elif e.keycode==KEY_F11:game.controls.action("full")
  return
 if not e is InputEventMouse:return
 pointer=e.position
 pointer_event(e)
 var id:=hit(pointer)
 if e is InputEventMouseMotion:
  if scrubbing:at_step=step_at(pointer)
  else:game.controls.moved(e,id,true)
  if scrubbing or id=="reel_seek":queue_redraw()
  return
 if not e is InputEventMouseButton:return
 if not e.pressed:
  if e.button_index==MOUSE_BUTTON_LEFT and scrubbing:
   scrubbing=false
   game.review({"action":"seek","step":step_at(pointer)})
   queue_redraw()
  else:game.controls.released(e,true)
  return
 match e.button_index:
  MOUSE_BUTTON_LEFT:
   if id=="reel_seek":
    scrubbing=true
    at_step=step_at(pointer)
    queue_redraw()
   elif id=="map":
    game.controls.mini_drag=true
    game.world.radar_to(game.controls.over_map(pointer))
    game.controls.aim()
   else:review_action(id)
  MOUSE_BUTTON_MIDDLE:
   game.controls.pan=true
   game.controls.orbiting=e.ctrl_pressed
  MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN:
   if id=="":game.world.wheel(pointer,pow(1.12,Prefs.of("camSpeed")*(-1. if e.button_index==MOUSE_BUTTON_WHEEL_UP
    else 1.)))
