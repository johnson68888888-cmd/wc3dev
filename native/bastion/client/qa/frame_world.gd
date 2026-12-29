# Feed the review grid to the normal effect renderer even on frames that just received a new packet.
extends "res://battlefield.gd"

var grid:Array=[]
var tick:=-1

func animate(back:float)->void:
 if not grid.is_empty():
  if tick!=int(current.step) or current.effects.is_empty():
   tick=int(current.step)
   for spell in grid:
    if tick-spell.start>=spell.life:spell.start+=spell.life
   current.effects=grid
 super.animate(back)
