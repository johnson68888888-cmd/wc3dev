# Contact details are local to the team.
extends "res://tactics/deputy.gd"
@onready var COMPANY_NAMES:=[tr("苍蓝军"),tr("青藤军"),tr("赤焰军"),tr("紫荆军"),tr("金狮军"),tr("碧海军"),tr("蔷薇军"),tr("银鹰军")]
var company_open:=true
var marking:=false

func livery(id:int)->Color:
 var rgb:Array=game.s.company.flags[id].rgb
 return Color8(int(rgb[0]),int(rgb[1]),int(rgb[2]))

func city_name(id:int)->String:
 var f:Dictionary=game.s.company.flags[id]
 if not f.city:
  if f.guard:return tr("野外守军")
  for route in game.s.company.columns:
   if route.seat==id:return tr("{0}路尸潮").format([BEARINGS[int(route.side)]])
  return tr("尸潮")
 if game.s.seat==id:return tr("你的城池")
 var c:=livery(id)
 for i in FLAGS.size():
  if c.is_equal_approx(FLAGS[i]):return COMPANY_NAMES[i]
 return tr("友军") if f.ally else tr("敌军")

func ally_by_id(id:int)->Dictionary:
 for contact in game.s.company.allies:
  if contact.id==id:return contact
 return {}

func ping_controls(y:float)->void:
 btn("point_call",tr("标记地点"),Rect2(1189,y,180,36),marking,[tr("标记地点"),tr("点击战场或小地图，通知有余力的盟友支援。")])
 btn("aid_call",tr("请求支援"),Rect2(1378,y,184,36),false,[tr("请求支援"),tr("请盟友派兵支援你的指挥中心。")])

func allies_panel()->void:
 if not state.company.multiple or academy:return
 right_side()
 seat(at.x,-34.)
 var n:int=state.company.allies.size()
 var help:=false
 for c in state.company.allies:
  if c.id!=state.seat and (c.hurt or c.ping!=null and c.ping.help):help=true
 # The deputy list needs the same corner. A plain button stays, so calls for help are still seen.
 if not company_open or deputy_open:
  btn("company",tr("盟军求援") if help else tr("队伍"),Rect2(1464,85,116,39),help)
  return
 var members_only:bool=n==1 and state.company.war
 var height:int=63+54*(n if not members_only else state.company.flags.filter(func(f):return f.city).size())
 var can_help:bool=n>=2 and not state.company.watch
 var box:=Rect2(1171,84,409,height+(50 if can_help else 0))
 frame(box)
 note("block",box)
 tx(tr("战场各方") if members_only else tr("我方城池"),1191,112,20,TITLE,title)
 btn("company",tr("收起"),Rect2(1492,96,70,32))
 line(1189,138,373)
 var y:=139
 if members_only:
  for i in state.company.flags.size():
   var f:Dictionary=state.company.flags[i]
   if not f.city:continue
   jewel(1200,y+26,7,livery(i))
   tx(city_name(i),1220,y+26,17,INK,title)
   tx(HOUSES[int(f.team)-1],1379,y+26,16,DIM)
   tx(tr("本方") if i==state.seat else tr("对手"),1502,y+26,16,UP if f.ally else EMBER)
   y+=54
  return
 for c in state.company.allies:
  contact_row(y,c)
  y+=54
 if can_help:ping_controls(y+5)

func contact_row(y:int,c:Dictionary)->void:
 var me:bool=c.id==state.seat
 var hot:=Rect2(1184,y,382,53)
 var id:=str(int(c.id))
 if hot.has_point(pointer):draw_rect(hot,Color(1.,.9,.7,.05))
 note("jump"+id,hot,[tr("定位 {0}").format([city_name(c.id)]),tr("点击将镜头移到这座城。")])
 jewel(1198,y+16,6,livery(c.id))
 tx(city_name(c.id),1212,y+16,16,TITLE,title)
 if c.dead:
  tx(tr("已失守"),1320,y+26,16,EMBER)
  line(1190,y+53,370)
  return
 tx(tr("{0} 兵").format([int(c.men)]),1284,y+16,14,INK)
 bar(Rect2(1193,y+32,87,10),c.hp/maxf(c.max,1.),UP if me else BLUE)
 tx("%d / %d"%[ceili(c.hp),ceili(c.max)],1288,y+36,13,DIM)
 if not me and not state.company.watch:
  btn("give_g"+id,tr("金 50"),Rect2(1377,y+10,56,32),false,[tr("赠送金币"),tr("送出 50 金币，按住 Shift 送出 250 金币。")],
   false,state.gold>=50)
  btn("give_w"+id,tr("木 20"),Rect2(1438,y+10,56,32),false,[tr("赠送木材"),tr("送出 20 木材，按住 Shift 送出 100 木材。")],
   false,state.wood>=20)
  btn("grant"+id,tr("收回") if c.grant else tr("授权"),Rect2(1499,y+10,64,32),c.grant,
   [tr("收回指挥权") if c.grant else tr("授权守城"),tr("允许该盟友调用你在附近的普通部队守城。"),tr("你手动指挥过的部队仍保留 30 秒。")])
 var alarm:String=tr("求援") if c.ping!=null and c.ping.help else tr("遇袭") if c.hurt else ""
 if alarm!="":tx(alarm,1346,y+16,13,EMBER)
 if me:tx(tr("本方"),1501,y+27,16,LIGHT)
 line(1190,y+53,370)

func field_calls()->void:
 if not state.company.multiple:return
 for c in state.company.allies:
  if c.ping==null:continue
  var request:Dictionary=c.ping
  var q:=Vector2(request.p[0],request.p[1])
  var ink:=EMBER if request.help else LIGHT
  var pt:Vector2=map_view.pixel(q)
  var radius:=9.+fmod(state.step-request.step,25.)*.48
  var mini:Vector2=MAP.get_center()+q*MAP.size/map_view.span
  draw_arc(mini,radius*.54,0,TAU,24,ink,2.,true)
  jewel(mini.x,mini.y,4.,ink)
  if pt.x>110 and pt.x<wide-110. and pt.y>136 and pt.y<tall-300.:
   draw_arc(pt,radius,0,TAU,32,ink,2.,true)
   var box:=Rect2(pt.x-86,pt.y-52,172,28)
   var words:=tr("{0}请求支援") if request.help else tr("{0}标记此处")
   draw_rect(box,Color("#100c09ed"))
   caption(words.format([city_name(c.id)]),box,16,ink)
 if marking:
  tx(tr("点击战场或小地图标记地点    右键取消"),wide*.5,196,19,LIGHT,title,true)

func company_action(id:String)->bool:
 if id=="company":
  company_open=deputy_open or not company_open
  deputy_open=false
 elif id=="point_call":
  var ready:=not marking
  game.controls.cancel()
  marking=ready
 elif id=="aid_call":
  send_point(Vector2(game.s.home[0],game.s.home[1]),true)
 elif id.begins_with("jump"):
  var c:=ally_by_id(int(id.substr(4)))
  if not c.is_empty():game.controls.tracking(c.p)
 elif id.begins_with("grant"):
  var c:=ally_by_id(int(id.substr(5)))
  if not c.is_empty():game.order({"op":"authorize","seat":int(c.id),"enabled":not c.grant})
 elif id.begins_with("give_"):
  var n:=5 if Input.is_key_pressed(KEY_SHIFT) else 1
  var gold:=n*50 if id[5]=="g" else 0
  var wood:=n*20 if id[5]=="w" else 0
  var target:=int(id.substr(6))
  game.order({"op":"send_resources","to":target,"gold":gold,"wood":wood},say.bind(tr("已赠送给{0}").format([
   city_name(target)])))
 else:return false
 return true

func send_point(p:Vector2,help:bool)->void:
 marking=false
 game.order({"op":"signal","p":[p.x,p.y],"help":help},say.bind(tr("已向盟友求援") if help else tr("已通知盟友")))

func observer_bar()->void:
 well(Rect2(328,635,1213,257))
 tx(tr("正在观战"),356,676,26,TITLE,title)
 var together:bool=state.company.allies.any(func(c):return not c.dead)
 tx(tr("指挥中心已失守，盟友获胜仍算你赢。") if together else tr("己方城池已全部失守，可继续观看战斗。"),356,722,16,INK)
 tx(tr("拖动小地图或点击盟友查看战况，仍可暂停和调速。"),356,754,14,DIM)
 var x:=356
 for c in state.company.allies:
  if c.dead:continue
  btn("jump"+str(int(c.id)),city_name(c.id),Rect2(x,794,132,46))
  x+=142
