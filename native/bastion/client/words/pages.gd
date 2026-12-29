# Draw the actual pages and record the final text after wrapping and fitting.
extends "res://hud.gd"
var dump:={}
var count:=0
var errors:={}
var screen:=""
var labels:=[]

func start(key:String)->void:
 tips()
 begin_page(key)

func begin_page(key:String)->void:
 lines_on_page.clear()
 screen=key
 labels=[]
 dump[key]=labels
 buttons.clear()
 begin()

var notes:=[]
var layer_id:=0
var bounds:=Rect2()

func live_portrait(_k:int,_box:Rect2)->bool:return false

func note(id:String,box:Rect2,help:=[])->void:
 super(id,box,help)
 if not help.is_empty():notes.append([box,help])

func rich(id:String,box:Rect2,make:Callable)->void:
 super(id,box,make)
 var spec:Dictionary=make.call()
 if not spec.is_empty():notes.append([box,[],spec])

func rich_tip(box:Rect2,d:Dictionary)->void:
 layer_id+=1
 super(box,d)
 bounds=Rect2()

func bordered_panel(box:Rect2,reach:float,top:Color,low:Color,edge:Color)->void:
 super(box,reach,top,low,edge)
 if screen.begins_with("tips/"):bounds=box

func boss_choice()->void:
 layer_id+=1
 super()

func tips()->void:
 if notes.is_empty():return
 begin_page("tips/"+screen)
 for row in notes:
  layer_id+=1
  if row.size()>2:rich_tip(row[0],row[2])
  else:tooltip(row[0],row[1])
  bounds=Rect2()
 notes.clear()

var lines_on_page:=[]
var caption_box:=Rect2()
var checks:=0

func caption(s:String,box:Rect2,n:int,col:Color,font:Font=body)->void:
 caption_box=box
 super(s,box,n,col,font)
 caption_box=Rect2()

func tx(s:String,x:float,y:float,n:=16,col:=INK,font:Font=body,mid:=false)->void:
 labels.append(s)
 count+=1
 if Words.english and not s.is_empty():
  n=maxi(n,11)
  var w:=width_of(s,n,font)
  var left:=x-w*.5 if mid else x
  var label:=Rect2(left,y-n*.37,w,n*.74)
  check_box(s,label,mid)
  check_text(s,font)
  for prior in lines_on_page:
   if prior[1]==layer_id and prior[2]!=s and label.intersection(prior[0]).size.x>1.5:
    errors[screen+" overlap: "+prior[2]+" / "+s]=true
  lines_on_page.append([label,layer_id,s])
 super(s,x,y,n,col,font,mid)

func check_text(s:String,font:Font)->void:
 if screen=="settings/ui" and s=="中文":return
 for j in s.length():
  var cp:=s.unicode_at(j)
  if (cp<32 or cp>126) and s[j] not in "·×→…—":errors[screen+" untranslated: "+s]=true
  if not font.has_char(cp):errors[screen+" missing glyph: "+s[j]]=true

func check_box(s:String,label:Rect2,mid:bool)->void:
 var area:=bounds if bounds.has_area() else caption_box
 if not area.has_area() and mid:
  var center:=label.get_center()+at
  for i in range(buttons.size()-1,-1,-1):
   var box:Rect2=buttons[i][0]
   var delta:=box.get_center()/fitted-center
   if absf(delta.x)<1. and absf(delta.y)<2.:
    area=Rect2(box.position/fitted-at,box.size/fitted)
    break
 if area.has_area():
  checks+=1
  if label.position.x<area.position.x or label.end.x>area.end.x:
   errors["%s overflow %s (%d / %d)"%[screen,s,label.size.x,area.size.x]]=true
 if not Rect2(-.5,-.5,wide+1,tall+1).encloses(Rect2(label.position+at,label.size)):
  errors[screen+" outside screen: "+s]=true

func heading_words()->Array:
 var words:=super()
 if Words.english:check_text(words[1],title)
 return words

func check_fonts()->void:
 if not Words.english:return
 var chars:="·×→…—"
 for i in range(32,127):chars+=String.chr(i)
 for font in [body,strong,title,brush,numbers]:check_text(chars,font)

func _draw()->void:
 if not dump.is_empty():return
 check_fonts()
 start("title")
 menu()
 game.choosing=true
 start("heroes")
 menu()
 game.choosing=false
 game.apocalypse=true
 start("siege")
 menu()
 game.apocalypse=false
 start("map")
 chart_panel()
 start("brief")
 opened_at=1
 loading_page()
 for row in TABS:
  settings_tab=row[0]
  start("settings/"+settings_tab)
  settings_sheet()
 for key in ["legacy","rules","guide","reels"]:
  page_open=key
  start(key)
  launcher_page()
 page_open="archive"
 for row in BOOKS:
  book=row[0]
  start("archive/"+book)
  launcher_page()
 lobby_pages()
 battle()
 more()
 tips()

func lobby_pages()->void:
 start("extra/saves")
 game.slots[1]={"meta":{"time":1,"map":"中央练习场","grade":"普通","wave":1,"hero":2}}
 saves_sheet()
 game.slots[1]=null
 lords_page=true
 for i in [1,2,3]:
  choose_format(i)
  start("extra/lobby/"+str(i))
  chart_panel()
 for i in 5:
  start("extra/popup/"+str(i))
  editing=i
  row_open=0
  popup_values()
 choose_format(0)
 lords_page=false
 start("extra/discovered")
 var d:Dictionary=game.catalog.stores
 for leg in d.legends:records.codex.append("leg:"+str(leg.key))
 for group in d.sets:
  for i in group.pieces.size():records.codex.append("set:%s:%d"%[group.key,i])
 for artifact in d.artifacts:records.codex.append(artifact.codexId)
 records.codex.append("blade")
 gear_book()

func battle()->void:
 game.mode="battle"
 game.sim.trial(Ids.heroes[0])
 game.sim.command('{"op":"gear","cmd":{"act":"practice"}}')
 game.sim.command('{"op":"gear","cmd":{"act":"sweep","min":0}}')
 state=JSON.parse_string(game.sim.summary())
 state.items=JSON.parse_string(game.sim.cargo())
 game.s=state
 rules=game.catalog
 start("gear")
 kit_column()
 for i in 12:
  if state.items.slots[i]!=null:
   rich_tip(slot_box(i),slot_tip(i))
   set_bench(i)
 start("market")
 store_card()
 for i in 3:rich_tip(cell(i),goods_tip(i))
 for key in ["autoGear","socket","promote","reroll"]:
  start("smith/"+key)
  forge=key
  workshop()
 for key in ["ready","materials","wish"]:
  start("drawer/"+key)
  drawer=key
  forge=""
  bag_panel()
 start("pause")
 pause_sheet()
 state.status=1
 start("end")
 end_page()
 state.trial=false
 state.company.score=123
 state.company.run={"kills":[1,2,3],"items":[2,3,4],"dealt":64,"taken":34,"crowd":24,
  "gold":[100,10],"wood":[20,15],"built":5,"lost":1,"leaks":[0,1]}
 start("score")
 end_page()

func more()->void:
 state.status=0
 state.trial=true
 map_view={"muted":false}
 start("extra/top")
 top()
 start("extra/hero")
 hero_info()
 skill_bar()
 state.contracts.court=true
 state.contracts.forge=true
 build_tab="奥术"
 if build_tab!="arcane":errors["court category"]=true
 for k in tabs():
  start("extra/build/"+k)
  build_tab=k
  build_card()
 academy=true
 for i in 2:
  start("extra/school/"+str(i))
  topic=i*2
  school_panel()
 for k in Ids.heroes:
  game.sim.trial(k)
  state=JSON.parse_string(game.sim.summary())
  state.items=JSON.parse_string(game.sim.cargo())
  game.s=state
  start("extra/hero/"+str(k))
  hero_info()
  skill_bar()
  kit_column()
