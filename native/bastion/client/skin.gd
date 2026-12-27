# Menus outside a battle, the pause sheet, tooltips and short messages.
extends "res://ui/face.gd"
const FOES=["尸群","焚山之主","荆冠鹿王"]
# Short messages on screen, oldest first: words, tone, start, repeats, ground they speak of.
const TONES={"":Color("#ece3d0"),"warn":Color8(255,186,150),"bad":Color("#ff5a4a"),"good":Color("#9fd36b")}
const LINGER={"":3500,"good":3500,"warn":4500,"bad":6000}
const FADE=700
var news:=[]
var expire:=0
var toast:String:
 get:return news.back().words if not news.is_empty() else ""
# Lower edge of the wave dial and the boss bars, where the messages start.
var mid_low:=135.
# Where the tooltip belongs, since when, and when the last one went away.
var opponent:=0

func setup(host,folder:String)->void:
 root=folder
 game=host
 prepare_kit()
 for key in ["splash","portraits-buildings","portraits-units","icons-stones-status","siege2","warehouse",
  "frontier","hiring","pact","woodland","stag","court","machines","mages","studies","calamity",
  "siege","masonry","keeps","icons-combat","icons-skills-extra","swordmaster","icons-lich","talents",
  "items-basic","items-rare","forge","relics","heirlooms","regalia","signatures"]:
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


func measure(value:float)->String:
 var v:=snappedf(value,.01)
 return str(int(v)) if v==floorf(v) else str(v)

func backdrop(dark:=0.)->void:
 var tex:Texture2D=photos.splash
 var s:=maxf(wide/tex.get_width(),tall/tex.get_height())
 var box:=Rect2((Vector2(wide,tall)-tex.get_size()*s)*.5,tex.get_size()*s)
 draw_texture_rect(tex,box,false)
 across(Rect2(0,0,wide*.45,tall),Color(.02,.02,.03,.8),Color(.02,.02,.03,0.))
 if dark>0.:draw_rect(Rect2(0,0,wide,tall),Color(.02,.02,.025,dark))

func emblem(c:Vector2,r:float)->void:
 round_sock(c,r)
 icon("crest",Rect2(c-Vector2.ONE*r*.74,Vector2.ONE*r*1.48))
 draw_arc(c,r-4.,0.,TAU,96,Color(GOLD,.28),1.,true)

func logo(x:float,y:float,n:int)->void:
 var s:="尸潮孤城"
 var w:=width_of(s,n,brush)
 for i in 4:draw_string(brush,Vector2(x-w*.5,y+n*.35)+Vector2(0,1.+i*1.6),s,HORIZONTAL_ALIGNMENT_LEFT,-1,n,Color(0,0,0,.42))
 draw_string(brush,Vector2(x-w*.5,y+n*.35),s,HORIZONTAL_ALIGNMENT_LEFT,-1,n,Color("#dcc596"))
 var t:="B A S T I O N   3 D"
 var half:=width_of(t,int(n*.19),numbers)*.5
 var low:=y+n*.72
 tx(t,x,low,int(n*.19),Color("#8c7e63"),numbers,true)
 across(Rect2(x-half-54,low,40,1),Color(GOLD,0),Color(GOLD,.6))
 across(Rect2(x+half+14,low,40,1),Color(GOLD,.6),Color(GOLD,0))

func tab_row(id:String,y:float,s:String,mark:String,on:bool,enabled:=true,side:="")->void:
 var box:=Rect2(43,y,281,48)
 note(id if enabled else "block",box)
 var hot:=enabled and box.has_point(pointer)
 plate(box,hot,false,enabled)
 if on:
  across(box.grow(-1.),Color(.91,.66,.353,.24),Color(.91,.66,.353,.03))
  rim(box,GOLD)
  draw_rect(Rect2(box.position.x,y,3,48),WARM)
 var c:=Vector2(76,y+24)
 round_sock(c,16.)
 icon(mark,Rect2(c-Vector2(11,11),Vector2(22,22)),enabled)
 tx(s,104,y+24,17,LIGHT if on else (Color("#d8caaa") if hot else Color("#aca28f")) if enabled else FAINT,title)
 if side!="":rtx(side,309,y+24,12,FAINT)

# The left column stays put while the right side changes.
func column(active:String)->void:
 emblem(Vector2(183,85),49.)
 logo(183,166,66)
 tab_row("new",238,"战役出征","stat:sight",active=="new")
 tab_row("siege",296,"灾厄演练","kills",active=="siege")
 tab_row("choose",354,"英雄演练","arm:hero",active=="choose")
 tab_row("load",412,"继续战役","stat:rate",false,game.saved,"" if game.saved else "暂无存档")
 # For the integrator: stand-in entries until the launcher shell has its own.
 tab_row("page_rules",470,"世界规则","hammer",active=="rules")
 tab_row("page_archive",528,"档案图鉴","sword",active=="archive")
 tab_row("page_guide",586,"战备指南","priest",active=="guide")
 btn("open_saves","存档管理",Rect2(43,762,137,34))
 btn("open_settings","设置",Rect2(188,762,137,34))
 btn("full","全屏 / 窗口",Rect2(43,832,137,34),false,["切换全屏","F11"])
 btn("quit","退出游戏",Rect2(188,832,137,34))
 tx("GODOT   "+str(game.catalog.sources.front().version),183,806,11,FAINT,numbers,true)

func sheet_title(s:String,small:String)->void:
 tx(s,389,71,28,TITLE,title)
 tx(small,389+width_of(s,28,title)+16,77,12,DIM)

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
  column("")
  return
 column("siege" if game.apocalypse else "choose")
 frame(Rect2(359,34,1198,832))
 btn("back","返回",Rect2(1437,54,90,34))
 if game.apocalypse:
  sheet_title("灾厄演练","一万僵尸 · 四千守军 · 五大灾厄")
  var lords:=Ids.lords
  big_card("five",Rect2(389,120,360,520),func(r):portrait(false,lords[0],r),"五灾同击",["强化生命，同一时刻发动五招","适合观察大招与走位"])
  big_card("invasion",Rect2(777,120,360,520),func(r):portrait(false,lords[3],r),"五灾实战",["常规生命，首领自主选择目标与招式","五王同时存在"])
  big_card("mass",Rect2(1165,120,360,520),func(r):portrait(false,Ids.unit("plague-king"),r),"万军演练",["一万僵尸围攻四千士兵","直接指挥军团，观察大规模交战"])
  section(389,684,1136,"难度","五灾同击使用固定难度")
  for i in game.levels.size():btn("level"+str(i),game.levels[i].name,Rect2(389+184*i,720,172,40),game.level==i)
  tx(game.hud.key_text("pause")+" 开始与暂停      F4 全景      "+game.hud.key_text("bare")+" 隐藏界面      点击左侧灾厄名称可跟随镜头",389,812,13,DIM)
  return
 sheet_title("英雄演练","满级开场，可加点和选择天赋" if not opponent else "率十二名士兵挑战首领")
 section(389,128,1136,"演练对手")
 for i in 3:btn("matchup"+str(i),FOES[i],Rect2(389+184*i,164,172,44),opponent==i)
 section(389,252,1136,"选择英雄","点击即刻开始")
 for j in Ids.heroes.size():
  var k:int=Ids.heroes[j]
  big_card("drill"+str(k),Rect2(389+289*j,290,269,360),func(r):portrait(false,k,r),game.unit_names[k],[])

func loading_page()->void:
 seat(0,0)
 backdrop(.25)
 page()
 emblem(Vector2(800,300),62.)
 logo(800,412,96)
 tx("正在集结守军…",800,560,20,TITLE,title,true)
 rule(560,592,480)
 jewel(800,592,5.)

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
 var high:=33.+(7. if parts.size()+rows.size()+foot.size()>0 else -3.)+parts.size()*17.+(3. if not cost.is_empty() else 0.)
 if not rows.is_empty():high+=rows.size()*16.+(8. if not parts.is_empty() else 0.)
 if not foot.is_empty():high+=foot.size()*15.+4.
 # Above its button and flush with it. Below when there is no room.
 var y:=box.position.y-high-7.
 if y<6.:y=minf(box.end.y+7.,tall-high-6.)
 var area:=Rect2(Vector2(clampf(box.position.x,6.,wide-6.-w),y).round(),Vector2(w,high))
 shade(area,8.)
 grad(area,Color("#1c1713fa"),Color("#0b0908fc"))
 rim(area.grow(1.),Color.BLACK)
 rim(area,Color(GOLD,.62))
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
 if not rows.is_empty():
  if not parts.is_empty():
   line(x,y-5,w-24)
   y+=8.
  for a in rows:
   tx(a[0],x,y,11,DIM)
   rtx(str(a[1]),area.end.x-12,y,11,a[2] if a.size()>2 else INK)
   y+=16.
 for a in foot:
  tx(a,x,y+2,10,FAINT)
  y+=15.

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
  tx("%s 秒"%measure(cost[2]),x+16,y,11,DIM)
  x+=30.+width_of("%s 秒"%measure(cost[2]),11)
 if cost.size()>3 and cost[3]>0:
  icon("pop",Rect2(x,y-7,14,14))
  tx(str(int(cost[3])),x+17,y,12,INK,numbers)

# One more picture next frame, for what fades. A deferred redraw would run again within the same frame.
func again()->void:
 if not get_tree().process_frame.is_connected(queue_redraw):get_tree().process_frame.connect(queue_redraw,CONNECT_ONE_SHOT)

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
