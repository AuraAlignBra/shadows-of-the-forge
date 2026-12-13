extends SceneTree

func _initialize() -> void:
	call_deferred("_run_smoke_tests")

func _run_smoke_tests() -> void:
	var packed := load("res://scenes/main.tscn") as PackedScene
	assert(packed != null, "Main scene must load")
	var game: Variant = packed.instantiate()
	root.add_child(game)
	await process_frame
	assert(str(game.game_state) == "title", "Game should boot to title")

	game._start_game()
	await process_frame
	assert(str(game.game_state) == "playing", "Start button path must enter gameplay")
	assert(is_instance_valid(game.player), "Player must spawn")

	var player: Variant = game.player
	var starting_health: int = player.health
	player.dash_time = 0.2
	player.invulnerable_time = 0.28
	player.take_damage(25)
	assert(player.health == starting_health, "Dash invulnerability must prevent damage")
	assert(is_equal_approx(player.riposte_bonus, 0.65), "Perfect dodge must charge riposte")
	player.attack()
	assert(is_equal_approx(player.riposte_bonus, 0.0), "Next attack must consume riposte")

	var enemy_script := load("res://scripts/enemy.gd")
	var enemy: Variant = enemy_script.new()
	enemy.setup(player, game, 0, false, 0)
	enemy.position = Vector3(2.0, 0.2, 0.0)
	game.add_child(enemy)
	game.enemies.append(enemy)
	var previous_kills: int = game.total_kills
	enemy.take_hit(10000, Vector3.ZERO)
	assert(game.total_kills == previous_kills + 1, "Enemy death must update run kill count")
	assert(not game.enemies.has(enemy), "Dead enemy must leave active enemy list")

	game._show_upgrade_choice()
	assert(is_instance_valid(game.upgrade_panel), "Wave transition must show upgrade choices")
	game._choose_upgrade({"kind": "edge"})
	assert(game.wave == 2, "Choosing a blessing must advance to the next wave")

	game._toggle_pause()
	assert(paused, "Pause action must pause the scene tree")
	game._resume_game()
	assert(not paused, "Resume action must unpause the scene tree")

	print("GAMEPLAY_SMOKE_TESTS: PASS")
	quit(0)
