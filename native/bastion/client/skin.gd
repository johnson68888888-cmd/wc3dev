# Menus outside a battle, the pause sheet, tooltips and short messages.
extends "res://ui/crest.gd"

func setup(host,folder:String)->void:
 root=folder
 game=host
 prepare_kit()
 strong.font_names=body.font_names
 strong.font_weight=700
 strong.oversampling=body.oversampling
 var ramp:=Gradient.new()
 ramp.set_color(0,Color.WHITE)
 ramp.set_color(1,Color(1,1,1,0))
 ember_core.gradient=ramp
 ember_core.width=256
 ember_core.height=64
 ember_core.fill=GradientTexture2D.FILL_RADIAL
 ember_core.fill_from=Vector2(.5,1.15)
 ember_core.fill_to=Vector2(.5,.52)
 for key in ["splash","portraits-buildings","portraits-units","icons-stones-status","siege2","warehouse",
  "frontier","hiring","pact","woodland","stag","court","machines","mages","studies","calamity","retinue","spires", \
   "mech","colony","ward",
  "siege","masonry","keeps","icons-combat","icons-skills-extra","swordmaster","icons-lich","talents",
  "items-basic","items-rare","forge","relics","heirlooms","regalia","signatures","horde"]:
  var img:=Image.load_from_file(root+key+".webp")
  img.generate_mipmaps()
  photos[key]=ImageTexture.create_from_image(img)

func say(words:String,tone:="",place=null)->void:
 var now:=Time.get_ticks_msec()
 var last:Dictionary={}
 for m in news:
  if m.words==words and now<m.start+LINGER[m.tone]:last=m
 if last.is_empty():
  last={"words":words,"tone":tone,"n":0,"place":place}
  news.append(last)
  if news.size()>3:news.pop_front()
 last.start=now
 last.n+=1
 expire=maxi(expire,now+LINGER[tone])
 queue_redraw()

# The launcher's pages and tools: action, name, tooltip, picture. A page shows up once its id is in `pages`,
# a tool once it is in `tools`, so a screen kept in another file joins with one line.
@onready var NAV:=[["new",tr("战役出征"),tr("地图与难度"),"site:cc"],["siege",tr("灾厄演练"),tr("一万僵尸 · 四千守军 · 五大灾厄"),"unit:K24"],
 ["choose",tr("英雄演练"),tr("满级英雄单独试招"),"unit:blademaster"],["page_rules",tr("世界规则"),tr("波次、资源与战斗"),"site:saw"],
 ["page_legacy",tr("传承宝库"),tr("传承装备、天赋与试炼"),"site:altar"],["page_archive",tr("档案图鉴"),tr("图鉴与成就"),"kills"],
  ["page_guide",tr("战备指南"),
  tr("玩法与按键"),"unit:ranger"],
 ["page_reels",tr("战役回放"),tr("从战场记录重温对局"),"crest"]]
@onready var TOOLS:=[["open_saves",tr("存档管理"),tr("查看快速存档与 6 个手动存档位，可读取或删除")],["open_settings",tr("设置"),
 tr("画面、声音、镜头与按键")],["full",tr("全屏"),""],
 ["quit",tr("退出游戏"),""]]
var pages:=["new","siege","choose","page_rules","page_legacy","page_archive","page_guide","page_reels"]
var tools:=["open_saves","open_settings","full","quit"]

# The pages on show, in the order of their number keys.
func nav_rows()->Array:
 return NAV.filter(func(row):return row[0] in pages)

func nav_badge(_id:String)->String:
 return ""

func nav_art(key:String,box:Rect2)->void:
 if ":" in key:
  var build:=key.begins_with("site:")
  var k:int=Ids.site(key.get_slice(":",1)) if build else Ids.unit(key.get_slice(":",1))
  var a:=portrait_art(build,k)
  tile(a[0],int(a[1]),int(a[2]),int(a[3]),box)
 else:icon(key,box)

func tab_row(id:String,y:float,s:String,art:String,on:bool,help:Array)->void:
 var box:=Rect2(41.7,y,283.3,50)
 note(id,box,help)
 var hot:=box.has_point(pointer)
 if on:
  box.position.x+=3.3
  draw_rect(box,WELL)
  across(box,Color(.91,.66,.353,.22),Color(.91,.66,.353,.03))
  rim(box,GOLD)
  draw_rect(Rect2(box.position.x,y,2.5,50),GOLD)
 else:plate(box,hot)
 var c:=box.position+Vector2(29,25)
 round_sock(c,16.)
 roundel(art,c,13.5,.92)
 tx(s,box.position.x+56,y+25,17,LIGHT if on else (Color("#d8caaa") if hot else Color("#aca28f")),title)
 var badge_text:=nav_badge(id)
 if badge_text!="":
  var w:=width_of(badge_text,11,numbers)+16.
  capsule(Rect2(box.end.x-w-12,y+16,w,18))
  tx(badge_text,box.end.x-w*.5-12,y+25,11,INK,numbers,true)

# The left column stays put while the right side changes.
func column(active:String)->void:
 emblem(Vector2(183.3,83),48.)
 logo(183.3,165,63)
 var rows:=nav_rows()
 for i in rows.size():tab_row(rows[i][0],239.+58.3*i,rows[i][1],rows[i][3],active==rows[i][0],
  [rows[i][1]+"    "+str(i+1),rows[i][2]])
 var list:=TOOLS.filter(func(row):return row[0] in tools)
 var y:=866.7-41.7*ceilf(list.size()/2.)+6.7
 var full:bool=game.get_window().mode in [Window.MODE_FULLSCREEN,Window.MODE_EXCLUSIVE_FULLSCREEN]
 for i in list.size():
  var alone:=i==list.size()-1 and i%2==0
  var box:=Rect2(41.7+(i%2)*145.,y+41.7*floori(i/2.),283.3 if alone else 138.3,35)
  var words:String=list[i][1]
  var help:=[words,list[i][2]] if list[i][2]!="" else []
  if list[i][0]=="full":
   words=tr("退出全屏") if full else tr("全屏")
   help=[tr("退出全屏") if full else tr("全屏显示"),"F11"]
  pick(list[i][0],words,box,false,help)

# A small iron choice. Launcher labels stay quiet until they are chosen or pointed at.
func pick(id:String,s:String,box:Rect2,on:=false,help:=[],enabled:=true,n:=12)->void:
 var hot:=button_plate(id,box,on and enabled,help,enabled)
 var ink:=LIGHT if on else (INK if hot else Color("#c4b8a2"))
 caption(s,box,n,ink if enabled else DIM.darkened(.38),strong if on else body)

# A tooltip whose text runs over as many lines as it needs.
func explain(head:String,text:String,limit:=330.)->Array:
 if Words.english:return [head]+fold(text,limit,13)
 var out:=[head]
 var line_text:=""
 for c in text:
  if width_of(line_text+c,13)>limit and not c in "，。；、）】」":
   out.append(line_text)
   line_text=""
  line_text+=c
 if line_text!="":out.append(line_text)
 return out

func sheet_title(s:String,small:String)->void:
 tx(s,388.3,71,27,TITLE,title)
 tx(small,388.3+width_of(s,27,title)+16,76,12,DIM)

func section(x:float,y:float,w:float,s:String,right:="")->void:
 tx(s,x,y,15,TITLE,title)
 if right!="":rtx(right,x+w,y+1,12,DIM)
 rule(x,y+20,w)

func big_card(id:String,box:Rect2,art:Callable,name_text:String,words:Array,on:=false)->void:
 note(id,box)
 var hot:=box.has_point(pointer)
 plate(box,hot,on)
 var pic:=Rect2(box.position+Vector2(12,12),Vector2(box.size.x-24,box.size.x-24))
 draw_rect(pic,WELL)
 art.call(pic)
 rim(pic,LIGHT if hot else Color(GOLD,.5))
 var c:=box.get_center().x
 tx(name_text,c,pic.end.y+28,20,LIGHT if hot or on else TITLE,title,true)
 for i in words.size():tx(words[i],c,pic.end.y+56+20*i,13,DIM,body,true)

func menu()->void:
 seat(0,0)
 backdrop()
 page()
 if not game.apocalypse and not game.choosing:
  column("new")
  return
 column("siege" if game.apocalypse else "choose")
 frame(Rect2(359,34,1198,832))
 if game.apocalypse:
  sheet_title(tr("灾厄演练"),tr("一万僵尸 · 四千守军 · 五大灾厄"))
  var lords:=Ids.lords
  big_card("five",Rect2(389,120,360,520),func(r):portrait(false,lords[0],r),tr("五灾同击"),[tr("强化生命，同一时刻发动五招"),
   tr("适合观察大招与走位")])
  big_card("invasion",Rect2(777,120,360,520),func(r):portrait(false,lords[3],r),tr("五灾实战"),[tr("常规生命，首领自主选择目标与招式"),
   tr("五王同时存在")])
  big_card("mass",Rect2(1165,120,360,520),func(r):portrait(false,Ids.unit("plague-king"),r),tr("万军演练"),
   [tr("一万僵尸围攻四千士兵"), \
   tr("直接指挥军团，观察大规模交战")])
  section(389,684,1136,tr("难度"),tr("五灾同击使用固定难度"))
  for i in game.levels.size():btn("level"+str(i),game.levels[i].name,Rect2(389+231*i,720,212,40),game.level==i)
  tx(tr("{0} 开始与暂停      F4 全景      {1} 隐藏界面      点击左侧灾厄名称可跟随镜头").format([game.hud.key_text("pause"),
   game.hud.key_text("bare")]),389,
   812,13,DIM)
  return
 sheet_title(tr("英雄演练"),tr("满级开场，可加点和选择天赋") if not opponent else tr("率十二名士兵挑战首领"))
 section(389,128,1136,tr("演练对手"))
 for i in 3:btn("matchup"+str(i),FOES[i],Rect2(389+184*i,164,172,44),opponent==i)
 section(389,252,1136,tr("选择英雄"),tr("点击即刻开始"))
 for j in Ids.heroes.size():
  var k:int=Ids.heroes[j]
  big_card("drill"+str(k),Rect2(389+289*j,290,269,360),func(r):portrait(false,k,r),game.unit_names[k],[])

# The screens over the battle and the launcher live in ui/pause.gd.
func modal()->void:
 game.hud.overlay()

func feedback()->void:
 seat(0,0)
 if tip.size()>2:rich_tip(tip[0],tip[2])
 elif not tip.is_empty() and not tip[1].is_empty() and ripe(tip[0]):tooltip(tip[0],tip[1])
 messages()

const TIP_MIN=167.
const TIP_MAX=267.
# [title, lines...], or one table: t title, key, sub and its tone, cost [gold, wood, seconds, people], need, lines,
# rows [label, value, colour], foot.
func tooltip(box:Rect2,help:Array)->void:
 var h:Dictionary=help[0] if help[0] is Dictionary else {"t":help[0],"lines":help.slice(1)}
 var key:String=h.get("key","")
 var cost:Array=h.get("cost",[])
 var rows:Array=h.get("rows",[])
 var limit:=TIP_MAX-24.
 var parts:=[]
 if h.has("sub"):parts.append_array(fold(h.sub,limit,11).map(func(r):return [r,11,h.get("tone",DIM)]))
 if not cost.is_empty():parts.append(["",15,null])
 for need in h.get("need",[]):parts.append_array(fold(need,limit,11).map(func(r):return [r,11,EMBER]))
 for one in h.get("lines",[]):parts.append_array(fold(one,limit,11).map(func(r):return [r,11,Color("#cfc4ae")]))
 var foot:Array=fold(h.foot,limit,10) if h.has("foot") else []
 var w:float=width_of(h.t,14,title)+24.+(width_of(key,9,numbers)+18. if key!="" else 0.)
 for a in parts:w=maxf(w,width_of(a[0],a[1])+24.)
 for a in rows:w=maxf(w,width_of(a[0],11)+width_of(str(a[1]),11)+44.)
 for a in foot:w=maxf(w,width_of(a,10)+24.)
 if not cost.is_empty():w=maxf(w,200.)
 w=maxf(w,TIP_MIN)
 var high:=33.+(7. if parts.size()+rows.size()+foot.size()>0 else -3.)+parts.size()*17.+(3. if not cost.is_empty()
  else 0.)
 if not rows.is_empty():high+=rows.size()*16.+(8. if not parts.is_empty() else 0.)
 if not foot.is_empty():high+=foot.size()*15.+4.
 # Above its button and flush with it. Below when there is no room.
 var y:=box.position.y-high-7.
 if y<6.:y=minf(box.end.y+7.,tall-high-6.)
 var area:=Rect2(Vector2(clampf(box.position.x,6.,wide-6.-w),y).round(),Vector2(w,high))
 bordered_panel(area,8.,Color("#1c1713fa"),Color("#0b0908fc"),Color(GOLD,.62))
 var x:=area.position.x+12.
 y=area.position.y+16.
 tx(h.t,x,y,14,TITLE,title)
 if key!="":cap(key,area.end.x-12.-maxf(12.,width_of(key,9,numbers)+6.),y-6.)
 if parts.is_empty() and rows.is_empty() and foot.is_empty():return
 rule(x,y+13,w-24)
 jewel(area.get_center().x,y+13,2.5)
 y+=26.
 for a in parts:
  if a[2]==null:
   cost_line(x,y,cost)
   y+=3.
  else:tx(a[0],x,y,a[1],a[2])
  y+=17.
 y=tooltip_rows(parts,rows,area,x,y,w)
 for a in foot:
  tx(a,x,y+2,10,FAINT)
  y+=15.

func tooltip_rows(parts:Array,rows:Array,area:Rect2,x:float,y:float,w:float)->float:
 if not rows.is_empty():
  if not parts.is_empty():
   line(x,y-5,w-24)
   y+=8.
  for a in rows:
   tx(a[0],x,y,11,DIM)
   rtx(str(a[1]),area.end.x-12,y,11,a[2] if a.size()>2 else INK)
   y+=16.
 return y

func cost_line(x:float,y:float,cost:Array)->void:
 var s:Dictionary=game.s
 for i in 2:
  if cost[i]<=0:continue
  icon(["gold","wood"][i],Rect2(x,y-8,15,15))
  var words:=str(int(cost[i]))
  tx(words,x+18,y,12,INK if s.is_empty() or [s.gold,s.wood][i]>=cost[i] else EMBER,numbers)
  x+=30.+width_of(words,12,numbers)
 if cost.size()>2 and cost[2]>0:
  mark("stat:rate",Rect2(x,y-7,13,13),DIM)
  tx(tr("{0} 秒").format([measure(cost[2])]),x+16,y,11,DIM)
  x+=30.+width_of(tr("{0} 秒").format([measure(cost[2])]),11)
 if cost.size()>3 and cost[3]>0:
  icon("pop",Rect2(x,y-7,14,14))
  tx(str(int(cost[3])),x+17,y,12,INK,numbers)

# One more picture next frame, for what fades. A deferred redraw would run again within the same frame.
func again()->void:
 if not get_tree().process_frame.is_connected(queue_redraw):get_tree().process_frame.connect(queue_redraw,
  CONNECT_ONE_SHOT)

func messages()->void:
 var now:=Time.get_ticks_msec()
 if now>=expire:
  news.clear()
  return
 news=news.filter(func(m):return now<m.start+LINGER[m.tone])
 var y:=mid_low+12. if game.mode=="battle" else tall-40.-28.*news.size()
 for m in news:
  var rest:int=m.start+LINGER[m.tone]-now
  var a:=clampf(rest/float(FADE),0.,1.)
  var words:String=m.words+("  ×%d"%m.n if m.n>1 else "")
  var w:=width_of(words,12)*.5+34.
  var dark:=Color(.03,.025,.02,.88*a)
  across(Rect2(wide*.5-w,y-12,w,24),Color(dark,0.),dark)
  across(Rect2(wide*.5,y-12,w,24),dark,Color(dark,0.))
  tx(words,wide*.5,y,12,Color(TONES[m.tone],a),body,true)
  y+=28.
  if rest<FADE:again()
