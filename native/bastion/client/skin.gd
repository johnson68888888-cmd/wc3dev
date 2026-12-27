# Menus outside a battle, the pause sheet, tooltips and short messages.
extends "res://ui/face.gd"
const FOES=["尸群","焚山之主","荆冠鹿王"]
var toast:=""
var expire:=0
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
  "frontier","hiring","pact","woodland","stag","court","machines","mages","studies","calamity",
  "siege","masonry","keeps","icons-combat","icons-skills-extra","swordmaster","icons-lich","talents",
  "items-basic","items-rare","forge","relics","heirlooms","regalia","signatures"]:
  var img:=Image.load_from_file(root+key+".webp")
  img.generate_mipmaps()
  photos[key]=ImageTexture.create_from_image(img)

# One more picture on the next frame. A deferred redraw would run inside this one and never let it end.
func again()->void:
 if not get_tree().process_frame.is_connected(queue_redraw):get_tree().process_frame.connect(queue_redraw,CONNECT_ONE_SHOT)

func say(words:String)->void:
 toast=words
 expire=Time.get_ticks_msec()+2200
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
 ["page_archive","档案图鉴","图鉴与成就","kills"],["page_guide","战备指南","玩法与按键","unit:ranger"]]
const TOOLS=[["open_saves","存档管理","查看快速存档与 6 个手动存档位，可读取或删除"],["open_settings","设置","画面、声音、镜头与按键"],["full","全屏",""],["quit","退出游戏",""]]
var pages:=["new","siege","choose"]
var tools:=["full","quit"]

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
  tx("空格 开始与暂停      F4 全景      F10 隐藏界面      点击左侧灾厄名称可跟随镜头",389,812,13,DIM)
  return
 sheet_title("英雄演练","满级开场，可加点和选择天赋" if not opponent else "率十二名士兵挑战首领")
 section(389,128,1136,"演练对手")
 for i in 3:btn("matchup"+str(i),FOES[i],Rect2(389+184*i,164,172,44),opponent==i)
 section(389,252,1136,"选择英雄","点击即刻开始")
 for j in Ids.heroes.size():
  var k:int=Ids.heroes[j]
  big_card("drill"+str(k),Rect2(389+289*j,290,269,360),func(r):portrait(false,k,r),game.unit_names[k],[])

func modal()->void:
 seat(0,0)
 draw_rect(Rect2(0,0,wide,tall),Color("#050402b0"))
 buttons.clear()
 tip=[]
 page()
 if game.s.status!=0 and not game.s.trial:
  game.hud.scorecard()
  return
 frame(Rect2(590,214,420,440))
 var end:int=game.s.status
 tx("战役胜利" if end==1 else ("孤城失守" if end==-1 else "战役暂停"),800,268,34,TITLE,title,true)
 rule(630,310,340)
 jewel(800,310)
 if end!=0:
  tx("共击杀 %d    ·    阵亡 %d"%( [game.s.kills,game.s.deaths]),800,378,18,INK,body,true)
  btn("retry","再来一局",Rect2(640,440,320,62),false,[],true)
 else:
  btn("resume","继续战役",Rect2(640,344,320,62),false,[],true)
  btn("save","保存进度   F5",Rect2(640,436,154,40))
  btn("load","读档   F9",Rect2(806,436,154,40),false,[],false,game.saved)
  btn("save_exit","保存并返回主菜单",Rect2(640,488,320,40))
 btn("exit","返回主菜单" if end else "不保存，返回主菜单",Rect2(640,580,320,40))

func feedback()->void:
 seat(0,0)
 if tip.size()>2:rich_tip(tip[0],tip[2])
 elif not tip.is_empty():
  var help:Array=tip[1]
  var box:Rect2=tip[0]
  var w:=maxf(210.,width_of(help[0],16,title)+32.)
  for i in range(1,help.size()):w=maxf(w,width_of(help[i],13)+32.)
  var x:=clampf(box.get_center().x-w*.5,8.,wide-8.-w)
  var h:=(38. if help.size()==1 else 50.)+(help.size()-1)*20.
  var y:float=box.position.y-h-10. if box.position.y>=h+18. else minf(box.end.y+10.,tall-h-8.)
  var area:=Rect2(x,y,w,h)
  shade(area,10.)
  grad(area,Color("#1a1613f7"),Color("#0a0908fa"))
  rim(area.grow(1.),Color.BLACK)
  rim(area,Color(GOLD,.6))
  tx(help[0],x+16,y+19,16,TITLE,title)
  if help.size()>1:
   rule(x+16,y+36,w-32)
   jewel(x+w*.5,y+36,3.)
   for i in range(1,help.size()):tx(help[i],x+16,y+32+i*20,13,INK if i==1 else Color("#b6ab98"))
 if Time.get_ticks_msec()<expire:
  var w:=width_of(toast,17)+90.
  var y:=tall-344. if game.mode=="battle" else tall-60.
  var box:=Rect2((wide-w)*.5,y-19,w,38)
  across(Rect2(box.position,Vector2(w*.5,38)),Color(.03,.025,.02,0.),Color(.03,.025,.02,.94))
  across(Rect2(box.position+Vector2(w*.5,0),Vector2(w*.5,38)),Color(.03,.025,.02,.94),Color(.03,.025,.02,0.))
  rule(box.position.x,box.position.y,w)
  rule(box.position.x,box.end.y,w)
  tx(toast,wide*.5,y,17,LIGHT,body,true)
