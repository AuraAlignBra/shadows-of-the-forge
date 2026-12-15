extends CharacterBody3D
class_name ForgeEnemy

const SURFACES = preload("res://scripts/surface_factory.gd")
const ORC_BRUTE_SCENE = preload("res://assets/models/quaternius-orc-brute.glb")
const DEMON_FIEND_SCENE = preload("res://assets/models/quaternius-demon-fiend.glb")

var target: Node3D
var game: Node3D
var health := 68
var speed := 2.7
var damage := 10
var attack_timer := 0.0
var attack_windup := 0.0
var stagger_timer := 0.0
var dead := false
var tint := Color(0.36, 0.12, 0.19)
var is_boss := false
var is_royal_guard := false
var enemy_variant := 0
var animation_clock := 0.0
var torso_visual: MeshInstance3D
var arm_visuals: Array[MeshInstance3D] = []
var leg_visuals: Array[MeshInstance3D] = []
var hit_flash := 0.0
var base_tint := Color.WHITE
var body_material: StandardMaterial3D
var boss_phase := 1
var boss_max_health := 520
var ward_visual: MeshInstance3D
var furnace_core_visual: MeshInstance3D
var furnace_rim_visual: MeshInstance3D
var boss_attack_count := 0
var boss_charge_time := 0.0
var boss_charge_direction := Vector3.ZERO
var boss_charge_hit := false
var ranged_aim_position := Vector3.ZERO
var imported_model: Node3D
var imported_animation: AnimationPlayer
var separation_refresh_timer := 0.0
var cached_separation := Vector3.ZERO

func setup(player: Node3D, owner_game: Node3D, strength: int = 0, boss: bool = false, variant: int = 0) -> void:
	target = player
	game = owner_game
	is_boss = boss
	enemy_variant = variant
	if is_boss:
		match enemy_variant:
			0: # Cinder Warden — relentless, aggressive opener.
				health = 520
				damage = 24
				speed = 2.45
				tint = Color(0.32, 0.075, 0.025)
			1: # Drowned Matriarch — heavier armor and punishing control.
				health = 610
				damage = 22
				speed = 1.95
				tint = Color(0.025, 0.20, 0.25)
			_: # Hollow King — final, most dangerous incarnation.
				health = 700
				damage = 25
				speed = 2.2
				tint = Color(0.16, 0.035, 0.12)
	if is_boss:
		boss_max_health = health
	if not is_boss:
		health += strength * 12
		damage += strength * 2
		speed += minf(0.8, strength * 0.12)
		if enemy_variant == 1:
			health = int(health * 0.72)
			speed += 1.8
			damage = maxi(7, damage - 2)
			tint = Color(0.12, 0.28, 0.48)
		elif enemy_variant == 2:
			health += 65
			speed = maxf(1.5, speed - 0.8)
			damage += 5
			tint = Color(0.42, 0.19, 0.07)
		elif enemy_variant == 3:
			health = int(health * 0.78)
			speed = maxf(2.4, speed - 0.15)
			damage = maxi(7, damage - 2)
			tint = Color(0.24, 0.12, 0.43)
	_build_enemy()
	if is_boss:
		_build_boss_signature()

func _build_boss_signature() -> void:
	var color := Color(1.0, 0.18, 0.025) if enemy_variant == 0 else (Color(0.04, 0.68, 0.9) if enemy_variant == 1 else Color(0.82, 0.025, 0.16))
	if enemy_variant == 1:
		var halo := MeshInstance3D.new()
		halo.name = "MatriarchTideHalo"
		var halo_mesh := TorusMesh.new()
		halo_mesh.inner_radius = 1.18
		halo_mesh.outer_radius = 1.34
		halo_mesh.rings = 10
		halo_mesh.ring_segments = 56
		var halo_mat := StandardMaterial3D.new()
		halo_mat.albedo_color = Color(color.r, color.g, color.b, 0.72)
		halo_mat.emission_enabled = true
		halo_mat.emission = color
		halo_mat.emission_energy_multiplier = 1.7
		halo_mesh.material = halo_mat
		halo.mesh = halo_mesh
		halo.position = Vector3(0.0, 2.7, 0.12)
		halo.rotation.x = PI * 0.5
		halo.add_to_group("boss_signature_animated")
		add_child(halo)
		var halo_orbit := halo.create_tween().set_loops()
		halo_orbit.tween_property(halo, "rotation:y", TAU, 18.0).from(halo.rotation.y).set_trans(Tween.TRANS_LINEAR)
		for i in range(5):
			var fin := MeshInstance3D.new()
			fin.name = "MatriarchTideFin"
			var fin_mesh := PrismMesh.new()
			fin_mesh.size = Vector3(0.38, 1.35 + float(i % 2) * 0.3, 0.32)
			var fin_mat := SURFACES.make_material(color.darkened(0.18), 0.32, 0.62, 2600 + i, 0.8)
			fin_mesh.material = fin_mat
			fin.mesh = fin_mesh
			var angle := TAU * float(i) / 5.0
			fin.position = Vector3(cos(angle) * 0.95, 2.45 + float(i % 2) * 0.22, sin(angle) * 0.72)
			fin.rotation.z = cos(angle) * 0.32
			fin.add_to_group("boss_signature_animated")
			add_child(fin)
			var fin_sway := fin.create_tween().set_loops()
			var fin_base_y := fin.position.y
			fin_sway.tween_property(fin, "position:y", fin_base_y + 0.11, 1.35 + float(i % 3) * 0.18).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
			fin_sway.parallel().tween_property(fin, "rotation:z", fin.rotation.z + 0.08, 1.35 + float(i % 3) * 0.18).set_trans(Tween.TRANS_SINE)
			fin_sway.tween_property(fin, "position:y", fin_base_y - 0.04, 1.35 + float(i % 3) * 0.18).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	else:
		var shard_count := 5 if enemy_variant == 0 else 7
		for i in range(shard_count):
			var shard := MeshInstance3D.new()
			shard.name = ("CinderCrownShard_%d" if enemy_variant == 0 else "HollowKingCrownShard_%d") % i
			var shard_mesh := PrismMesh.new()
			shard_mesh.size = Vector3(0.34, 1.0 + float(i % 3) * 0.36, 0.34)
			shard_mesh.material = SURFACES.make_material(color, 0.34, 0.68, 2700 + enemy_variant * 20 + i, 0.9)
			shard.mesh = shard_mesh
			var angle := TAU * float(i) / float(shard_count)
			shard.position = Vector3(cos(angle) * 0.78, 3.85 + float(i % 2) * 0.12, sin(angle) * 0.78)
			shard.rotation.z = cos(angle) * 0.22
			shard.add_to_group("boss_signature_animated")
			add_child(shard)
			# The crown levitates in staggered rhythms, giving each guardian a living silhouette.
			var shard_float := shard.create_tween().set_loops()
			var shard_home_y := shard.position.y
			var shard_lift := 0.12 + float(i % 3) * 0.035
			var shard_duration := 1.45 + float(i % 4) * 0.16
			shard_float.tween_property(shard, "position:y", shard_home_y + shard_lift, shard_duration).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
			shard_float.parallel().tween_property(shard, "rotation:y", shard.rotation.y + 0.28, shard_duration).set_trans(Tween.TRANS_SINE)
			shard_float.tween_property(shard, "position:y", shard_home_y - shard_lift * 0.45, shard_duration).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)

func _build_enemy() -> void:
	var torso := MeshInstance3D.new()
	torso_visual = torso
	var mesh := CapsuleMesh.new()
	mesh.radius = 0.58 if not is_boss else 1.05
	mesh.height = 1.85 if not is_boss else 3.25
	var mat := SURFACES.make_material(tint, 0.48, 0.38, 91 + enemy_variant, 1.35)
	mat.emission_enabled = is_boss
	mat.emission = (Color(1.0, 0.12, 0.015) if enemy_variant == 0 else (Color(0.025, 0.62, 0.78) if enemy_variant == 1 else Color(0.45, 0.015, 0.12))) if is_boss else Color.BLACK
	mat.emission_energy_multiplier = 0.8
	mat.metallic = 0.35
	mat.roughness = 0.62
	body_material = mat.duplicate() as StandardMaterial3D
	mesh.material = body_material
	base_tint = tint
	torso.mesh = mesh
	torso.position.y = 1.0 if not is_boss else 1.65
	if not is_boss:
		if enemy_variant == 1:
			torso.scale = Vector3(0.78, 1.12, 0.82)
		elif enemy_variant == 2:
			torso.scale = Vector3(1.28, 1.0, 1.2)
	else:
		torso.scale = Vector3(1.14, 1.08, 1.12)
	add_child(torso)

	if is_boss:
		ward_visual = MeshInstance3D.new()
		var ward_mesh := TorusMesh.new()
		ward_mesh.inner_radius = 1.55
		ward_mesh.outer_radius = 1.72
		ward_mesh.rings = 10
		ward_mesh.ring_segments = 64
		var ward_material := StandardMaterial3D.new()
		ward_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		ward_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		var ward_tint := Color(1.0, 0.18, 0.025) if enemy_variant == 0 else (Color(0.06, 0.72, 0.92) if enemy_variant == 1 else Color(0.42, 0.16, 1.0))
		ward_material.albedo_color = Color(ward_tint.r, ward_tint.g, ward_tint.b, 0.34)
		ward_material.emission_enabled = true
		ward_material.emission = ward_tint
		ward_material.emission_energy_multiplier = 1.8
		ward_mesh.material = ward_material
		ward_visual.mesh = ward_mesh
		ward_visual.position.y = 0.18
		ward_visual.visible = false
		add_child(ward_visual)

	var skull := MeshInstance3D.new()
	var skull_mesh := SphereMesh.new()
	skull_mesh.radius = 0.37 if not is_boss else 0.65
	skull_mesh.height = 0.74 if not is_boss else 1.3
	var skull_mat := SURFACES.make_material(Color(0.12, 0.035, 0.06), 0.72, 0.22, 94 + enemy_variant, 1.15)
	skull_mat.emission_enabled = true
	skull_mat.emission = Color(0.65, 0.025, 0.06)
	skull_mat.emission_energy_multiplier = 1.5
	skull_mesh.material = skull_mat
	skull.mesh = skull_mesh
	skull.position = Vector3(0, 2.05 if not is_boss else 3.35, -0.03)
	add_child(skull)

	for side in [-1.0, 1.0]:
		var eye := MeshInstance3D.new()
		var eye_mesh := SphereMesh.new()
		eye_mesh.radius = 0.065
		eye_mesh.height = 0.13
		var eye_mat := StandardMaterial3D.new()
		var eye_color := Color(1.0, 0.12, 0.015) if enemy_variant == 0 else (Color(0.05, 0.72, 1.0) if enemy_variant == 1 else Color(1.0, 0.025, 0.12))
		eye_mat.albedo_color = eye_color
		eye_mat.emission_enabled = true
		eye_mat.emission = eye_color
		eye_mat.emission_energy_multiplier = 3.0
		eye_mesh.material = eye_mat
		eye.mesh = eye_mesh
		eye.position = Vector3(side * (0.14 if not is_boss else 0.27), 2.08 if not is_boss else 3.38, -0.58 if is_boss else -0.32)
		add_child(eye)


	# Broken iron shoulder plates and bone-like horns distinguish each Hollow class.
	for side in [-1.0, 1.0]:
		var plate := MeshInstance3D.new()
		var plate_mesh := BoxMesh.new()
		plate_mesh.size = Vector3(0.42, 0.28, 0.62) if not is_boss else Vector3(0.78, 0.46, 0.9)
		plate_mesh.material = SURFACES.make_material(Color(0.12, 0.13, 0.18) if enemy_variant != 2 else Color(0.31, 0.16, 0.075), 0.38, 0.72, 101 + int(side * 3) + enemy_variant, 1.2)
		plate.mesh = plate_mesh
		plate.position = Vector3(side * (0.48 if not is_boss else 0.88), 1.55 if not is_boss else 2.55, 0.02)
		plate.rotation.z = side * -0.16
		add_child(plate)
		var horn := MeshInstance3D.new()
		var horn_mesh := CylinderMesh.new()
		horn_mesh.top_radius = 0.0
		horn_mesh.bottom_radius = 0.15 if not is_boss else 0.25
		horn_mesh.height = 0.62 if not is_boss else 1.0
		horn_mesh.material = SURFACES.make_material(Color(0.24, 0.19, 0.16), 0.72, 0.12, 118, 1.0)
		horn.mesh = horn_mesh
		horn.position = Vector3(side * (0.25 if not is_boss else 0.48), 2.38 if not is_boss else 3.82, 0.0)
		horn.rotation.z = side * -0.45
		add_child(horn)


	# Arms and digitigrade lower limbs create a complete creature silhouette.
	for side in [-1.0, 1.0]:
		var arm := MeshInstance3D.new()
		var arm_mesh := CapsuleMesh.new()
		arm_mesh.radius = 0.2 if not is_boss else 0.34
		arm_mesh.height = 0.95 if not is_boss else 1.55
		arm_mesh.material = mat
		arm.mesh = arm_mesh
		arm.position = Vector3(side * (0.57 if not is_boss else 1.02), 1.05 if not is_boss else 1.85, 0.02)
		arm.rotation.z = side * -0.22
		add_child(arm)
		arm_visuals.append(arm)
		var claw := MeshInstance3D.new()
		var claw_mesh := CylinderMesh.new()
		claw_mesh.top_radius = 0.0
		claw_mesh.bottom_radius = 0.13 if not is_boss else 0.22
		claw_mesh.height = 0.42 if not is_boss else 0.7
		claw_mesh.material = SURFACES.make_material(Color(0.12, 0.10, 0.12), 0.42, 0.28, 133, 1.0)
		claw.mesh = claw_mesh
		claw.position = Vector3(side * (0.7 if not is_boss else 1.28), 0.48 if not is_boss else 0.82, -0.12)
		claw.rotation.z = PI
		add_child(claw)
		var leg := MeshInstance3D.new()
		var leg_mesh := CapsuleMesh.new()
		leg_mesh.radius = 0.22 if not is_boss else 0.38
		leg_mesh.height = 0.92 if not is_boss else 1.4
		leg_mesh.material = mat
		leg.mesh = leg_mesh
		leg.position = Vector3(side * 0.25, 0.4 if not is_boss else 0.62, 0.0)
		add_child(leg)
		leg_visuals.append(leg)


	# Layered rib cage and a heavy iron breastplate create a readable Hollow silhouette.
	var breastplate := MeshInstance3D.new()
	var breast_mesh := BoxMesh.new()
	breast_mesh.size = Vector3(0.78, 0.62, 0.22) if not is_boss else Vector3(1.42, 1.05, 0.34)
	breast_mesh.material = SURFACES.make_material(Color(0.075, 0.085, 0.12), 0.3, 0.88, 150 + enemy_variant, 1.5)
	breastplate.mesh = breast_mesh
	breastplate.position = Vector3(0.0, 1.15 if not is_boss else 1.95, -0.49 if not is_boss else -0.87)
	add_child(breastplate)
	for rib in range(3):
		var rib_bar := MeshInstance3D.new()
		var rib_mesh := BoxMesh.new()
		rib_mesh.size = Vector3(0.9, 0.055, 0.08) if not is_boss else Vector3(1.55, 0.09, 0.12)
		rib_mesh.material = SURFACES.make_material(Color(0.29, 0.12, 0.15), 0.72, 0.32, 155 + rib, 0.8)
		rib_bar.mesh = rib_mesh
		rib_bar.position = Vector3(0.0, (0.92 if not is_boss else 1.48) + rib * (0.18 if not is_boss else 0.28), -0.62 if not is_boss else -1.02)
		add_child(rib_bar)
	# A jagged spine crown makes the fifth-wave king visibly larger and more dangerous.
	if is_boss:
		for spine in range(5):
			var spike := MeshInstance3D.new()
			var spike_mesh := CylinderMesh.new()
			spike_mesh.top_radius = 0.0
			spike_mesh.bottom_radius = 0.28
			spike_mesh.height = 1.35 + float(spine % 2) * 0.5
			spike_mesh.material = SURFACES.make_material(Color(0.17, 0.075, 0.12), 0.58, 0.42, 160 + spine, 1.1)
			spike.mesh = spike_mesh
			spike.position = Vector3((float(spine) - 2.0) * 0.42, 3.35, 0.34)
			spike.rotation.z = (float(spine) - 2.0) * -0.18
			add_child(spike)
	# Weapons and claw gauntlets are attached to each forearm, not floating beside it.
	for side in [-1.0, 1.0]:
		var weapon := MeshInstance3D.new()
		var weapon_mesh := BoxMesh.new()
		weapon_mesh.size = Vector3(0.12, 1.05 if not is_boss else 1.65, 0.16)
		weapon_mesh.material = SURFACES.make_material(Color(0.28, 0.29, 0.34), 0.25, 0.92, 170, 1.0)
		weapon.mesh = weapon_mesh
		weapon.position = Vector3(side * (0.73 if not is_boss else 1.35), 0.38 if not is_boss else 0.62, -0.12)
		weapon.rotation.z = side * -0.22
		add_child(weapon)
		var pommel := MeshInstance3D.new()
		var pommel_mesh := SphereMesh.new()
		pommel_mesh.radius = 0.13 if not is_boss else 0.2
		pommel_mesh.height = 0.26 if not is_boss else 0.4
		pommel_mesh.material = weapon_mesh.material
		pommel.mesh = pommel_mesh
		pommel.position = weapon.position + Vector3(0.0, -0.58 if not is_boss else -0.88, 0.0)
		add_child(pommel)

	var collision := CollisionShape3D.new()
	var shape := CapsuleShape3D.new()
	shape.radius = 0.55 if not is_boss else 0.95
	shape.height = 1.9 if not is_boss else 3.2
	collision.shape = shape
	collision.position.y = 0.95 if not is_boss else 1.6
	add_child(collision)
	var has_imported_model := _build_imported_model()
	if is_boss or not has_imported_model:
		_build_archetype_details()
	elif enemy_variant == 2:
		_build_orc_furnace_detail()
		# Keep the rigged Quaternius brute, then layer our bespoke siege armor over it.
		_build_archetype_details()

func _build_imported_model() -> bool:
	if not is_boss and enemy_variant != 2:
		return false
	# Use imported, textured GLB characters; the Drowned Matriarch gets the heavier orc silhouette.
	for child in get_children():
		if child is MeshInstance3D and child != ward_visual:
			child.visible = false
	var packed_model: PackedScene = ORC_BRUTE_SCENE if (not is_boss or enemy_variant == 1) else DEMON_FIEND_SCENE
	imported_model = packed_model.instantiate() as Node3D
	if not is_instance_valid(imported_model):
		return false
	imported_model.name = "ImportedCombatant"
	var model_scale := 1.08 if is_boss else 0.68
	imported_model.scale = Vector3.ONE * model_scale
	add_child(imported_model)
	var tint := Color(0.52, 0.22, 0.22) if is_boss else Color(0.46, 0.58, 0.46)
	for child in imported_model.find_children("*", "MeshInstance3D", true, false):
		var mesh_instance := child as MeshInstance3D
		if mesh_instance.mesh == null:
			continue
		for surface_index in range(mesh_instance.mesh.get_surface_count()):
			var source_material := mesh_instance.get_active_material(surface_index)
			if source_material is StandardMaterial3D:
				var styled := (source_material as StandardMaterial3D).duplicate() as StandardMaterial3D
				styled.albedo_color = styled.albedo_color * tint
				styled.metallic = maxf(styled.metallic, 0.18)
				styled.roughness = clampf(styled.roughness * 0.78, 0.24, 0.82)
				mesh_instance.set_surface_override_material(surface_index, styled)
	imported_animation = imported_model.find_child("AnimationPlayer", true, false) as AnimationPlayer
	if is_instance_valid(imported_animation) and imported_animation.has_animation("Idle"):
		imported_animation.play("Idle")
	return true

func _build_orc_furnace_detail() -> void:
	var core := MeshInstance3D.new()
	core.name = "OrcFurnaceCore"
	var core_mesh := SphereMesh.new()
	core_mesh.radius = 0.24
	core_mesh.height = 0.48
	var core_mat := StandardMaterial3D.new()
	core_mat.albedo_color = Color(0.95, 0.18, 0.025)
	core_mat.emission_enabled = true
	core_mat.emission = Color(1.0, 0.055, 0.008)
	core_mat.emission_energy_multiplier = 3.1
	core.mesh = core_mesh
	core.material_override = core_mat
	core.position = Vector3(0.0, 1.42, -0.7)
	add_child(core)
	var rim := MeshInstance3D.new()
	var rim_mesh := TorusMesh.new()
	rim_mesh.inner_radius = 0.3
	rim_mesh.outer_radius = 0.36
	rim_mesh.rings = 8
	rim_mesh.ring_segments = 32
	rim_mesh.material = core_mat
	rim.mesh = rim_mesh
	rim.position = core.position
	rim.rotation.x = PI * 0.5
	add_child(rim)

func _add_archetype_part(part_name: String, mesh: Mesh, material: Material, pos: Vector3, rot: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var part := MeshInstance3D.new()
	part.name = part_name
	part.mesh = mesh
	part.material_override = material
	part.position = pos
	part.rotation = rot
	add_child(part)
	return part

func _build_archetype_details() -> void:
	if is_boss:
		var guardian_colors: Array[Color] = [Color(1.0, 0.20, 0.025), Color(0.035, 0.62, 0.78), Color(0.92, 0.025, 0.09)]
		var guardian_core_names: Array[String] = ["CinderHeartCore", "MatriarchTideHeart", "KingsFurnaceCore"]
		var guardian_rim_names: Array[String] = ["CinderHeartRim", "MatriarchTideRim", "KingsCoreRim"]
		var guardian_color: Color = guardian_colors[clampi(enemy_variant, 0, 2)]
		var core_mesh := SphereMesh.new()
		core_mesh.radius = 0.42 if enemy_variant == 1 else 0.39
		core_mesh.height = 0.84 if enemy_variant == 1 else 0.78
		var core_mat := StandardMaterial3D.new()
		core_mat.albedo_color = guardian_color.darkened(0.48)
		core_mat.metallic = 0.3 if enemy_variant == 1 else 0.22
		core_mat.roughness = 0.22 if enemy_variant == 1 else 0.24
		core_mat.emission_enabled = true
		core_mat.emission = guardian_color
		core_mat.emission_energy_multiplier = 3.8
		furnace_core_visual = _add_archetype_part(guardian_core_names[clampi(enemy_variant, 0, 2)], core_mesh, core_mat, Vector3(0.0, 1.95, -1.12))
		var core_ring_mesh := TorusMesh.new()
		core_ring_mesh.inner_radius = 0.49 if enemy_variant == 1 else 0.47
		core_ring_mesh.outer_radius = 0.58 if enemy_variant == 1 else 0.54
		core_ring_mesh.rings = 8
		core_ring_mesh.ring_segments = 36
		var core_ring_mat := StandardMaterial3D.new()
		core_ring_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		core_ring_mat.albedo_color = guardian_color.lightened(0.12)
		core_ring_mat.emission_enabled = true
		core_ring_mat.emission = guardian_color
		core_ring_mat.emission_energy_multiplier = 2.6
		furnace_rim_visual = _add_archetype_part(guardian_rim_names[clampi(enemy_variant, 0, 2)], core_ring_mesh, core_ring_mat, Vector3(0.0, 1.95, -1.17))
		if enemy_variant == 0:
			for side in [-1.0, 1.0]:
				var horn_mesh := CylinderMesh.new()
				horn_mesh.top_radius = 0.0
				horn_mesh.bottom_radius = 0.22
				horn_mesh.height = 1.45
				_add_archetype_part("CinderWardenHorn", horn_mesh, SURFACES.make_material(Color(0.24, 0.075, 0.035), 0.42, 0.66, 980, 1.2), Vector3(side * 0.82, 3.62, 0.12), Vector3(0.0, 0.0, side * -0.72))
		elif enemy_variant == 1:
			for side in [-1.0, 1.0]:
				var coral_mesh := PrismMesh.new()
				coral_mesh.size = Vector3(0.62, 1.12, 0.36)
				_add_archetype_part("MatriarchCoralShoulder", coral_mesh, SURFACES.make_material(guardian_color.darkened(0.28), 0.28, 0.62, 990, 1.0), Vector3(side * 0.82, 2.35, 0.04), Vector3(0.0, 0.0, side * -0.28))
		else:
			for side in [-1.0, 1.0]:
				var crown_blade := CylinderMesh.new()
				crown_blade.top_radius = 0.0
				crown_blade.bottom_radius = 0.2
				crown_blade.height = 1.2
				_add_archetype_part("KingsCrownBlade", crown_blade, SURFACES.make_material(Color(0.24, 0.075, 0.12), 0.48, 0.72, 960, 1.3), Vector3(side * 0.78, 3.65, 0.24), Vector3(0.0, 0.0, side * -0.62))
	elif enemy_variant == 1:
		# Swift Hollow: lean frame, swept bone fins and cold-blue tendon blades.
		var fin_mat := StandardMaterial3D.new()
		fin_mat.albedo_color = Color(0.12, 0.42, 0.64)
		fin_mat.metallic = 0.48
		fin_mat.roughness = 0.3
		fin_mat.emission_enabled = true
		fin_mat.emission = Color(0.025, 0.22, 0.72)
		fin_mat.emission_energy_multiplier = 1.6
		for side in [-1.0, 1.0]:
			var shoulder_fin := CylinderMesh.new()
			shoulder_fin.top_radius = 0.0
			shoulder_fin.bottom_radius = 0.16
			shoulder_fin.height = 0.92
			_add_archetype_part("SwiftShoulderFin", shoulder_fin, fin_mat, Vector3(side * 0.64, 1.62, 0.04), Vector3(0.0, 0.0, side * -0.72))
			var ankle_fin := CylinderMesh.new()
			ankle_fin.top_radius = 0.0
			ankle_fin.bottom_radius = 0.095
			ankle_fin.height = 0.52
			_add_archetype_part("SwiftAnkleBlade", ankle_fin, fin_mat, Vector3(side * 0.36, 0.36, -0.08), Vector3(0.0, 0.0, side * -0.5))
		var sigil_mesh := BoxMesh.new()
		sigil_mesh.size = Vector3(0.12, 0.7, 0.045)
		_add_archetype_part("SwiftHeartSigil", sigil_mesh, fin_mat, Vector3(0.0, 1.15, -0.68))
	elif enemy_variant == 3:
		# Ash Seer: a suspended soul-bow, rune bracers and a violet targeting lens.
		var seer_mat := StandardMaterial3D.new()
		seer_mat.albedo_color = Color(0.19, 0.08, 0.36)
		seer_mat.metallic = 0.68
		seer_mat.roughness = 0.24
		seer_mat.emission_enabled = true
		seer_mat.emission = Color(0.32, 0.055, 0.82)
		seer_mat.emission_energy_multiplier = 1.9
		var bow_mesh := TorusMesh.new()
		bow_mesh.inner_radius = 0.42
		bow_mesh.outer_radius = 0.52
		bow_mesh.rings = 10
		bow_mesh.ring_segments = 40
		_add_archetype_part("AshSeerSoulBow", bow_mesh, seer_mat, Vector3(0.0, 1.34, -0.82))
		var string_mesh := BoxMesh.new()
		string_mesh.size = Vector3(0.035, 0.86, 0.035)
		_add_archetype_part("AshSeerBowString", string_mesh, seer_mat, Vector3(0.0, 1.34, -0.9))
		var lens_mesh := SphereMesh.new()
		lens_mesh.radius = 0.22
		lens_mesh.height = 0.44
		var lens_mat := StandardMaterial3D.new()
		lens_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		lens_mat.albedo_color = Color(0.55, 0.16, 1.0)
		lens_mat.emission_enabled = true
		lens_mat.emission = Color(0.55, 0.08, 1.0)
		lens_mat.emission_energy_multiplier = 3.4
		_add_archetype_part("AshSeerTargetingLens", lens_mesh, lens_mat, Vector3(0.0, 1.48, -0.72))
		for side in [-1.0, 1.0]:
			var mantle_mesh := BoxMesh.new()
			mantle_mesh.size = Vector3(0.42, 0.72, 0.18)
			_add_archetype_part("AshSeerMantle", mantle_mesh, seer_mat, Vector3(side * 0.5, 1.52, 0.02), Vector3(0.0, 0.0, side * -0.18))
	elif enemy_variant == 2:
		# Brute: massive layered pauldrons, reinforced fists and a furnace chest plate.
		var iron_mat := SURFACES.make_material(Color(0.34, 0.17, 0.075), 0.42, 0.78, 970, 1.45)
		var ember_mat := StandardMaterial3D.new()
		ember_mat.albedo_color = Color(0.8, 0.19, 0.025)
		ember_mat.emission_enabled = true
		ember_mat.emission = Color(0.9, 0.075, 0.008)
		ember_mat.emission_energy_multiplier = 2.1
		for side in [-1.0, 1.0]:
			var pauldron_mesh := SphereMesh.new()
			pauldron_mesh.radius = 0.52
			pauldron_mesh.height = 0.62
			_add_archetype_part("BruteWarPauldron", pauldron_mesh, iron_mat, Vector3(side * 0.84, 1.58, -0.02), Vector3(0.0, 0.0, side * -0.18))
			var fist_mesh := CylinderMesh.new()
			fist_mesh.top_radius = 0.32
			fist_mesh.bottom_radius = 0.38
			fist_mesh.height = 0.62
			_add_archetype_part("BruteSiegeGauntlet", fist_mesh, iron_mat, Vector3(side * 0.83, 0.72, -0.18), Vector3(0.0, 0.0, PI * 0.5))
		var furnace_mesh := SphereMesh.new()
		furnace_mesh.radius = 0.24
		furnace_mesh.height = 0.48
		_add_archetype_part("BruteFurnaceEye", furnace_mesh, ember_mat, Vector3(0.0, 1.38, -0.76))
	else:
		# Standard Hollow: a broken iron reliquary set into the rib cage.
		var seal_mesh := BoxMesh.new()
		seal_mesh.size = Vector3(0.2, 0.46, 0.08)
		var seal_mat := StandardMaterial3D.new()
		var seal_color := Color(1.0, 0.16, 0.015) if enemy_variant == 0 else (Color(0.025, 0.55, 0.72) if enemy_variant == 1 else Color(0.72, 0.015, 0.045))
		seal_mat.albedo_color = seal_color
		seal_mat.emission_enabled = true
		seal_mat.emission = seal_color
		seal_mat.emission_energy_multiplier = 1.4
		_add_archetype_part("HollowReliquary", seal_mesh, seal_mat, Vector3(0.0, 1.18, -0.66))

func _update_boss_phase() -> void:
	if not is_boss or dead:
		return
	var next_phase := 3 if health <= int(float(boss_max_health) * 0.25) else (2 if health <= int(float(boss_max_health) * 0.55) else 1)
	if next_phase <= boss_phase:
		return
	boss_phase = next_phase
	speed = 2.15 + float(boss_phase - 1) * 0.72
	damage = 22 + (boss_phase - 1) * 5
	attack_timer = 0.45
	hit_flash = 1.0
	if game and game.has_method("boss_phase_changed"):
		game.boss_phase_changed(self, boss_phase)
	if game and game.has_method("boss_telegraph"):
		game.boss_telegraph(global_position, 8.1 if boss_phase == 3 else 6.0)

func _physics_process(delta: float) -> void:
	if dead or not is_instance_valid(target):
		return
	attack_timer = maxf(0.0, attack_timer - delta)
	stagger_timer = maxf(0.0, stagger_timer - delta)
	if is_boss:
		_update_boss_phase()
	if enemy_variant == 3 and not is_boss:
		_physics_process_ranged(delta)
		return
	# A committed rush is handled separately so it cannot be interrupted by
	# ordinary path steering, and contact can only deal damage once.
	if boss_charge_time > 0.0:
		boss_charge_time = maxf(0.0, boss_charge_time - delta)
		var charge_speed := 11.5 + float(boss_phase - 2) * 1.8 + (1.8 if enemy_variant == 0 else 0.0)
		velocity.x = boss_charge_direction.x * charge_speed
		velocity.z = boss_charge_direction.z * charge_speed
		rotation.y = lerp_angle(rotation.y, atan2(-boss_charge_direction.x, -boss_charge_direction.z), delta * 16.0)
		velocity.y -= 22.0 * delta
		if is_on_floor():
			velocity.y = -0.5
		move_and_slide()
		var contact_offset := target.global_position - global_position
		contact_offset.y = 0.0
		if not boss_charge_hit and contact_offset.length() <= 2.0:
			boss_charge_hit = true
			if target.has_method("take_damage"):
				target.take_damage(damage + 3)
			if game and game.has_method("boss_charge_impact"):
				game.boss_charge_impact(global_position)
		if boss_charge_time <= 0.0:
			velocity.x = 0.0
			velocity.z = 0.0
		return
	if stagger_timer > 0.0:
		velocity.x = move_toward(velocity.x, 0.0, 16.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, 16.0 * delta)
	else:
		var offset := target.global_position - global_position
		offset.y = 0.0
		var distance := offset.length()
		if distance > (4.2 if is_boss else 1.65):
			var direction := offset.normalized()
			# Enemies avoid occupying the same point. This creates readable lanes
			# around the player instead of a single overlapping damage pile.
			# Squad separation is refreshed at 8 Hz rather than every physics
			# tick. This cuts repeated neighbour scans on mobile while keeping
			# enemy spacing visually stable.
			separation_refresh_timer -= delta
			if separation_refresh_timer <= 0.0:
				separation_refresh_timer = 0.12
				cached_separation = Vector3.ZERO
				if game:
					var squad: Array = game.get("enemies")
					for other in squad:
						if other == self or not is_instance_valid(other):
							continue
						var away: Vector3 = global_position - other.global_position
						away.y = 0.0
						var gap := away.length()
						var spacing_radius := 2.15 if is_boss else 1.75
						if gap > 0.001 and gap < spacing_radius:
							cached_separation += away.normalized() * (1.0 - gap / spacing_radius)
			var separation := cached_separation
			# The swift Hollow circles before committing; the brute advances
			# directly and tries to hold the player's escape route.
			if enemy_variant == 1 and not is_boss and distance < 5.2:
				var orbit := Vector3(-direction.z, 0.0, direction.x)
				var orbit_sign := -1.0 if get_instance_id() % 2 == 0 else 1.0
				direction = (direction * 0.62 + orbit * orbit_sign * 0.78).normalized()
			var move_direction := (direction + separation * 0.9).normalized()
			velocity.x = move_direction.x * speed
			velocity.z = move_direction.z * speed
			rotation.y = lerp_angle(rotation.y, atan2(-direction.x, -direction.z), delta * 7.0)
		else:
			velocity.x = move_toward(velocity.x, 0.0, 14.0 * delta)
			velocity.z = move_toward(velocity.z, 0.0, 14.0 * delta)
			if attack_timer <= 0.0 and attack_windup <= 0.0:
				attack_timer = (2.25 - float(boss_phase - 1) * 0.34) if is_boss else (1.85 if enemy_variant == 2 else 1.35)
				attack_windup = (0.72 - float(boss_phase - 1) * 0.10) if is_boss else (0.62 if enemy_variant == 2 else 0.38)
				if is_boss:
					boss_attack_count += 1
					var charge_interval := 3 if enemy_variant == 1 else 2
					var charge_pattern := boss_phase >= 2 and boss_attack_count % charge_interval == 0
					if charge_pattern:
						var charge_aim := target.global_position - global_position
						charge_aim.y = 0.0
						boss_charge_direction = charge_aim.normalized()
						if game and game.has_method("boss_charge_telegraph"):
							game.boss_charge_telegraph(global_position, target.global_position, attack_windup)
					elif game and game.has_method("boss_telegraph"):
						game.boss_telegraph(global_position, 8.1 if boss_phase == 3 else (5.2 + float(boss_phase - 1) * 0.8), attack_windup)
				elif enemy_variant == 2 and game and game.has_method("enemy_heavy_telegraph"):
					game.enemy_heavy_telegraph(global_position, 2.9)
				elif game and game.has_method("enemy_light_telegraph"):
					game.enemy_light_telegraph(global_position, 1.85)
	if attack_windup > 0.0 and stagger_timer <= 0.0:
		# Resolve the committed telegraph even if the player has moved out of
		# melee range. The strike should miss cleanly, not freeze in mid-windup.
		attack_windup = maxf(0.0, attack_windup - delta)
		var slam_radius := 5.2 + float(boss_phase - 1) * 0.8 + (1.15 if enemy_variant == 1 else 0.0)
		var current_offset := target.global_position - global_position
		current_offset.y = 0.0
		var current_distance := current_offset.length()
		if attack_windup <= 0.0 and current_distance <= (slam_radius if is_boss else (2.9 if enemy_variant == 2 else 2.0)):
			if is_boss and boss_phase >= 2 and boss_attack_count % (3 if enemy_variant == 1 else 2) == 0:
				boss_charge_time = 0.42 + (0.10 if enemy_variant == 0 else 0.0)
				boss_charge_hit = false
				attack_timer = maxf(attack_timer, 1.15)
			elif is_boss and game and game.has_method("boss_slam"):
				game.boss_slam(global_position, slam_radius, damage + (2 if enemy_variant == 1 else 0), boss_phase)
			elif enemy_variant == 2 and game and game.has_method("enemy_heavy_slam"):
				game.enemy_heavy_slam(global_position, 2.9, damage)
			elif target.has_method("take_damage"):
				target.take_damage(damage)
			if not is_boss and enemy_variant == 1 and current_distance < 2.8 and game and game.has_method("enemy_lunge"):
				game.enemy_lunge(self, current_offset.normalized())
	velocity.y -= 22.0 * delta
	if is_on_floor():
		velocity.y = -0.5
	move_and_slide()

func _physics_process_ranged(delta: float) -> void:
	var offset := target.global_position - global_position
	offset.y = 0.0
	var distance := offset.length()
	var direction := offset.normalized() if distance > 0.001 else Vector3.FORWARD
	if stagger_timer > 0.0:
		velocity.x = move_toward(velocity.x, 0.0, 18.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, 18.0 * delta)
	elif distance > 9.0:
		velocity.x = direction.x * speed
		velocity.z = direction.z * speed
	elif distance < 5.8:
		velocity.x = -direction.x * speed * 1.15
		velocity.z = -direction.z * speed * 1.15
	else:
		velocity.x = move_toward(velocity.x, 0.0, 16.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, 16.0 * delta)
	rotation.y = lerp_angle(rotation.y, atan2(-direction.x, -direction.z), delta * 8.0)
	if stagger_timer <= 0.0:
		if attack_timer <= 0.0 and attack_windup <= 0.0 and distance <= 13.0:
			attack_timer = 2.65
			attack_windup = 0.78
			# Lock the shot to the position shown by the warning. A moving player
			# can evade the marked impact point instead of being silently tracked.
			ranged_aim_position = target.global_position
			if game and game.has_method("enemy_ranged_telegraph"):
				game.enemy_ranged_telegraph(ranged_aim_position, attack_windup)
		if attack_windup > 0.0:
			attack_windup = maxf(0.0, attack_windup - delta)
			if attack_windup <= 0.0:
				if game and game.has_method("enemy_ranged_attack"):
					game.enemy_ranged_attack(global_position, ranged_aim_position, damage)
	velocity.y -= 22.0 * delta
	if is_on_floor():
		velocity.y = -0.5
	move_and_slide()

func _process(delta: float) -> void:
	if dead:
		return
	animation_clock += delta
	hit_flash = maxf(0.0, hit_flash - delta * 3.8)
	if is_instance_valid(body_material):
		var phase_tint := base_tint
		if is_boss and boss_phase == 2:
			phase_tint = base_tint.lightened(0.16)
		elif is_boss and boss_phase == 3:
			phase_tint = base_tint.lightened(0.30)
		body_material.albedo_color = phase_tint.lerp(Color(1.0, 0.78, 0.68), hit_flash)
		if is_boss:
			var pulse := 0.85 + (sin(animation_clock * (2.0 + float(boss_phase))) + 1.0) * 0.24
			var boss_glow := Color(1.0, 0.12, 0.015) if enemy_variant == 0 else (Color(0.025, 0.62, 0.78) if enemy_variant == 1 else Color(0.45, 0.015, 0.12))
			body_material.emission = boss_glow.darkened(0.25) if boss_phase == 1 else (boss_glow if boss_phase == 2 else boss_glow.lightened(0.35))
			body_material.emission_energy_multiplier = pulse * float(boss_phase) * 0.72
	var movement := Vector2(velocity.x, velocity.z).length()
	var stride := sin(animation_clock * 8.0) * clampf(movement / maxf(speed, 0.1), 0.0, 1.4)
	var windup_pose := clampf(attack_windup / (0.72 if is_boss else 0.38), 0.0, 1.0)
	if is_instance_valid(torso_visual):
		torso_visual.position.y = (1.0 if not is_boss else 1.65) + absf(stride) * 0.06 + sin(animation_clock * 2.0) * 0.025
		torso_visual.rotation.x = -windup_pose * (0.24 if is_boss else (0.30 if enemy_variant == 2 else 0.12))
	for i in range(arm_visuals.size()):
		if is_instance_valid(arm_visuals[i]):
			arm_visuals[i].rotation.x = stride * (0.35 if i == 0 else -0.35) - windup_pose * (0.62 if is_boss else 0.35)
	for i in range(leg_visuals.size()):
		if is_instance_valid(leg_visuals[i]):
			leg_visuals[i].rotation.x = stride * (0.52 if i == 0 else -0.52)
	if is_boss and is_instance_valid(torso_visual):
		torso_visual.rotation.z = sin(animation_clock * 1.3) * 0.035
	if is_instance_valid(imported_animation):
		var model_animation := "Idle"
		if hit_flash > 0.55:
			model_animation = "HitReact"
		elif attack_windup > 0.0:
			model_animation = "Punch"
		elif movement > 0.3 or boss_charge_time > 0.0:
			model_animation = "Run"
		if imported_animation.has_animation(model_animation) and imported_animation.current_animation != model_animation:
			imported_animation.play(model_animation)
	if is_boss and is_instance_valid(furnace_core_visual):
		var core_pulse := 0.94 + (sin(animation_clock * (3.2 + float(boss_phase))) + 1.0) * 0.11
		furnace_core_visual.scale = Vector3.ONE * core_pulse
		furnace_core_visual.rotation.y = animation_clock * 0.72
	if is_boss and is_instance_valid(furnace_rim_visual):
		furnace_rim_visual.rotation.z = animation_clock * (1.1 + float(boss_phase) * 0.32)
	if is_boss and is_instance_valid(ward_visual):
		var ward_active := false
		if game and game.has_method("boss_is_guarded"):
			ward_active = game.boss_is_guarded()
		ward_visual.visible = ward_active
		if ward_active:
			ward_visual.rotation.y = animation_clock * 0.42
			var ward_pulse := 1.0 + sin(animation_clock * 3.2) * 0.045
			ward_visual.scale = Vector3(ward_pulse, 1.0, ward_pulse)

func take_hit(amount: int, knockback: Vector3) -> void:
	if dead:
		return
	# The Hollow King cannot be damaged while either royal sentinel remains.
	if is_boss and game and game.has_method("boss_is_guarded") and game.boss_is_guarded():
		hit_flash = 0.35
		return
	health -= amount
	hit_flash = 1.0
	# A clean player hit interrupts ordinary enemy commitment, rewarding
	# pressure and combo timing. Bosses resist the interrupt but still flinch.
	if attack_windup > 0.0:
		if is_boss:
			attack_windup = maxf(0.0, attack_windup - 0.10)
		else:
			attack_windup = 0.0
			attack_timer = maxf(attack_timer, 0.32)
	if is_instance_valid(imported_animation) and imported_animation.has_animation("HitReact"):
		imported_animation.play("HitReact")
	stagger_timer = maxf(stagger_timer, 0.12 if is_boss else 0.24)
	velocity += knockback * (2.2 if is_boss else 5.0)
	if health > 0:
		var impact_tween := create_tween()
		impact_tween.tween_property(self, "scale", Vector3(1.055, 0.94, 1.055), 0.055).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		impact_tween.tween_property(self, "scale", Vector3.ONE, 0.13).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
		if is_instance_valid(torso_visual):
			torso_visual.rotation.z = 0.12 if knockback.x > 0.0 else -0.12
			impact_tween.parallel().tween_property(torso_visual, "rotation:z", 0.0, 0.16).set_trans(Tween.TRANS_CUBIC)
	if health <= 0:
		dead = true
		set_physics_process(false)
		set_process(false)
		if game and game.has_method("enemy_killed"):
			game.enemy_killed(self)
		if is_instance_valid(imported_animation) and imported_animation.has_animation("Death"):
			imported_animation.play("Death")
		var death_tween := create_tween()
		var death_duration := 0.72 if is_instance_valid(imported_model) else 0.24
		death_tween.tween_property(self, "scale", Vector3(0.01, 0.01, 0.01), death_duration).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
		death_tween.parallel().tween_property(self, "rotation:z", rotation.z + 0.55, death_duration)
		death_tween.tween_callback(queue_free)
