extends Node3D

const PLAYER_SCRIPT = preload("res://scripts/player.gd")
const ENEMY_SCRIPT = preload("res://scripts/enemy.gd")

var player: ForgePlayer
var enemies: Array[ForgeEnemy] = []
var wave := 0
var kills := 0
var total_kills := 0
var game_state := "menu"
var spawn_timer := 0.0
var wave_remaining := 0
var hud: CanvasLayer
var health_bar: ProgressBar
var status_label: Label
var wave_label: Label
var kills_label: Label
var message_label: Label
var camera: Camera3D
var arena_radius := 23.0
var rng := RandomNumberGenerator.new()

func _ready() -> void:
	rng.randomize()
	_build_world()
	_build_camera()
	_build_hud()
	_show_title()

func _build_world() -> void:
	var world_env := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.012, 0.018, 0.035)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.27, 0.31, 0.48)
	env.ambient_light_energy = 0.65
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	world_env.environment = env
	add_child(world_env)

	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -28, 0)
	sun.light_color = Color(0.52, 0.61, 0.86)
	sun.light_energy = 0.7
	sun.shadow_enabled = true
	add_child(sun)

	_make_box("Arena floor", Vector3(0, -0.6, 0), Vector3(52, 1.2, 52), Color(0.075, 0.085, 0.11), true)
	_make_box("Outer wall north", Vector3(0, 2.2, -25.5), Vector3(52, 5.5, 1.5), Color(0.12, 0.13, 0.17), true)
	_make_box("Outer wall south", Vector3(0, 2.2, 25.5), Vector3(52, 5.5, 1.5), Color(0.12, 0.13, 0.17), true)
	_make_box("Outer wall east", Vector3(25.5, 2.2, 0), Vector3(1.5, 5.5, 52), Color(0.12, 0.13, 0.17), true)
	_make_box("Outer wall west", Vector3(-25.5, 2.2, 0), Vector3(1.5, 5.5, 52), Color(0.12, 0.13, 0.17), true)

	for i in range(12):
		var angle := TAU * float(i) / 12.0
		var x := cos(angle) * 19.0
		var z := sin(angle) * 19.0
		_make_box("Ruined pillar", Vector3(x, 2.2, z), Vector3(1.5, 5.2, 1.5), Color(0.16, 0.17, 0.21), true)
		_make_glow(Vector3(x, 4.95, z), Color(0.08, 0.55, 1.0), 0.8)

	for i in range(8):
		var angle := TAU * float(i) / 8.0 + 0.2
		var x := cos(angle) * 10.5
		var z := sin(angle) * 10.5
		_make_box("Broken stone", Vector3(x, 0.35, z), Vector3(2.1, 0.7, 1.2), Color(0.19, 0.19, 0.22), true)

	_make_box("Forge dais", Vector3(0, 0.15, -7.0), Vector3(6.0, 0.3, 4.0), Color(0.18, 0.15, 0.17), false)
	_make_glow(Vector3(0, 0.45, -7.0), Color(0.12, 0.48, 1.0), 2.2)
	for i in range(4):
		var angle := TAU * float(i) / 4.0
		var flame := OmniLight3D.new()
		flame.position = Vector3(cos(angle) * 3.1, 1.4, -7.0 + sin(angle) * 2.1)
		flame.light_color = Color(0.12, 0.42, 1.0)
		flame.light_energy = 1.8
		flame.omni_range = 8.0
		add_child(flame)

func _make_box(label: String, pos: Vector3, size: Vector3, color: Color, solid: bool) -> void:
	var body := StaticBody3D.new() if solid else Node3D.new()
	body.name = label
	body.position = pos
	add_child(body)
	var mesh := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = size
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.92
	mat.metallic = 0.18
	box.material = mat
	mesh.mesh = box
	body.add_child(mesh)
	if solid:
		var collision := CollisionShape3D.new()
		var shape := BoxShape3D.new()
		shape.size = size
		collision.shape = shape
		body.add_child(collision)

func _make_glow(pos: Vector3, color: Color, power: float) -> void:
	var light := OmniLight3D.new()
	light.position = pos
	light.light_color = color
	light.light_energy = power
	light.omni_range = 7.0
	light.shadow_enabled = false
	add_child(light)

func _build_camera() -> void:
	camera = Camera3D.new()
	camera.position = Vector3(0, 8.5, 12.5)
	camera.current = true
	camera.fov = 68.0
	camera.look_at(Vector3.ZERO, Vector3.UP)
	add_child(camera)

func _build_hud() -> void:
	hud = CanvasLayer.new()
	add_child(hud)
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hud.add_child(root)

	var top := HBoxContainer.new()
	top.position = Vector2(28, 22)
	top.size = Vector2(1220, 62)
	root.add_child(top)
	var title := Label.new()
	title.text = "SHADOWS  /  THE FORGE"
	title.add_theme_font_size_override("font_size", 22)
	title.add_theme_color_override("font_color", Color(0.62, 0.82, 1.0))
	top.add_child(title)
	var spacer := Control.new()
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(spacer)
	wave_label = Label.new()
	wave_label.add_theme_font_size_override("font_size", 20)
	top.add_child(wave_label)
	kills_label = Label.new()
	kills_label.add_theme_font_size_override("font_size", 18)
	top.add_child(kills_label)

	var bottom := VBoxContainer.new()
	bottom.position = Vector2(28, 620)
	bottom.size = Vector2(360, 78)
	root.add_child(bottom)
	status_label = Label.new()
	status_label.text = "VITALITY"
	status_label.add_theme_color_override("font_color", Color(0.8, 0.86, 0.95))
	bottom.add_child(status_label)
	health_bar = ProgressBar.new()
	health_bar.custom_minimum_size = Vector2(320, 20)
	health_bar.max_value = 100
	health_bar.value = 100
	health_bar.show_percentage = false
	bottom.add_child(health_bar)

	message_label = Label.new()
	message_label.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	message_label.position = Vector2(-300, -130)
	message_label.size = Vector2(600, 260)
	message_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	message_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	message_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	message_label.add_theme_font_size_override("font_size", 30)
	message_label.add_theme_color_override("font_color", Color(0.84, 0.9, 1.0))
	root.add_child(message_label)

	_add_touch_button(root, "↑", "move_forward", Vector2(115, 500), Vector2(68, 68))
	_add_touch_button(root, "↓", "move_back", Vector2(115, 638), Vector2(68, 58))
	_add_touch_button(root, "←", "move_left", Vector2(42, 570), Vector2(68, 58))
	_add_touch_button(root, "→", "move_right", Vector2(188, 570), Vector2(68, 58))
	_add_touch_button(root, "STRIKE", "attack", Vector2(1080, 570), Vector2(150, 82))
	_add_touch_button(root, "DASH", "dash", Vector2(1000, 475), Vector2(112, 64))

func _add_touch_button(parent: Control, caption: String, action: String, pos: Vector2, dimensions: Vector2) -> void:
	var button := Button.new()
	button.text = caption
	button.position = pos
	button.size = dimensions
	button.modulate = Color(0.75, 0.85, 1.0, 0.78)
	button.add_theme_font_size_override("font_size", 19)
	button.button_down.connect(func(): Input.action_press(action))
	button.button_up.connect(func(): Input.action_release(action))
	parent.add_child(button)

func _show_title() -> void:
	message_label.text = "SHADOWS OF THE FORGE\n\nA realm consumed by the Hollow.\nOne last flame remains.\n\nTap to enter  •  WASD to move  •  SPACE to strike"
	var start := Button.new()
	start.text = "ENTER THE FORGE"
	start.position = Vector2(510, 505)
	start.size = Vector2(260, 64)
	start.add_theme_font_size_override("font_size", 22)
	start.pressed.connect(_start_game)
	hud.add_child(start)

func _start_game() -> void:
	if game_state == "playing":
		return
	game_state = "playing"
	message_label.text = ""
	for child in hud.get_children():
		if child is Button and child.text == "ENTER THE FORGE":
			child.queue_free()
	player = PLAYER_SCRIPT.new()
	player.game = self
	player.position = Vector3(0, 0.2, 5.0)
	player.health_changed.connect(_on_health_changed)
	player.died.connect(_on_player_died)
	add_child(player)
	wave = 0
	kills = 0
	total_kills = 0
	_start_wave()

func _start_wave() -> void:
	wave += 1
	wave_remaining = 4 + wave * 2
	spawn_timer = 0.35
	message_label.text = "WAVE %d\nTHE HOLLOW AWAKENS" % wave
	get_tree().create_timer(1.7).timeout.connect(func():
		if game_state == "playing":
			message_label.text = ""
	)

func _process(delta: float) -> void:
	if is_instance_valid(player):
		var desired := player.global_position + Vector3(0, 8.2, 12.0)
		camera.global_position = camera.global_position.lerp(desired, minf(1.0, delta * 4.5))
		camera.look_at(player.global_position + Vector3(0, 1.0, 0), Vector3.UP)
	if game_state == "playing":
		if wave_remaining > 0:
			spawn_timer -= delta
			if spawn_timer <= 0.0:
				_spawn_enemy()
				wave_remaining -= 1
				spawn_timer = maxf(0.45, 1.25 - wave * 0.035)
		if wave_remaining == 0 and enemies.is_empty():
			if wave >= 5:
				_win_game()
			else:
				_start_wave()
		wave_label.text = "WAVE  %02d" % wave
		kills_label.text = "SOULS  %03d" % total_kills

func _spawn_enemy() -> void:
	if not is_instance_valid(player):
		return
	var enemy: ForgeEnemy = ENEMY_SCRIPT.new()
	var angle := rng.randf_range(0.0, TAU)
	var radius := rng.randf_range(14.0, 20.0)
	enemy.position = Vector3(cos(angle) * radius, 0.2, sin(angle) * radius)
	enemy.setup(player, self, maxi(0, wave - 1))
	add_child(enemy)
	enemies.append(enemy)

func player_attack(origin: Vector3, direction: Vector3, reach: float, damage: int) -> void:
	var active_enemies: Array[ForgeEnemy] = enemies.duplicate()
	for enemy: ForgeEnemy in active_enemies:
		if not is_instance_valid(enemy):
			enemies.erase(enemy)
			continue
		var offset: Vector3 = enemy.global_position - origin
		var distance: float = offset.length()
		if distance <= reach and (distance < 0.1 or direction.dot(offset.normalized()) > -0.05):
			var knock: Vector3 = offset.normalized()
			enemy.take_hit(damage, knock)

func enemy_killed(enemy: ForgeEnemy) -> void:
	enemies.erase(enemy)
	total_kills += 1
	if is_instance_valid(player) and rng.randf() < 0.22:
		player.heal(12)

func _on_health_changed(current: int, maximum: int) -> void:
	health_bar.max_value = maximum
	health_bar.value = current
	status_label.text = "VITALITY  %d / %d" % [current, maximum]

func _on_player_died() -> void:
	game_state = "over"
	message_label.text = "THE FORGE FALLS\n\nSouls claimed: %d\nReach wave 5 to reclaim the flame." % total_kills
	var retry := Button.new()
	retry.text = "RISE AGAIN"
	retry.position = Vector2(540, 500)
	retry.size = Vector2(200, 64)
	retry.pressed.connect(_restart_game)
	hud.add_child(retry)

func _win_game() -> void:
	game_state = "won"
	message_label.text = "THE FLAME ENDURES\n\nThe Hollow is broken.\nSouls claimed: %d" % total_kills
	var retry := Button.new()
	retry.text = "PLAY AGAIN"
	retry.position = Vector2(540, 500)
	retry.size = Vector2(200, 64)
	retry.pressed.connect(_restart_game)
	hud.add_child(retry)

func _restart_game() -> void:
	get_tree().reload_current_scene()
