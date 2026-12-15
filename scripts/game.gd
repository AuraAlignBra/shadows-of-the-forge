extends Node3D

const PLAYER_SCRIPT = preload("res://scripts/player.gd")
const ENEMY_SCRIPT = preload("res://scripts/enemy.gd")
const SURFACES = preload("res://scripts/surface_factory.gd")
const JOYSTICK_SCRIPT = preload("res://scripts/virtual_joystick.gd")
const PROJECTILE_SCRIPT = preload("res://scripts/forge_soul_bolt.gd")
const CAMPAIGN_WORLD_SCRIPT = preload("res://scripts/campaign_world.gd")

var player: Variant
var enemies: Array[ForgeEnemy] = []
var wave := 0
var kills := 0
var total_kills := 0
var game_state := "menu"
var spawn_timer := 0.0
var wave_remaining := 0
var pending_enemy_spawns := 0
var boss_spawned := false
var boss_defeated := false
var result_panel: PanelContainer
var wave_transition := false
var hud: CanvasLayer
var health_bar: ProgressBar
var status_label: Label
var ability_label: Label
var dash_touch_button: Button
var nova_touch_button: Button
var wave_label: Label
var kills_label: Label
var threat_label: Label
var shard_label: Label
var boss_bar: ProgressBar
var boss_status_label: Label
var combo_label: Label
var combo_count := 0
var combo_timer := 0.0
var camera_shake := 0.0
var camera_fov_kick := 0.0
var upgrade_panel: PanelContainer
var pause_panel: PanelContainer
var best_wave := 0
var best_souls := 0
var forge_shards := 0
var blade_mastery_rank := 0
var vitality_mastery_rank := 0
var dash_mastery_rank := 0
var save_path := "user://forge_save.cfg"
var message_label: Label
var camera: Camera3D
var arena_radius := 23.0
var rng := RandomNumberGenerator.new()
var hitstop_serial := 0
var run_generation := 0
var wave_intro_serial := 0
var sfx_streams: Dictionary = {}
var sfx_players: Array[AudioStreamPlayer] = []
var sfx_cursor := 0
var sound_enabled := true
var screen_shake_enabled := true
var reduced_effects_enabled := false
var soul_leech := 0
var forge_hazard_cooldown := 9.0
var forge_hazard_timer := 0.0
var forge_hazard_position := Vector3.ZERO
var forge_hazard_marker: Node3D
var forge_hazard_active := false
var campaign_world: Node3D
var story_chapter := 0
var game_mode := "story"
var unlocked_chapter := 0
var hud_compact_layout := false
var hud_brand_label: Label
var hud_top_row: HBoxContainer
var hud_pause_button: Button

func _ready() -> void:
	rng.randomize()
	if OS.has_feature("android"):
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN)
	_load_save()
	_build_world()
	_build_camera()
	_build_hud()
	_build_audio()
	_show_title()

func _build_audio() -> void:
	# Original synthesized combat audio: no external samples, licenses or downloads.
	for kind in ["slash", "impact", "dash", "dodge", "boss", "nova"]:
		sfx_streams[kind] = _make_sfx(kind)
	for i in range(6):
		var voice := AudioStreamPlayer.new()
		voice.name = "CombatAudio_%d" % i
		voice.volume_db = -7.0
		voice.process_mode = Node.PROCESS_MODE_ALWAYS
		add_child(voice)
		sfx_players.append(voice)

func _make_sfx(kind: String) -> AudioStreamWAV:
	const SAMPLE_RATE := 22050
	var duration := 0.18
	match kind:
		"slash": duration = 0.24
		"impact": duration = 0.19
		"dash": duration = 0.28
		"dodge": duration = 0.42
		"boss": duration = 0.62
		"nova": duration = 0.48
	var frame_count := int(SAMPLE_RATE * duration)
	var pcm := PackedByteArray()
	pcm.resize(frame_count * 2)
	for i in range(frame_count):
		var t := float(i) / float(SAMPLE_RATE)
		var phase := float(i) / float(frame_count)
		var sample := 0.0
		var envelope := 1.0
		match kind:
			"slash":
				var frequency := lerpf(720.0, 145.0, phase)
				sample = sin(TAU * frequency * t) * 0.36 + rng.randf_range(-1.0, 1.0) * 0.24
				envelope = pow(1.0 - phase, 1.65)
			"impact":
				var frequency := lerpf(118.0, 48.0, phase)
				sample = sin(TAU * frequency * t) * 0.78 + rng.randf_range(-1.0, 1.0) * 0.16
				envelope = exp(-phase * 7.5)
			"dash":
				var frequency := lerpf(920.0, 260.0, phase)
				sample = sin(TAU * frequency * t) * 0.22 + rng.randf_range(-1.0, 1.0) * 0.32
				envelope = sin(PI * phase) * 0.9
			"dodge":
				sample = sin(TAU * 660.0 * t) * 0.36 + sin(TAU * 990.0 * t) * 0.24
				envelope = pow(1.0 - phase, 1.25)
			"boss":
				var frequency := lerpf(92.0, 42.0, phase)
				sample = sin(TAU * frequency * t) * 0.58 + sin(TAU * frequency * 1.51 * t) * 0.18
				envelope = sin(PI * phase) * 0.95
			"nova":
				var frequency := lerpf(180.0, 620.0, phase)
				sample = sin(TAU * frequency * t) * 0.38 + sin(TAU * frequency * 2.01 * t) * 0.14
				envelope = pow(1.0 - phase, 0.72)
		var value := clampf(sample * envelope, -0.92, 0.92)
		pcm.encode_s16(i * 2, int(round(value * 32767.0)))
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = SAMPLE_RATE
	stream.stereo = false
	stream.data = pcm
	return stream

func _play_sfx(kind: String, pitch: float = 1.0) -> void:
	if not sound_enabled or sfx_players.is_empty() or not sfx_streams.has(kind):
		return
	var voice := sfx_players[sfx_cursor]
	sfx_cursor = (sfx_cursor + 1) % sfx_players.size()
	voice.stop()
	voice.stream = sfx_streams[kind]
	voice.pitch_scale = pitch
	voice.play()

func _transition_to_hollow_crown() -> void:
	# A short blackout conceals the environment swap and makes the chapter
	# change feel intentional instead of popping the level geometry in place.
	var fade := ColorRect.new()
	fade.name = "RealmTransitionFade"
	fade.color = Color(0.012, 0.006, 0.022, 0.0)
	fade.mouse_filter = Control.MOUSE_FILTER_STOP
	fade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	fade.z_index = 100
	hud.add_child(fade)
	var transition := create_tween()
	transition.tween_property(fade, "color:a", 1.0, 0.24).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
	transition.tween_callback(func():
		_build_world(2)
		if is_instance_valid(player):
			player.global_position = Vector3(0.0, 0.2, 5.0)
			player.velocity = Vector3.ZERO
			player.facing = Vector3.FORWARD
	)
	transition.tween_property(fade, "color:a", 0.0, 0.62).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	transition.tween_callback(fade.queue_free)

func _build_world(chapter_index: int = -1) -> void:
	if chapter_index >= 0:
		story_chapter = clampi(chapter_index, 0, 2)
	if is_instance_valid(campaign_world):
		remove_child(campaign_world)
		campaign_world.free()
	campaign_world = null
	campaign_world = CAMPAIGN_WORLD_SCRIPT.new()
	campaign_world.name = "CampaignLocation_%d" % story_chapter
	add_child(campaign_world)
	campaign_world.build(story_chapter)


func _build_forge_heart() -> void:
	# A floating, faceted core and rotating ward rings make the arena's altar
	# a readable landmark rather than another plain rectangular prop.
	var heart := Node3D.new()
	heart.name = "ForgeHeart"
	heart.position = Vector3(0.0, 2.65, -7.0)
	add_child(heart)
	var core := MeshInstance3D.new()
	core.name = "ForgeHeartCore"
	var crystal := CylinderMesh.new()
	crystal.top_radius = 0.0
	crystal.bottom_radius = 0.58
	crystal.height = 2.1
	crystal.radial_segments = 6
	crystal.rings = 3
	var crystal_mat := StandardMaterial3D.new()
	crystal_mat.albedo_color = Color(0.035, 0.17, 0.28)
	crystal_mat.metallic = 0.76
	crystal_mat.roughness = 0.18
	crystal_mat.emission_enabled = true
	crystal_mat.emission = Color(0.025, 0.42, 0.92)
	crystal_mat.emission_energy_multiplier = 2.1
	core.mesh = crystal
	core.material_override = crystal_mat
	core.rotation.z = PI
	heart.add_child(core)
	var inner_core := MeshInstance3D.new()
	var inner_mesh := SphereMesh.new()
	inner_mesh.radius = 0.24
	inner_mesh.height = 0.48
	var inner_mat := StandardMaterial3D.new()
	inner_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	inner_mat.albedo_color = Color(0.12, 0.62, 1.0)
	inner_mat.emission_enabled = true
	inner_mat.emission = Color(0.035, 0.42, 1.0)
	inner_mat.emission_energy_multiplier = 4.0
	inner_mesh.material = inner_mat
	inner_core.mesh = inner_mesh
	heart.add_child(inner_core)
	for ring_index in range(3):
		var ring := MeshInstance3D.new()
		ring.name = "ForgeHeartWardRing"
		var ring_mesh := TorusMesh.new()
		ring_mesh.inner_radius = 0.86 + float(ring_index) * 0.22
		ring_mesh.outer_radius = ring_mesh.inner_radius + 0.055
		ring_mesh.rings = 10
		ring_mesh.ring_segments = 64
		var ring_mat := StandardMaterial3D.new()
		ring_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		ring_mat.albedo_color = Color(0.12, 0.52, 1.0) if ring_index != 1 else Color(0.54, 0.16, 0.92)
		ring_mat.emission_enabled = true
		ring_mat.emission = ring_mat.albedo_color
		ring_mat.emission_energy_multiplier = 2.2
		ring_mesh.material = ring_mat
		ring.mesh = ring_mesh
		ring.position.y = -0.25 + float(ring_index) * 0.24
		ring.rotation.x = PI * 0.5 if ring_index == 1 else 0.0
		heart.add_child(ring)
		var orbit := ring.create_tween().set_loops()
		orbit.tween_property(ring, "rotation:y", TAU, 12.0 + float(ring_index) * 5.0).from(ring.rotation.y).set_trans(Tween.TRANS_LINEAR)
	for shard_index in range(8):
		var angle := TAU * float(shard_index) / 8.0
		var shard := MeshInstance3D.new()
		shard.name = "ForgeHeartShard"
		var shard_mesh := CylinderMesh.new()
		shard_mesh.top_radius = 0.0
		shard_mesh.bottom_radius = 0.13
		shard_mesh.height = 0.78 + float(shard_index % 3) * 0.16
		shard_mesh.radial_segments = 5
		shard_mesh.material = crystal_mat
		shard.mesh = shard_mesh
		shard.position = Vector3(cos(angle) * 1.42, sin(angle * 2.0) * 0.18, sin(angle) * 1.42)
		shard.rotation = Vector3(0.0, -angle, 0.62)
		heart.add_child(shard)
	var light := OmniLight3D.new()
	light.position.y = 0.1
	light.light_color = Color(0.035, 0.28, 1.0)
	light.light_energy = 2.4 if not OS.has_feature("android") else 1.45
	light.omni_range = 10.0
	light.shadow_enabled = false
	heart.add_child(light)
	var pulse := inner_core.create_tween().set_loops()
	pulse.tween_property(inner_core, "scale", Vector3.ONE * 1.22, 1.25).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	pulse.tween_property(inner_core, "scale", Vector3.ONE * 0.88, 1.25).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)

func _build_hanging_relics() -> void:
	# Torn standards hang between the surviving columns and move in the wind.
	for i in range(8):
		var angle := TAU * float(i) / 8.0 + PI / 8.0
		var anchor := Vector3(cos(angle) * 19.2, 4.25, sin(angle) * 19.2)
		var banner := Node3D.new()
		banner.position = anchor
		banner.rotation.y = -angle
		add_child(banner)
		var pole := MeshInstance3D.new()
		var pole_mesh := CylinderMesh.new()
		pole_mesh.top_radius = 0.055
		pole_mesh.bottom_radius = 0.075
		pole_mesh.height = 1.55
		pole_mesh.material = SURFACES.make_material(Color(0.35, 0.22, 0.11), 0.58, 0.72, 820, 0.8)
		pole.mesh = pole_mesh
		pole.position.y = 0.72
		banner.add_child(pole)
		var cloth := MeshInstance3D.new()
		var cloth_mesh := PlaneMesh.new()
		cloth_mesh.size = Vector2(1.15, 2.15)
		cloth_mesh.subdivide_width = 8
		cloth_mesh.subdivide_depth = 12
		var cloth_mat := SURFACES.make_material(Color(0.12, 0.035, 0.075) if i % 2 == 0 else Color(0.055, 0.095, 0.17), 0.94, 0.0, 830 + i, 1.0)
		cloth_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
		cloth_mesh.material = cloth_mat
		cloth.mesh = cloth_mesh
		cloth.position = Vector3(0.0, -1.05, -0.035)
		cloth.rotation.x = PI * 0.5
		banner.add_child(cloth)
		var sigil := MeshInstance3D.new()
		var sigil_mesh := BoxMesh.new()
		sigil_mesh.size = Vector3(0.28, 0.58, 0.035)
		var sigil_mat := StandardMaterial3D.new()
		sigil_mat.albedo_color = Color(0.18, 0.52, 0.92)
		sigil_mat.emission_enabled = true
		sigil_mat.emission = Color(0.025, 0.22, 0.72)
		sigil_mat.emission_energy_multiplier = 0.8
		sigil_mesh.material = sigil_mat
		sigil.mesh = sigil_mesh
		sigil.position = Vector3(0.0, -1.05, -0.09)
		banner.add_child(sigil)
	# Decorative chain runs from the lintels to the broken central supports.
	for chain_index in range(4):
		var angle := TAU * float(chain_index) / 4.0 + PI * 0.25
		var chain_root := Node3D.new()
		chain_root.position = Vector3(cos(angle) * 14.5, 4.0, sin(angle) * 14.5)
		chain_root.rotation.y = -angle
		add_child(chain_root)
		for link_index in range(15):
			var link := MeshInstance3D.new()
			var link_mesh := TorusMesh.new()
			link_mesh.inner_radius = 0.07
			link_mesh.outer_radius = 0.105
			link_mesh.rings = 6
			link_mesh.ring_segments = 10
			link_mesh.material = SURFACES.make_material(Color(0.19, 0.21, 0.25), 0.38, 0.88, 850 + link_index % 2, 0.8)
			link.mesh = link_mesh
			link.position = Vector3(0.0, -float(link_index) * 0.24, -float(link_index) * 0.23)
			link.rotation.x = PI * 0.5
			link.rotation.z = PI * 0.5 if link_index % 2 == 0 else 0.0
			chain_root.add_child(link)

func _build_arena_details() -> void:
	# Broken paving rings and radial seams make the arena floor read as carved stone.
	for i in range(32):
		var angle := TAU * float(i) / 32.0
		var radius := 7.0 + float(i % 4) * 2.7
		var slab := MeshInstance3D.new()
		var slab_mesh := BoxMesh.new()
		slab_mesh.size = Vector3(2.1 + float(i % 3) * 0.35, 0.12, 0.52)
		slab_mesh.material = SURFACES.make_material(Color(0.105 + float(i % 3) * 0.012, 0.12, 0.17), 0.96, 0.04, 600 + i, 1.3)
		slab.mesh = slab_mesh
		slab.position = Vector3(cos(angle) * radius, 0.045, sin(angle) * radius)
		slab.rotation.y = -angle
		add_child(slab)
	# Hairline fractures radiate through the old basalt, with restrained ember light.
	for crack_index in range(12):
		var crack_angle := TAU * float(crack_index) / 12.0 + rng.randf_range(-0.12, 0.12)
		var crack_radius := rng.randf_range(3.8, 6.2)
		var crack_length := rng.randf_range(2.0, 4.4)
		var crack := MeshInstance3D.new()
		crack.name = "BasaltFracture"
		var crack_mesh := BoxMesh.new()
		crack_mesh.size = Vector3(rng.randf_range(0.035, 0.075), 0.018, crack_length)
		crack_mesh.material = SURFACES.make_material(Color(0.018, 0.026, 0.038), 0.96, 0.02, 760 + crack_index, 1.0)
		crack.mesh = crack_mesh
		crack.position = Vector3(cos(crack_angle) * crack_radius, 0.075, sin(crack_angle) * crack_radius)
		crack.rotation.y = crack_angle + rng.randf_range(-0.24, 0.24)
		add_child(crack)
		if crack_index % 3 == 0:
			var ember_seam := MeshInstance3D.new()
			var ember_mesh := BoxMesh.new()
			ember_mesh.size = Vector3(0.018, 0.012, crack_length * 0.46)
			var ember_mat := StandardMaterial3D.new()
			ember_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			ember_mat.albedo_color = Color(0.12, 0.28, 0.42)
			ember_mat.emission_enabled = true
			ember_mat.emission = Color(0.025, 0.12, 0.26)
			ember_mat.emission_energy_multiplier = 0.65
			ember_mesh.material = ember_mat
			ember_seam.mesh = ember_mesh
			ember_seam.position = crack.position + Vector3.UP * 0.012
			ember_seam.rotation = crack.rotation
			add_child(ember_seam)
	# Scattered fractured masonry gives the outer ring scale and depth.
	for i in range(34):
		var angle := rng.randf_range(0.0, TAU)
		var radius := rng.randf_range(12.0, 19.0)
		var rubble := MeshInstance3D.new()
		var rubble_mesh := BoxMesh.new()
		rubble_mesh.size = Vector3(rng.randf_range(0.35, 1.25), rng.randf_range(0.2, 0.75), rng.randf_range(0.35, 1.0))
		rubble_mesh.material = SURFACES.make_material(Color(0.12, 0.14, 0.19), 0.98, 0.02, 700 + i, 1.1)
		rubble.mesh = rubble_mesh
		rubble.position = Vector3(cos(angle) * radius, rubble_mesh.size.y * 0.5, sin(angle) * radius)
		rubble.rotation = Vector3(rng.randf_range(-0.3, 0.3), rng.randf_range(0.0, TAU), rng.randf_range(-0.3, 0.3))
		add_child(rubble)
	# Four broken obelisks frame the central forge and add a vertical silhouette.
	for i in range(4):
		var angle := TAU * float(i) / 4.0 + PI * 0.25
		var obelisk := Node3D.new()
		obelisk.position = Vector3(cos(angle) * 13.8, 0.0, sin(angle) * 13.8)
		obelisk.rotation.y = -angle
		add_child(obelisk)
		_add_cylinder(obelisk, 0.0, 0.72, 0.92, 0.65, Color(0.13, 0.15, 0.21), 8)
		var shaft := MeshInstance3D.new()
		var shaft_mesh := BoxMesh.new()
		shaft_mesh.size = Vector3(0.72, 3.8, 0.72)
		shaft_mesh.material = SURFACES.make_material(Color(0.17, 0.19, 0.25), 0.84, 0.16, 741, 1.4)
		shaft.mesh = shaft_mesh
		shaft.position.y = 2.45
		shaft.rotation.z = rng.randf_range(-0.1, 0.1)
		obelisk.add_child(shaft)
		var rune := MeshInstance3D.new()
		var rune_mesh := BoxMesh.new()
		rune_mesh.size = Vector3(0.12, 1.5, 0.08)
		var rune_mat := StandardMaterial3D.new()
		rune_mat.albedo_color = Color(0.04, 0.45, 0.9)
		rune_mat.emission_enabled = true
		rune_mat.emission = Color(0.02, 0.3, 1.0)
		rune_mat.emission_energy_multiplier = 1.5
		rune_mesh.material = rune_mat
		rune.mesh = rune_mesh
		rune.position = Vector3(0.0, 2.5, -0.39)
		obelisk.add_child(rune)
		_make_glow(obelisk.position + Vector3.UP * 2.4, Color(0.06, 0.32, 1.0), 0.7)
	# A ring of low braziers casts warm counter-light against the cold forge.
	for i in range(6):
		var angle := TAU * float(i) / 6.0
		var brazier := Node3D.new()
		brazier.position = Vector3(cos(angle) * 17.0, 0.0, sin(angle) * 17.0)
		add_child(brazier)
		_add_cylinder(brazier, 0.0, 0.32, 0.48, 0.72, Color(0.16, 0.12, 0.11), 8)
		_add_cylinder(brazier, 0.65, 0.5, 0.32, 0.18, Color(0.28, 0.19, 0.11), 8)
		var fire := OmniLight3D.new()
		fire.position.y = 1.1
		fire.light_color = Color(1.0, 0.31, 0.09)
		fire.light_energy = 1.4
		fire.omni_range = 6.5
		fire.shadow_enabled = false
		brazier.add_child(fire)

func _add_cylinder(parent: Node3D, y: float, top_radius: float, bottom_radius: float, height: float, color: Color, sides: int = 16) -> MeshInstance3D:
	var part := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = top_radius
	mesh.bottom_radius = bottom_radius
	mesh.height = height
	mesh.radial_segments = sides
	mesh.rings = 2
	mesh.material = SURFACES.make_material(color, 0.88, 0.1, int(absf(y * 100.0)) + sides, 1.15)
	part.mesh = mesh
	part.position.y = y + height * 0.5
	parent.add_child(part)
	return part

func _build_guardian_statue(origin: Vector3, lean: float) -> void:
	var statue := Node3D.new()
	statue.position = origin
	statue.rotation.y = lean
	add_child(statue)
	_add_cylinder(statue, 0.0, 1.25, 1.5, 0.8, Color(0.12, 0.14, 0.2), 12)
	var torso := MeshInstance3D.new()
	var torso_mesh := CapsuleMesh.new()
	torso_mesh.radius = 0.72
	torso_mesh.height = 3.0
	torso_mesh.radial_segments = 12
	torso_mesh.material = SURFACES.make_material(Color(0.19, 0.2, 0.25), 0.82, 0.2, 440, 1.3)
	torso.mesh = torso_mesh
	torso.position.y = 2.55
	statue.add_child(torso)
	var head := MeshInstance3D.new()
	var head_mesh := SphereMesh.new()
	head_mesh.radius = 0.58
	head_mesh.height = 0.9
	head_mesh.material = SURFACES.make_material(Color(0.25, 0.27, 0.32), 0.72, 0.28, 441, 1.0)
	head.mesh = head_mesh
	head.position = Vector3(0, 4.45, -0.08)
	statue.add_child(head)
	for side in [-1.0, 1.0]:
		var shoulder := MeshInstance3D.new()
		var shoulder_mesh := SphereMesh.new()
		shoulder_mesh.radius = 0.56
		shoulder_mesh.height = 0.62
		shoulder_mesh.material = torso_mesh.material
		shoulder.mesh = shoulder_mesh
		shoulder.position = Vector3(side * 0.82, 3.55, 0.0)
		statue.add_child(shoulder)
		var arm := MeshInstance3D.new()
		var arm_mesh := CapsuleMesh.new()
		arm_mesh.radius = 0.24
		arm_mesh.height = 2.25
		arm_mesh.material = torso_mesh.material
		arm.mesh = arm_mesh
		arm.position = Vector3(side * 1.0, 2.25, 0.12)
		arm.rotation.z = side * -0.18
		statue.add_child(arm)
	var eye_line := MeshInstance3D.new()
	var eye_mesh := BoxMesh.new()
	eye_mesh.size = Vector3(0.72, 0.07, 0.12)
	var eye_mat := StandardMaterial3D.new()
	eye_mat.albedo_color = Color(0.08, 0.5, 1.0)
	eye_mat.emission_enabled = true
	eye_mat.emission = Color(0.04, 0.35, 1.0)
	eye_mat.emission_energy_multiplier = 2.0
	eye_mesh.material = eye_mat
	eye_line.mesh = eye_mesh
	eye_line.position = Vector3(0, 4.48, -0.57)
	statue.add_child(eye_line)

func _build_ruined_gate(origin: Vector3) -> void:
	var gate := Node3D.new()
	gate.position = origin
	add_child(gate)
	for side in [-1.0, 1.0]:
		var pillar := StaticBody3D.new()
		pillar.position.x = side * 5.2
		gate.add_child(pillar)
		_add_cylinder(pillar, 0.0, 0.82, 1.05, 7.2, Color(0.16, 0.18, 0.24), 12)
		_add_cylinder(pillar, 6.9, 1.2, 0.9, 0.55, Color(0.23, 0.23, 0.28), 12)
		_make_glow(origin + Vector3(side * 5.2, 5.9, 0.0), Color(0.06, 0.42, 1.0), 1.2)
	var crown := MeshInstance3D.new()
	var crown_mesh := BoxMesh.new()
	crown_mesh.size = Vector3(12.5, 0.7, 1.0)
	crown_mesh.material = SURFACES.make_material(Color(0.12, 0.14, 0.2), 0.82, 0.18, 452, 1.2)
	crown.mesh = crown_mesh
	crown.position = Vector3(0, 7.0, 0)
	gate.add_child(crown)

	# A monumental three-ring forge aperture gives the arena a distant focal landmark.
	var portal_root := Node3D.new()
	portal_root.name = "TheRiftAperture"
	portal_root.position = Vector3(0.0, 3.65, -0.88)
	gate.add_child(portal_root)
	var portal_colors := [
		Color(0.04, 0.58, 1.0),
		Color(0.34, 0.12, 0.92),
		Color(0.08, 0.78, 0.72)
	]
	for ring_index in range(3):
		var ring_node := MeshInstance3D.new()
		ring_node.name = "RiftConcentricRing"
		var ring_mesh := TorusMesh.new()
		var radius := 2.65 + float(ring_index) * 0.68
		ring_mesh.inner_radius = radius - 0.075
		ring_mesh.outer_radius = radius + 0.075
		ring_mesh.rings = 12
		ring_mesh.ring_segments = 96
		var ring_mat := StandardMaterial3D.new()
		ring_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		ring_mat.albedo_color = portal_colors[ring_index]
		ring_mat.emission_enabled = true
		ring_mat.emission = portal_colors[ring_index]
		ring_mat.emission_energy_multiplier = 1.7
		ring_mesh.material = ring_mat
		ring_node.mesh = ring_mesh
		ring_node.rotation.x = PI * 0.5
		portal_root.add_child(ring_node)
		var spin := ring_node.create_tween().set_loops()
		spin.tween_property(ring_node, "rotation:z", TAU, 34.0 + float(ring_index) * 12.0).from(0.0).set_trans(Tween.TRANS_LINEAR)
	# Floating rune shards punctuate the aperture and make its scale readable.
	for shard_index in range(16):
		var angle := TAU * float(shard_index) / 16.0
		var shard := MeshInstance3D.new()
		shard.name = "RiftRuneShard"
		var shard_mesh := BoxMesh.new()
		shard_mesh.size = Vector3(0.13, 0.42 + float(shard_index % 3) * 0.12, 0.11)
		var shard_mat := StandardMaterial3D.new()
		shard_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		shard_mat.albedo_color = Color(0.12, 0.62, 1.0)
		shard_mat.emission_enabled = true
		shard_mat.emission = Color(0.035, 0.38, 1.0)
		shard_mat.emission_energy_multiplier = 2.0
		shard.mesh = shard_mesh
		shard.material_override = shard_mat
		shard.position = Vector3(cos(angle) * 3.62, sin(angle) * 3.62, 0.0)
		shard.rotation.z = angle + PI * 0.5
		portal_root.add_child(shard)
	var aperture_light := OmniLight3D.new()
	aperture_light.position = Vector3(0.0, 0.0, 0.35)
	aperture_light.light_color = Color(0.08, 0.26, 1.0)
	aperture_light.light_energy = 2.1 if not OS.has_feature("android") else 1.25
	aperture_light.omni_range = 10.0
	aperture_light.shadow_enabled = false
	portal_root.add_child(aperture_light)

func _make_box(label: String, pos: Vector3, size: Vector3, color: Color, solid: bool) -> void:
	var body := StaticBody3D.new() if solid else Node3D.new()
	body.name = label
	body.position = pos
	add_child(body)
	var mesh := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = size
	var mat := SURFACES.make_material(color, 0.94, 0.08, abs(label.hash()), 0.8)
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
	light.light_energy = power * (0.72 if OS.has_feature("android") else 1.0)
	light.omni_range = 5.5 if OS.has_feature("android") else 7.0
	light.shadow_enabled = false
	add_child(light)

func _build_camera() -> void:
	camera = Camera3D.new()
	camera.keep_aspect = Camera3D.KEEP_HEIGHT
	camera.fov = 43.0
	camera.position = Vector3(0, 4.2, 5.6)
	camera.current = true
	camera.fov = 56.0
	add_child(camera)
	camera.look_at(Vector3.ZERO, Vector3.UP)

func _style_bar(bar: ProgressBar, background_color: Color, fill_color: Color) -> void:
	var background := StyleBoxFlat.new()
	background.bg_color = background_color
	background.set_corner_radius_all(8)
	background.border_color = Color(0.22, 0.36, 0.52, 0.85)
	background.set_border_width_all(1)
	var fill := StyleBoxFlat.new()
	fill.bg_color = fill_color
	fill.set_corner_radius_all(8)
	bar.add_theme_stylebox_override("background", background)
	bar.add_theme_stylebox_override("fill", fill)

func _build_hud() -> void:
	hud = CanvasLayer.new()
	hud.process_mode = Node.PROCESS_MODE_ALWAYS
	add_child(hud)
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hud.add_child(root)
	var hud_viewport := get_viewport().get_visible_rect().size
	var hud_compact := hud_viewport.x < 620.0 or hud_viewport.y < 620.0
	hud_compact_layout = hud_compact

	var top_backplate := Panel.new()
	top_backplate.name = "HudTopBackplate"
	top_backplate.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top_backplate.anchor_left = 0.0
	top_backplate.anchor_right = 1.0
	top_backplate.offset_left = 14
	top_backplate.offset_top = 12
	top_backplate.offset_right = -14
	top_backplate.offset_bottom = 68
	var top_plate_style := StyleBoxFlat.new()
	top_plate_style.bg_color = Color(0.008, 0.018, 0.038, 0.78)
	top_plate_style.border_color = Color(0.11, 0.34, 0.56, 0.72)
	top_plate_style.set_border_width_all(1)
	top_plate_style.set_corner_radius_all(10)
	top_plate_style.shadow_color = Color(0.0, 0.0, 0.0, 0.32)
	top_plate_style.shadow_size = 8
	top_backplate.add_theme_stylebox_override("panel", top_plate_style)
	root.add_child(top_backplate)
	var top := HBoxContainer.new()
	hud_top_row = top
	top.add_theme_constant_override("separation", 7 if hud_compact else 18)
	top.anchor_left = 0.0
	top.anchor_right = 1.0
	top.offset_left = 28
	top.offset_top = 22
	top.offset_right = -28
	top.offset_bottom = 62
	root.add_child(top)
	var title := Label.new()
	title.name = "HudBrandLabel"
	hud_brand_label = title
	title.text = "FORGE" if hud_compact else "SHADOWS  /  THE FORGE"
	title.add_theme_font_size_override("font_size", 20 if hud_compact else 22)
	title.add_theme_color_override("font_color", Color(0.62, 0.82, 1.0))
	top.add_child(title)
	var spacer := Control.new()
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(spacer)
	wave_label = Label.new()
	wave_label.add_theme_font_size_override("font_size", 13 if hud_compact else 18)
	wave_label.add_theme_color_override("font_color", Color(0.78, 0.86, 1.0))
	top.add_child(wave_label)
	threat_label = Label.new()
	threat_label.name = "HudThreatCount"
	threat_label.add_theme_font_size_override("font_size", 12 if hud_compact else 16)
	threat_label.add_theme_color_override("font_color", Color(1.0, 0.55, 0.32))
	top.add_child(threat_label)
	kills_label = Label.new()
	kills_label.add_theme_font_size_override("font_size", 12 if hud_compact else 17)
	kills_label.add_theme_color_override("font_color", Color(0.58, 0.78, 0.96))
	top.add_child(kills_label)
	shard_label = Label.new()
	shard_label.name = "HudShardWallet"
	shard_label.add_theme_font_size_override("font_size", 12 if hud_compact else 15)
	shard_label.add_theme_color_override("font_color", Color(0.94, 0.72, 0.36))
	top.add_child(shard_label)
	combo_label = Label.new()
	combo_label.add_theme_font_size_override("font_size", 13 if hud_compact else 18)
	combo_label.add_theme_color_override("font_color", Color(1.0, 0.72, 0.22))
	top.add_child(combo_label)
	var pause_button := Button.new()
	pause_button.name = "HudPauseButton"
	hud_pause_button = pause_button
	pause_button.text = "Ⅱ"
	pause_button.custom_minimum_size = Vector2(40, 34) if hud_compact else Vector2(52, 36)
	pause_button.add_theme_font_size_override("font_size", 18 if hud_compact else 20)
	pause_button.tooltip_text = "Pause the run"
	pause_button.pressed.connect(_toggle_pause)
	top.add_child(pause_button)
	boss_bar = ProgressBar.new()
	boss_bar.anchor_left = 0.5
	boss_bar.anchor_right = 0.5
	boss_bar.anchor_top = 0.0
	boss_bar.anchor_bottom = 0.0
	var boss_half_width := minf(230.0, maxf(120.0, hud_viewport.x * 0.5 - 24.0))
	boss_bar.offset_left = -boss_half_width
	boss_bar.offset_right = boss_half_width
	boss_bar.offset_top = 78
	boss_bar.offset_bottom = 96
	boss_bar.max_value = 520
	boss_bar.visible = false
	_style_bar(boss_bar, Color(0.19, 0.025, 0.055), Color(0.9, 0.12, 0.16))
	root.add_child(boss_bar)
	boss_status_label = Label.new()
	boss_status_label.anchor_left = 0.5
	boss_status_label.anchor_right = 0.5
	boss_status_label.offset_left = -boss_half_width - 10.0
	boss_status_label.offset_right = boss_half_width + 10.0
	boss_status_label.offset_top = 51
	boss_status_label.offset_bottom = 75
	boss_status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	boss_status_label.add_theme_font_size_override("font_size", 14)
	boss_status_label.add_theme_color_override("font_color", Color(0.72, 0.48, 1.0))
	boss_status_label.visible = false
	root.add_child(boss_status_label)

	# Vitality sits in a glass-dark plate, clear of the left-hand movement pad.
	var bottom_backplate := Panel.new()
	bottom_backplate.name = "HudVitalityBackplate"
	bottom_backplate.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bottom_backplate.offset_left = 16
	bottom_backplate.offset_top = 62
	bottom_backplate.offset_right = 306
	bottom_backplate.offset_bottom = 160
	var bottom_plate_style := StyleBoxFlat.new()
	bottom_plate_style.bg_color = Color(0.008, 0.018, 0.038, 0.82)
	bottom_plate_style.border_color = Color(0.10, 0.38, 0.60, 0.82)
	bottom_plate_style.set_border_width_all(1)
	bottom_plate_style.set_corner_radius_all(9)
	bottom_backplate.add_theme_stylebox_override("panel", bottom_plate_style)
	root.add_child(bottom_backplate)
	var bottom := VBoxContainer.new()
	bottom.anchor_left = 0.0
	bottom.anchor_top = 0.0
	bottom.anchor_bottom = 0.0
	bottom.offset_left = 28
	bottom.offset_top = 68
	bottom.offset_right = 290
	bottom.offset_bottom = 150
	bottom.add_theme_constant_override("separation", 3)
	root.add_child(bottom)
	status_label = Label.new()
	status_label.text = "VITALITY"
	status_label.add_theme_color_override("font_color", Color(0.8, 0.86, 0.95))
	bottom.add_child(status_label)
	health_bar = ProgressBar.new()
	health_bar.custom_minimum_size = Vector2(250, 16)
	health_bar.max_value = 100
	health_bar.value = 100
	health_bar.show_percentage = false
	_style_bar(health_bar, Color(0.035, 0.045, 0.075), Color(0.08, 0.68, 0.92))
	bottom.add_child(health_bar)
	ability_label = Label.new()
	ability_label.add_theme_font_size_override("font_size", 13)
	ability_label.add_theme_color_override("font_color", Color(0.58, 0.78, 0.98))
	ability_label.text = "DASH READY   •   NOVA READY"
	bottom.add_child(ability_label)

	message_label = Label.new()
	message_label.anchor_left = 0.5
	message_label.anchor_top = 0.18
	message_label.anchor_right = 0.5
	message_label.anchor_bottom = 0.18
	var message_half_width := maxf(140.0, hud_viewport.x * 0.5 - 24.0)
	message_label.offset_left = -message_half_width
	message_label.offset_top = 0
	message_label.offset_right = message_half_width
	message_label.offset_bottom = 180
	message_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	message_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	message_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	message_label.add_theme_font_size_override("font_size", 22 if hud_compact else 30)
	message_label.add_theme_color_override("font_color", Color(0.84, 0.9, 1.0))
	root.add_child(message_label)

	var joystick := JOYSTICK_SCRIPT.new()
	joystick.name = "MovementJoystick"
	joystick.anchor_left = 0.0
	joystick.anchor_top = 1.0
	joystick.anchor_right = 0.0
	joystick.anchor_bottom = 1.0
	joystick.offset_left = 28
	joystick.offset_top = -206
	joystick.offset_right = 200
	joystick.offset_bottom = -34
	joystick.add_to_group("gameplay_controls")
	root.add_child(joystick)
	_add_touch_button(root, "STRIKE", "attack", Vector2(1150, 585), Vector2(142, 76))
	_add_touch_button(root, "DASH", "dash", Vector2(1015, 485), Vector2(104, 60))
	_add_touch_button(root, "NOVA", "special", Vector2(1190, 475), Vector2(88, 60))
	dash_touch_button = root.get_node("dash_touch_button") as Button
	nova_touch_button = root.get_node("special_touch_button") as Button
	_set_gameplay_controls_visible(false)

func _set_gameplay_controls_visible(visible: bool) -> void:
	for control in get_tree().get_nodes_in_group("gameplay_controls"):
		if control is CanvasItem:
			control.visible = visible
		if not visible and control.has_method("_release_all"):
			control.call("_release_all")
	if not visible:
		# Hiding a pressed mobile control must not leave a virtual action stuck
		# when the player pauses, dies or returns to the forge.
		for action in ["attack", "dash", "special"]:
			Input.action_release(action)

func _add_touch_button(parent: Control, caption: String, action: String, pos: Vector2, dimensions: Vector2) -> void:
	var button := Button.new()
	button.add_to_group("gameplay_controls")
	button.name = action + "_touch_button"
	button.focus_mode = Control.FOCUS_NONE
	button.text = caption
	button.size = dimensions
	var viewport_size := get_viewport().get_visible_rect().size
	var anchor_y := pos.y / 720.0
	if viewport_size.x < 720.0:
		# Stack the three right-hand actions when their original desktop spacing
		# would collapse on narrow phones or compact landscape screens.
		if action == "dash":
			anchor_y = 0.48
		elif action == "special":
			anchor_y = 0.68
		elif action == "attack":
			anchor_y = 0.88
	button.anchor_top = anchor_y
	button.anchor_bottom = anchor_y
	button.offset_top = -dimensions.y * 0.5
	button.offset_bottom = dimensions.y * 0.5
	if pos.x >= 900.0:
		# Right-edge anchoring keeps the strike, dash and Nova controls inside
		# narrow portrait and compact landscape viewports instead of clipping.
		var right_margin := maxf(14.0, (1280.0 - pos.x - dimensions.x * 0.5) * minf(1.0, viewport_size.x / 1280.0))
		button.anchor_left = 1.0
		button.anchor_right = 1.0
		button.offset_left = -right_margin - dimensions.x
		button.offset_right = -right_margin
	else:
		var anchor_x := pos.x / 1280.0
		button.anchor_left = anchor_x
		button.anchor_right = anchor_x
		button.offset_left = -dimensions.x * 0.5
		button.offset_right = dimensions.x * 0.5
	button.modulate = Color(0.92, 0.97, 1.0, 1.0)
	button.add_theme_font_size_override("font_size", 17)
	button.add_theme_color_override("font_color", Color(0.78, 0.91, 1.0))
	button.add_theme_color_override("font_hover_color", Color(1.0, 1.0, 1.0))
	button.add_theme_color_override("font_pressed_color", Color(0.38, 0.82, 1.0))
	var button_style := StyleBoxFlat.new()
	button_style.bg_color = Color(0.012, 0.035, 0.065, 0.92)
	button_style.border_color = Color(0.16, 0.48, 0.72, 0.94)
	button_style.set_border_width_all(2)
	button_style.set_corner_radius_all(14)
	button_style.shadow_color = Color(0.0, 0.04, 0.12, 0.5)
	button_style.shadow_size = 7
	button_style.content_margin_left = 10
	button_style.content_margin_right = 10
	button.add_theme_stylebox_override("normal", button_style)
	var hover_style := button_style.duplicate() as StyleBoxFlat
	hover_style.bg_color = Color(0.025, 0.09, 0.16, 0.98)
	hover_style.border_color = Color(0.28, 0.72, 1.0, 1.0)
	button.add_theme_stylebox_override("hover", hover_style)
	var pressed_style := button_style.duplicate() as StyleBoxFlat
	pressed_style.bg_color = Color(0.045, 0.19, 0.31, 1.0)
	pressed_style.border_color = Color(0.36, 0.82, 1.0, 1.0)
	button.add_theme_stylebox_override("pressed", pressed_style)
	button.button_down.connect(func(): Input.action_press(action))
	button.button_up.connect(func(): Input.action_release(action))
	parent.add_child(button)

func _toggle_pause() -> void:
	if game_state != "playing":
		return
	if get_tree().paused:
		_resume_game()
		return
	_set_gameplay_controls_visible(false)
	if is_instance_valid(pause_panel):
		pause_panel.queue_free()
	pause_panel = PanelContainer.new()
	pause_panel.process_mode = Node.PROCESS_MODE_ALWAYS
	var viewport_size: Vector2 = get_viewport().get_visible_rect().size
	var compact_layout := viewport_size.x < 620.0
	var panel_width := minf(380.0, maxf(250.0, viewport_size.x - 28.0))
	pause_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	pause_panel.offset_left = -panel_width * 0.5
	pause_panel.offset_top = -196
	pause_panel.offset_right = panel_width * 0.5
	pause_panel.offset_bottom = 196
	var panel_style := StyleBoxFlat.new()
	panel_style.bg_color = Color(0.012, 0.024, 0.048, 0.98)
	panel_style.border_color = Color(0.18, 0.56, 0.92, 0.98)
	panel_style.set_border_width_all(2)
	panel_style.set_corner_radius_all(14)
	panel_style.content_margin_left = 14 if compact_layout else 24
	panel_style.content_margin_right = 14 if compact_layout else 24
	panel_style.content_margin_top = 16
	panel_style.content_margin_bottom = 16
	pause_panel.add_theme_stylebox_override("panel", panel_style)
	hud.add_child(pause_panel)
	var stack := VBoxContainer.new()
	stack.add_theme_constant_override("separation", 8)
	pause_panel.add_child(stack)
	var heading := Label.new()
	heading.text = "FORGE PAUSED"
	heading.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	heading.add_theme_font_size_override("font_size", 24)
	heading.add_theme_color_override("font_color", Color(0.68, 0.86, 1.0))
	stack.add_child(heading)
	var resume := Button.new()
	resume.text = "RETURN TO BATTLE"
	resume.custom_minimum_size = Vector2(panel_width - 36.0, 48 if compact_layout else 48)
	resume.pressed.connect(_resume_game)
	stack.add_child(resume)
	var sound_toggle := Button.new()
	sound_toggle.text = "SOUND: ON" if sound_enabled else "SOUND: OFF"
	sound_toggle.custom_minimum_size = Vector2(panel_width - 36.0, 44)
	sound_toggle.pressed.connect(func():
		sound_enabled = not sound_enabled
		sound_toggle.text = "SOUND: ON" if sound_enabled else "SOUND: OFF"
		if not sound_enabled:
			for voice in sfx_players:
				voice.stop()
		_save_settings()
	)
	stack.add_child(sound_toggle)
	var shake_toggle := Button.new()
	shake_toggle.name = "ScreenShakeToggle"
	shake_toggle.text = "SCREEN SHAKE: ON" if screen_shake_enabled else "SCREEN SHAKE: OFF"
	shake_toggle.custom_minimum_size = Vector2(panel_width - 36.0, 42)
	shake_toggle.pressed.connect(func():
		screen_shake_enabled = not screen_shake_enabled
		if not screen_shake_enabled:
			camera_shake = 0.0
		shake_toggle.text = "SCREEN SHAKE: ON" if screen_shake_enabled else "SCREEN SHAKE: OFF"
		_save_settings()
	)
	stack.add_child(shake_toggle)
	var effects_toggle := Button.new()
	effects_toggle.name = "ReducedEffectsToggle"
	effects_toggle.text = "VISUAL EFFECTS: REDUCED" if reduced_effects_enabled else "VISUAL EFFECTS: FULL"
	effects_toggle.custom_minimum_size = Vector2(panel_width - 36.0, 42)
	effects_toggle.pressed.connect(func():
		reduced_effects_enabled = not reduced_effects_enabled
		effects_toggle.text = "VISUAL EFFECTS: REDUCED" if reduced_effects_enabled else "VISUAL EFFECTS: FULL"
		_save_settings()
	)
	stack.add_child(effects_toggle)
	var restart := Button.new()
	restart.text = "RESTART RUN"
	restart.custom_minimum_size = Vector2(panel_width - 36.0, 44)
	restart.pressed.connect(_restart_from_pause)
	stack.add_child(restart)
	var return_title := Button.new()
	return_title.name = "ReturnToForgeButton"
	return_title.text = "RETURN TO FORGE"
	return_title.custom_minimum_size = Vector2(panel_width - 36.0, 42)
	return_title.pressed.connect(_return_to_forge)
	stack.add_child(return_title)
	get_tree().paused = true


func _resume_game() -> void:
	_set_gameplay_controls_visible(true)
	get_tree().paused = false
	if is_instance_valid(pause_panel):
		pause_panel.queue_free()
	pause_panel = null


func _restart_from_pause() -> void:
	get_tree().paused = false
	_restart_game()


func _return_to_forge() -> void:
	# Persist earned currency before leaving a run; the player may choose to
	# return to the forge without completing the current encounter.
	_save_run()
	get_tree().paused = false
	_restart_game()


func _show_title() -> void:
	message_label.text = "SHADOWS OF THE FORGE\nTHE HOLLOW STOLE THE THREE SEALS.\nRECLAIM THE FLAME.  •  BEST %d  •  SOULS %d" % [best_wave, best_souls]
	message_label.anchor_top = 0.02
	message_label.anchor_bottom = 0.02
	message_label.offset_top = 0
	message_label.offset_bottom = 100
	var viewport_size: Vector2 = get_viewport().get_visible_rect().size
	var compact_layout: bool = viewport_size.x < 620.0
	var menu_width := minf(480.0, maxf(240.0, viewport_size.x - 32.0))
	message_label.add_theme_font_size_override("font_size", 20 if compact_layout else 24)
	var menu_top := maxf(124.0, viewport_size.y * 0.16)
	var menu_height := minf(490.0, maxf(160.0, viewport_size.y - menu_top - 12.0))
	var menu_scroll := ScrollContainer.new()
	menu_scroll.name = "CampaignModeMenu"
	menu_scroll.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	menu_scroll.offset_left = -menu_width * 0.5
	menu_scroll.offset_top = menu_top - viewport_size.y * 0.5
	menu_scroll.offset_right = menu_width * 0.5
	menu_scroll.offset_bottom = menu_top + menu_height - viewport_size.y * 0.5
	menu_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	menu_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
	menu_scroll.follow_focus = true
	hud.add_child(menu_scroll)
	var menu := VBoxContainer.new()
	menu.name = "CampaignModeList"
	menu.custom_minimum_size.x = menu_width
	menu.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	menu.add_theme_constant_override("separation", 5 if compact_layout else 6)
	menu_scroll.add_child(menu)
	var story_heading := Label.new()
	story_heading.text = "STORY CAMPAIGN"
	story_heading.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	story_heading.add_theme_font_size_override("font_size", 18)
	story_heading.add_theme_color_override("font_color", Color(0.92, 0.62, 0.32))
	menu.add_child(story_heading)
	var chapters := [
		{"name": "I  THE ASHEN MARCH", "description": "Burnt forest • Reclaim the First Ember", "index": 0},
		{"name": "II  THE DROWNED BASILICA", "description": "Flooded nave • Silence the drowned bell", "index": 1},
		{"name": "III  THE HOLLOW CROWN", "description": "Void citadel • Break the Hollow King's seal", "index": 2}
	]
	for item in chapters:
		var index := int(item["index"])
		var button := Button.new()
		button.name = "ChapterSelect_%d" % index
		button.text = "%s\n%s" % [item["name"], item["description"]]
		button.custom_minimum_size = Vector2(menu_width, 58 if not compact_layout else 54)
		button.add_theme_font_size_override("font_size", 13 if compact_layout else 15)
		button.disabled = index > unlocked_chapter
		button.pressed.connect(_start_game.bind(index, "story"))
		menu.add_child(button)
	var mode_heading := Label.new()
	mode_heading.text = "OTHER MODES"
	mode_heading.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	mode_heading.add_theme_font_size_override("font_size", 16)
	mode_heading.add_theme_color_override("font_color", Color(0.56, 0.78, 0.98))
	menu.add_child(mode_heading)
	var survival := Button.new()
	survival.name = "Mode_RiftSurvival"
	survival.text = "RIFT SURVIVAL  •  Five escalating waves"
	survival.custom_minimum_size = Vector2(menu_width, 46 if compact_layout else 48)
	survival.add_theme_font_size_override("font_size", 13 if compact_layout else 15)
	survival.pressed.connect(_start_game.bind(0, "survival"))
	menu.add_child(survival)
	var boss_rush := Button.new()
	boss_rush.name = "Mode_BossRush"
	boss_rush.text = "BOSS RUSH  •  Face the Hollow King"
	boss_rush.custom_minimum_size = Vector2(menu_width, 46 if compact_layout else 48)
	boss_rush.add_theme_font_size_override("font_size", 13 if compact_layout else 15)
	boss_rush.pressed.connect(_start_game.bind(2, "boss_rush"))
	menu.add_child(boss_rush)
	var relic_trial := Button.new()
	relic_trial.name = "Mode_RelicTrial"
	relic_trial.text = "RELIC TRIAL  •  Elite gauntlet, no free healing"
	relic_trial.custom_minimum_size = Vector2(menu_width, 46 if compact_layout else 48)
	relic_trial.add_theme_font_size_override("font_size", 13 if compact_layout else 15)
	relic_trial.pressed.connect(_start_game.bind(2, "trial"))
	menu.add_child(relic_trial)
	var eclipse_siege := Button.new()
	eclipse_siege.name = "Mode_EclipseSiege"
	eclipse_siege.text = "ECLIPSE SIEGE  •  Ten-wave campaign gauntlet"
	eclipse_siege.custom_minimum_size = Vector2(menu_width, 46 if compact_layout else 48)
	eclipse_siege.add_theme_font_size_override("font_size", 13 if compact_layout else 15)
	eclipse_siege.pressed.connect(_start_game.bind(0, "eclipse_siege"))
	menu.add_child(eclipse_siege)
	_add_forge_mastery_shop(menu, menu_width, compact_layout)

func _mastery_cost(rank: int) -> int:
	return 30 + rank * 25

func _add_forge_mastery_shop(menu: VBoxContainer, menu_width: float, compact_layout: bool) -> void:
	var heading := Label.new()
	heading.text = "THE FORGE / PERMANENT MASTERY"
	heading.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	heading.add_theme_font_size_override("font_size", 15 if compact_layout else 17)
	heading.add_theme_color_override("font_color", Color(0.92, 0.62, 0.32))
	menu.add_child(heading)
	var wallet := Label.new()
	wallet.name = "ForgeShardWallet"
	wallet.text = "ASHEN SHARDS  •  %d" % forge_shards
	wallet.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	wallet.add_theme_color_override("font_color", Color(0.72, 0.84, 1.0))
	menu.add_child(wallet)
	var upgrades := [
		{"kind": "blade", "name": "TEMPERED EDGE", "rank": blade_mastery_rank, "benefit": "+3 starting sword damage"},
		{"kind": "vitality", "name": "EMBER HEART", "rank": vitality_mastery_rank, "benefit": "+10 starting maximum vitality"},
		{"kind": "dash", "name": "PHANTOM TRAINING", "rank": dash_mastery_rank, "benefit": "Dash recovers 0.06s faster"}
	]
	for upgrade: Dictionary in upgrades:
		var rank := int(upgrade["rank"])
		var button := Button.new()
		button.name = "Mastery_%s" % upgrade["kind"]
		button.custom_minimum_size = Vector2(menu_width, 48 if compact_layout else 52)
		button.add_theme_font_size_override("font_size", 12 if compact_layout else 14)
		button.text = "%s  •  RANK %d/5\n%s  •  %s SHARDS" % [upgrade["name"], rank, upgrade["benefit"], "MAX" if rank >= 5 else str(_mastery_cost(rank))]
		button.disabled = rank >= 5
		button.pressed.connect(_buy_mastery.bind(str(upgrade["kind"]), button, wallet))
		menu.add_child(button)

func _buy_mastery(kind: String, button: Button, wallet: Label) -> void:
	var rank := 0
	match kind:
		"blade": rank = blade_mastery_rank
		"vitality": rank = vitality_mastery_rank
		"dash": rank = dash_mastery_rank
	if rank >= 5:
		return
	var cost := _mastery_cost(rank)
	if forge_shards < cost:
		button.text = "NEED %d MORE ASHEN SHARDS" % (cost - forge_shards)
		return
	forge_shards -= cost
	rank += 1
	match kind:
		"blade": blade_mastery_rank = rank
		"vitality": vitality_mastery_rank = rank
		"dash": dash_mastery_rank = rank
	_save_run()
	wallet.text = "ASHEN SHARDS  •  %d" % forge_shards
	var titles := {"blade": "TEMPERED EDGE", "vitality": "EMBER HEART", "dash": "PHANTOM TRAINING"}
	var benefits := {"blade": "+3 starting sword damage", "vitality": "+10 starting maximum vitality", "dash": "Dash recovers 0.06s faster"}
	button.text = "%s  •  RANK %d/5\n%s  •  %s SHARDS" % [titles[kind], rank, benefits[kind], "MAX" if rank >= 5 else str(_mastery_cost(rank))]
	button.disabled = rank >= 5

func _apply_hud_compact_layout(compact: bool) -> void:
	hud_compact_layout = compact
	if is_instance_valid(hud_top_row):
		hud_top_row.add_theme_constant_override("separation", 7 if compact else 18)
	if is_instance_valid(hud_pause_button):
		hud_pause_button.custom_minimum_size = Vector2(40, 34) if compact else Vector2(52, 36)
		hud_pause_button.add_theme_font_size_override("font_size", 18 if compact else 20)
	if is_instance_valid(hud_brand_label):
		hud_brand_label.text = "FORGE" if compact else "SHADOWS  /  THE FORGE"
		hud_brand_label.visible = true
		hud_brand_label.add_theme_font_size_override("font_size", 20 if compact else 22)
	if is_instance_valid(wave_label):
		wave_label.add_theme_font_size_override("font_size", 13 if compact else 18)
	if is_instance_valid(kills_label):
		kills_label.add_theme_font_size_override("font_size", 12 if compact else 17)
	if is_instance_valid(combo_label):
		combo_label.add_theme_font_size_override("font_size", 13 if compact else 18)
	_set_message_font_size()

func _set_message_font_size() -> void:
	if is_instance_valid(message_label):
		message_label.add_theme_font_size_override("font_size", 22 if hud_compact_layout else 30)

func _start_game(chapter_index: int = 0, mode: String = "story") -> void:
	if game_state == "playing":
		return
	game_mode = mode
	story_chapter = clampi(chapter_index, 0, 2)
	run_generation += 1
	boss_spawned = false
	boss_defeated = false
	wave_transition = false
	wave_remaining = 0
	pending_enemy_spawns = 0
	spawn_timer = 0.0
	combo_count = 0
	combo_timer = 0.0
	soul_leech = 0
	forge_hazard_cooldown = 9.0
	forge_hazard_timer = 0.0
	forge_hazard_active = false
	forge_hazard_position = Vector3.ZERO
	if is_instance_valid(forge_hazard_marker):
		forge_hazard_marker.queue_free()
	forge_hazard_marker = null
	camera_shake = 0.0
	camera_fov_kick = 0.0
	if is_instance_valid(boss_bar):
		boss_bar.visible = false
	if is_instance_valid(boss_status_label):
		boss_status_label.visible = false
	if is_instance_valid(health_bar):
		health_bar.value = 100
	message_label.anchor_top = 0.18
	message_label.anchor_bottom = 0.18
	message_label.offset_top = 0
	message_label.offset_bottom = 180
	_apply_hud_compact_layout(hud_compact_layout)
	_build_world(story_chapter)
	game_state = "playing"
	_set_gameplay_controls_visible(true)
	message_label.text = ""
	for child in hud.get_children():
		if child is Control and child.name == "CampaignModeMenu":
			child.queue_free()
		elif child is Button and child.text == "ENTER THE FORGE":
			child.queue_free()
	if is_instance_valid(result_panel):
		result_panel.queue_free()
	player = PLAYER_SCRIPT.new()
	player.game = self
	player.attack_damage += blade_mastery_rank * 3
	player.max_health += vitality_mastery_rank * 10
	player.health = player.max_health
	player.dash_cooldown_duration = maxf(0.72, player.dash_cooldown_duration - float(dash_mastery_rank) * 0.06)
	player.position = Vector3(0, 0.2, 5.0)
	player.health_changed.connect(_on_health_changed)
	player.died.connect(_on_player_died)
	add_child(player)
	_on_health_changed(player.health, player.max_health)
	wave = 0
	kills = 0
	total_kills = 0
	if game_mode == "boss_rush":
		wave = 4
	_start_wave()

func _show_upgrade_choice() -> void:
	if is_instance_valid(upgrade_panel):
		upgrade_panel.queue_free()
	upgrade_panel = PanelContainer.new()
	var viewport_size: Vector2 = get_viewport().get_visible_rect().size
	var compact_layout := viewport_size.x < 620.0
	var panel_width := minf(540.0, maxf(260.0, viewport_size.x - 28.0))
	var panel_height := 370.0 if compact_layout else 340.0
	upgrade_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	upgrade_panel.offset_left = -panel_width * 0.5
	upgrade_panel.offset_top = -panel_height * 0.5
	upgrade_panel.offset_right = panel_width * 0.5
	upgrade_panel.offset_bottom = panel_height * 0.5
	var panel_style := StyleBoxFlat.new()
	panel_style.bg_color = Color(0.012, 0.024, 0.048, 0.97)
	panel_style.border_color = Color(0.18, 0.56, 0.92, 0.98)
	panel_style.set_border_width_all(2)
	panel_style.set_corner_radius_all(14)
	panel_style.content_margin_left = 14 if compact_layout else 22
	panel_style.content_margin_right = 14 if compact_layout else 22
	panel_style.content_margin_top = 14
	panel_style.content_margin_bottom = 14
	upgrade_panel.add_theme_stylebox_override("panel", panel_style)
	hud.add_child(upgrade_panel)
	var stack := VBoxContainer.new()
	stack.add_theme_constant_override("separation", 8 if compact_layout else 10)
	upgrade_panel.add_child(stack)
	var heading := Label.new()
	heading.text = "THE FORGE OFFERS A BLESSING"
	heading.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	heading.add_theme_font_size_override("font_size", 17 if compact_layout else 22)
	heading.add_theme_color_override("font_color", Color(0.62, 0.84, 1.0))
	stack.add_child(heading)
	var subheading := Label.new()
	subheading.text = "Choose one permanent upgrade before the next wave."
	subheading.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	subheading.add_theme_font_size_override("font_size", 12 if compact_layout else 14)
	subheading.add_theme_color_override("font_color", Color(0.68, 0.75, 0.88))
	stack.add_child(subheading)
	var choices := [
		{"name": "TEMPEST EDGE", "description": "+10 sword damage and a longer combo link.", "kind": "edge"},
		{"name": "AEGIS HEART", "description": "+25 maximum vitality and restore 35 health.", "kind": "aegis"},
		{"name": "PHANTOM STEP", "description": "+0.65 movement speed and faster dash recovery.", "kind": "step"},
		{"name": "STORMHEART", "description": "Nova grows larger, hits harder and recharges faster.", "kind": "nova"},
		{"name": "ECLIPSE FEED", "description": "Restore 6 vitality whenever you slay a Hollow.", "kind": "harvest"}
	]
	choices.shuffle()
	for i in range(3):
		var choice: Dictionary = choices[i]
		var button := Button.new()
		button.text = "%s   —   %s" % [choice["name"], choice["description"]]
		button.custom_minimum_size = Vector2(panel_width - (32.0 if compact_layout else 48.0), 64 if compact_layout else 54)
		button.add_theme_font_size_override("font_size", 12 if compact_layout else 15)
		button.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		button.pressed.connect(_choose_upgrade.bind(choice))
		stack.add_child(button)


func _choose_upgrade(choice: Dictionary) -> void:
	if not is_instance_valid(player) or game_state != "playing":
		return
	match str(choice.get("kind", "")):
		"edge":
			player.attack_damage += 10
			player.combo_window_bonus += 0.12
		"aegis":
			player.max_health += 25
			player.heal(35)
		"step":
			player.movement_bonus += 0.65
			player.dash_cooldown_duration = maxf(0.62, player.dash_cooldown_duration - 0.18)
		"nova":
			player.special_radius_bonus += 0.8
			player.special_damage_bonus += 20
			player.special_cooldown_duration = maxf(4.0, player.special_cooldown_duration - 1.0)
		"harvest":
			soul_leech += 6
	if is_instance_valid(upgrade_panel):
		upgrade_panel.queue_free()
	upgrade_panel = null
	_start_wave()


func _start_wave() -> void:
	wave_intro_serial += 1
	var intro_serial := wave_intro_serial
	wave_transition = false
	if wave > 0 and is_instance_valid(player):
		if game_mode != "trial":
			player.max_health += 8
			player.heal(24)
			player.attack_damage += 5
			player.movement_bonus += 0.15
	wave += 1
	# Eclipse Siege crosses into the final campaign realm after its first seal.
	# This changes the actual level geometry, lighting and atmosphere, not only the HUD tint.
	if game_mode == "eclipse_siege" and wave == 6:
		_transition_to_hollow_crown()
	var is_boss_gate := wave == 5 or (game_mode == "eclipse_siege" and wave == 10)
	wave_remaining = 0 if is_boss_gate else (6 + wave * 2 if game_mode == "trial" else 4 + wave * 2)
	forge_hazard_active = false
	forge_hazard_timer = 0.0
	forge_hazard_cooldown = 8.0 if wave >= 3 and wave < 5 or (game_mode == "eclipse_siege" and wave >= 8 and wave < 10) else 999.0
	if is_instance_valid(forge_hazard_marker):
		forge_hazard_marker.queue_free()
	boss_spawned = false
	boss_defeated = false
	boss_bar.visible = false
	boss_status_label.visible = false
	spawn_timer = 0.35
	if game_mode == "boss_rush":
		message_label.text = "BOSS RUSH\nTHE FINAL SEAL IS OPEN"
	elif game_mode == "trial":
		message_label.text = "RELIC TRIAL\nNO FREE HEALING. ELITE ENEMIES."
	elif game_mode == "eclipse_siege" and wave == 6:
		message_label.text = "%s\nTHE SECOND SEAL LIES BEYOND THE VOID" % CAMPAIGN_WORLD_SCRIPT.chapter_title(2)
	elif game_mode == "eclipse_siege" and (wave == 5 or wave == 10):
		message_label.text = "SEAL GATE %d  /  %s\nTHE ECLIPSE DEEPENS" % [1 if wave == 5 else 2, CAMPAIGN_WORLD_SCRIPT.chapter_boss(_current_boss_chapter())]
	elif wave == 1 and game_mode == "story":
		# Teach the core verbs inside the opening scene instead of blocking play with a tutorial screen.
		message_label.text = "%s\n%s\nMOVE • STRIKE • DASH TO EVADE • NOVA TO UNLEASH" % [CAMPAIGN_WORLD_SCRIPT.chapter_title(story_chapter), CAMPAIGN_WORLD_SCRIPT.chapter_subtitle(story_chapter)]
	elif wave == 1:
		message_label.text = "RIFT SURVIVAL\nHOLD THE LINE"
	else:
		message_label.text = "WAVE %d\nFORGE BLESSING: +HEALTH +POWER +SPEED" % wave
	var intro_duration := 3.6 if (wave == 1 and game_mode == "story") or (wave == 6 and game_mode == "eclipse_siege") else 1.7
	get_tree().create_timer(intro_duration).timeout.connect(func():
		if game_state == "playing" and wave_intro_serial == intro_serial:
			message_label.text = ""
	)

func _process(delta: float) -> void:
	if is_instance_valid(player):
		# Face-relative trailing camera keeps the hero readable while allowing
		# the player to circle the arena; the boss fight gets a wider tactical frame.
		var camera_back: Vector3 = -player.facing.normalized()
		var camera_distance := 9.2
		var camera_height := 7.4
		if story_chapter == 1:
			camera_distance = 10.0
			camera_height = 8.0
		elif story_chapter == 2:
			camera_distance = 10.6
			camera_height = 8.6
		if (wave == 5 or (game_mode == "eclipse_siege" and wave == 10)) and boss_spawned:
			camera_distance += 1.5
			camera_height += 1.0
		var desired: Vector3 = player.global_position + Vector3.UP * camera_height + camera_back * camera_distance
		var shake: Vector3 = Vector3.ZERO
		if screen_shake_enabled and camera_shake > 0.0:
			shake = Vector3(rng.randf_range(-camera_shake, camera_shake), rng.randf_range(-camera_shake, camera_shake), 0.0)
		camera.global_position = camera.global_position.lerp(desired + shake, minf(1.0, delta * 4.8))
		camera_fov_kick = move_toward(camera_fov_kick, 0.0, delta * 7.0)
		var target_fov := 59.0 if (wave == 5 or (game_mode == "eclipse_siege" and wave == 10)) and boss_spawned else 56.0
		camera.fov = lerpf(camera.fov, target_fov + camera_fov_kick, minf(1.0, delta * 7.0))
		camera.look_at(player.global_position + Vector3(0.0, 1.15, 0.0), Vector3.UP)
	if game_state != "playing":
		return
	_update_forge_hazard(delta)
	combo_timer = maxf(0.0, combo_timer - delta)
	if combo_timer <= 0.0:
		combo_count = 0
	if combo_count > 1:
		combo_label.text = ("x%d" if hud_compact_layout else "COMBO x%d") % combo_count
	else:
		combo_label.text = ""
	if is_instance_valid(player) and is_instance_valid(ability_label):
		var dash_text := "READY" if player.dash_cooldown <= 0.0 else "%.1fs" % player.dash_cooldown
		var nova_text := "READY" if player.special_cooldown <= 0.0 else "%.1fs" % player.special_cooldown
		ability_label.text = "DASH %s   •   NOVA %s" % [dash_text, nova_text]
		if is_instance_valid(dash_touch_button):
			dash_touch_button.text = "DASH" if player.dash_cooldown <= 0.0 else "DASH\n%.1f" % player.dash_cooldown
			dash_touch_button.modulate = Color(0.92, 0.97, 1.0, 1.0) if player.dash_cooldown <= 0.0 else Color(0.48, 0.58, 0.68, 0.82)
		if is_instance_valid(nova_touch_button):
			nova_touch_button.text = "NOVA" if player.special_cooldown <= 0.0 else "NOVA\n%.1f" % player.special_cooldown
			nova_touch_button.modulate = Color(0.92, 0.97, 1.0, 1.0) if player.special_cooldown <= 0.0 else Color(0.48, 0.58, 0.68, 0.82)
	if camera_shake > 0.0:
		camera_shake = maxf(0.0, camera_shake - delta * 2.8)
	if wave_remaining > 0:
		spawn_timer -= delta
		if spawn_timer <= 0.0:
			_spawn_enemy()
			wave_remaining -= 1
			spawn_timer = maxf(0.45, 1.25 - wave * 0.035)
	if (wave == 5 or (game_mode == "eclipse_siege" and wave == 10)) and not boss_spawned and wave_remaining == 0 and pending_enemy_spawns == 0:
		_spawn_boss()
	if wave_remaining == 0 and pending_enemy_spawns == 0 and enemies.is_empty() and not wave_transition:
		if wave < 5 or (game_mode == "eclipse_siege" and wave == 5 and boss_defeated):
			wave_transition = true
			_show_upgrade_choice()
		elif (wave == 5 and game_mode != "eclipse_siege" and boss_defeated) or (game_mode == "eclipse_siege" and wave == 10 and boss_defeated):
			wave_transition = true
			_win_game()
	if game_mode == "story":
		wave_label.text = ("CH %d / W%02d" if hud_compact_layout else "CH %d  •  WAVE %02d") % [story_chapter + 1, wave]
	elif game_mode == "boss_rush":
		wave_label.text = "BOSS RUSH"
	elif game_mode == "trial":
		wave_label.text = ("TRIAL / W%02d" if hud_compact_layout else "RELIC TRIAL  •  WAVE %02d") % wave
	elif game_mode == "eclipse_siege":
		wave_label.text = ("ECLIPSE / %02d-10" if hud_compact_layout else "ECLIPSE SIEGE  •  WAVE %02d / 10") % wave
	else:
		wave_label.text = ("RIFT / W%02d" if hud_compact_layout else "RIFT  •  WAVE %02d") % wave
	kills_label.text = ("K %03d" if hud_compact_layout else "SOULS  %03d") % total_kills
	shard_label.text = ("S %03d" if hud_compact_layout else "SHARDS  %03d") % forge_shards
	var living_threats := 0
	for enemy: ForgeEnemy in enemies:
		if is_instance_valid(enemy) and not enemy.dead:
			living_threats += 1
	var remaining_threats := wave_remaining + pending_enemy_spawns + living_threats
	threat_label.text = ("FOES %02d" if hud_compact_layout else "HOSTILES  %02d") % remaining_threats
	if (wave == 5 or (game_mode == "eclipse_siege" and wave == 10)) and enemies.size() > 0 and is_instance_valid(enemies[0]) and enemies[0].is_boss:
		boss_bar.value = enemies[0].health
		var warded := boss_is_guarded()
		var guardian_name: String = CAMPAIGN_WORLD_SCRIPT.chapter_boss(_current_boss_chapter())
		boss_status_label.text = "ROYAL WARD ACTIVE  •  DEFEAT THE SENTINELS" if warded else "%s  •  WARD BROKEN" % guardian_name
		var guardian_ui_color: Color = [Color(1.0, 0.25, 0.045), Color(0.08, 0.76, 0.96), Color(0.88, 0.08, 0.22)][_current_boss_chapter()]
		boss_status_label.add_theme_color_override("font_color", guardian_ui_color.lightened(0.22) if warded else guardian_ui_color)

func _begin_forge_hazard() -> void:
	if not is_instance_valid(player) or wave < 3 or (wave >= 5 and not (game_mode == "eclipse_siege" and wave >= 8 and wave < 10)):
		return
	var angle := rng.randf_range(0.0, TAU)
	var direction := Vector3(cos(angle), 0.0, sin(angle))
	var hazard_origin: Vector3 = player.global_position
	forge_hazard_position = hazard_origin + direction * 5.2
	forge_hazard_position.x = clampf(forge_hazard_position.x, -16.5, 16.5)
	forge_hazard_position.z = clampf(forge_hazard_position.z, -16.5, 16.5)
	# Near an arena wall, clamping an outward marker can collapse it onto the
	# player. Redirect that warning inward so every eruption leaves real dodge space.
	var planar_separation: Vector3 = forge_hazard_position - hazard_origin
	planar_separation.y = 0.0
	if planar_separation.length() < 4.2:
		var inward := Vector3(-hazard_origin.x, 0.0, -hazard_origin.z).normalized()
		if inward.length_squared() < 0.01:
			inward = -direction
		forge_hazard_position = hazard_origin + inward * 5.2
		forge_hazard_position.x = clampf(forge_hazard_position.x, -16.5, 16.5)
		forge_hazard_position.z = clampf(forge_hazard_position.z, -16.5, 16.5)
	forge_hazard_position.y = 0.0
	forge_hazard_marker = Node3D.new()
	forge_hazard_marker.name = "ForgeEruptionWarning"
	forge_hazard_marker.position = forge_hazard_position + Vector3.UP * 0.12
	add_child(forge_hazard_marker)
	var ring := MeshInstance3D.new()
	ring.name = "EruptionWarningRing"
	var ring_mesh := TorusMesh.new()
	ring_mesh.inner_radius = 2.25
	ring_mesh.outer_radius = 2.48
	ring_mesh.rings = 10
	ring_mesh.ring_segments = 72
	var hazard_color: Color = [Color(1.0, 0.18, 0.025), Color(0.05, 0.68, 0.92), Color(0.72, 0.045, 0.22)][story_chapter]
	var ring_mat := StandardMaterial3D.new()
	ring_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	ring_mat.albedo_color = Color(hazard_color.r, hazard_color.g, hazard_color.b, 0.92)
	ring_mat.emission_enabled = true
	ring_mat.emission = hazard_color
	ring_mat.emission_energy_multiplier = 3.0
	ring_mesh.material = ring_mat
	ring.mesh = ring_mesh
	forge_hazard_marker.add_child(ring)
	for shard_index in range(4):
		var shard := MeshInstance3D.new()
		var shard_mesh := BoxMesh.new()
		shard_mesh.size = Vector3(0.12, 0.62, 0.12)
		shard_mesh.material = ring_mat
		shard.mesh = shard_mesh
		var shard_angle := TAU * float(shard_index) / 4.0
		shard.position = Vector3(cos(shard_angle) * 2.36, 0.12, sin(shard_angle) * 2.36)
		shard.rotation.z = -shard_angle
		forge_hazard_marker.add_child(shard)
	var countdown := Label3D.new()
	countdown.name = "HazardCountdown"
	countdown.text = "IMPACT IN 1.8"
	countdown.position = Vector3(0.0, 1.72, 0.0)
	countdown.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	countdown.no_depth_test = true
	countdown.font_size = 54
	countdown.outline_size = 9
	countdown.pixel_size = 0.012
	countdown.modulate = hazard_color.lightened(0.42)
	forge_hazard_marker.add_child(countdown)
	if story_chapter == 1:
		for ripple_index in range(3):
			var surge_ring := MeshInstance3D.new()
			surge_ring.name = "TideSurgeRing_%d" % ripple_index
			var surge_mesh := TorusMesh.new()
			surge_mesh.inner_radius = 0.62 + float(ripple_index) * 0.54
			surge_mesh.outer_radius = surge_mesh.inner_radius + 0.045
			surge_mesh.rings = 8
			surge_mesh.ring_segments = 56
			surge_mesh.material = ring_mat
			surge_ring.mesh = surge_mesh
			surge_ring.position.y = 0.08 + float(ripple_index) * 0.025
			forge_hazard_marker.add_child(surge_ring)
	elif story_chapter == 2:
		var void_eye := MeshInstance3D.new()
		void_eye.name = "VoidImplosionEye"
		var eye_mesh := SphereMesh.new()
		eye_mesh.radius = 0.32
		eye_mesh.height = 0.64
		var eye_mat := StandardMaterial3D.new()
		eye_mat.albedo_color = Color(0.035, 0.008, 0.025)
		eye_mat.emission_enabled = true
		eye_mat.emission = hazard_color
		eye_mat.emission_energy_multiplier = 2.8
		eye_mesh.material = eye_mat
		void_eye.mesh = eye_mesh
		void_eye.position.y = 0.2
		forge_hazard_marker.add_child(void_eye)
		for shard_index in range(6):
			var void_shard := MeshInstance3D.new()
			void_shard.name = "VoidPullShard_%d" % shard_index
			var shard_mesh := PrismMesh.new()
			shard_mesh.size = Vector3(0.16, 0.9, 0.18)
			shard_mesh.material = ring_mat
			void_shard.mesh = shard_mesh
			var shard_angle := TAU * float(shard_index) / 6.0
			void_shard.position = Vector3(cos(shard_angle) * 2.05, 0.16, sin(shard_angle) * 2.05)
			void_shard.rotation.z = shard_angle + PI
			forge_hazard_marker.add_child(void_shard)
	forge_hazard_timer = 1.8
	forge_hazard_active = true
	message_label.text = ["THE CINDER CRACKS\nMOVE!", "THE TIDE IS RISING\nESCAPE THE SURGE!", "THE VOID IS COLLAPSING\nBREAK ITS PULL!"][story_chapter]
	_play_sfx("boss", 1.22)

func _update_forge_hazard(delta: float) -> void:
	if wave < 3 or (wave >= 5 and not (game_mode == "eclipse_siege" and wave >= 8 and wave < 10)):
		return
	if forge_hazard_active:
		forge_hazard_timer -= delta
		if is_instance_valid(forge_hazard_marker):
			forge_hazard_marker.rotation.y += delta * 0.8
			var pulse := 1.0 + sin(Time.get_ticks_msec() * 0.012) * 0.075
			forge_hazard_marker.scale = Vector3.ONE * pulse
			var countdown := forge_hazard_marker.get_node_or_null("HazardCountdown") as Label3D
			if is_instance_valid(countdown):
				countdown.text = "IMPACT IN %.1f" % maxf(0.0, forge_hazard_timer)
		if forge_hazard_timer <= 0.0:
			_resolve_forge_hazard()
		return
	forge_hazard_cooldown -= delta
	if forge_hazard_cooldown <= 0.0:
		_begin_forge_hazard()

func _resolve_forge_hazard() -> void:
	forge_hazard_active = false
	forge_hazard_cooldown = 13.5
	if is_instance_valid(forge_hazard_marker):
		forge_hazard_marker.queue_free()
	forge_hazard_marker = null
	if not is_instance_valid(player):
		return
	var hazard_color: Color = [Color(1.0, 0.19, 0.025), Color(0.05, 0.68, 0.92), Color(0.72, 0.045, 0.22)][story_chapter]
	_spawn_burst(forge_hazard_position + Vector3.UP * 0.65, hazard_color, 42)
	_spawn_burst(forge_hazard_position + Vector3.UP * 1.1, hazard_color.lightened(0.38), 22)
	_play_sfx("nova", 0.72)
	camera_shake = maxf(camera_shake, 0.36)
	camera_fov_kick = maxf(camera_fov_kick, 2.5)
	if player.global_position.distance_to(forge_hazard_position) < 2.75:
		player.take_damage(18)
		var knockback: Vector3 = (forge_hazard_position - player.global_position).normalized() if story_chapter == 2 else (player.global_position - forge_hazard_position).normalized()
		player.velocity += knockback * (8.0 if story_chapter == 2 else 6.0)
	# Realm hazards can punish enemies too, creating positioning opportunities.
	for enemy in enemies.duplicate():
		if not is_instance_valid(enemy) or enemy.dead:
			continue
		if enemy.global_position.distance_to(forge_hazard_position) < 2.85:
			var enemy_knockback: Vector3 = (forge_hazard_position - enemy.global_position).normalized() if story_chapter == 2 else (enemy.global_position - forge_hazard_position).normalized()
			var hazard_damage := 22 if story_chapter == 0 else (15 if story_chapter == 1 else 18)
			enemy.take_hit(hazard_damage, enemy_knockback)
	var scorch := MeshInstance3D.new()
	var scorch_mesh := TorusMesh.new()
	scorch_mesh.inner_radius = 1.8
	scorch_mesh.outer_radius = 2.25
	scorch_mesh.rings = 8
	scorch_mesh.ring_segments = 56
	var scorch_mat := StandardMaterial3D.new()
	scorch_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	scorch_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	scorch_mat.albedo_color = Color(hazard_color.r, hazard_color.g, hazard_color.b, 0.85)
	scorch_mat.emission_enabled = true
	scorch_mat.emission = hazard_color
	scorch_mat.emission_energy_multiplier = 2.4
	scorch_mesh.material = scorch_mat
	scorch.mesh = scorch_mesh
	scorch.position = forge_hazard_position + Vector3.UP * 0.08
	scorch.scale = Vector3.ONE * 0.4
	add_child(scorch)
	var burst_tween := create_tween()
	burst_tween.tween_property(scorch, "scale", Vector3.ONE * 1.3, 0.48).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	burst_tween.parallel().tween_property(scorch_mat, "albedo_color:a", 0.0, 0.75)
	burst_tween.tween_callback(scorch.queue_free)
	if is_instance_valid(message_label):
		message_label.text = ""

func _roll_enemy_variant() -> int:
	if wave < 2:
		return 0
	var roll := rng.randf()
	if story_chapter == 0:
		if wave >= 3 and roll < 0.16:
			return 3
		if roll < 0.46:
			return 2
		if roll < 0.78:
			return 1
		return 0
	if story_chapter == 1:
		if wave >= 2 and roll < 0.40:
			return 3
		if roll < 0.68:
			return 1
		if roll < 0.90:
			return 2
		return 0
	# The final realm fields more brutes and ranged Ash Seers.
	if wave >= 2 and roll < 0.30:
		return 3
	if roll < 0.68:
		return 2
	if roll < 0.88:
		return 1
	return 0

func _spawn_enemy() -> void:
	if not is_instance_valid(player):
		return
	var angle := rng.randf_range(0.0, TAU)
	var radius := rng.randf_range(14.0, 20.0)
	var spawn_position := Vector3(cos(angle) * radius, 0.2, sin(angle) * radius)
	var variant := _roll_enemy_variant()
	var generation := run_generation
	pending_enemy_spawns += 1

	# Give the player a readable, world-space warning before an enemy enters.
	# This replaces surprise spawns with a dodgeable combat beat.
	var marker := MeshInstance3D.new()
	marker.name = "EnemySpawnTelegraph"
	var ring_mesh := TorusMesh.new()
	ring_mesh.inner_radius = 0.62
	ring_mesh.outer_radius = 0.76
	ring_mesh.rings = 8
	ring_mesh.ring_segments = 32
	var ring_material := StandardMaterial3D.new()
	ring_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	ring_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ring_material.albedo_color = Color(1.0, 0.19, 0.055, 0.88)
	ring_material.emission_enabled = true
	ring_material.emission = Color(1.0, 0.075, 0.018)
	ring_material.emission_energy_multiplier = 2.1
	ring_mesh.material = ring_material
	marker.mesh = ring_mesh
	marker.position = Vector3(spawn_position.x, 0.12, spawn_position.z)
	marker.rotation.x = PI * 0.5
	marker.scale = Vector3.ONE * 0.62
	add_child(marker)
	var warning_duration := 0.42 if reduced_effects_enabled else 0.62
	var warning := create_tween()
	warning.tween_property(marker, "scale", Vector3.ONE * 1.28, warning_duration).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	warning.parallel().tween_property(ring_material, "albedo_color:a", 0.0, warning_duration)
	# The spawn deadline must not depend on a cosmetic tween completing.
	get_tree().create_timer(warning_duration, false).timeout.connect(func(): _complete_enemy_spawn(spawn_position, variant, marker, generation))


func _complete_enemy_spawn(spawn_position: Vector3, variant: int, marker: MeshInstance3D, generation: int) -> void:
	if is_instance_valid(marker):
		marker.queue_free()
	pending_enemy_spawns = maxi(0, pending_enemy_spawns - 1)
	if generation != run_generation or game_state != "playing" or not is_instance_valid(player):
		return
	var enemy: ForgeEnemy = ENEMY_SCRIPT.new()
	enemy.position = spawn_position
	add_child(enemy)
	enemy.setup(player, self, maxi(0, wave - 1) + story_chapter + (2 if game_mode == "trial" else 0), false, variant)
	enemies.append(enemy)


func enemy_ranged_telegraph(target_position: Vector3, duration: float = 0.78) -> void:
	# The Ash Seer marks the impact point, not the player model: move out before the bolt arrives.
	var marker := MeshInstance3D.new()
	marker.name = "AshSeerTargetMark"
	var ring_mesh := TorusMesh.new()
	ring_mesh.inner_radius = 0.96
	ring_mesh.outer_radius = 1.05
	ring_mesh.rings = 8
	ring_mesh.ring_segments = 48
	var ring_mat := StandardMaterial3D.new()
	ring_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	ring_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ring_mat.albedo_color = Color(0.62, 0.12, 1.0, 0.88)
	ring_mat.emission_enabled = true
	ring_mat.emission = Color(0.48, 0.035, 1.0)
	ring_mat.emission_energy_multiplier = 2.8
	ring_mesh.material = ring_mat
	marker.mesh = ring_mesh
	marker.position = Vector3(target_position.x, 0.16, target_position.z)
	marker.scale = Vector3.ONE * 0.55
	add_child(marker)
	var warning := create_tween()
	warning.tween_property(marker, "scale", Vector3.ONE * 1.0, duration).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	warning.parallel().tween_property(ring_mat, "albedo_color:a", 0.0, duration)
	warning.tween_callback(marker.queue_free)

func enemy_ranged_attack(origin: Vector3, target_position: Vector3, hit_damage: int) -> void:
	var bolt: Variant = PROJECTILE_SCRIPT.new()
	add_child(bolt)
	bolt.setup(origin, target_position, hit_damage, self)
	_play_sfx("slash", 0.72)
	camera_fov_kick = maxf(camera_fov_kick, 0.8)

func projectile_impact(origin: Vector3) -> void:
	_spawn_burst(origin, Color(0.62, 0.16, 1.0), 14)
	_play_sfx("impact", 0.76)
	camera_shake = maxf(camera_shake, 0.12)

func _current_boss_chapter() -> int:
	return 2 if game_mode == "eclipse_siege" and wave >= 10 else story_chapter

func _spawn_boss() -> void:
	if not is_instance_valid(player):
		return
	boss_spawned = true
	var boss: ForgeEnemy = ENEMY_SCRIPT.new()
	boss.position = Vector3(0, 0.2, -19.0)
	var boss_variant := _current_boss_chapter()
	boss.name = ["CinderWarden", "DrownedMatriarch", "HollowKing"][boss_variant]
	add_child(boss)
	boss.setup(player, self, 0, true, boss_variant)
	if game_mode == "eclipse_siege" and wave >= 10:
		boss.health = int(boss.health * 1.35)
		boss.boss_max_health = boss.health
	boss_entrance_impact(boss.global_position)
	enemies.append(boss)
	# The King is protected by two elite remnants; clearing them opens room to
	# read and punish his phase attacks instead of turning the finale into a duel
	# against a stationary damage sponge.
	for guard_index in range(2):
		var guard: ForgeEnemy = ENEMY_SCRIPT.new()
		guard.position = Vector3(-6.0 if guard_index == 0 else 6.0, 0.2, -15.0)
		add_child(guard)
		guard.setup(player, self, 4, false, 1 if guard_index == 0 else 2)
		guard.is_royal_guard = true
		enemies.append(guard)
	boss_bar.max_value = boss.health
	boss_bar.value = boss.health
	var guardian_bar_color: Color = [Color(1.0, 0.22, 0.035), Color(0.04, 0.66, 0.86), Color(0.82, 0.035, 0.16)][boss_variant]
	_style_bar(boss_bar, guardian_bar_color.darkened(0.78), guardian_bar_color)
	boss_bar.visible = true
	boss_status_label.visible = true
	boss_status_label.text = "ROYAL WARD ACTIVE  •  DEFEAT THE SENTINELS"
	var boss_title := CAMPAIGN_WORLD_SCRIPT.chapter_boss(_current_boss_chapter())
	message_label.text = "%s\nTHE ROYAL WARD STANDS WITH IT" % boss_title
	get_tree().create_timer(2.2).timeout.connect(func():
		if game_state == "playing": message_label.text = ""
	)


func boss_is_guarded() -> bool:
	for enemy: ForgeEnemy in enemies:
		if is_instance_valid(enemy) and enemy.is_royal_guard and not enemy.dead:
			return true
	return false


func boss_telegraph(origin: Vector3, radius: float, warning_duration: float = 0.72) -> void:
	_play_sfx("boss")
	var warning := MeshInstance3D.new()
	var ring := TorusMesh.new()
	ring.inner_radius = radius - 0.12
	ring.outer_radius = radius
	ring.rings = 8
	ring.ring_segments = 72
	var warning_mat := StandardMaterial3D.new()
	warning_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	warning_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	var boss_color: Color = [Color(1.0, 0.16, 0.025), Color(0.05, 0.68, 0.92), Color(0.78, 0.045, 0.20)][story_chapter]
	warning_mat.albedo_color = Color(boss_color.r, boss_color.g, boss_color.b, 0.0)
	warning_mat.emission_enabled = true
	warning_mat.emission = boss_color
	warning_mat.emission_energy_multiplier = 1.5
	ring.material = warning_mat
	warning.mesh = ring
	warning.position = Vector3(origin.x, 0.14, origin.z)
	warning.scale = Vector3.ONE * 0.82
	add_child(warning)
	var warning_tween := create_tween()
	var flash_time := minf(0.12, maxf(0.06, warning_duration * 0.22))
	warning_tween.tween_property(warning_mat, "albedo_color:a", 0.72, flash_time)
	var fade_time := maxf(0.12, warning_duration - flash_time)
	warning_tween.tween_property(warning_mat, "albedo_color:a", 0.0, fade_time)
	warning_tween.parallel().tween_property(warning_mat, "emission_energy_multiplier", 0.0, fade_time)
	warning_tween.tween_callback(warning.queue_free)

func boss_phase_changed(boss: ForgeEnemy, phase: int) -> void:
	# Guardian thresholds now land as authored encounter beats, not silent stat changes.
	var phase_color: Color = [Color(1.0, 0.22, 0.035), Color(0.04, 0.72, 0.94), Color(0.88, 0.055, 0.20)][clampi(boss.enemy_variant, 0, 2)]
	var phase_roman := "II" if phase == 2 else "III"
	_play_sfx("boss", 0.72 if phase == 2 else 0.58)
	camera_shake = maxf(camera_shake, 0.34 if phase == 2 else 0.52)
	camera_fov_kick = maxf(camera_fov_kick, 3.2 if phase == 2 else 5.0)
	_spawn_burst(boss.global_position + Vector3.UP * 1.5, phase_color, 24 if phase == 2 else 36)
	if is_instance_valid(hud):
		var banner := Label.new()
		banner.name = "BossPhaseBanner_Phase%s" % phase
		banner.text = "PHASE %s   /   %s" % [phase_roman, CAMPAIGN_WORLD_SCRIPT.chapter_boss(_current_boss_chapter())]
		banner.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		banner.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		banner.anchor_left = 0.04
		banner.anchor_right = 0.96
		banner.anchor_top = 0.34
		banner.anchor_bottom = 0.34
		banner.offset_top = -28.0
		banner.offset_bottom = 30.0
		banner.mouse_filter = Control.MOUSE_FILTER_IGNORE
		banner.modulate = Color(1.0, 1.0, 1.0, 0.0)
		banner.add_theme_font_size_override("font_size", 19 if hud_compact_layout else 27)
		banner.add_theme_color_override("font_color", phase_color.lightened(0.42))
		banner.add_theme_color_override("font_outline_color", Color(0.008, 0.012, 0.025, 0.98))
		banner.add_theme_constant_override("outline_size", 8)
		hud.add_child(banner)
		var banner_tween := create_tween()
		banner_tween.tween_property(banner, "modulate:a", 1.0, 0.16).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		banner_tween.tween_interval(0.82 if phase == 2 else 1.05)
		banner_tween.tween_property(banner, "modulate:a", 0.0, 0.42)
		banner_tween.tween_callback(banner.queue_free)
	# A realm-coloured shock ring makes the threshold visible even when the HUD is busy.
	var shock_ring := MeshInstance3D.new()
	shock_ring.name = "BossPhaseShockwave"
	var shock_mesh := TorusMesh.new()
	shock_mesh.inner_radius = 0.92
	shock_mesh.outer_radius = 1.12
	shock_mesh.rings = 10
	shock_mesh.ring_segments = 64
	var shock_material := StandardMaterial3D.new()
	shock_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	shock_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	shock_material.albedo_color = Color(phase_color.r, phase_color.g, phase_color.b, 0.82)
	shock_material.emission_enabled = true
	shock_material.emission = phase_color
	shock_material.emission_energy_multiplier = 2.8
	shock_mesh.material = shock_material
	shock_ring.mesh = shock_mesh
	shock_ring.position = boss.global_position + Vector3.UP * 0.16
	shock_ring.scale = Vector3.ONE * 0.45
	add_child(shock_ring)
	var ring_tween := create_tween()
	ring_tween.tween_property(shock_ring, "scale", Vector3.ONE * 5.2, 0.72).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	ring_tween.parallel().tween_property(shock_material, "albedo_color:a", 0.0, 0.72)
	ring_tween.tween_callback(shock_ring.queue_free)


func boss_entrance_impact(origin: Vector3) -> void:
	# The King tears into the arena with a low-frequency pulse and a spreading rune.
	_play_sfx("boss", 0.88)
	camera_shake = maxf(camera_shake, 0.42)
	camera_fov_kick = maxf(camera_fov_kick, 4.0)
	var entrance_color: Color = [Color(1.0, 0.16, 0.025), Color(0.05, 0.68, 0.92), Color(0.78, 0.045, 0.20)][story_chapter]
	_spawn_burst(origin + Vector3.UP * 0.75, entrance_color, 38)
	var seal := MeshInstance3D.new()
	var seal_mesh := TorusMesh.new()
	seal_mesh.inner_radius = 0.7
	seal_mesh.outer_radius = 0.92
	seal_mesh.rings = 10
	seal_mesh.ring_segments = 64
	var seal_material := StandardMaterial3D.new()
	seal_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	seal_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	seal_material.albedo_color = Color(0.48, 0.055, 0.52, 0.9)
	seal_material.emission_enabled = true
	seal_material.emission = Color(0.56, 0.025, 0.8)
	seal_material.emission_energy_multiplier = 2.8
	seal_mesh.material = seal_material
	seal.mesh = seal_mesh
	seal.position = Vector3(origin.x, 0.12, origin.z)
	seal.scale = Vector3.ONE * 0.25
	add_child(seal)
	var reveal := create_tween()
	reveal.tween_property(seal, "scale", Vector3.ONE * 5.2, 0.9).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	reveal.parallel().tween_property(seal_material, "albedo_color:a", 0.0, 0.9)
	reveal.tween_callback(seal.queue_free)

func boss_charge_telegraph(origin: Vector3, target_position: Vector3, warning_duration: float = 0.72) -> void:
	_play_sfx("boss", 0.82)
	# A bright floor lane gives the player a readable dodge window.
	var offset := target_position - origin
	offset.y = 0.0
	if offset.length() < 0.1:
		return
	var lane := MeshInstance3D.new()
	var lane_mesh := BoxMesh.new()
	lane_mesh.size = Vector3(1.25, 0.035, offset.length())
	var lane_mat := StandardMaterial3D.new()
	lane_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	lane_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	var charge_color: Color = [Color(1.0, 0.16, 0.025), Color(0.05, 0.68, 0.92), Color(0.78, 0.045, 0.20)][story_chapter]
	lane_mat.albedo_color = Color(charge_color.r, charge_color.g, charge_color.b, 0.48)
	lane_mat.emission_enabled = true
	lane_mat.emission = charge_color
	lane_mat.emission_energy_multiplier = 2.4
	lane_mesh.material = lane_mat
	lane.mesh = lane_mesh
	lane.position = origin + offset * 0.5 + Vector3.UP * 0.075
	lane.rotation.y = atan2(-offset.x, -offset.z)
	add_child(lane)
	var lane_tween := create_tween()
	var lane_fade_time := maxf(0.15, warning_duration)
	lane_tween.tween_property(lane_mat, "albedo_color:a", 0.0, lane_fade_time)
	lane_tween.parallel().tween_property(lane_mat, "emission_energy_multiplier", 0.0, lane_fade_time)
	lane_tween.tween_callback(lane.queue_free)

func boss_charge_impact(origin: Vector3) -> void:
	camera_shake = maxf(camera_shake, 0.58)
	combat_hitstop(0.055, 0.18)
	var impact_color: Color = [Color(1.0, 0.16, 0.025), Color(0.05, 0.68, 0.92), Color(0.78, 0.045, 0.20)][story_chapter]
	_spawn_burst(origin + Vector3.UP * 0.7, impact_color, 20)

func boss_slam(origin: Vector3, radius: float, damage: int, phase: int = 1) -> void:
	camera_shake = maxf(camera_shake, 0.72)
	var slam_color: Color = [Color(1.0, 0.16, 0.025), Color(0.05, 0.68, 0.92), Color(0.78, 0.045, 0.20)][story_chapter]
	_spawn_burst(origin + Vector3.UP * 0.25, slam_color, 24)
	var shockwave := MeshInstance3D.new()
	var shock_mesh := TorusMesh.new()
	shock_mesh.inner_radius = 0.72
	shock_mesh.outer_radius = 1.0
	shock_mesh.rings = 8
	shock_mesh.ring_segments = 64
	var shock_mat := StandardMaterial3D.new()
	shock_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	shock_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	shock_mat.albedo_color = Color(slam_color.r, slam_color.g, slam_color.b, 0.78)
	shock_mat.emission_enabled = true
	shock_mat.emission = slam_color
	shock_mat.emission_energy_multiplier = 2.2
	shock_mesh.material = shock_mat
	shockwave.mesh = shock_mesh
	shockwave.position = Vector3(origin.x, 0.12, origin.z)
	shockwave.scale = Vector3.ONE * 0.5
	add_child(shockwave)
	var wave_tween := create_tween()
	wave_tween.tween_property(shockwave, "scale", Vector3.ONE * radius, 0.42).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	wave_tween.parallel().tween_property(shock_mat, "albedo_color:a", 0.0, 0.42)
	wave_tween.tween_callback(shockwave.queue_free)
	if is_instance_valid(player) and player.global_position.distance_to(origin) <= radius:
		player.take_damage(damage)
	if phase >= 2:
		# Phase two collapses a second ring inward; phase three reverses it into a
		# larger outer aftershock. Both patterns demand a second movement decision.
		var follow_delay := 0.34 if phase == 2 else 0.48
		var follow_radius := radius * 0.62 if phase == 2 else radius * 1.18
		var follow_damage := 0.35 if phase == 2 else 0.55
		var slam_generation := run_generation
		get_tree().create_timer(follow_delay, false).timeout.connect(func():
			if game_state != "playing" or run_generation != slam_generation or not is_instance_valid(player):
				return
			camera_shake = maxf(camera_shake, 0.42)
			var follow_color := slam_color.lightened(0.18) if phase == 2 else slam_color.darkened(0.08)
			_spawn_burst(origin + Vector3.UP * 0.18, follow_color, 16)
			var aftershock := MeshInstance3D.new()
			var after_mesh := TorusMesh.new()
			after_mesh.inner_radius = 0.72
			after_mesh.outer_radius = 1.0
			after_mesh.rings = 8
			after_mesh.ring_segments = 64
			var after_mat := StandardMaterial3D.new()
			after_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			after_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			after_mat.albedo_color = Color(follow_color.r, follow_color.g, follow_color.b, 0.72)
			after_mat.emission_enabled = true
			after_mat.emission = follow_color
			after_mat.emission_energy_multiplier = 2.8
			after_mesh.material = after_mat
			aftershock.mesh = after_mesh
			aftershock.position = Vector3(origin.x, 0.17, origin.z)
			aftershock.scale = Vector3.ONE * 0.35
			add_child(aftershock)
			var after_tween := create_tween()
			after_tween.tween_property(aftershock, "scale", Vector3.ONE * follow_radius, 0.34).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
			after_tween.parallel().tween_property(after_mat, "albedo_color:a", 0.0, 0.36)
			after_tween.tween_callback(aftershock.queue_free)
			if player.global_position.distance_to(origin) <= follow_radius:
				player.take_damage(maxi(1, int(round(float(damage) * follow_damage))))
		)


func enemy_light_telegraph(origin: Vector3, radius: float) -> void:
	# A short, tight warning gives ordinary melee attacks a fair dodge window.
	var warning := MeshInstance3D.new()
	var ring := TorusMesh.new()
	ring.inner_radius = radius - 0.10
	ring.outer_radius = radius
	ring.rings = 5
	ring.ring_segments = 32
	var material := StandardMaterial3D.new()
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	material.albedo_color = Color(1.0, 0.22, 0.075, 0.46)
	material.emission_enabled = true
	material.emission = Color(1.0, 0.12, 0.025)
	material.emission_energy_multiplier = 0.85
	ring.material = material
	warning.mesh = ring
	warning.position = Vector3(origin.x, 0.12, origin.z)
	warning.scale = Vector3.ONE * 0.72
	add_child(warning)
	var tween := create_tween()
	tween.tween_property(warning, "scale", Vector3.ONE, 0.34).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tween.parallel().tween_property(material, "albedo_color:a", 0.0, 0.38)
	tween.tween_callback(warning.queue_free)


func enemy_heavy_telegraph(origin: Vector3, radius: float) -> void:
	var warning := MeshInstance3D.new()
	var ring := TorusMesh.new()
	ring.inner_radius = radius - 0.13
	ring.outer_radius = radius
	ring.rings = 6
	ring.ring_segments = 48
	var material := StandardMaterial3D.new()
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	material.albedo_color = Color(1.0, 0.48, 0.08, 0.52)
	material.emission_enabled = true
	material.emission = Color(1.0, 0.24, 0.025)
	material.emission_energy_multiplier = 1.1
	ring.material = material
	warning.mesh = ring
	warning.position = Vector3(origin.x, 0.13, origin.z)
	warning.scale = Vector3.ONE * 0.78
	add_child(warning)
	var tween := create_tween()
	tween.tween_property(warning, "scale", Vector3.ONE, 0.52).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tween.parallel().tween_property(material, "albedo_color:a", 0.0, 0.62)
	tween.tween_callback(warning.queue_free)


func enemy_heavy_slam(origin: Vector3, radius: float, damage: int) -> void:
	camera_shake = maxf(camera_shake, 0.32)
	_spawn_burst(origin + Vector3.UP * 0.2, Color(1.0, 0.34, 0.055), 14)
	var impact := MeshInstance3D.new()
	var disc := CylinderMesh.new()
	disc.top_radius = radius
	disc.bottom_radius = radius
	disc.height = 0.055
	var material := StandardMaterial3D.new()
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	material.albedo_color = Color(1.0, 0.28, 0.035, 0.34)
	material.emission_enabled = true
	material.emission = Color(1.0, 0.16, 0.015)
	disc.material = material
	impact.mesh = disc
	impact.position = Vector3(origin.x, 0.09, origin.z)
	impact.scale = Vector3.ONE * 0.28
	add_child(impact)
	var tween := create_tween()
	tween.tween_property(impact, "scale", Vector3.ONE, 0.3).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tween.parallel().tween_property(material, "albedo_color:a", 0.0, 0.34)
	tween.tween_callback(impact.queue_free)
	if is_instance_valid(player) and player.global_position.distance_to(origin) <= radius:
		player.take_damage(damage)


func enemy_lunge(enemy: Node3D, direction: Vector3) -> void:
	if not is_instance_valid(enemy):
		return
	enemy.velocity.x = direction.x * 10.5
	enemy.velocity.z = direction.z * 10.5
	camera_shake = maxf(camera_shake, 0.08)
	_spawn_burst(enemy.global_position + Vector3.UP, Color(0.18, 0.42, 0.95), 5)

func player_hit_feedback(origin: Vector3) -> void:
	_play_sfx("impact", rng.randf_range(0.92, 1.08))
	combat_hitstop(0.055, 0.18)
	camera_shake = maxf(camera_shake, 0.38)
	_spawn_burst(origin + Vector3.UP * 1.1, Color(1.0, 0.12, 0.08), 12)
	if is_instance_valid(camera):
		var flash := ColorRect.new()
		flash.color = Color(0.8, 0.06, 0.035, 0.18)
		flash.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		hud.add_child(flash)
		var tween := create_tween()
		tween.tween_property(flash, "modulate:a", 0.0, 0.22)
		tween.tween_callback(flash.queue_free)

func player_perfect_dodge(origin: Vector3) -> void:
	_play_sfx("dodge")
	# Reward a correctly timed dash with a charged riposte, not just immunity.
	combat_hitstop(0.075, 0.10)
	camera_shake = maxf(camera_shake, 0.16)
	camera_fov_kick = maxf(camera_fov_kick, 2.2)
	_spawn_burst(origin + Vector3.UP * 0.9, Color(0.22, 0.82, 1.0), 22)
	message_label.text = "PERFECT DODGE\nRIPOSTE CHARGED"
	message_label.add_theme_color_override("font_color", Color(0.48, 0.88, 1.0))
	get_tree().create_timer(0.9).timeout.connect(func():
		if is_instance_valid(message_label) and message_label.text == "PERFECT DODGE\nRIPOSTE CHARGED":
			message_label.text = ""
			message_label.add_theme_color_override("font_color", Color(0.88, 0.93, 1.0))
	)

func player_dash(origin: Vector3, direction: Vector3) -> void:
	_play_sfx("dash", rng.randf_range(0.94, 1.06))
	camera_shake = maxf(camera_shake, 0.22)
	_spawn_burst(origin + Vector3.UP * 0.65, Color(0.12, 0.62, 1.0), 14)
	var trail := MeshInstance3D.new()
	var trail_mesh := BoxMesh.new()
	trail_mesh.size = Vector3(0.75, 0.12, 1.9)
	var trail_mat := StandardMaterial3D.new()
	trail_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	trail_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	trail_mat.albedo_color = Color(0.12, 0.58, 1.0, 0.36)
	trail_mat.emission_enabled = true
	trail_mat.emission = Color(0.04, 0.35, 1.0)
	trail_mat.emission_energy_multiplier = 1.5
	trail.mesh = trail_mesh
	trail.position = origin + Vector3.UP * 0.9 - direction * 0.8
	trail.rotation.y = atan2(-direction.x, -direction.z)
	add_child(trail)
	var tween := create_tween()
	tween.tween_property(trail, "scale", Vector3(0.15, 0.15, 1.25), 0.22)
	tween.parallel().tween_property(trail, "transparency", 1.0, 0.22)
	tween.tween_callback(trail.queue_free)

func player_special(origin: Vector3, radius: float, damage: int) -> void:
	_play_sfx("nova")
	camera_shake = 0.6
	camera_fov_kick = maxf(camera_fov_kick, 5.0)
	_spawn_burst(origin + Vector3.UP, Color(0.12, 0.62, 1.0), 36)
	# A ground-hugging rune pulse makes the area attack readable on a busy mobile screen.
	var pulse := MeshInstance3D.new()
	var pulse_mesh := TorusMesh.new()
	pulse_mesh.inner_radius = 0.82
	pulse_mesh.outer_radius = 1.0
	pulse_mesh.rings = 8
	pulse_mesh.ring_segments = 64
	var pulse_mat := StandardMaterial3D.new()
	pulse_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	pulse_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	pulse_mat.albedo_color = Color(0.12, 0.62, 1.0, 0.72)
	pulse_mat.emission_enabled = true
	pulse_mat.emission = Color(0.04, 0.42, 1.0)
	pulse_mat.emission_energy_multiplier = 2.4
	pulse_mesh.material = pulse_mat
	pulse.mesh = pulse_mesh
	pulse.position = Vector3(origin.x, 0.16, origin.z)
	pulse.scale = Vector3.ONE * 0.3
	add_child(pulse)
	var pulse_tween := create_tween()
	pulse_tween.tween_property(pulse, "scale", Vector3.ONE * radius, 0.38).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	pulse_tween.parallel().tween_property(pulse_mat, "albedo_color:a", 0.0, 0.38)
	pulse_tween.tween_callback(pulse.queue_free)
	var confirmed_hits := 0
	for enemy: ForgeEnemy in enemies.duplicate():
		if not is_instance_valid(enemy) or enemy.dead:
			continue
		if enemy.is_boss and boss_is_guarded():
			continue
		var offset: Vector3 = enemy.global_position - origin
		offset.y = 0.0
		if offset.length() <= radius:
			enemy.take_hit(damage, offset.normalized() * 2.8)
			confirmed_hits += 1
			_spawn_damage_number(enemy.global_position, damage, true)
			_spawn_burst(enemy.global_position + Vector3.UP * 0.85, Color(0.16, 0.66, 1.0), 9)
	if confirmed_hits > 0:
		_play_sfx("impact", 0.88)
		combat_hitstop(0.055, 0.18)
		camera_shake = maxf(camera_shake, 0.72)

func _spawn_burst(pos: Vector3, tint: Color, amount: int) -> void:
	var particles := GPUParticles3D.new()
	var material := ParticleProcessMaterial.new()
	material.direction = Vector3(0, 1, 0)
	material.spread = 180.0
	material.initial_velocity_min = 2.0
	material.initial_velocity_max = 8.0
	material.gravity = Vector3(0, -5, 0)
	material.scale_min = 0.06
	material.scale_max = 0.2
	particles.process_material = material
	var particle_mesh := SphereMesh.new()
	particle_mesh.radius = 0.08
	particle_mesh.height = 0.16
	var particle_mat := StandardMaterial3D.new()
	particle_mat.albedo_color = tint
	particle_mat.emission_enabled = true
	particle_mat.emission = tint
	particle_mat.emission_energy_multiplier = 2.0
	particle_mesh.material = particle_mat
	particles.draw_pass_1 = particle_mesh
	particles.amount = maxi(3, int(ceil(float(amount) / 3.0))) if reduced_effects_enabled else amount
	particles.lifetime = 0.42 if reduced_effects_enabled else 0.75
	particles.one_shot = true
	particles.position = pos
	add_child(particles)
	particles.emitting = true
	get_tree().create_timer(1.2).timeout.connect(func(): particles.queue_free())

func _spawn_slash_arc(origin: Vector3, direction: Vector3, finisher: bool = false, combo_stage: int = 1) -> void:
	# Three distinct blade signatures make the combo cadence legible in motion.
	const SEGMENTS := 28
	const INNER_RADIUS := 0.72
	var outer_radius := 1.12 if combo_stage == 1 else (1.22 if combo_stage == 2 else 1.38)
	var half_arc := 0.88 if combo_stage == 1 else (1.12 if combo_stage == 2 else 1.34)
	var vertices := PackedVector3Array()
	var normals := PackedVector3Array()
	var uvs := PackedVector2Array()
	var indices := PackedInt32Array()
	for i in range(SEGMENTS + 1):
		var t := float(i) / float(SEGMENTS)
		var angle := lerpf(-half_arc, half_arc, t)
		var taper := 0.68 + sin(t * PI) * 0.32
		vertices.append(Vector3(sin(angle) * INNER_RADIUS, 0.035, -cos(angle) * INNER_RADIUS))
		vertices.append(Vector3(sin(angle) * outer_radius * taper, 0.035, -cos(angle) * outer_radius * taper))
		normals.append(Vector3.UP)
		normals.append(Vector3.UP)
		uvs.append(Vector2(t, 0.0))
		uvs.append(Vector2(t, 1.0))
		if i < SEGMENTS:
			var base := i * 2
			indices.append_array(PackedInt32Array([base, base + 1, base + 2, base + 1, base + 3, base + 2]))
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = vertices
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_TEX_UV] = uvs
	arrays[Mesh.ARRAY_INDEX] = indices
	var arc_mesh := ArrayMesh.new()
	arc_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	var arc_mat := StandardMaterial3D.new()
	arc_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	arc_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	arc_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	var slash_color := Color(1.0, 0.40, 0.10) if finisher else (Color(0.10, 0.66, 1.0) if combo_stage == 1 else Color(0.55, 0.28, 1.0))
	arc_mat.albedo_color = Color(slash_color.r, slash_color.g, slash_color.b, 0.0)
	arc_mat.emission_enabled = true
	arc_mat.emission = slash_color
	arc_mat.emission_energy_multiplier = 3.2 if finisher else 2.8
	arc_mesh.surface_set_material(0, arc_mat)
	var arc := MeshInstance3D.new()
	arc.mesh = arc_mesh
	arc.position = origin + direction.normalized() * 0.72 + Vector3.UP * 0.16
	arc.rotation.y = atan2(-direction.x, -direction.z)
	arc.name = "SlashArc_Stage_%d" % combo_stage
	arc.scale = Vector3(0.72, 1.0, 0.72) if finisher else Vector3(0.58, 1.0, 0.58)
	add_child(arc)
	var slash_tween := create_tween()
	slash_tween.tween_property(arc_mat, "albedo_color:a", 0.9, 0.025)
	var final_scale := 1.42 if finisher else (1.12 if combo_stage == 1 else (1.28 if combo_stage == 2 else 1.42))
	var arc_duration := 0.22 if combo_stage == 3 else 0.17
	slash_tween.tween_property(arc, "scale", Vector3(final_scale, 1.0, final_scale), arc_duration).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	slash_tween.parallel().tween_property(arc_mat, "albedo_color:a", 0.0, arc_duration + 0.035)
	slash_tween.tween_callback(arc.queue_free)

func get_attack_facing(origin: Vector3, current_facing: Vector3) -> Vector3:
	var best_direction := Vector3.ZERO
	var best_score := -INF
	for enemy: ForgeEnemy in enemies:
		if not is_instance_valid(enemy) or enemy.dead:
			continue
		if enemy.is_boss and boss_is_guarded():
			continue
		var offset: Vector3 = enemy.global_position - origin
		offset.y = 0.0
		var distance := offset.length()
		if distance < 0.15 or distance > 5.0:
			continue
		var direction := offset / distance
		var alignment := current_facing.normalized().dot(direction)
		if alignment < -0.2:
			continue
		# Prefer close targets but retain a small bias toward the current facing.
		var score := (5.0 - distance) + alignment * 1.15
		if score > best_score:
			best_score = score
			best_direction = direction
	return best_direction


func combat_hitstop(duration: float = 0.045, intensity: float = 0.16) -> void:
	# Brief real-time hit pause gives impacts weight without freezing UI timers.
	hitstop_serial += 1
	var serial := hitstop_serial
	Engine.time_scale = clampf(intensity, 0.08, 1.0)
	var release := get_tree().create_timer(duration, true, false, true)
	release.timeout.connect(func():
		if serial == hitstop_serial:
			Engine.time_scale = 1.0
	)


func _spawn_damage_number(origin: Vector3, amount: int, finisher: bool, hit_index: int = 0) -> void:
	var number := Label3D.new()
	number.text = str(amount)
	number.font_size = 48 if finisher else 34
	number.outline_size = 9
	number.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	number.modulate = Color(1.0, 0.68, 0.24) if finisher else Color(0.72, 0.9, 1.0)
	# Offset successive numbers in a short hit window so crowd hits remain readable.
	var lane := float(hit_index % 5) - 2.0
	var side := Vector3.UP.cross(player.facing).normalized() if is_instance_valid(player) else Vector3.RIGHT
	if side.length_squared() < 0.01:
		side = Vector3.RIGHT
	number.position = origin + Vector3.UP * 1.45 + side * lane * 0.24 + Vector3(rng.randf_range(-0.06, 0.06), 0.0, rng.randf_range(-0.06, 0.06))
	add_child(number)
	var rise := create_tween()
	rise.set_parallel(true)
	rise.tween_property(number, "position:y", number.position.y + (1.05 if finisher else 0.72), 0.52).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	rise.tween_property(number, "modulate:a", 0.0, 0.52).set_delay(0.12)
	rise.chain().tween_callback(number.queue_free)

func player_attack(origin: Vector3, direction: Vector3, reach: float, damage: int, finisher: bool = false, combo_stage: int = 1) -> void:
	_play_sfx("slash", 0.92 if finisher else rng.randf_range(0.98, 1.08))
	var active_combo_stage := combo_stage
	if is_instance_valid(player) and int(player.combo_stage) > 0:
		active_combo_stage = int(player.combo_stage)
	_spawn_slash_arc(origin, direction, finisher, active_combo_stage)
	var active_enemies: Array[ForgeEnemy] = enemies.duplicate()
	var confirmed_hits := 0
	for enemy: ForgeEnemy in active_enemies:
		if not is_instance_valid(enemy):
			enemies.erase(enemy)
			continue
		# A guarded boss is a deliberate no-damage target: don't award fake
		# combo hits, hit-stop or aim-assist feedback through the royal ward.
		if enemy.is_boss and boss_is_guarded():
			continue
		var offset: Vector3 = enemy.global_position - origin
		offset.y = 0.0
		var distance: float = offset.length()
		if distance <= reach and (distance < 0.1 or direction.dot(offset.normalized()) > 0.12):
			var knock: Vector3 = offset.normalized()
			enemy.take_hit(damage, knock * (2.0 if finisher else 1.0))
			_spawn_damage_number(enemy.global_position, damage, finisher, confirmed_hits)
			confirmed_hits += 1
			combo_count += 1
			combo_timer = 2.2
			camera_shake = maxf(camera_shake, 0.34 if finisher else 0.12)
			if finisher:
				camera_fov_kick = maxf(camera_fov_kick, 3.0)
			_spawn_burst(enemy.global_position + Vector3.UP, Color(1.0, 0.48, 0.16) if finisher else Color(0.2, 0.7, 1.0), 16 if finisher else 7)
	# One attack is one impact beat. Aggregate the targets so a wide finisher
	# does not repeatedly reset hit-stop and weaken its own impact pause.
	if confirmed_hits > 0:
		# A single layered impact cue keeps multi-target swings punchy without
		# stacking several identical sound voices on top of one another.
		var impact_pitch := 0.84 if finisher else (0.92 if confirmed_hits > 1 else rng.randf_range(0.96, 1.12))
		_play_sfx("impact", impact_pitch)
		combat_hitstop(0.065 if finisher else 0.038, 0.12 if finisher else 0.22)

func _enemy_death_impact(origin: Vector3, variant: int) -> void:
	var soul_color := Color(0.16, 0.62, 1.0)
	if variant == 1:
		soul_color = Color(0.16, 0.82, 1.0)
	elif variant == 2:
		soul_color = Color(1.0, 0.34, 0.075)
	elif variant == 3:
		soul_color = Color(0.62, 0.25, 1.0)
	_spawn_burst(origin + Vector3.UP * 0.85, soul_color, 18)
	var soul_ring := MeshInstance3D.new()
	soul_ring.name = "SoulReleaseRing"
	var ring_mesh := TorusMesh.new()
	ring_mesh.inner_radius = 0.28
	ring_mesh.outer_radius = 0.39
	ring_mesh.rings = 8
	ring_mesh.ring_segments = 32
	var ring_mat := StandardMaterial3D.new()
	ring_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	ring_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ring_mat.albedo_color = Color(soul_color.r, soul_color.g, soul_color.b, 0.82)
	ring_mat.emission_enabled = true
	ring_mat.emission = soul_color
	ring_mat.emission_energy_multiplier = 1.8
	ring_mesh.material = ring_mat
	soul_ring.mesh = ring_mesh
	soul_ring.position = Vector3(origin.x, 0.12, origin.z)
	soul_ring.scale = Vector3.ONE * 0.35
	add_child(soul_ring)
	var release := create_tween()
	release.tween_property(soul_ring, "scale", Vector3.ONE * 2.7, 0.38).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	release.parallel().tween_property(ring_mat, "albedo_color:a", 0.0, 0.38)
	release.tween_callback(soul_ring.queue_free)

func _boss_death_impact(origin: Vector3) -> void:
	# A final, readable arena-wide punctuation mark for the five-wave run.
	combat_hitstop(0.14, 0.24)
	camera_shake = maxf(camera_shake, 0.92)
	camera_fov_kick = maxf(camera_fov_kick, 8.0)
	var finale_color: Color = [Color(1.0, 0.20, 0.035), Color(0.04, 0.68, 0.92), Color(0.88, 0.035, 0.18)][_current_boss_chapter()]
	_spawn_burst(origin + Vector3.UP * 1.5, finale_color, 52)
	_spawn_burst(origin + Vector3.UP * 1.2, finale_color.lightened(0.52), 34)
	var ring := MeshInstance3D.new()
	var ring_mesh := TorusMesh.new()
	ring_mesh.inner_radius = 0.78
	ring_mesh.outer_radius = 1.08
	ring_mesh.rings = 10
	ring_mesh.ring_segments = 72
	var ring_material := StandardMaterial3D.new()
	ring_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	ring_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ring_material.albedo_color = Color(finale_color.r, finale_color.g, finale_color.b, 0.86)
	ring_material.emission_enabled = true
	ring_material.emission = finale_color
	ring_material.emission_energy_multiplier = 3.2
	ring_mesh.material = ring_material
	ring.mesh = ring_mesh
	ring.position = Vector3(origin.x, 0.14, origin.z)
	ring.scale = Vector3.ONE * 0.25
	add_child(ring)
	var collapse := create_tween()
	collapse.tween_property(ring, "scale", Vector3.ONE * 8.5, 0.72).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	collapse.parallel().tween_property(ring_material, "albedo_color:a", 0.0, 0.72)
	collapse.tween_callback(ring.queue_free)

func enemy_killed(enemy: ForgeEnemy) -> void:
	enemies.erase(enemy)
	total_kills += 1
	forge_shards += 12 if enemy.is_boss else 2
	if not enemy.is_boss:
		_enemy_death_impact(enemy.global_position, enemy.enemy_variant)
	if is_instance_valid(player) and soul_leech > 0 and not enemy.is_boss:
		player.heal(soul_leech)
	if enemy.is_royal_guard and not boss_is_guarded():
		_play_sfx("dodge", 0.76)
		message_label.text = "THE KING'S WARD IS BROKEN\nNOW STRIKE THE HOLLOW KING"
		message_label.add_theme_color_override("font_color", Color(1.0, 0.62, 0.24))
		get_tree().create_timer(1.8).timeout.connect(func():
			if is_instance_valid(message_label) and game_state == "playing":
				message_label.text = ""
				message_label.add_theme_color_override("font_color", Color(0.88, 0.93, 1.0))
		)
	if enemy.is_boss:
		boss_defeated = true
		_boss_death_impact(enemy.global_position)
		boss_bar.visible = false
		boss_status_label.visible = false
		message_label.text = "%s HAS FALLEN\nTHE FORGE REMEMBERS" % CAMPAIGN_WORLD_SCRIPT.chapter_boss(_current_boss_chapter())
		get_tree().create_timer(2.4).timeout.connect(func():
			if game_state == "playing": message_label.text = ""
		)
		if is_instance_valid(player):
			player.heal(100)
			player.attack_damage += 8
			player.max_health += 20
			player.health = player.max_health
			_on_health_changed(player.health, player.max_health)
	if is_instance_valid(player) and not enemy.is_boss and rng.randf() < 0.28:
		_spawn_healing_shard(enemy.global_position + Vector3.UP * 0.35)

func _spawn_healing_shard(spawn_position: Vector3) -> void:
	# A visible, short-lived recovery pickup replaces invisible random healing.
	var shard := Node3D.new()
	shard.position = spawn_position
	add_child(shard)
	var area := Area3D.new()
	area.collision_layer = 0
	area.collision_mask = 1
	var collision := CollisionShape3D.new()
	var sphere_shape := SphereShape3D.new()
	sphere_shape.radius = 1.05
	collision.shape = sphere_shape
	area.add_child(collision)
	shard.add_child(area)
	var crystal := MeshInstance3D.new()
	var crystal_mesh := SphereMesh.new()
	crystal_mesh.radius = 0.25
	crystal_mesh.height = 0.58
	var crystal_material := StandardMaterial3D.new()
	crystal_material.albedo_color = Color(0.12, 0.92, 0.68)
	crystal_material.emission_enabled = true
	crystal_material.emission = Color(0.04, 1.0, 0.62)
	crystal_material.emission_energy_multiplier = 2.4
	crystal_material.metallic = 0.28
	crystal_material.roughness = 0.22
	crystal_mesh.material = crystal_material
	crystal.mesh = crystal_mesh
	crystal.position.y = 0.48
	shard.add_child(crystal)
	var halo := MeshInstance3D.new()
	var halo_mesh := TorusMesh.new()
	halo_mesh.inner_radius = 0.30
	halo_mesh.outer_radius = 0.39
	halo_mesh.ring_segments = 32
	halo_mesh.rings = 8
	halo_mesh.material = crystal_material
	halo.mesh = halo_mesh
	halo.position.y = 0.32
	shard.add_child(halo)
	var bob := shard.create_tween().set_loops()
	bob.tween_property(shard, "position:y", spawn_position.y + 0.32, 0.58).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	bob.tween_property(shard, "position:y", spawn_position.y, 0.58).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	var spin := shard.create_tween().set_loops()
	spin.tween_property(shard, "rotation:y", TAU, 2.4).from(0.0)
	area.body_entered.connect(func(body: Node3D):
		if body != player or not is_instance_valid(player):
			return
		player.heal(18)
		_play_sfx("dodge", 1.18)
		_spawn_burst(shard.global_position + Vector3.UP * 0.45, Color(0.08, 1.0, 0.62), 12)
		shard.queue_free()
	)
	get_tree().create_timer(12.0).timeout.connect(func():
		if is_instance_valid(shard):
			shard.queue_free()
	)

func _on_health_changed(current: int, maximum: int) -> void:
	health_bar.max_value = maximum
	health_bar.value = current
	status_label.text = "VITALITY  %d / %d" % [current, maximum]

func _on_player_died() -> void:
	if game_state != "playing":
		return
	_set_gameplay_controls_visible(false)
	game_state = "over"
	_save_run()
	_show_result_panel("THE FORGE FALLS", "Souls claimed: %d\nYou reached wave %d.\nThe flame is not extinguished." % [total_kills, wave], "RISE AGAIN")

func _win_game() -> void:
	if game_state == "won":
		return
	game_state = "won"
	_save_run()
	if game_mode == "story" and story_chapter < 2:
		unlocked_chapter = maxi(unlocked_chapter, story_chapter + 1)
		_save_run()
		var next_name := CAMPAIGN_WORLD_SCRIPT.chapter_title(story_chapter + 1)
		_show_result_panel("CHAPTER CLEARED", "%s\nThe seal is broken. A new realm lies beyond.\nSouls claimed: %d" % [next_name, total_kills], "ENTER NEXT REALM", _continue_campaign)
	elif game_mode == "story":
		unlocked_chapter = 2
		_save_run()
		_show_result_panel("THE FLAME ENDURES", "The Hollow King is silenced. The stolen flame returns to the world.\nThe three seals are restored.\nSouls claimed: %d" % total_kills, "RETURN TO THE FORGE")
	elif game_mode == "trial":
		_show_result_panel("RELIC TRIAL CONQUERED", "The elite gauntlet is broken. The relic is yours.\nSouls claimed: %d" % total_kills, "RETURN TO THE FORGE")
	elif game_mode == "eclipse_siege":
		_show_result_panel("ECLIPSE SIEGE SURVIVED", "Both seal gates are broken. The ten-wave gauntlet is complete.\nSouls claimed: %d" % total_kills, "RETURN TO THE FORGE")
	elif game_mode == "survival":
		_show_result_panel("RIFT SURVIVED", "%s has fallen. The five-wave hold is complete.\nSouls claimed: %d" % [CAMPAIGN_WORLD_SCRIPT.chapter_boss(_current_boss_chapter()), total_kills], "RETURN TO THE FORGE")
	else:
		_show_result_panel("BOSS RUSH CONQUERED", "The Hollow King has fallen.\nSouls claimed: %d\nBest wave: %d" % [total_kills, best_wave], "RUN AGAIN")

func _continue_campaign() -> void:
	# Hide the realm swap behind a short, chapter-colored blackout.
	story_chapter = mini(2, story_chapter + 1)
	_set_gameplay_controls_visible(false)
	var fade := ColorRect.new()
	fade.name = "CampaignTransitionFade"
	fade.color = Color(0.012, 0.006, 0.022, 0.0)
	fade.mouse_filter = Control.MOUSE_FILTER_STOP
	fade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	fade.z_index = 100
	hud.add_child(fade)
	var transition := create_tween()
	transition.tween_property(fade, "color:a", 1.0, 0.28).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
	transition.tween_callback(func():
		_build_world(story_chapter)
		if is_instance_valid(player):
			player.global_position = Vector3(0.0, 0.2, 5.0)
			player.velocity = Vector3.ZERO
			player.facing = Vector3.FORWARD
	)
	transition.tween_property(fade, "color:a", 0.0, 0.72).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	transition.tween_callback(func():
		_finish_campaign_transition(fade)
	)

func _finish_campaign_transition(fade: ColorRect) -> void:
	if is_instance_valid(fade):
		fade.queue_free()
	if is_instance_valid(result_panel):
		result_panel.queue_free()
	game_state = "playing"
	_set_gameplay_controls_visible(true)
	boss_defeated = false
	boss_spawned = false
	forge_hazard_active = false
	forge_hazard_timer = 0.0
	forge_hazard_cooldown = 9.0
	forge_hazard_position = Vector3.ZERO
	if is_instance_valid(forge_hazard_marker):
		forge_hazard_marker.queue_free()
	forge_hazard_marker = null
	wave_remaining = 0
	spawn_timer = 0.0
	wave = 0
	wave_transition = false
	player.dash_time = 0.0
	player.dash_cooldown = 0.0
	player.special_cooldown = 0.0
	player.invulnerable_time = 0.0
	player.perfect_dodge_lockout = 0.0
	player.riposte_bonus = 0.0
	player.combo_stage = 0
	player.combo_chain_timer = 0.0
	player.attack_cooldown = 0.0
	player.heal(999)
	_start_wave()

func _show_result_panel(heading: String, details: String, button_text: String, next_action: Callable = Callable()) -> void:
	_set_gameplay_controls_visible(false)
	boss_bar.visible = false
	boss_status_label.visible = false
	message_label.text = ""
	if is_instance_valid(result_panel):
		result_panel.queue_free()
	result_panel = PanelContainer.new()
	var result_viewport := get_viewport().get_visible_rect().size
	var result_compact := result_viewport.x < 620.0 or result_viewport.y < 620.0
	var result_width := minf(460.0, maxf(260.0, result_viewport.x - 28.0))
	var result_height := 250.0 if result_compact else 252.0
	result_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	result_panel.offset_left = -result_width * 0.5
	result_panel.offset_top = -result_height * 0.5
	result_panel.offset_right = result_width * 0.5
	result_panel.offset_bottom = result_height * 0.5
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.018, 0.03, 0.06, 0.96)
	style.border_color = Color(0.12, 0.48, 0.82, 0.95)
	style.set_border_width_all(2)
	style.set_corner_radius_all(12)
	style.content_margin_left = 14 if result_compact else 24
	style.content_margin_right = 14 if result_compact else 24
	style.content_margin_top = 14 if result_compact else 18
	style.content_margin_bottom = 14 if result_compact else 18
	result_panel.add_theme_stylebox_override("panel", style)
	hud.add_child(result_panel)
	var stack := VBoxContainer.new()
	stack.alignment = BoxContainer.ALIGNMENT_CENTER
	stack.add_theme_constant_override("separation", 12)
	result_panel.add_child(stack)
	var title := Label.new()
	title.text = heading
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 19 if result_compact else 25)
	title.add_theme_color_override("font_color", Color(0.65, 0.86, 1.0))
	stack.add_child(title)
	var detail := Label.new()
	detail.text = details
	detail.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	detail.add_theme_font_size_override("font_size", 13 if result_compact else 17)
	detail.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	detail.add_theme_color_override("font_color", Color(0.88, 0.92, 1.0))
	stack.add_child(detail)
	var again := Button.new()
	again.text = button_text
	again.custom_minimum_size = Vector2(minf(220.0, result_width - 36.0), 46 if result_compact else 48)
	var result_action: Callable = next_action if next_action.is_valid() else (_run_again if button_text in ["RUN AGAIN", "RISE AGAIN"] else _restart_game)
	again.pressed.connect(result_action)
	stack.add_child(again)

func _load_save() -> void:
	var data := ConfigFile.new()
	if data.load(save_path) == OK:
		best_wave = int(data.get_value("records", "best_wave", 0))
		best_souls = int(data.get_value("records", "best_souls", 0))
		unlocked_chapter = clampi(int(data.get_value("records", "unlocked_chapter", 0)), 0, 2)
		forge_shards = maxi(0, int(data.get_value("mastery", "forge_shards", 0)))
		blade_mastery_rank = clampi(int(data.get_value("mastery", "blade_rank", 0)), 0, 5)
		vitality_mastery_rank = clampi(int(data.get_value("mastery", "vitality_rank", 0)), 0, 5)
		dash_mastery_rank = clampi(int(data.get_value("mastery", "dash_rank", 0)), 0, 5)
		sound_enabled = bool(data.get_value("settings", "sound_enabled", true))
		screen_shake_enabled = bool(data.get_value("settings", "screen_shake_enabled", true))
		reduced_effects_enabled = bool(data.get_value("settings", "reduced_effects_enabled", false))

func _save_run() -> void:
	best_wave = maxi(best_wave, wave)
	best_souls = maxi(best_souls, total_kills)
	var data := ConfigFile.new()
	data.set_value("records", "best_wave", best_wave)
	data.set_value("records", "best_souls", best_souls)
	data.set_value("records", "unlocked_chapter", unlocked_chapter)
	data.set_value("mastery", "forge_shards", forge_shards)
	data.set_value("mastery", "blade_rank", blade_mastery_rank)
	data.set_value("mastery", "vitality_rank", vitality_mastery_rank)
	data.set_value("mastery", "dash_rank", dash_mastery_rank)
	data.set_value("settings", "sound_enabled", sound_enabled)
	data.set_value("settings", "screen_shake_enabled", screen_shake_enabled)
	data.set_value("settings", "reduced_effects_enabled", reduced_effects_enabled)
	data.save(save_path)

func _save_settings() -> void:
	var data := ConfigFile.new()
	data.load(save_path)
	data.set_value("settings", "sound_enabled", sound_enabled)
	data.set_value("settings", "screen_shake_enabled", screen_shake_enabled)
	data.set_value("settings", "reduced_effects_enabled", reduced_effects_enabled)
	data.save(save_path)

func _run_again() -> void:
	if is_instance_valid(player):
		player.queue_free()
	player = null
	for enemy: ForgeEnemy in enemies:
		if is_instance_valid(enemy):
			enemy.queue_free()
	enemies.clear()
	if is_instance_valid(result_panel):
		result_panel.queue_free()
	result_panel = null
	if is_instance_valid(upgrade_panel):
		upgrade_panel.queue_free()
	upgrade_panel = null
	var restart_chapter := 0 if game_mode == "eclipse_siege" else story_chapter
	_start_game(restart_chapter, game_mode)

func _restart_game() -> void:
	get_tree().reload_current_scene()
