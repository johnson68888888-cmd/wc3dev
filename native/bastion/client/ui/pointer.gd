# Resolve only the topmost control and keep a press attached to the original button.
extends "res://ui/canvas.gd"

var pressed_id:=""
var pressed_box:=Rect2()
var hovered_box:=Rect2()
var tools_box:=Rect2()
var groups_box:=Rect2()

func note(id:String,box:Rect2,help:=[])->void:
 var real:=window_box(box)
 if buttons.is_empty() or buttons.back()[0]!=real or buttons.back()[1]!=id:buttons.append([real,id])
 if box.has_point(pointer):
  hovered_box=real
  tip=[real,help] if not help.is_empty() else []

func target(p:Vector2)->int:
 for i in range(buttons.size()-1,-1,-1):
  if buttons[i][0].has_point(p):return i
 return -1

func hit(p:Vector2)->String:
 var index:=target(p)
 if index>=0:return buttons[index][1]
 if tools_box.has_point(p) or groups_box.has_point(p):return "block"
 return ""

func pointer_event(e:InputEventMouse)->void:
 if e is InputEventMouseMotion:
  # Two adjacent disabled controls share an id, but have different refusal notes.
  if hovered_box.has_area() and not hovered_box.has_point(e.position):queue_redraw()
  return
 if not e is InputEventMouseButton or e.button_index!=MOUSE_BUTTON_LEFT:return
 if pressed_id!="":
  pressed_id=""
  queue_redraw()
 if not e.pressed:return
 var i:=target(e.position)
 if i<0:return
 var id:String=buttons[i][1]
 if id in ["block","map","chart","reel_seek"] or id.begins_with("tip:") or id.begins_with("shut"):return
 pressed_box=buttons[i][0]
 pressed_id=id
 queue_redraw()

func press_feedback()->void:
 if pressed_id=="" or not pressed_box.has_point(mouse):return
 var i:=target(mouse)
 if i<0 or pressed_box!=buttons[i][0] or pressed_id!=buttons[i][1]:return
 draw_rect(pressed_box.grow(-1.),Color(0,0,0,.26))
 rim(pressed_box,Color(LIGHT,.82),1.4)
