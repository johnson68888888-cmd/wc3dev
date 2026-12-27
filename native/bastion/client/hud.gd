# Campaign HUD. All commands are dispatched through the controller, including hotkeys.
extends "res://console/build.gd"
var snap:=Vector2.ZERO
var denied:=""
var drag:=false
var origin:=Vector2.ZERO
var ping:=Vector2.ZERO
var ping_until:=0

var draw_us:=0
var panel_us:=0

func _draw()->void:
 var started:=Time.get_ticks_usec()
 buttons.clear()
 tip=[]
 begin()
 if game.mode=="menu":
  if page_open!="":launcher_page()
  elif sheet_open:chart_panel()
  else:menu()
  if sheet!="":modal()
 elif game.mode=="loading":
  loading_page()
 else:
  state=game.s
  map_view=game.world
  rules=map_view.rules
  site=game.selected()
  watch_events()
  rove()
  if clear_view and not game.dialog and not academy:return
  ground_marks()
  order_marks()
  if placing<0 and not drag:outpost_marks()
  drops()
  cast_titles()
  target_marks()
  herald_shade()
  if not state.company.watch:
   left_side()
   hero_tag()
   supplies()
  top()
  console_bar()
  seat(0,0)
  field_calls()
  allies_panel()
  var panel_start:=Time.get_ticks_usec()
  siege_bar()
  panel_us=Time.get_ticks_usec()-panel_start
  chronicle_panel()
  bag_panel()
  gift_panel()
  school_panel()
  herald_banner()
  if game.dialog:modal()
 feedback()
 draw_us=Time.get_ticks_usec()-started
 seat(0,0)

func ground_marks()->void:
 for b in state.sites:
  var d:=plan_for(b.k,b.tier)
  var p:=Vector2(b.x,b.z)
  var live:bool=b.progress>=1.
  if b.id==state.selected:outline(p,dims(d,b.vertical),LIGHT)
  if not live or b.hp<b.max or b.id==state.selected:
   var pt:Vector2=map_view.pixel(p,d.height*(.19+.81*b.progress)+.34)
   bar(Rect2(pt.x-41,pt.y,82,9),b.hp/b.max if live else b.progress,(Prefs.tint("good") if b.own else BLUE if b.ally else Prefs.tint("bad")) if live else WARM)
  if b.id==state.selected and b.rally!=null:
   var end:Vector2=map_view.pixel(Vector2(b.rally[0],b.rally[1]))
   draw_dashed_line(map_view.pixel(p),end,GOLD,2.)
   jewel(end.x,end.y,7,LIGHT)
 if placing>=0:
  var msg:=preview_wall(snap,placing,denied)
  var x:=clampf(pointer.x,160.,wide-160.)
  var y:=clampf(pointer.y+46,100.,tall-310.)
  draw_rect(Rect2(x-135,y-18,270,36),Color("#0e0b09ed"))
  tx(msg,x,y,16,UP if denied.is_empty() else EMBER,body,true)
 if drag:
  var rec:=Rect2(origin,pointer-origin).abs()
  draw_rect(rec,Color("#a3e2a82b"))
  draw_rect(rec,UP,false,1.)
 var t:float=(ping_until-Time.get_ticks_msec())/550.
 if t>0.:draw_arc(map_view.pixel(ping),7.+t*17.,0.,TAU,36,EMBER if hostile_ping else UP,2.,true)

func console_shell()->void:
 bottom()
 var l:=-at.x
 var box:=Rect2(l,622,wide,278)
 for i in 6:draw_rect(Rect2(l,622-i*3.,wide,3.),Color(0,0,0,.34-.055*i))
 grad(box,Color("#241d16"),Color("#0f0d0b"))
 draw_rect(Rect2(l,621,wide,1),Color.BLACK)
 draw_rect(Rect2(l,622,wide,1.4),Color("#a5834b"))
 draw_rect(Rect2(l,624.4,wide,1.4),Color(0,0,0,.85))
 draw_rect(Rect2(l,627,wide,1.2),Color(GOLD,.55))
 draw_rect(Rect2(l,629,wide,1),Color(0,0,0,.6))
 draw_rect(Rect2(l,897,wide,1),Color(GOLD,.3))
 # Two metal wings rise to the crest.
 for s in [-1.,1.]:
  draw_polygon(PackedVector2Array([Vector2(800+s*100,622),Vector2(800+s*30,600),Vector2(800,600),Vector2(800,622)]),PackedColorArray([Color("#241d16"),Color("#34291d"),Color("#34291d"),Color("#241d16")]))
  draw_line(Vector2(800+s*100,622),Vector2(800+s*28,599),Color("#a5834b"),1.4,true)
  draw_line(Vector2(800+s*82,622),Vector2(800+s*28,606),Color(GOLD,.4),1.,true)

func orb()->void:
 var c:=Vector2(800,607)
 var box:=Rect2(774,581,52,52)
 var hot:=box.has_point(pointer)
 if state.tech.jobs.size()>0 or hot:
  for i in 4:draw_circle(c,27.+i*3.,Color(WARM,.09),true,-1.,true)
 round_sock(c,26.)
 icon("study:orb",Rect2(c-Vector2(19,19),Vector2(38,38)))
 draw_arc(c,26.,0.,TAU,96,LIGHT if hot or academy else GOLD,1.8,true)
 var job:=0.
 for j in state.tech.jobs:job=maxf(job,(state.step-j.begin)/(j.end-j.begin))
 if job>0.:draw_arc(c,23.,-PI*.5,-PI*.5+TAU*job,96,WARM,2.6,true)
 note("academy",box,[{"t":"城防与科技","key":key_of("academy"),"lines":["查看研究、全城升级和进度"]+(["正在研究 %d 项"%state.tech.jobs.size()] if state.tech.jobs.size()>0 else [])}])

func console_bar()->void:
 console_shell()
 radar()
 if state.company.watch:
  if absf(map_view.bearing)>.005 or absf(map_view.tilt)>.005:chip("north","正北",Rect2(58,594,38,23),false,[{"t":"镜头复位","key":key_of("north")}])
  observer_bar()
  return
 mini_ops()
 squad_bar()
 well(PANEL)
 selection()
 orb()
 deck()
 command_card()

func selection()->void:
 if state.count<2:
  active_kind=-1
  roll_row=0
 if state.orders.inspect!=null:enemy_card(state.orders.inspect)
 elif state.count>1 and not state.console.parties.is_empty():group_card()
 elif not site.is_empty():
  site_card(site)
  if int(site.k) in Ids.halls:hire_rows()
  if site.k==Ids.site("shop"):tx(trade_text(),495,730,12,UP if state.shop else WARM,title)
 elif state.unit==null:idle_card()
 elif picked_hero():
  hero_info()
  kit_column()
 else:troop_card(state.unit)
