extends SceneTree

func _initialize() -> void:
	var player_script := load("res://scripts/player.gd")
	if player_script == null or not player_script.can_instantiate():
		push_error("PLAYER_SCRIPT_ISOLATION_FAILED")
		quit(1)
		return
	print("PLAYER_SCRIPT_ISOLATION: PASS")
	quit(0)
