# The campaign page: the strip of maps, the deployment chart and the bar that starts the battle.
# The chart is generated from the same cell masks that accept the command centre in Rust.
extends "res://world/chart.gd"

func page_foot()->void:
 if allowed.is_empty():lay_chart()
 watch_sketch()
 launch_bar()

func map_act(id:String)->bool:
 if typing and id!="seed":leave_seed()
 if id in ["new","back"]:
  if id=="back" and sheet_open:
   if not roster_act(id):lords_page=false
   return true
  if not game.sim and not game.load_catalog():return true
  game.choosing=false
  game.apocalypse=false
  opponent=0
  sheet_open=true
  lay_chart()
  return true
 opened_at=0
 if id=="load" or id=="found":loading_as=id
 if id in ["five","invasion","mass","arena"] or id.begins_with("drill"):
  loading_as=id
  if id!="arena":return false
  sheet_open=false
  game.open_game(id)
  return true
 if not sheet_open and (id!="found" or page_open==""):return false
 return deployment_action(id)

func deployment_action(id:String)->bool:
 if roster_act(id):
  if id.begins_with("format"):lords_page=id!="format0"
 elif option_act(id):land_changed()
 elif id=="single" or id=="double":
  split_columns=with_horde and id=="double"
  if not split_columns:rival_columns=false
 elif id=="joint" or id=="rivals":rival_columns=split_columns and id=="rivals"
 elif id=="standard_map":
  if front<0:
   var kept:int=own_land.seed
   own_land=FIRST_LAND.duplicate()
   own_land.seed=kept
   sky=0
   fog_enabled=true
   land_changed()
  else:region_select(front)
 elif id=="found":
  if not allowed_to_start() or not settled():return true
  if participants().size()>1:home=location(towns[local_town()].spot)
  if front<0:own_sky=sky
  start_campaign()
 elif id=="chart":chart_click()
 elif id=="recommend":
  if participants().size()<=1:default_home()
  else:
   for j in towns.size():towns[j].spot=j
 elif id=="own_map":
  if front>=0:
   front=-1
   sky=own_sky
   land_changed()
 elif id.begins_with("plot"):
  if front<0:own_sky=sky
  region_select(int(id.substr(4)))
 elif id.begins_with("weather"):sky=int(id.right(1))
 else:return false
 return true

func start_campaign()->void:
 var first:=not FileAccess.file_exists(table_path())
 remember_table()
 sheet_open=false
 page_open=""
 await game.open_game("found")
 if first and game.mode=="battle":
  say(key_text("tab0")+"  ·  "+tr("建造民居、伐木场与仓库"))

var strip_started:=false

# Leave the first draw for the controls and chart. Empty wells already have their labels and hit boxes.
func map_list()->void:
 var side:=97.5
 var pending:=strip_started
 if not strip_started:
  strip_started=true
  again()
 for j in CARDS.size():
  var i:int=CARDS[j]
  var box:=Rect2(388.3+(side+6.75)*j,103.5,side,side)
  var hot:=box.has_point(pointer)
  var on:=i==front and i>-2
  var name_text:String=tr("自定义") if i==-1 else tr("中央练习场") if i==-2 else sheet_maps[i].name
  if i==-1:note("own_map",box,explain(tr("自定义地图"),tr("用种子和选项生成一张新地图，记住上次的设置")))
  elif i==-2:note("arena",box,[tr("中央练习场"),tr("单人演练，使用原练习地形并关闭迷雾")])
  else:note("plot"+str(i),box,explain(name_text,STORY[sheet_maps[i].id][1]))
  if i<0:
   plate(box,hot)
   mark("build" if i==-1 else "attack",Rect2(box.position+Vector2(26,18),Vector2(45,45)),GOLD)
  else:
   if not thumbs.has(i) and pending:
    pending=false
    card_picture(i)
    again()
   draw_rect(box,WELL)
   if thumbs.has(i):
    draw_texture_rect(thumbs[i],box,false,Color(1,1,1,1. if on or hot else .78))
    for p in sheet_maps[i].starts:
     var c:=box.get_center()+Vector2(p[0],p[1])*side/float(sheet_maps[i].n)
     draw_circle(c,4.6,Color(0,0,0,.9),true,-1.,true)
     draw_arc(c,3.8,0.,TAU,20,BASE_INK,1.1,true)
     draw_circle(c,1.5,GOLD,true,-1.,true)
  grad(Rect2(box.position+Vector2(0,side-34),Vector2(side,34)),Color(.02,.01,0.,0.),Color(.02,.01,0.,.91))
  if i==5:
   var banner:=Rect2(box.position,Vector2(side if Words.english else 43.,17))
   draw_rect(banner,WELL)
   caption(tr("全中立"),banner,11,LIGHT,title)
  rim(box.grow(1.),Color.BLACK)
  rim(box,GOLD if on else Color(GOLD,.7 if hot else .3),1.7 if on else 1.)
  if on:draw_rect(Rect2(box.position.x,box.end.y-3.3,side,3.3),GOLD)
  caption(name_text,Rect2(box.position.x,box.end.y-30,side,30),13,LIGHT if on else INK,title)

# A note only needs line breaks on hover. Briefing text uses the same breaks for every progress update.
var explanations:={}
func explain(headline:String,text:String,limit:=330.)->Array:
 if headline!="":return [headline,text,limit]
 return lines_for(headline,text,limit)

func lines_for(headline:String,text:String,limit:float)->Array:
 var cached=explanations.get(text)
 if cached!=null and cached[0]==headline and cached[1]==limit:return cached[2]
 if explanations.size()>=128:explanations.clear()
 var lines:=super.explain(headline,text,limit)
 explanations[text]=[headline,limit,lines]
 return lines

func tooltip(box:Rect2,help:Array)->void:
 if help.size()==3 and help[2] is float:help=lines_for(help[0],help[1],help[2])
 super(box,help)

func chart_panel()->void:
 watch_sketch()
 seat(0,0)
 backdrop()
 page()
 column("new")
 frame(Rect2(358.3,33.3,1200,833.4))
 sheet_title(tr("战役出征"),tr("地图与难度"))
 page_switch()
 format_row()
 map_list()
 chart_board()
 if lords_page:lords_columns()
 else:
  map_options()
  level_list()
  preset_grid()
 launch_bar()
 popup_values()

# The newest save's own words under the button, when the save screen keeps such notes.
func save_note()->String:
 var kept=game.get("slots")
 if not kept is Array:return ""
 var n:int=game.newest()
 var m=kept[n].get("meta") if n>=0 and kept[n]!=null else null
 return tr("第 {0} 波 · {1}").format([int(m.wave),tr(m.grade)]) if m is Dictionary else ""

func launch_bar()->void:
 var foot:=Rect2(359.3,779,1198,86.7)
 draw_rect(foot,Color(0,0,0,.28))
 draw_rect(Rect2(foot.position,Vector2(foot.size.x,1)),LINE)
 var n:int=front_size if front>=0 else int(own_land.n)
 var mine:Vector2=home if participants().size()<2 or local_town()<0 else location(towns[local_town()].spot)
 var spot:=points().find_custom(func(v):return Vector2(v[0],v[1])==mine)
 var place:=("%s %s"%["ABCDEFGH"[spot],PLACES[spot]] if spot>=0 else tr("推荐城址") if mine==own_home()
  else tr("自选城址")) if front>=0 else "%d · %s"%[n,RELIEF_WORDS[RELIEF_KEYS.find(own_land.relief)]]
 var changed:=changed_rules()
 var facts:=[[tr("地图"),front_name(),place],[tr("难度"),game.levels[game.level].name,tr("尸王与天父") if hell() \
  and with_horde else ""],
  [tr("尸潮"),tr("无尽试炼"),tr("摧毁主巢获胜")] if with_horde and law("endless") else [tr("尸潮"),tr("{0} 波").format([
   int(law("waves"))]),
   tr("约 {0} 分钟").format([int(minutes())])] if with_horde else [tr("尸潮"),tr("没有"),""],[tr("规则"),
    tr("定制 {0} 项").format([int(changed)]) if changed else tr("标准"),""]]
 if active_format()>0:facts.append([tr("胜利条件"),["",tr("守住至少一座城"),tr("摧毁所有对手"),tr("击败其他城主")][active_format()],
  FORMATS[active_format()]])
 if not account.is_empty() and (account.choice.trial>0 or account.choice.pure or account.choice.carry!=null):
  var pick_text:String=tr("纯净开局") if account.choice.pure else (tr("携带传家宝") if account.choice.carry!=null \
   else tr("传承天赋"))
  facts.append([tr("传承"),pick_text,tr("试炼 {0}").format([int(account.choice.trial)]) if account.choice.trial>0 else ""])
 var record:=best_words()
 if record!="":facts.append([tr("最佳"),record,""])
 var x:=388.3
 for i in facts.size():
  if i:
   rule(x,794,0,56)
   x+=18.3
  tx(facts[i][0],x,804,11,FAINT)
  tx(facts[i][1],x,822.5,14,INK,strong)
  if facts[i][2]!="":tx(facts[i][2],x,840,11,DIM)
  x+=maxf(28.,maxf(width_of(facts[i][1],14,strong),width_of(facts[i][2],11)))+18.3
 if game.saved:
  var box:=Rect2(1112,790.5,158.3,61.5)
  note("load",box)
  var hot:=box.has_point(pointer)
  plate(box,hot)
  var more:=save_note()
  tx(tr("继续存档"),box.get_center().x,820. if more=="" else 812.,17,LIGHT if hot else INK,title,true)
  if more!="":tx(more,box.get_center().x,834,11,DIM,body,true)
 var ok:=allowed_to_start()
 go("found",tr("开始战役") if ok else tr("请调整部署"),Rect2(1286.7,790.5,241,61.5),ok and settled(),31 if ok else 25)

# How well this map and difficulty went before.
func best_words()->String:
 var kept:int=scores().get(record_key(),-1)
 return "" if kept<0 else tr("{0} · 评分 {1}").format([grade_of(kept),int(kept)])

var record_book=null

func grade_of(score:int)->String:
 return game.catalog.legacy.grades[clampi(score,0,100)]

func scores_path()->String:
 return game.slot.get_base_dir().path_join("qa-scores.json") if game.qa else "user://scores.json"

func scores()->Dictionary:
 if record_book==null:
  var data=JSON.parse_string(FileAccess.get_file_as_string(scores_path())) if FileAccess.file_exists(
   scores_path()) else null
  record_book={}
  if data is Dictionary:
   for k in data:
    if data[k] is float:record_book[k]=int(data[k])
 return record_book

func record_key()->String:
 return "%s|%s|%d"%[wanted_text() if wanted_text()!="" else sheet_maps[front].id,measure(game.levels[game.level].v),
  active_format()]

# True when the score beats the stored one.
func keep_record(score:int)->bool:
 var book:=scores()
 if score<=int(book.get(record_key(),-1)):return false
 book[record_key()]=score
 if write_json(scores_path(),book):return true
 record_book=null
 return false
