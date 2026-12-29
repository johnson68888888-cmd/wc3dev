# Launcher backdrop, crest and title lettering.
extends "res://ui/face.gd"

@onready var FOES:=[tr("尸群"),tr("焚山之主"),tr("荆冠鹿王")]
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

func measure(value:float)->String:
 var v:=snappedf(value,.01)
 return str(int(v)) if v==floorf(v) else str(v)

func backdrop(dark:=0.,swell:=1.,ink:=.62)->void:
 draw_rect(Rect2(0,0,wide,tall),Color("#080706"))
 var tex:=photo("splash")
 if tex:
  var s:=maxf(wide/tex.get_width(),tall/tex.get_height())*swell
  var box:=Rect2((Vector2(wide,tall)-tex.get_size()*s)*.5,tex.get_size()*s)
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
 var tex:=photo(a[0])
 if not tex:return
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
 if Words.english:
  caption(s,core,n,ink,brush)
  return
 var c:=box.get_center()
 for i in s.length():
  var x:=c.x+(i-(s.length()-1)*.5)*n*step
  tx(s[i],x,c.y+1.8,n,Color.BLACK,brush,true)
  tx(s[i],x,c.y,n,ink,brush,true)

func logo(x:float,y:float,n:int)->void:
 var s:=tr("尸潮孤城")
 if Words.english:caption(s,Rect2(x-165,y-n*.5,330,n),n,Color("#dcc596"),title)
 else:
  for j in 3:
   for i in 4:
    var at:=Vector2(x+(i-1.5)*n*1.03-n*.5,y+n*.35)+Vector2(1.,1.5)*(2-j)
    draw_string(brush,at,s[i],HORIZONTAL_ALIGNMENT_LEFT,-1,n,Color("#dcc596") if j==2 else Color(0,0,0,.75))
 var t:="B A S T I O N  3 D" if Words.english else "B\u2002A\u2002S\u2002T\u2002I\u2002O\u2002N\u2002\u20023\u2002D"
 var half:=n*1.02
 var low:=y+n*.68
 tx(t,x,low,int(n*.175),Color("#8c7e63"),numbers,true)
 across(Rect2(x-half-54,low,40,1),Color(GOLD,.5),Color(GOLD,.6))
 across(Rect2(x+half+14,low,40,1),Color(GOLD,.6),Color(GOLD,.5))
