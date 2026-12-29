# The console's shared parts: portrait, name line, combat figures, the slot column and the 4 × 4 command card.
extends "res://ui/kit.gd"
const DECK=Rect2(1286,635,256,257)
const PANEL=Rect2(328,635,945,257)
@onready var ATTACKS:={"normal":tr("普通"),"pierce":tr("穿刺"),"siege":tr("攻城"),"magic":tr("魔法"),"chaos":tr("混乱")}
@onready var ARMOURS:={"light":tr("轻甲"),"medium":tr("中甲"),"heavy":tr("重甲"),"fort":tr("城甲"),"hero":tr("英雄甲")}
# The minimap's picture in window units. Input and pings read the same box.
var MAP:=Rect2(62,639,249,249)

func cell(i:int)->Rect2:
 return Rect2(1290.+(i%4)*63.4,639.+floori(i/4.)*63.4,58.,58.)

var sale_area:=Rect2()

func deck()->void:
 sale_area=window_box(DECK)
 well(DECK)
 for i in 16:
  var box:=cell(i)
  draw_rect(box,Color(1,1,1,.012))
  rim(box,Color(GOLD,.09))

# Opens one command. The caller paints the picture into the returned box, then calls seal.
func open_cell(i:int,id:String,help:Array,live:=true,on:=false)->Rect2:
 var box:=cell(i)
 note(id if live else "block",box,help)
 plate(box,live and box.has_point(pointer),on,live)
 return box

func seal(box:Rect2,key:="",live:=true,on:=false)->void:
 var hot:=box.has_point(pointer)
 rim(box,LIGHT if hot and live or on else Color(GOLD,.42 if live else .2),2. if on else 1.)
 if key!="":cap(key,box.position.x+2.,box.position.y+2.)

func order_cell(i:int,id:String,glyph_key:String,key:String,help:Array,live:=true,on:=false)->void:
 var box:=open_cell(i,id,help,live,on)
 var ink:=LIGHT if on else (INK if box.has_point(pointer) else Color("#e3d6bc"))
 mark(glyph_key,box.grow(-7.),ink if live else Color(ink,.32))
 seal(box,key,live,on)

func rank_disc(x:float,y:float,s:String,r:=13.)->void:
 round_sock(Vector2(x,y),r)
 tx(s,x,y,14 if s.length()<3 else 11,LIGHT,numbers,true)

func big_portrait(build:bool,k:int,level:="",live:=true)->void:
 portrait(build,k,Rect2(341,650,140,140),live)
 if level!="":rank_disc(411,790,level)

func power_line(n:float,y:=812.)->void:
 var s:=str(roundi(n))
 var gap:=width_of(tr("战力"),12)+6. if Words.english else 30.
 var w:=gap+width_of(s,18,numbers)
 tx(tr("战力"),411.-w*.5,y,12,DIM)
 tx(s,411.+gap-w*.5,y,18,TITLE,numbers)

func heading(name_text:String,kind:="",color:=DIM)->void:
 tx(name_text,495,660,20,TITLE,title)
 if kind!="":tx(kind,505+width_of(name_text,20,title),662,12,color)

const Meter=preload("res://ui/meter.gd")
var health_fill:=Meter.new()
var mana_fill:=Meter.new()
var vital_id:=0

func hp_line(y:float,now:float,most:float,pair:Array,regen:="",mana:=false)->void:
 var amount:=floori(now) if mana else ceili(now)
 var fill:=mana_fill if mana else health_fill
 var t:=fill.sample(vital_id,game.s.step,now/maxf(most,1.),game.paused or game.dialog)
 gauge(Rect2(495,y,247,16),t,pair)
 var total:=str(int(most))
 var pad:=maxf(0.,width_of(total,11,numbers)-width_of(str(amount),11,numbers))
 tx("%d / %s"%[amount,total],501.+pad,y+8.,11,INK,numbers)
 if regen!="":rtx(regen,803,y+8.,12,pair[0],numbers)

func columns()->void:
 rule(817,646,0,236)
 rule(1068,646,0,236)

func kind_of(v,names:Dictionary)->String:
 var key:=str(v).trim_prefix("core:")
 return key if names.has(key) else names.keys()[0]

func figure_x()->float:return 925. if Words.english else 894.

# A socketed figure at the head of the combat column.
func figure(row:int,key:String,label:String,value:String,extra:="",help:=[])->void:
 var y:=648.+33.*row
 var box:=Rect2(830,y,27,27)
 draw_rect(box,WELL)
 icon(key,box.grow(-1.))
 rim(box,Color(GOLD,.5))
 tx(label,866,y+14,12,DIM)
 var plain:=value.unicode_at(0)>255
 tx(value,figure_x(),y+13,17 if plain else 22,INK,title if plain else numbers)
 if extra!="":tx(extra,figure_x()+8+width_of(value,17 if plain else 22,title if plain else numbers),y+15,12,UP,numbers)
 note("block",Rect2(830,y,225,29),help)

func stat_mid(top:float,i:int)->float:
 var row:=floori(i/2.)
 return top+15.+18.*row+(minf(row+.5,2.)*8. if Words.english else 0.)

func stat_name(s:String,space:float,x:float,y:float,n:int,tall:bool)->void:
 if Words.english and width_of(s,n)>space:
  if tall:
   var lines:=fold(s,space,11)
   if lines.size()==2 and maxf(width_of(lines[0],11),width_of(lines[1],11))<=space:
    tx(lines[0],x,y-6.,11,DIM)
    tx(lines[1],x,y+6.,11,DIM)
    return
  s=fit(s,space,n)
 tx(s,x,y,n,DIM)

# Pairs of [label, value, note]. Two columns under the figures.
func table(rows:Array,top:=719.)->void:
 rule(830,top,225)
 for i in rows.size():
  var x:=830.+118.*(i%2)
  var y:=top+15.+18.*floori(i/2.)
  tx(rows[i][0],x,y,12,DIM)
  rtx(str(rows[i][1]),x+107,y,13,INK,numbers if str(rows[i][1]).unicode_at(0)<256 else body)
  if rows[i].size()>2:note("block",Rect2(x,y-9,108,18),[rows[i][0],rows[i][2]])

func chip(id:String,s:String,box:Rect2,on:=false,help:=[],enabled:=true)->void:
 button_plate(id,box,on,help,enabled)
 caption(s,box,12,(LIGHT if on else INK) if enabled else DIM.darkened(.38),body)

func strip(x:float,w:float,h:=38.)->void:
 var box:=Rect2(x,-6.,w,h+6.)
 bordered_panel(box,8.,Color(.15,.132,.114,.96),Color(.045,.041,.037,.97),Color(GOLD,.62))
 rim(box.grow(-2.),Color(GOLD,.13))
