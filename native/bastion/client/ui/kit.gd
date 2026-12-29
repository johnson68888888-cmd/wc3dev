# Draw buttons, sockets, icons and gauges for every screen.
extends "res://ui/canvas.gd"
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
  grad(Rect2(box.position+Vector2(0,box.size.y*.3),box.size*Vector2(1,.7)),Color(.588,.094,.039,0.),Color(.588,.094,
   .039,(.72 if hot else .5) if enabled else .1))
  rim(box,Color(GOLD,.8 if enabled else .3))
  rim(box.grow(-4.),Color(GOLD,.38 if enabled else .15))
  tx(s,c.x,c.y,int(clampf(box.size.y*.56,20.,40.)),Color("#e6d3ab") if enabled else DIM.darkened(.3),brush,true)
  return
 plate(box,hot,active and enabled,enabled)
 var big:=box.size.y>=44.
 tx(s,c.x,c.y,17 if big else int(clampf(box.size.y*.44,12.,15.)),
  (LIGHT if active else (Color("#c4b8a2") if game.mode=="menu" and not hot else INK)) if enabled
  else DIM.darkened(.38),title if big else body,true)

func glyph_icon(key:String,box:Rect2,col:Color)->void:
 if not glyphs.has(key):return
 if not drawn.has(key):
  var g:Dictionary=glyphs[key]
  var svg:=('<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 26 26"' +
  ' fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"' +
  ' stroke-linejoin="round">')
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
 button_plate(id,box,active,help,enabled)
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

func button_plate(id:String,box:Rect2,on:bool,help:Array,enabled:bool)->bool:
 note(id if enabled else "block",box,help)
 var hot:=enabled and box.has_point(pointer)
 plate(box,hot,on,enabled)
 return hot
