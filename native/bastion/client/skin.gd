# Canvas items share one font set, atlas cache, palette and hit list.
extends Control
const INK=Color("#ece3d0")
const GOLD=Color("#b8955a")
const DIM=Color("#b2a691")
const BASE=Color("#0e0b09")
const WELL=Color("#171411")
const LIGHT=Color("#f0cf92")
const TITLE=Color("#e3cfa3")
const WARM=Color("#e8a85a")
const UP=Color("#8fd47a")
const LINE=Color("#b8955a55")
const CRIMSON=Color("#642720")
const EMBER=Color("#e58868")
const BUILD=[0,1,2,11,5,3,4,6,7,0,12,15,9,14,0,13,1]
const UNIT=[4,6,5,7,0,20,0,1,2,3,9,10,11,12,19,8]
var root:String
var game
var title:FontFile
var brush:FontFile
var body:=SystemFont.new()
var numbers:FontFile
var photos:={}
var buttons:=[]
var pointer:=Vector2(-1,-1)
var hover:=""
var tip:=[]
var toast:=""
var expire:=0
var gradient:GradientTexture2D

func setup(host,folder:String)->void:
 root=folder
 game=host
 size=Vector2(1600,900)
 mouse_filter=Control.MOUSE_FILTER_IGNORE
 body.font_names=PackedStringArray(["Microsoft YaHei UI","Microsoft YaHei"])
 title=face("noto-serif-sc-900")
 brush=face("ma-shan-zheng")
 numbers=face("cinzel-700")
 for key in ["splash","portraits-buildings","portraits-units","icons-stones-status","siege2","warehouse",
  "frontier","hiring","pact","woodland","stag","court","machines","mages",
  "siege","masonry","icons-combat","icons-skills-extra","swordmaster","icons-lich","talents",
  "items-basic","items-rare","forge","relics","heirlooms","regalia","signatures"]:
  var img:=Image.load_from_file(root+key+".webp")
  img.generate_mipmaps()
  photos[key]=ImageTexture.create_from_image(img)
 gradient=GradientTexture2D.new()
 gradient.gradient=Gradient.new()
 gradient.gradient.colors=PackedColorArray([Color("#05060500"),Color("#080705ed")])
 gradient.fill_from=Vector2(.5,0)
 gradient.fill_to=Vector2(.5,1)

func face(key:String)->FontFile:
 var f:=FontFile.new()
 f.data=FileAccess.get_file_as_bytes(root+key+".woff2")
 f.fallbacks=[body]
 return f

func say(words:String)->void:
 toast=words
 expire=Time.get_ticks_msec()+2200
 queue_redraw()

func measure(value:float)->String:
 return str(snappedf(value,.01))

func tx(s:String,x:float,y:float,n:=16,col:=INK,font:Font=body,mid:=false)->void:
 var p:=Vector2(x,y+n*.35)
 if mid:p.x-=font.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,n).x*.5
 p=p.round()
 draw_string(font,p+Vector2(0,2),s,HORIZONTAL_ALIGNMENT_LEFT,-1,n,Color("#000000ee"))
 draw_string(font,p,s,HORIZONTAL_ALIGNMENT_LEFT,-1,n,col)

func line(x:float,y:float,w:float,h:=0.,col:=LINE)->void:
 draw_line(Vector2(x,y),Vector2(x+w,y+h),col,1.)

func jewel(x:float,y:float,r:=4.,color:=GOLD)->void:
 draw_colored_polygon(PackedVector2Array([Vector2(x-r,y),Vector2(x,y-r),Vector2(x+r,y),Vector2(x,y+r)]),color)

func frame(box:Rect2)->void:
 draw_rect(box.grow(4),Color("#00000073"))
 draw_rect(box,BASE)
 draw_rect(box,GOLD,false,1.)
 draw_rect(box.grow(-4.),LINE,false,1.)
 for p in [box.position+Vector2(4,4),box.end-Vector2(4,4),Vector2(box.end.x-4,box.position.y+4),Vector2(box.position.x+4,box.end.y-4)]:
  jewel(p.x,p.y,3.)

func note(id:String,box:Rect2,help:=[])->void:
 buttons.append([box,id])
 if box.has_point(pointer):tip=[box,help] if not help.is_empty() else []

func hit(p:Vector2)->String:
 for i in range(buttons.size()-1,-1,-1):
  if buttons[i][0].has_point(p):return buttons[i][1]
 return ""

func btn(id:String,s:String,box:Rect2,active:=false,help:=[],major:=false,enabled:=true)->void:
 note(id if enabled else "block",box,help)
 var hot:=enabled and box.has_point(pointer)
 var c:=box.get_center()
 var base:=CRIMSON if major else (Color("#30241a") if active else WELL)
 draw_rect(box,base.lightened(.08) if hot else base)
 draw_rect(box,LIGHT if hot else (GOLD if major or active else LINE),false,1.)
 if major:draw_rect(box.grow(-4.),LINE,false,1.)
 if active:draw_rect(Rect2(box.position.x,box.end.y-2,box.size.x,2),GOLD)
 tx(s,c.x,c.y,32 if major else (18 if box.size.y>=44 else 15),
  (LIGHT if active or hot or major else INK) if enabled else DIM.darkened(.34),
  brush if major else (title if box.size.y>=44 else body),true)

func portrait(build:bool,k:int,box:Rect2,enabled:=true)->void:
 var atlas:Texture2D=photos["portraits-buildings" if build else "portraits-units"]
 var count:=Vector2(7,3) if build else Vector2(5,5)
 var i:int=(BUILD[k] if k<BUILD.size() else k-17) if build else (UNIT[k] if k<UNIT.size() else 0)
 if build and k in [17,18]:
  atlas=photos.hiring
  count=Vector2(2,1)
 if not build and game.world and game.world.rules.units[k].has("icon"):
  var icon:Array=game.world.rules.units[k].icon
  atlas=photos[icon[0]]
  count=Vector2(icon[1],icon[2])
  i=int(icon[3])
 if not build and k==24:
  atlas=photos.frontier
  count=Vector2(7,1)
 if build and k==9:
  atlas=photos.warehouse
  count=Vector2.ONE
 if build and k in [14,16]:
  atlas=photos.siege
  count=Vector2(2,1)
 if not build and k==4:
  atlas=photos.siege2
  count=Vector2(4,1)
 var cell:=atlas.get_size()/count
 var origin:=Vector2(i%int(count.x),floorf(i/count.x))*cell
 draw_texture_rect_region(atlas,box,Rect2(origin,cell).grow(-1),Color.WHITE if enabled else Color(.43,.43,.43))
 draw_rect(box,GOLD if enabled else LINE,false,1.)
 draw_rect(box.grow(-1),Color("#00000099"),false,1.)

func bar(box:Rect2,t:float,tint:=UP)->void:
 draw_rect(box,Color("#030302"))
 draw_rect(box,LINE,false,1.)
 var fill:=box.grow(-2.)
 fill.size.x*=clampf(t,0.,1.)
 draw_rect(fill,tint.darkened(.2))
 fill.size.y*=.35
 draw_rect(fill,tint)

func feedback()->void:
 if not tip.is_empty():
  var help:Array=tip[1]
  var box:Rect2=tip[0]
  var w:=270.
  for s in help:w=maxf(w,body.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x+44)
  var x:=clampf(box.get_center().x-w*.5,10.,1590.-w)
  var h:=46.+help.size()*23.
  var y:float=box.position.y-h-12 if box.position.y>=h+84 else box.end.y+14
  frame(Rect2(x,y,w,h))
  tx(help[0],x+18,y+26,19,TITLE,title)
  line(x+18,y+46,w-36)
  jewel(x+24,y+46,3.)
  for i in range(1,help.size()):tx(help[i],x+18,y+44+i*23,15,INK if i==1 else DIM)
 if Time.get_ticks_msec()<expire:
  var w:=body.get_string_size(toast,HORIZONTAL_ALIGNMENT_LEFT,-1,18).x+66
  var y:=624 if game.mode=="battle" else 810
  draw_rect(Rect2(800.-w*.5,y-21,w,42),Color("#0b0806ec"))
  line(800.-w*.5,y+21,w,0.,GOLD)
  tx(toast,800,y,18,LIGHT,body,true)

var opponent:=0

func menu()->void:
 draw_texture_rect(photos.splash,Rect2(0,0,1600,900),false)
 draw_texture_rect(gradient,Rect2(0,285,1600,615),false)
 tx("尸潮孤城",108,645,128,Color("#dcc596"),brush)
 line(126,734,496,0.,GOLD)
 jewel(126,734)
 jewel(622,734)
 tx("坚守指挥中心，抵御九波尸潮，击败尸王。",130,776,22,INK,title)
 frame(Rect2(1080,211,400,548))
 if game.apocalypse:
  tx("五灾围城",1280,269,35,TITLE,title,true)
  tx("一万僵尸    四千守军    五大灾厄",1280,318,17,LIGHT,body,true)
  btn("five","五灾同击",Rect2(1120,359,320,57),true)
  tx("强化生命，同一时刻发动五招",1280,443,16,DIM,body,true)
  btn("invasion","五灾实战",Rect2(1120,486,320,57))
  tx("常规生命，首领自主选择目标与招式",1280,570,16,DIM,body,true)
  tx("空格开始    F4 全景    F10 隐藏界面",1280,623,15,GOLD,body,true)
  btn("back","返回",Rect2(1120,674,320,48))
  return
 if game.choosing:
  tx("英雄演练",1280,268,34,TITLE,title,true)
  tx("满级开场，可加点和选择天赋" if not opponent else "率十二名士兵挑战首领",1280,308,17,DIM,body,true)
  for i in 3:
   btn("matchup"+str(i),["尸群","焚山之主","荆冠鹿王"][i],Rect2(1120+109*i,337,102,39),opponent==i)
  for j in 4:
   var box:=Rect2(1120,393+j*67,320,56)
   btn("drill"+str(6+j),game.unit_names[6+j],box)
   portrait(false,6+j,Rect2(1126,396+j*67,50,50))
  btn("back","返回",Rect2(1120,676,320,45))
  return
 tx("孤城守卫战",1280,267,33,TITLE,title,true)
 line(1120,310,320)
 jewel(1280,310)
 for i in game.levels.size():btn("level"+str(i),game.levels[i].name,Rect2(1120+i*109,332,102,39),game.level==i)
 btn("new","开始战役",Rect2(1120,393,320,63),false,[],true)
 btn("load","继续游戏",Rect2(1120,471,320,45),false,[],false,game.saved)
 line(1120,537,320)
 btn("siege","五灾围城",Rect2(1120,557,320,46),true,["五灾围城","五灾同击与自主进攻两种演练"])
 btn("mass","万军演练",Rect2(1120,616,154,46),false,["万军演练","一万僵尸围攻四千士兵","直接指挥军团，观察大规模交战"])
 btn("choose","英雄演练",Rect2(1285,616,155,46))
 btn("quit","退出",Rect2(1325,681,115,40))
 tx("已有本地存档" if game.saved else "暂无战役存档",1194,700,15,DIM,body,true)
 tx("GODOT    /    0.10",1390,854,15,DIM,numbers)

func modal()->void:
 draw_rect(Rect2(0,0,1600,900),Color("#050402a3"))
 buttons.clear()
 tip=[]
 frame(Rect2(572,230,456,430))
 var end:int=game.s.status
 tx("战役胜利" if end==1 else ("孤城失守" if end==-1 else "战役暂停"),800,297,38,TITLE,title,true)
 line(628,342,344)
 jewel(800,342)
 if end!=0:
  tx("共击杀 %d    ·    阵亡 %d"%( [game.s.kills,game.s.deaths]),800,399,21,INK,body,true)
  btn("retry","再来一局",Rect2(632,451,336,65),false,[],true)
 else:
  btn("resume","继续战役",Rect2(632,369,336,59),false,[],true)
  btn("save","保存进度   F5",Rect2(632,446,162,46))
  btn("load","读档   F9",Rect2(806,446,162,46),false,[],false,game.saved)
  btn("save_exit","保存并返回主菜单",Rect2(632,507,336,46))
 btn("exit","返回主菜单" if end else "不保存，返回主菜单",Rect2(632,573,336,46))
