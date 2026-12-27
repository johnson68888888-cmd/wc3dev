# The living portrait: one small picture of the selected fighter's own body, shared by every panel that shows a face.
extends "res://ui/tips.gd"
const Studio=preload("res://ui/studio.gd")
var studio:Node

# Draws unit kind `k` alive inside `box`, over the painted portrait. False when its body is not loaded, and the
# painting stays. Call it while drawing; the picture stops by itself once no panel asks for it.
func live_portrait(k:int,box:Rect2)->bool:
 if game.mode!="battle" or game.world==null:return false
 if studio==null:
  studio=Studio.new()
  add_child(studio)
  draw.connect(func()->void:studio.asked=-1)
 if not studio.show_body(game.world,k):return false
 draw_texture_rect(studio.picture(),box,false)
 rim(box.grow(1.),Color.BLACK)
 rim(box,Color(GOLD,.6))
 return true
