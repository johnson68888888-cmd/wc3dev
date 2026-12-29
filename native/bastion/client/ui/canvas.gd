# Shared palette, coordinate system, lettering and panel surfaces.
extends Control
const Words=preload("res://words/words.gd")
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
const PAINT={"gold":WARM,"ember":WARM,"blood":EMBER,"hp-high":Color("58c255"),"bone":INK,"xp":Color("8a7cf0"),
 "trim":GOLD,"wood":Color("9fd36b"),"k-unit":Color("5ec8e8"),"q3":Color("b54dff"),"q2":Color("4f8cff"),
 "frost":Color("8fd8ff")}
# Painted icons: atlas, columns, rows, cell.
const ART={"stat:flame":["icons-stones-status",4,4,7],"status:ward":["ward",1,1,0],
 "status:unpowered":["status-art",5,1,0],"status:switchedOff":["status-art",5,1,1],
 "status:overdrive":["status-art",5,1,2],"status:furnace":["status-art",5,1,3],"status:scorched":["status-art",5,1,4],
 "bulwark":["icons-skills-extra",4,4,6],"stomp":["icons-skills-extra",4,4,5],"unbowed":["icons-skills-extra",4,4,9],
 "frostwyrm":["icons-lich",3,3,6],"deathaura":["icons-lich",3,3,5],"raiseghoul":["icons-lich",3,3,3],
 "gold":["icons-stones-status",4,4,12],"wood":["icons-stones-status",4,4,13],"pop":["icons-stones-status",4,4,14],
 "kills":["icons-stones-status",4,4,15],"study:orb":["studies",4,4,0],"crest":["portraits-buildings",7,3,20],
 "atk:normal":["icons-combat",4,4,0],"atk:pierce":["icons-combat",4,4,1],"atk:siege":["icons-combat",4,4,2],
 "atk:magic":["icons-combat",4,4,3],"atk:chaos":["icons-combat",4,4,4],"arm:light":["icons-combat",4,4,5],
 "arm:medium":["icons-combat",4,4,6],"arm:heavy":["icons-combat",4,4,7],"arm:fort":["icons-combat",4,4,
  8],"arm:hero":["icons-combat",4,4,9]}
var root:String
var game
var title:FontFile
var brush:FontFile
var body:=SystemFont.new()
var numbers:FontFile
var photos:={}
var pictures:=preload("res://ui/pictures.gd").new()

func photo(key:String)->Texture2D:
 if photos.has(key):return photos[key]
 pictures.request(root,key,photos)
 set_process(true)
 return null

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
var fitted:=1.

var wide:=1600.
var tall:=900.

func prepare_kit()->void:
 set_anchors_preset(Control.PRESET_FULL_RECT)
 mouse_filter=Control.MOUSE_FILTER_IGNORE
 body.font_names=PackedStringArray(["Noto Sans SC","Microsoft YaHei UI","Microsoft YaHei"])
 title=face("noto-serif-sc-900")
 brush=title if Words.english else face("ma-shan-zheng")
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

func window_box(box:Rect2)->Rect2:
 return Rect2((box.position+at)*fitted,box.size*fitted)

# ---- Interface scale. A group that would be wider than the window shrinks as a whole, so nothing runs into anything.
var surface_scale:=1.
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
 if x==0. and y==0.:zoomed(surface_scale)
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
 return p.x>=0. and p.x<span.x and p.y>40.*bar_fit() and p.y<span.y-279.*bar_fit()

# Clicks arrive in window units, after the last draw.
func page_shift()->Vector2:
 return Vector2((wide-1600.)*.5,(tall-900.)*.5).round()

func tx(s:String,x:float,y:float,n:=16,col:=INK,font:Font=body,mid:=false)->void:
 if Words.english:n=maxi(n,11)
 var p:=Vector2(x,y+n*.35)
 if mid:p.x-=font.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,n).x*.5
 draw_string(font,p+Vector2(0,1.6 if n>15 else 1.),s,HORIZONTAL_ALIGNMENT_LEFT,-1,n,Color(0,0,0,col.a*.93))
 draw_string(font,p,s,HORIZONTAL_ALIGNMENT_LEFT,-1,n,col)

func width_of(s:String,n:int,font:Font=body)->float:
 if Words.english:n=maxi(n,11)
 return font.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,n).x

func rtx(s:String,x:float,y:float,n:=16,col:=INK,font:Font=body)->void:
 tx(s,x-width_of(s,n,font),y,n,col,font)

# One line, cut with an ellipsis when it would run past `limit`.
func fit(s:String,limit:float,n:int,font:Font=body)->String:
 if width_of(s,n,font)<=limit:return s
 while s.length()>1 and width_of(s+"…",n,font)>limit:s=s.left(-1)
 return s+"…"

const TIP_TEXT=267.
var folds:={}

# Chinese breaks anywhere except before closing marks. A number or a Latin word stays in one piece.
func fold(s:String,width:=TIP_TEXT,n:=11,font:Font=body)->Array:
 var key:="%s|%d|%d"%[s,width,n]
 if font!=body:key+=str(font.get_instance_id())
 if folds.has(key):return folds[key]
 if folds.size()>600:folds.clear()
 var out:=[]
 var row:=""
 var used:=0.
 var i:=0
 while i<s.length():
  var word:=s[i]
  i+=1
  if word=="\n":
   out.append(row.strip_edges())
   row=""
   used=0.
   continue
  if word.unicode_at(0)<256 and word!=" ":
   while i<s.length() and s.unicode_at(i)<256 and s[i]!=" ":
    word+=s[i]
    i+=1
  while i<s.length() and s[i] in "，。、；：！？）％」》…":
   word+=s[i]
   i+=1
  var w:=width_of(row+word,n,font) if Words.english else used+width_of(word,n,font)
  if w>width and row!="":
   out.append(row.strip_edges())
   row=""
   used=0.
   if word==" ":continue
   w=width_of(word,n,font)
  row+=word
  used=w
 if row.strip_edges()!="":out.append(row.strip_edges())
 folds[key]=out
 return out

func caption(s:String,box:Rect2,n:int,col:Color,font:Font=body)->void:
 var c:=box.get_center()
 if Words.english:
  var w:=box.size.x-4.
  n=maxi(n,11)
  if width_of(s,n,font)>w:
   n=maxi(11,floori(n*w/width_of(s,n,font)))
   if width_of(s,n,font)>w and box.size.y>=26.:
    var rows:=fold(s,w,n,font)
    if rows.size()*(n+2)<=box.size.y:
     for i in rows.size():tx(rows[i],c.x,c.y+(i-(rows.size()-1)*.5)*(n+2),n,col,font,true)
     return
 tx(s,c.x,c.y,n,col,font,true)

func row_text(s:String,box:Rect2,n:int,col:=INK)->void:
 if Words.english and width_of(s,n)>box.size.x:
  var lines:=fold(s,box.size.x,n)
  if lines.size()==2:
   for i in 2:tx(lines[i],box.position.x,box.get_center().y+(i-.5)*(n+2),n,col)
   return
 tx(fit(s,box.size.x,n),box.position.x,box.get_center().y,n,col)

func grad(box:Rect2,top:Color,low:Color)->void:
 var q:=box.end
 draw_polygon(PackedVector2Array([box.position,Vector2(q.x,box.position.y),q,Vector2(box.position.x,q.y)]),
  PackedColorArray([top,top,low,low]))

func across(box:Rect2,from:Color,to:Color)->void:
 var q:=box.end
 draw_polygon(PackedVector2Array([box.position,Vector2(q.x,box.position.y),q,Vector2(box.position.x,q.y)]),
  PackedColorArray([from,to,to,from]))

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
 frame_edge(box)

func frame_edge(box:Rect2)->void:
 rim(box.grow(1.),Color.BLACK)
 rim(box,Color(GOLD,.7))
 rim(box.grow(-1.),Color.BLACK)
 rim(box.grow(-2.),Color(GOLD,.16))

func well(box:Rect2)->void:
 grad(box,Color(.055,.047,.039,.96),WELL)
 grad(Rect2(box.position,Vector2(box.size.x,8.)),Color(0,0,0,.72),Color(0,0,0,0))
 rim(box,Color.BLACK)
 rim(box.grow(-1.),Color(GOLD,.17))

func bordered_panel(box:Rect2,reach:float,top:Color,low:Color,edge:Color)->void:
 shade(box,reach)
 grad(box,top,low)
 rim(box.grow(1.),Color.BLACK)
 rim(box,edge)
