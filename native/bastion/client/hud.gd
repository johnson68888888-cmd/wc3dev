# Campaign HUD. All commands are dispatched through the controller, including hotkeys.
extends "res://console/cinema.gd"
var snap:=Vector2.ZERO
var denied:=""
var drag:=false
var origin:=Vector2.ZERO
# The camera stays with the selection.
var trailing:=false

var draw_us:=0
var panel_us:=0

func setup(host,folder:String)->void:
 # The offline layout pass draws all screens once, before it can process any frames.
 if not is_inside_tree():
  super(host,folder)
  return
 live_icons=true
 root=folder
 game=host
 for key in ["splash","portraits-buildings","portraits-units","icons-stones-status","studies","items-basic"]:
  pictures.request(root,key,photos)
 prepare_kit()
 # Resolve the first menu face and the loot star's system fallback while the splash is decoding.
 width_of(NAV[0][1],17,title)
 width_of("✦",9)
 strong.font_weight=700
 strong.font_names=body.font_names
 strong.oversampling=body.oversampling
 ember_core=radial([[0.,Color.WHITE],[1.,Color(1,1,1,0)]])
 ember_core.height=64
 ember_core.fill_from=Vector2(.5,1.15)
 ember_core.fill_to=Vector2(.5,.52)

func _process(_delta:float)->void:
 while pictures.publish():queue_redraw()
 if pictures.active.is_empty():set_process(false)

func _exit_tree()->void:
 pictures.finish()

func _draw()->void:
 var started:=Time.get_ticks_usec()
 buttons.clear()
 hovered_box=Rect2()
 tools_box=Rect2()
 groups_box=Rect2()
 avoid_plate=Rect2()
 tip=[]
 begin()
 if game.mode=="menu":
  if sheet=="" and Words.changed(Prefs.now.lang):
   if not game.reading_scripts():
    get_tree().reload_current_scene.call_deferred()
    return
   queue_redraw.call_deferred()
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
  if game.viewing():
   cinema()
   feedback()
   draw_us=Time.get_ticks_usec()-started
   return
  watch_events()
  read_reports()
  rove()
  if clear_view and not game.dialog and not academy:return
  battle_overlays()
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

# The research tree fills the window but its labels and key caps need the full design width.
func school_panel()->void:
 if not academy:return
 surface_scale=minf(bar_fit(),span.y/900.)
 super()
 surface_scale=1.
 seat(0,0)

func menu_mouse(e:InputEventMouse)->bool:
 pointer_event(e)
 return super(e)

func battle_overlays()->void:
 plan_marks()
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
 report_labels()
 console_bar()
 seat(0,0)
 field_calls()
 allies_panel()

func follow_on()->bool:
 return trailing

# The pointer has left the spot of the press far enough to mean a box.
func boxing()->bool:
 var d:=(pointer-origin).abs()
 return d.x>=13.3 or d.y>=13.3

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
  draw_polygon(PackedVector2Array([Vector2(800+s*100,622),Vector2(800+s*30,600),Vector2(800,600),Vector2(800,622)]),
   PackedColorArray([Color("#241d16"),Color("#34291d"),Color("#34291d"),Color("#241d16")]))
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
 note("academy",box,[{"t":tr("城防与科技"),"key":key_of("academy"),
  "lines":[tr("查看研究、全城升级和进度")]+([tr("正在研究 {0} 项").format([int(state.tech.jobs.size())])] if state.tech.jobs.size()>0 \
   else [])}])

func console_bar()->void:
 console_shell()
 radar()
 if state.company.watch:
  if absf(map_view.bearing)>.005 or absf(map_view.tilt)>.005:chip("north",tr("正北"),Rect2(58,594,38,23),false,
   [{"t":tr("镜头复位"),"key":key_of("north")}])
  observer_bar()
  return
 mini_ops()
 squad_bar()
 well(PANEL)
 selection()
 orb()
 deck()
 command_card()
 personal_orders()

func selection()->void:
 var halls=state.console.workshops
 vital_id=int(state.selected)
 if state.unit!=null:vital_id=int(state.unit.id)
 if state.orders.inspect!=null:vital_id=int(state.orders.inspect.id)
 if state.count<2:
  active_kind=-1
  if halls==null or halls.total<2:roll_row=0
 if state.orders.inspect!=null:enemy_card(state.orders.inspect)
 elif state.count>1 and not state.console.parties.is_empty():group_card()
 elif halls!=null and halls.total>1 and not site.is_empty():ward_card(halls)
 elif not site.is_empty():
  site_card(site)
  if int(site.k) in Ids.halls:hire_rows()
  if site.k==Ids.site("shop"):tx(trade_text(),495,730,12,UP if state.shop else WARM,title)
 elif state.unit==null:idle_card()
 elif picked_hero():
  hero_info()
  kit_column()
 else:troop_card(state.unit)
