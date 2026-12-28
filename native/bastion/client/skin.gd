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
# Chosen labels and figures are bolder, as on the web.
var strong:=SystemFont.new()
var ember_core:=GradientTexture2D.new()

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
  "frontier","hiring","pact","woodland","stag","court","machines","mages","studies","calamity","retinue","spires","mech","colony","ward",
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


func measure(value:float)->String:
 var v:=snappedf(value,.01)
 return str(int(v)) if v==floorf(v) else str(v)

func backdrop(dark:=0.,swell:=1.,ink:=.62)->void:
 var tex:Texture2D=photos.splash
 var s:=maxf(wide/tex.get_width(),tall/tex.get_height())*swell
 var box:=Rect2((Vector2(wide,tall)-tex.get_size()*s)*.5,tex.get_size()*s)
 draw_rect(Rect2(0,0,wide,tall),Color("#080706"))
 draw_texture_rect(tex,box,false,Color(1,1,1,ink))
 across(Rect2(0,0,wide*.4,tall),Color(.031,.027,.024,.55),Color(.031,.027,.024,0.))
 draw_texture_rect(vignette,Rect2(-wide*.1,-tall*.1,wide*1.2,tall*1.2),false,Color(1,1,1,.62))
 if dark>0.:draw_rect(Rect2(0,0,wide,tall),Color(.02,.02,.025,dark))

func emblem(c:Vector2,r:float)->void:
 draw_circle(c,r+1.,Color(0,0,0,.75),true,-1.,true)
 draw_circle(c,r,Color("#0a0807"),true,-1.,true)
 roundel("crest",c,r*.64)
 draw_arc(c,r-4.8,0.,TAU,96,Color(GOLD,.9),1.,true)
 draw_arc(c,r,0.,TAU,96,Color(GOLD,.45),1.,true)

# A square picture cut to a circle, so its corners stay inside the ring.
func roundel(key:String,c:Vector2,r:float,inset:=.86)->void:
 var a:Array
 if ":" in key:
  var build:=key.begins_with("site:")
  a=portrait_art(build,Ids.site(key.get_slice(":",1)) if build else Ids.unit(key.get_slice(":",1)))
 elif ART.has(key):a=ART[key]
 else:
  icon(key,Rect2(c-Vector2.ONE*r*.7,Vector2.ONE*r*1.4))
  return
 var tex:Texture2D=photos[a[0]]
 var cell:=Vector2(1./a[1],1./a[2])
 var at:=Vector2(int(a[3])%int(a[1]),floori(float(a[3])/a[1]))
 var ring:=PackedVector2Array()
 var uv:=PackedVector2Array()
 for i in 40:
  var v:=Vector2.from_angle(TAU*i/40.)
  ring.append(c+v*r)
  uv.append((at+Vector2(.5,.5)+v*.5*inset)*cell)
 draw_colored_polygon(ring,Color.WHITE,uv,tex)

# The launch button: dark iron, a blood core rising from the foot, a double thin edge and a red halo.
func go(id:String,s:String,box:Rect2,enabled:=true,n:=31,step:=1.3)->void:
 note(id if enabled else "block",box)
 var hot:=enabled and box.has_point(pointer)
 if enabled:
  for i in 6:draw_rect(box.grow(1.+i*2.2),Color(.59,.09,.04,.05 if hot else .026))
 draw_rect(box,Color("#0c0806"))
 rim(box,Color(GOLD,.55 if hot else .4))
 var core:=box.grow(-4.2)
 grad(core,Color("#2b1712"),Color("#0e0605"))
 draw_texture_rect(ember_core,core,false,Color(.588,.094,.039,(.8 if hot else .56) if enabled else .1))
 rim(core,Color(GOLD,.8 if enabled else .3))
 var ink:=Color("#e6d3ab") if enabled else DIM.darkened(.3)
 var c:=box.get_center()
 for i in s.length():
  var x:=c.x+(i-(s.length()-1)*.5)*n*step
  tx(s[i],x,c.y+1.8,n,Color.BLACK,brush,true)
  tx(s[i],x,c.y,n,ink,brush,true)

func logo(x:float,y:float,n:int)->void:
 var s:="尸潮孤城"
 for j in 3:
  for i in 4:
   var at:=Vector2(x+(i-1.5)*n*1.03-n*.5,y+n*.35)+Vector2(1.,1.5)*(2-j)
   draw_string(brush,at,s[i],HORIZONTAL_ALIGNMENT_LEFT,-1,n,Color("#dcc596") if j==2 else Color(0,0,0,.75))
 var t:="B\u2002A\u2002S\u2002T\u2002I\u2002O\u2002N\u2002\u20023\u2002D"
 var half:=n*1.02
 var low:=y+n*.68
 tx(t,x,low,int(n*.175),Color("#8c7e63"),numbers,true)
 across(Rect2(x-half-54,low,40,1),Color(GOLD,.5),Color(GOLD,.6))
 across(Rect2(x+half+14,low,40,1),Color(GOLD,.6),Color(GOLD,.5))

# The launcher's pages and tools: action, name, tooltip, picture. A page shows up once its id is in `pages`,
# a tool once it is in `tools`, so a screen kept in another file joins with one line.
const NAV=[["new","战役出征","地图与难度","site:cc"],["siege","灾厄演练","一万僵尸 · 四千守军 · 五大灾厄","unit:K24"],
 ["choose","英雄演练","满级英雄单独试招","unit:blademaster"],["page_rules","世界规则","波次、资源与战斗","site:saw"],
 ["page_legacy","传承宝库","传承装备、天赋与试炼","site:altar"],["page_archive","档案图鉴","图鉴与成就","kills"],["page_guide","战备指南","玩法与按键","unit:ranger"],
 ["page_reels","战役回放","从战场记录重温对局","crest"]]
const TOOLS=[["open_saves","存档管理","查看快速存档与 6 个手动存档位，可读取或删除"],["open_settings","设置","画面、声音、镜头与按键"],["full","全屏",""],["quit","退出游戏",""]]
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
 for i in rows.size():tab_row(rows[i][0],239.+58.3*i,rows[i][1],rows[i][3],active==rows[i][0],[rows[i][1]+"    "+str(i+1),rows[i][2]])
 var list:=TOOLS.filter(func(row):return row[0] in tools)
 var y:=866.7-41.7*ceilf(list.size()/2.)+6.7
 var full:bool=game.get_window().mode in [Window.MODE_FULLSCREEN,Window.MODE_EXCLUSIVE_FULLSCREEN]
 for i in list.size():
  var alone:=i==list.size()-1 and i%2==0
  var box:=Rect2(41.7+(i%2)*145.,y+41.7*floori(i/2.),283.3 if alone else 138.3,35)
  var words:String=list[i][1]
  var help:=[words,list[i][2]] if list[i][2]!="" else []
  if list[i][0]=="full":
   words="退出全屏" if full else "全屏"
   help=["退出全屏" if full else "全屏显示","F11"]
  pick(list[i][0],words,box,false,help)

# A small iron choice. Launcher labels stay quiet until they are chosen or pointed at.
func pick(id:String,s:String,box:Rect2,on:=false,help:=[],enabled:=true,n:=12)->void:
 note(id if enabled else "block",box,help)
 var hot:=enabled and box.has_point(pointer)
 plate(box,hot,on and enabled,enabled)
 var ink:=LIGHT if on else (INK if hot else Color("#c4b8a2"))
 tx(s,box.get_center().x,box.get_center().y,n,ink if enabled else DIM.darkened(.38),strong if on else body,true)

# A tooltip whose text runs over as many lines as it needs.
func explain(head:String,text:String,limit:=330.)->Array:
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
  sheet_title("灾厄演练","一万僵尸 · 四千守军 · 五大灾厄")
  var lords:=Ids.lords
  big_card("five",Rect2(389,120,360,520),func(r):portrait(false,lords[0],r),"五灾同击",["强化生命，同一时刻发动五招","适合观察大招与走位"])
  big_card("invasion",Rect2(777,120,360,520),func(r):portrait(false,lords[3],r),"五灾实战",["常规生命，首领自主选择目标与招式","五王同时存在"])
  big_card("mass",Rect2(1165,120,360,520),func(r):portrait(false,Ids.unit("plague-king"),r),"万军演练",["一万僵尸围攻四千士兵","直接指挥军团，观察大规模交战"])
  section(389,684,1136,"难度","五灾同击使用固定难度")
  for i in game.levels.size():btn("level"+str(i),game.levels[i].name,Rect2(389+231*i,720,212,40),game.level==i)
  tx(game.hud.key_text("pause")+" 开始与暂停      F4 全景      "+game.hud.key_text("bare")+" 隐藏界面      点击左侧灾厄名称可跟随镜头",389,812,13,DIM)
  return
 sheet_title("英雄演练","满级开场，可加点和选择天赋" if not opponent else "率十二名士兵挑战首领")
 section(389,128,1136,"演练对手")
 for i in 3:btn("matchup"+str(i),FOES[i],Rect2(389+184*i,164,172,44),opponent==i)
 section(389,252,1136,"选择英雄","点击即刻开始")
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
