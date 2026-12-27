# Menus outside a battle, the pause sheet, tooltips and short messages.
extends "res://ui/face.gd"
const FOES=["尸群","焚山之主","荆冠鹿王"]
var toast:=""
var expire:=0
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

func say(words:String)->void:
 toast=words
 expire=Time.get_ticks_msec()+2200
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
  tx("空格 开始与暂停      F4 全景      F10 隐藏界面      点击左侧灾厄名称可跟随镜头",389,812,13,DIM)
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

func modal()->void:
 seat(0,0)
 draw_rect(Rect2(0,0,wide,tall),Color("#050402b0"))
 buttons.clear()
 tip=[]
 page()
 if game.s.status!=0 and not game.s.trial and not game.s.heavy:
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
