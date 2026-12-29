# Sheet coordinates, frames and controls shared across preference pages.
extends "res://skin.gd"

const Prefs=preload("res://ui/prefs.gd")
const Keys=preload("res://ui/prefs.gd").KEYS
const SHEET=Vector2(983,667)
@onready var TABS:=[["gfx",tr("画面")],["ui",tr("界面")],["sound",tr("声音")],["control",tr("操控")],["keys",
 tr("按键")],["game",tr("游戏")],["help",tr("操作说明")],
 ["rules",tr("机制说明")]]
# Which settings each page owns, for the reset button.
const PAGES={"gfx":["gfx","palette","weather","shake","gearGlow"],
 "ui":["lang","uiScale","hpBars","lootMin","dmgText","critText"],
 "sound":["volMaster","volFx","volAmbient","volMusic"],"control":["camSpeed","camMax","camDefault","mouseSens",
  "lockMouse"],
 "keys":[],"game":["pauseOnBlur","salvage"]}
const PACE=["0.5×","0.75×","1×","1.5×","2×"]
const STRIDE=50.8
const DANGER=Color("#d98a7c")
const HOVER=Color(.722,.584,.353,.08)
const ROW_LINE=Color(.722,.584,.353,.13)
@onready var KEY_HELP:=tr("点击按键后按下新键，Esc 取消；按到已占用的键会自动交换，改动过的键可点「还原」单项恢复。")
# What lies over the screen: settings, saves, restart, quit, exit, or nothing.
var sheet:=""
var settings_tab:="gfx"
var asking:=""
var waiting:=""
var key_note:=""
var sliding:=""
var tracks:={}

func key_text(id:String)->String:
 return Prefs.label(id)

func pan_keys()->String:
 var gap:=" " if Words.english else ""
 return gap.join(["camUp","camLeft","camDown","camRight"].map(key_text))

# ---- Interface scale. A group that would be wider than the window shrinks as a whole, so nothing runs into anything.
var fitted:=1.
var span:=Vector2(1600,900)

func begin()->void:
 mouse=pointer
 span=get_viewport_rect().size
 zoomed(1.)
 seat(0.,0.)

func zoomed(f:float)->void:
 fitted=f
 wide=span.x/f
 tall=span.y/f

# Zero is the plain window, where the battlefield's own marks are drawn.
func seat(x:float,y:float)->void:
 if x==0. and y==0.:zoomed(1.)
 place(x,y)

func place(x:float,y:float)->void:
 at=Vector2(x,y).round()
 pointer=mouse/fitted-at
 draw_set_transform(at*fitted,0.,Vector2.ONE*fitted)

func bar_fit()->float:
 return minf(1.,span.x/1600.)

func left_side()->void:
 zoomed(bar_fit())
 place(0.,0.)

func right_side()->void:
 zoomed(bar_fit())
 place(wide-1600.,0.)

func middle()->void:
 zoomed(bar_fit())
 place((wide-1600.)*.5,0.)

func bottom()->void:
 zoomed(bar_fit())
 place((wide-1600.)*.5,tall-900.)

func page()->void:
 zoomed(minf(bar_fit(),span.y/900.) if game.mode=="battle" else 1.)
 place((wide-1600.)*.5,(tall-900.)*.5)

func on_field(p:Vector2)->bool:
 return p.y>40.*bar_fit() and p.y<span.y-277.*bar_fit()

func note(id:String,box:Rect2,help:=[])->void:
 var real:=Rect2((box.position+at)*fitted,box.size*fitted)
 buttons.append([real,id])
 if box.has_point(pointer):tip=[real,help] if not help.is_empty() else []

# ---- Parts of a sheet.
func ink_plate(box:Rect2)->void:
 shade(box)
 grad(box,Color("#1c1814"),Color("#0d0b0a"))
 frame_edge(box)

# Dims what is behind, blocks it, and moves to the sheet's own corner.
func open_sheet(size_of:Vector2)->void:
 seat(0,0)
 draw_rect(Rect2(0,0,wide,tall),Color(.02,.024,.031,.72))
 block_sheet()
 var grown:float=Prefs.of("uiScale")/game.get_window().content_scale_factor
 zoomed(minf(grown,minf((span.x-33.)/size_of.x,(span.y-37.)/size_of.y)))
 place((wide-size_of.x)*.5,(tall-size_of.y)*.5)
 ink_plate(Rect2(Vector2.ZERO,size_of))

func spaced(s:String,x:float,y:float,n:int,gap:float,col:=TITLE,font:Font=title)->float:
 for c in s:
  tx(c,x,y,n,col,font)
  x+=width_of(c,n,font)+gap
 return x

func wide_sheet(head:String,small:String,back_hint:String)->void:
 open_sheet(SHEET)
 var x:=spaced(head,26.7,34,23,1.4)
 if small!="":tx(small,x+12,39,12,DIM)
 draw_rect(Rect2(26.7,58,929.6,1),TRIM_DIM)
 draw_rect(Rect2(26.7,599.5,929.6,1),TRIM_DIM)
 var w:=keycap("Esc",26.7,632.)
 tx(back_hint,26.7+w+7,632,12,DIM)
 btn("sheet_back",tr("返回"),Rect2(849.5,614.5,106,35))

func keycap(s:String,x:float,y:float)->float:
 var w:=width_of(s,11)+14.
 var box:=Rect2(x,y-10.,w,20.)
 draw_rect(box,WELL)
 rim(box,Color(GOLD,.4))
 tx(s,x+w*.5,y,11,WARM,body,true)
 return w

func caps(list:Array,x:float,y:float)->float:
 for s in list:x+=keycap(s,x,y)+3.6
 return x

func option(id:String,s:String,box:Rect2,on:bool,live:=true,help:=[])->void:
 note(id if live else "tip:"+id,box,help)
 var hot:=live and box.has_point(pointer)
 if on:
  draw_rect(box.grow(3.),Color(.91,.66,.353,.05))
  plate(box,false,true)
 else:plate(box,hot,false,live)
 caption(s,box,12,LIGHT if on else (FAINT.darkened(.3) if not live else INK if hot
  else Color("#aca28f")),body)

func plain_button(id:String,s:String,box:Rect2,help:=[],live:=true,col:=INK)->void:
 note(id if live else "tip:"+id,box,help)
 plate(box,live and box.has_point(pointer),false,live)
 caption(s,box,12 if box.size.y<34. else 13,col if live else DIM.darkened(.38),body)

func lines_of(words:String)->Array:
 return game.hud.split_words(words,300.)

# The name of a row. A changed one is lit and carries a small diamond.
func row_name(id:String,s:String,x:float,y:float,help:Array,changed:bool)->void:
 var w:=width_of(s,13)
 var box:=Rect2(x-2,y-11,w+4,24)
 var hot:=box.has_point(pointer)
 tx(s,x,y,13,LIGHT if changed or hot else INK)
 if changed:jewel(x-7,y,3.,GOLD)
 if help.is_empty():return
 var step_x:=x
 while step_x<x+w:
  draw_rect(Rect2(step_x,y+11,1.6,1),Color(GOLD,.5))
  step_x+=3.4
 note("tip:"+id,box,[s]+help)

func switch(id:String,box:Rect2,on:bool)->void:
 var hot:=box.has_point(pointer)
 draw_rect(box,WELL)
 if on:grad(box,Color(.91,.66,.353,.3),Color(.91,.66,.353,.12))
 rim(box,GOLD if on else Color(GOLD,.8 if hot else .4))
 draw_rect(Rect2(box.position+Vector2(22.5 if on else 3.3,3.3),Vector2(16.7,box.size.y-6.6)),
  LIGHT if on else Color("#aca28f"))
 note(id,box)

# ---- Rows of the settings pages. `pen` runs down the page.
var pen:=75.
func group(s:String)->void:
 tx(s,217.6,pen+12,14,TITLE,title)
 draw_rect(Rect2(209,pen+27,746.5,1),TRIM_DIM)
 pen+=27.

func row(id:String,s:String,help:String,basic:String,changed:bool)->float:
 var box:=Rect2(209,pen,746.5,STRIDE)
 if box.has_point(pointer):draw_rect(box,HOVER)
 var info:=[]
 if help!="":info=lines_of(help)
 if basic!="":info.append(tr("默认：{0}").format([basic]))
 row_name(id,s,222,pen+STRIDE*.5,info,changed)
 pen+=STRIDE
 draw_rect(Rect2(209,pen-1,746.5,1),ROW_LINE)
 return pen-STRIDE*.5

func pick_row(id:String,s:String,help:String,names:Array)->void:
 var values:Array=Prefs.CHOICES[id]
 var now=Prefs.of(id)
 var fallback:=0
 for i in values.size():if values[i]==Prefs.DEFAULTS[id]:fallback=i
 var y:=row(id,s,help,tr("中文") if id=="lang" else names[fallback],now!=Prefs.DEFAULTS[id])
 var w:=(382.-3.3*(names.size()-1))/names.size()
 for i in names.size():option("set:%s:%d"%[id,i],names[i],Rect2(563+i*(w+3.3),y-15,w,30),now==values[i])

func check_row(id:String,s:String,help:String,on:bool,basic:="",changed:=false)->void:
 note("flip:"+id,Rect2(209,pen,746.5,STRIDE))
 var y:=row(id,s,help,basic,changed)
 switch("flip:"+id,Rect2(901.7,y-10.8,43.3,21.6),on)
 # The whole row is one switch, its name included.
 for b in buttons:if b[1]=="tip:"+id:b[1]="flip:"+id

func pref_row(id:String,s:String,help:String)->void:
 check_row(id,s,help,Prefs.of(id),tr("开") if Prefs.DEFAULTS[id] else tr("关"),Prefs.of(id)!=Prefs.DEFAULTS[id])

func range_row(id:String,s:String,help:String,low:float,high:float,scale_by:=1.)->void:
 var now:float=Prefs.of(id)
 var y:=row(id,s,help,str(roundi(Prefs.DEFAULTS[id]*scale_by)),not is_equal_approx(now,Prefs.DEFAULTS[id]))
 var track:=Rect2(563,y-1.7,341,3.4)
 var t:=clampf((now-low)/(high-low),0.,1.)
 var x:=track.position.x+5.+t*(track.size.x-10.)
 var reach:=Rect2(558,y-15,351,30)
 draw_rect(track,WELL)
 rim(track.grow(1.),Color(0,0,0,.8))
 draw_rect(Rect2(track.position,Vector2(x-track.position.x,3.4)),GOLD)
 var knob:=Rect2(x-5,y-9,10,18)
 draw_rect(knob,LIGHT if reach.has_point(pointer) or sliding==id else TITLE)
 rim(knob,Color("#0e0b09"))
 rtx(str(roundi(now*scale_by)),945,y,13,INK)
 note("slide:"+id,reach)
 tracks[id]=[(at.x+track.position.x+5.)*fitted,(track.size.x-10.)*fitted,low,high]

func slide(p:Vector2)->void:
 if not tracks.has(sliding):return
 var t:Array=tracks[sliding]
 var v:float=lerpf(t[2],t[3],clampf((p.x-t[0])/t[1],0.,1.))
 v=snappedf(v,.05) if sliding.begins_with("vol") else roundf(v)
 if not is_equal_approx(v,Prefs.of(sliding)):Prefs.put(sliding,v)
 queue_redraw()

func block_sheet()->void:
 buttons.clear()
 tip=[]
 note("block",Rect2(0,0,wide,tall))
