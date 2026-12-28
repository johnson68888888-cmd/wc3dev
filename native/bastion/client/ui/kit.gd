# The drawing kit of every screen: carved frames, dark wells, iron buttons, sockets, gauges and icons, with the
# numbers of docs/rules/ui-style.md. Layout units are 1/900 of the window's height. A wider window gets more units.
extends Control
const Ids=preload("res://identity.gd")
const INK=Color("#ece3d0")
const GOLD=Color("#b8955a")
const DIM=Color("#9d9384")
const FAINT=Color("#7f7668")
const BASE=Color("#0e0b09")
const WELL=Color("#070605")
const LIGHT=Color("#f0cf92")
const TITLE=Color("#e3cfa3")
const WARM=Color("#e8a85a")
const UP=Color("#8fd47a")
const LINE=Color("#b8955a47")
const EMBER=Color("#ff5a4a")
const IRON=Color("#2a2520")
const IRON_LOW=Color("#100e0c")
const TRIM_DIM=Color("#4a3a26")
const HP=[Color("#6cc25a"),Color("#2b7d36")]
const MANA=[Color("#5b97ea"),Color("#1f4a98")]
const XP=[Color("#b894f0"),Color("#6a48a8")]
const FOE=[Color("#e2452a"),Color("#78120a")]
const BRASS=[Color("#b8955a"),Color("#4a3a26")]
const PAINT={"gold":WARM,"ember":WARM,"blood":Color("#ff5a4a"),"hp-high":Color("#58c255"),"bone":INK,"q2":Color("#4f8cff"),
 "wood":Color("#9fd36b"),"k-unit":Color("#5ec8e8"),"xp":Color("#8a7cf0"),"q3":Color("#b54dff"),"trim":GOLD,"frost":Color("#8fd8ff")}
# Painted icons: atlas, columns, rows, cell.
const ART={"stat:flame":["icons-stones-status",4,4,7],"status:ward":["ward",1,1,0],
 "bulwark":["icons-skills-extra",4,4,6],"stomp":["icons-skills-extra",4,4,5],"unbowed":["icons-skills-extra",4,4,9],
 "frostwyrm":["icons-lich",3,3,6],"deathaura":["icons-lich",3,3,5],"raiseghoul":["icons-lich",3,3,3],
 "gold":["icons-stones-status",4,4,12],"wood":["icons-stones-status",4,4,13],"pop":["icons-stones-status",4,4,14],
 "kills":["icons-stones-status",4,4,15],"study:orb":["studies",4,4,0],"crest":["portraits-buildings",7,3,20],
 "atk:normal":["icons-combat",4,4,0],"atk:pierce":["icons-combat",4,4,1],"atk:siege":["icons-combat",4,4,2],
 "atk:magic":["icons-combat",4,4,3],"atk:chaos":["icons-combat",4,4,4],"arm:light":["icons-combat",4,4,5],
 "arm:medium":["icons-combat",4,4,6],"arm:heavy":["icons-combat",4,4,7],"arm:fort":["icons-combat",4,4,8],"arm:hero":["icons-combat",4,4,9]}
var root:String
var game
var title:FontFile
var brush:FontFile
var body:=SystemFont.new()
var numbers:FontFile
var photos:={}
var glyphs:={}
var drawn:={}
var disc:GradientTexture2D
var vignette:GradientTexture2D
var buttons:=[]
# Where the mouse is, seen from the group being drawn. Input always writes the window's own position.
var pointer:=Vector2(-1,-1)
var mouse:=Vector2(-1,-1)
var hover:=""
var tip:=[]
# Offset of the group being drawn, and the window's size in layout units.
var at:=Vector2.ZERO
var wide:=1600.
var tall:=900.

func prepare_kit()->void:
 set_anchors_preset(Control.PRESET_FULL_RECT)
 mouse_filter=Control.MOUSE_FILTER_IGNORE
 body.font_names=PackedStringArray(["Noto Sans SC","Microsoft YaHei UI","Microsoft YaHei"])
 title=face("noto-serif-sc-900")
 brush=face("ma-shan-zheng")
 numbers=face("cinzel-700")
 glyphs=JSON.parse_string(FileAccess.get_file_as_string("res://glyphs.json"))
 disc=radial([[0.,Color("#221c16")],[.62,Color("#0a0908")],[.97,Color("#070605")],[1.,Color("#07060500")]])
 vignette=radial([[0.,Color("#00000000")],[.45,Color("#00000000")],[1.,Color("#000000c4")]])

func radial(stops:Array)->GradientTexture2D:
 var t:=GradientTexture2D.new()
 t.width=256
 t.height=256
 t.fill=GradientTexture2D.FILL_RADIAL
 t.fill_from=Vector2(.5,.5)
 t.fill_to=Vector2(1.,.5)
 t.gradient=Gradient.new()
 t.gradient.offsets=PackedFloat32Array(stops.map(func(s):return s[0]))
 t.gradient.colors=PackedColorArray(stops.map(func(s):return s[1]))
 return t

func face(key:String)->FontFile:
 var f:=FontFile.new()
 f.data=FileAccess.get_file_as_bytes(root+key+".woff2")
 f.fallbacks=[body]
 return f

func begin()->void:
 mouse=pointer
 var box:=get_viewport_rect().size
 wide=box.x
 tall=box.y
 seat(0.,0.)

# Everything drawn next moves by this much, its mouse targets too.
func seat(x:float,y:float)->void:
 at=Vector2(x,y).round()
 pointer=mouse-at
 draw_set_transform(at)

func left_side()->void:seat(0.,0.)
func right_side()->void:seat(wide-1600.,0.)
func middle()->void:seat((wide-1600.)*.5,0.)
func bottom()->void:seat((wide-1600.)*.5,tall-900.)
func page()->void:seat((wide-1600.)*.5,(tall-900.)*.5)

# Clicks arrive in window units, after the last draw.
func page_shift()->Vector2:
 return Vector2((wide-1600.)*.5,(tall-900.)*.5).round()

# The battlefield between the top strips and the console.
func on_field(p:Vector2)->bool:
 return p.y>40. and p.y<tall-277.

func tx(s:String,x:float,y:float,n:=16,col:=INK,font:Font=body,mid:=false)->void:
 var p:=Vector2(x,y+n*.35)
 if mid:p.x-=font.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,n).x*.5
 draw_string(font,p+Vector2(0,1.6 if n>15 else 1.),s,HORIZONTAL_ALIGNMENT_LEFT,-1,n,Color(0,0,0,col.a*.93))
 draw_string(font,p,s,HORIZONTAL_ALIGNMENT_LEFT,-1,n,col)

func width_of(s:String,n:int,font:Font=body)->float:
 return font.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,n).x

func rtx(s:String,x:float,y:float,n:=16,col:=INK,font:Font=body)->void:
 tx(s,x-width_of(s,n,font),y,n,col,font)

# One line, cut with an ellipsis when it would run past `limit`.
func fit(s:String,limit:float,n:int,font:Font=body)->String:
 if width_of(s,n,font)<=limit:return s
 while s.length()>1 and width_of(s+"…",n,font)>limit:s=s.left(-1)
 return s+"…"

func grad(box:Rect2,top:Color,low:Color)->void:
 var q:=box.end
 draw_polygon(PackedVector2Array([box.position,Vector2(q.x,box.position.y),q,Vector2(box.position.x,q.y)]),PackedColorArray([top,top,low,low]))

func across(box:Rect2,from:Color,to:Color)->void:
 var q:=box.end
 draw_polygon(PackedVector2Array([box.position,Vector2(q.x,box.position.y),q,Vector2(box.position.x,q.y)]),PackedColorArray([from,to,to,from]))

func rim(box:Rect2,col:Color,w:=1.)->void:
 draw_rect(box.grow(-w*.5),col,false,w)

func line(x:float,y:float,w:float,h:=0.,col:=LINE)->void:
 draw_line(Vector2(x,y),Vector2(x+w,y+h),col,1.)

# A rule that fades out at both ends.
func rule(x:float,y:float,w:float,h:=0.)->void:
 var col:=Color(GOLD,.3)
 var none:=Color(GOLD,0.)
 if h>0.:
  grad(Rect2(x,y,1,h*.2),none,col)
  draw_rect(Rect2(x,y+h*.2,1,h*.6),col)
  grad(Rect2(x,y+h*.8,1,h*.2),col,none)
  return
 across(Rect2(x,y,w*.2,1),none,col)
 draw_rect(Rect2(x+w*.2,y,w*.6,1),col)
 across(Rect2(x+w*.8,y,w*.2,1),col,none)

func jewel(x:float,y:float,r:=4.,color:=GOLD)->void:
 draw_colored_polygon(PackedVector2Array([Vector2(x-r,y),Vector2(x,y-r),Vector2(x+r,y),Vector2(x,y+r)]),color)

func shade(box:Rect2,reach:=16.)->void:
 for i in 5:draw_rect(box.grow(1.+reach*i/5.),Color(0,0,0,.13))

# One carved frame per surface: worn dark metal, a thin old-gold edge inside a black line. Full pages are darker.
func frame(box:Rect2)->void:
 shade(box)
 if box.size.x>1100.:grad(box,Color(.086,.073,.061,.97),Color(.037,.034,.031,.985))
 else:grad(box,Color(.142,.125,.108,.965),Color(.045,.041,.037,.975))
 rim(box.grow(1.),Color.BLACK)
 rim(box,Color(GOLD,.7))
 rim(box.grow(-1.),Color.BLACK)
 rim(box.grow(-2.),Color(GOLD,.16))

func well(box:Rect2)->void:
 grad(box,Color(.055,.047,.039,.96),WELL)
 grad(Rect2(box.position,Vector2(box.size.x,8.)),Color(0,0,0,.72),Color(0,0,0,0))
 rim(box,Color.BLACK)
 rim(box.grow(-1.),Color(GOLD,.17))

# An iron plate. The chosen one is sunk, warm and carries a bar. Hover only lifts the rim.
func plate(box:Rect2,hot:=false,chosen:=false,enabled:=true)->void:
 if chosen:
  draw_rect(box,WELL)
  grad(box,Color(.91,.66,.353,.19),Color(.91,.66,.353,.045))
  rim(box,GOLD)
  draw_rect(Rect2(box.position.x,box.end.y-2.,box.size.x,2.),GOLD)
  return
 var dim:=1. if enabled else .55
 grad(box,Color(Color("#352d24") if hot else IRON,dim),Color(IRON_LOW,dim))
 rim(box,Color.BLACK)
 rim(box.grow(-1.),Color(GOLD,(.5 if hot else .28)*dim))
 draw_line(box.position+Vector2(2,2),Vector2(box.end.x-2,box.position.y+2),Color(1.,.886,.667,.1*dim),1.)

func capsule(box:Rect2,hot:=false)->void:
 var style:=StyleBoxFlat.new()
 style.bg_color=Color("#2c251e") if hot else Color("#15120ff2")
 style.set_corner_radius_all(int(box.size.y*.5))
 style.corner_detail=12
 style.set_border_width_all(1)
 style.border_color=Color(GOLD,.85 if hot else .55)
 style.shadow_color=Color(0,0,0,.6)
 style.shadow_size=4
 draw_style_box(style,box)

func sock(box:Rect2,hot:=false)->void:
 draw_rect(box,WELL)
 rim(box.grow(1.),Color.BLACK)
 rim(box,LIGHT if hot else Color(GOLD,.55))

func round_sock(c:Vector2,r:float)->void:
 draw_circle(c,r+1.6,Color.BLACK,true,-1.,true)
 draw_texture_rect(disc,Rect2(c-Vector2.ONE*r,Vector2.ONE*r*2.),false)
 draw_arc(c,r,0.,TAU,64,Color(GOLD,.8),1.,true)

func cap(s:String,x:float,y:float,n:=9)->void:
 var w:=maxf(12.,width_of(s,n,numbers)+6.)
 draw_rect(Rect2(x,y,w,12.),Color(0,0,0,.8))
 rim(Rect2(x,y,w,12.),Color(GOLD,.42),.8)
 tx(s,x+w*.5,y+6.,n,INK,numbers,true)

func note(id:String,box:Rect2,help:=[])->void:
 buttons.append([Rect2(box.position+at,box.size),id])
 if box.has_point(pointer):tip=[Rect2(box.position+at,box.size),help] if not help.is_empty() else []

func hit(p:Vector2)->String:
 for i in range(buttons.size()-1,-1,-1):
  if buttons[i][0].has_point(p):return buttons[i][1]
 return ""

func btn(id:String,s:String,box:Rect2,active:=false,help:=[],major:=false,enabled:=true)->void:
 note(id if enabled else "block",box,help)
 var hot:=enabled and box.has_point(pointer)
 var c:=box.get_center()
 if major:
  # The one primary action: iron with a blood-dark core, a double old-gold edge and a bone label.
  if enabled:
   for i in 4:draw_rect(box.grow(2.+i*2.5),Color(.59,.09,.04,.075 if hot else .045))
  grad(box,Color("#2b1712"),Color("#0e0605"))
  grad(Rect2(box.position+Vector2(0,box.size.y*.3),box.size*Vector2(1,.7)),Color(.588,.094,.039,0.),Color(.588,.094,.039,(.72 if hot else .5) if enabled else .1))
  rim(box,Color(GOLD,.8 if enabled else .3))
  rim(box.grow(-4.),Color(GOLD,.38 if enabled else .15))
  tx(s,c.x,c.y,int(clampf(box.size.y*.56,20.,40.)),Color("#e6d3ab") if enabled else DIM.darkened(.3),brush,true)
  return
 plate(box,hot,active and enabled,enabled)
 var big:=box.size.y>=44.
 tx(s,c.x,c.y,17 if big else int(clampf(box.size.y*.44,12.,15.)),(LIGHT if active else (Color("#c4b8a2") if game.mode=="menu" and not hot else INK)) if enabled else DIM.darkened(.38),title if big else body,true)

func glyph_icon(key:String,box:Rect2,col:Color)->void:
 if not glyphs.has(key):return
 if not drawn.has(key):
  var g:Dictionary=glyphs[key]
  var svg:='<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'
  if g.f!="":svg+='<path d="%s" fill="#fff" fill-opacity=".28" stroke="none"/>'%g.f
  var img:=Image.new()
  img.load_svg_from_string(svg+'<path d="%s"/></svg>'%g.d,6.)
  img.generate_mipmaps()
  drawn[key]=ImageTexture.create_from_image(img)
 draw_texture_rect(drawn[key],Rect2(box.position+Vector2(0,1),box.size),false,Color(0,0,0,col.a*.8))
 draw_texture_rect(drawn[key],box,false,col)

func tile(atlas:String,cols:int,rows:int,i:int,box:Rect2,tint:=Color.WHITE)->void:
 var tex:Texture2D=photos[atlas]
 var cell:=tex.get_size()/Vector2(cols,rows)
 draw_texture_rect_region(tex,box,Rect2(Vector2(i%cols,floori(float(i)/cols))*cell,cell).grow(-1),tint)

func icon(key:String,box:Rect2,live:=true,col:=Color.TRANSPARENT)->void:
 if ART.has(key):
  var a:Array=ART[key]
  tile(a[0],a[1],a[2],a[3],box,Color.WHITE if live else Color(.45,.45,.45))
  return
 var ink:Color=col if col.a>0. else PAINT.get(glyphs[key].c if glyphs.has(key) else "",INK)
 glyph_icon(key,box,ink if live else Color(ink,.32))

# The line drawing of an icon, whether or not a painted one exists.
func mark(key:String,box:Rect2,col:Color)->void:
 if glyphs.has(key):glyph_icon(key,box,col)
 else:icon(key,box)

# An icon on an iron plate, for the strips and the small tool rows.
func icon_btn(id:String,key:String,box:Rect2,active:=false,help:=[],enabled:=true)->void:
 note(id if enabled else "block",box,help)
 plate(box,enabled and box.has_point(pointer),active,enabled)
 var side:=minf(box.size.x,box.size.y)-7.
 var ink:=LIGHT if active else INK
 mark(key,Rect2(box.get_center()-Vector2.ONE*side*.5,Vector2.ONE*side),ink if enabled else Color(ink,.32))

func portrait_art(build:bool,k:int)->Array:
 return (game.catalog.buildings[k] if build else game.catalog.units[k]).icon

func portrait(build:bool,k:int,box:Rect2,enabled:=true)->void:
 var a:=portrait_art(build,k)
 draw_rect(box,WELL)
 tile(a[0],int(a[1]),int(a[2]),int(a[3]),box,Color.WHITE if enabled else Color(.4,.4,.4))
 rim(box.grow(1.),Color.BLACK)
 rim(box,Color(GOLD,.6 if enabled else .25))

func badge(atlas:String,cols:int,rows:int,i:int,box:Rect2,enabled:bool)->void:
 tile(atlas,cols,rows,i,box,Color.WHITE if enabled else Color(.42,.42,.42))
 rim(box,Color(GOLD,.6 if enabled else .25))

# Short bars over the field and in lists.
func bar(box:Rect2,t:float,tint:=UP)->void:
 draw_rect(box.grow(1.),Color(0,0,0,.85))
 var fill:=box
 fill.size.x*=clampf(t,0.,1.)
 grad(fill,tint,tint.darkened(.45))

# Bars of the selection panel, with their number inside.
func gauge(box:Rect2,t:float,pair:Array,words:="")->void:
 draw_rect(box,Color(0,0,0,.72))
 rim(box.grow(1.),Color.BLACK)
 var fill:=box.grow(-1.)
 fill.size.x*=clampf(t,0.,1.)
 grad(fill,pair[0],pair[1])
 if fill.size.x>2.:draw_line(fill.position+Vector2(0,.5),Vector2(fill.end.x,fill.position.y+.5),Color(1,1,1,.2),1.)
 rim(box,Color(GOLD,.18))
 if words!="":tx(words,box.position.x+6.,box.get_center().y,11,INK,numbers)

# The share still to run, receding clockwise from twelve o'clock.
func sweep(box:Rect2,rest:float,words:="")->void:
 if rest<=0.:return
 var c:=box.get_center()
 var r:=box.size*.5
 var pts:=PackedVector2Array([c])
 var from:=1.-clampf(rest,0.,1.)
 var marks:=[from]
 for q in [.125,.375,.625,.875]:
  if q>from:marks.append(q)
 marks.append(1.)
 for q in marks:
  var v:=Vector2.UP.rotated(q*TAU)
  v/=maxf(absf(v.x),absf(v.y))
  pts.append(c+v*r)
 if pts.size()>2:draw_colored_polygon(pts,Color(0,0,0,.62))
 if words!="":tx(words,c.x,c.y,17,INK,numbers,true)
