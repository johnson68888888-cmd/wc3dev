# Only the fill lags a hit. Numbers, a changed selection and a paused game are always exact.
extends RefCounted
var owner_id:=-1
var tick:=-1
var shown:=0.
func sample(who:int,step:int,value:float,instant:bool)->float:
 var previous:=tick
 tick=step
 if instant or owner_id!=who or step<previous or value<=0. or absf(shown-value)<.004:
  shown=value
 elif step>previous:shown=lerpf(shown,value,1.-pow(.42,step-previous))
 owner_id=who
 return shown
