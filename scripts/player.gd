extends CharacterBody3D

const SURFACES = preload("res://scripts/surface_factory.gd")

signal health_changed(current: int, maximum: int)
signal died

const SPEED := 7.2
const DASH_SPEED := 17.0
const ATTACK_RANGE := 3.15
const STARTING_ATTACK_DAMAGE := 34

var max_health := 100
var health := 100
var attack_cooldown := 0.0
var attack_buffer_time := 0.0
const ATTACK_BUFFER_DURATION := 0.18
var special_cooldown := 0.0
var attack_damage := STARTING_ATTACK_DAMAGE
var movement_bonus := 0.0
var dash_cooldown := 0.0
var dash_cooldown_duration := 1.1
var special_cooldown_duration := 7.0
var special_radius_bonus := 0.0
var special_damage_bonus := 0
var dash_time := 0.0
var invulnerable_time := 0.0
var perfect_dodge_lockout := 0.0
var riposte_bonus := 0.0
var facing := Vector3.FORWARD
var game: Node3D
var blade: MeshInstance3D
var blade_pivot: Node3D
var body_root: Node3D
var dash_ring: MeshInstance3D
var dash_ring_material: StandardMaterial3D
var dash_ring_tween: Tween
var body_visual: MeshInstance3D
var body_flash_material: StandardMaterial3D
var cape_visual: MeshInstance3D
var head_visual: MeshInstance3D
var arm_parts: Array[MeshInstance3D] = []
var leg_parts: Array[MeshInstance3D] = []
var animation_clock := 0.0
var damage_flash := 0.0
var combo_stage := 0
var combo_chain_timer := 0.0
var combo_window_bonus := 0.0
var attack_step_time := 0.0
var attack_step_speed := 0.0
var attack_pose := 0.0

func _ready() -> void:
	_build_body()

func _make_forged_blade_mesh() -> ArrayMesh:
	# A tapered diamond-section blade catches light along its raised central ridge.
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var left := Vector3(-0.16, 0.0, 0.0)
	var right := Vector3(0.16, 0.0, 0.0)
	var tip := Vector3(0.0, 1.28, 0.0)
	var front_ridge := Vector3(0.0, 0.08, 0.065)
	var back_ridge := Vector3(0.0, 0.08, -0.065)
	var faces: Array[PackedVector3Array] = [
		PackedVector3Array([left, tip, front_ridge]), PackedVector3Array([front_ridge, tip, right]),
		PackedVector3Array([left, back_ridge, tip]), PackedVector3Array([back_ridge, right, tip]),
		PackedVector3Array([left, front_ridge, back_ridge]), PackedVector3Array([right, back_ridge, front_ridge])
	]
	for face: PackedVector3Array in faces:
		for vertex: Vector3 in face:
			surface.add_vertex(vertex)
	surface.generate_normals()
	return surface.commit()

func _build_body() -> void:
	body_root = Node3D.new()
	add_child(body_root)
	var capsule := CapsuleMesh.new()
	capsule.radius = 0.48
	capsule.height = 1.9
	var material := SURFACES.make_material(Color(0.12, 0.16, 0.23), 0.28, 0.78, 41, 1.15)
	capsule.material = material
	var body_mesh := MeshInstance3D.new()
	body_visual = body_mesh
	body_mesh.mesh = capsule
	body_flash_material = material.duplicate() as StandardMaterial3D
	body_mesh.material_override = body_flash_material
	body_mesh.position.y = 1.0
	body_root.add_child(body_mesh)

	# A low-profile spectral wake makes every evasive dash readable on mobile.
	dash_ring = MeshInstance3D.new()
	dash_ring.name = "DashWakeRing"
	var dash_ring_mesh := TorusMesh.new()
	dash_ring_mesh.inner_radius = 0.72
	dash_ring_mesh.outer_radius = 0.79
	dash_ring_mesh.rings = 8
	dash_ring_mesh.ring_segments = 32
	dash_ring_material = StandardMaterial3D.new()
	dash_ring_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	dash_ring_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	dash_ring_material.albedo_color = Color(0.12, 0.72, 1.0, 0.0)
	dash_ring_material.emission_enabled = true
	dash_ring_material.emission = Color(0.035, 0.42, 1.0)
	dash_ring_material.emission_energy_multiplier = 2.0
	dash_ring_mesh.material = dash_ring_material
	dash_ring.mesh = dash_ring_mesh
	dash_ring.rotation.x = PI * 0.5
	dash_ring.position = Vector3(0.0, 0.12, 0.0)
	dash_ring.visible = false
	# Keep the wake outside the blinking invulnerability mesh hierarchy so its
	# readability survives the dash's own i-frame flicker.
	add_child(dash_ring)

	var head := MeshInstance3D.new()
	head_visual = head
	var head_mesh := SphereMesh.new()
	head_mesh.radius = 0.32
	head_mesh.height = 0.64
	var head_mat := SURFACES.make_material(Color(0.045, 0.065, 0.095), 0.34, 0.78, 42, 1.1)
	head_mesh.material = head_mat
	head.mesh = head_mesh
	head.position = Vector3(0, 2.02, 0)
	body_root.add_child(head)

	# Closed knight helm with brow ridge, narrow luminous eye slit and cheek guards.
	var helm := MeshInstance3D.new()
	var helm_mesh := SphereMesh.new()
	helm_mesh.radius = 0.365
	helm_mesh.height = 0.78
	helm_mesh.radial_segments = 16
	helm_mesh.rings = 8
	helm_mesh.material = SURFACES.make_material(Color(0.095, 0.13, 0.19), 0.26, 0.88, 911, 1.4)
	helm.mesh = helm_mesh
	helm.position = Vector3(0.0, 2.05, -0.035)
	body_root.add_child(helm)
	var visor := MeshInstance3D.new()
	var visor_mesh := BoxMesh.new()
	visor_mesh.size = Vector3(0.48, 0.075, 0.055)
	var visor_mat := StandardMaterial3D.new()
	visor_mat.albedo_color = Color(0.035, 0.52, 0.95)
	visor_mat.emission_enabled = true
	visor_mat.emission = Color(0.02, 0.35, 1.0)
	visor_mat.emission_energy_multiplier = 2.2
	visor.mesh = visor_mesh
	visor.material_override = visor_mat
	visor.position = Vector3(0.0, 2.08, -0.35)
	body_root.add_child(visor)
	for side in [-1.0, 1.0]:
		var cheek := MeshInstance3D.new()
		var cheek_mesh := BoxMesh.new()
		cheek_mesh.size = Vector3(0.16, 0.42, 0.18)
		cheek_mesh.material = helm_mesh.material
		cheek.mesh = cheek_mesh
		cheek.position = Vector3(side * 0.25, 1.86, -0.12)
		cheek.rotation.z = side * -0.18
		body_root.add_child(cheek)
	var crown_spike := MeshInstance3D.new()
	var spike_mesh := CylinderMesh.new()
	spike_mesh.top_radius = 0.0
	spike_mesh.bottom_radius = 0.13
	spike_mesh.height = 0.48
	spike_mesh.material = helm_mesh.material
	crown_spike.mesh = spike_mesh
	crown_spike.position = Vector3(0.0, 2.48, 0.02)
	body_root.add_child(crown_spike)

	var mantle := MeshInstance3D.new()
	var mantle_mesh := BoxMesh.new()
	mantle_mesh.size = Vector3(1.2, 0.22, 0.72)
	var mantle_mat := SURFACES.make_material(Color(0.035, 0.045, 0.075), 0.88, 0.08, 43, 0.8)
	mantle.mesh = mantle_mesh
	mantle.material_override = mantle_mat
	mantle.position = Vector3(0, 1.48, 0.08)
	body_root.add_child(mantle)

	blade_pivot = Node3D.new()
	blade_pivot.position = Vector3(0.58, 1.05, -0.12)
	body_root.add_child(blade_pivot)
	blade = MeshInstance3D.new()
	var blade_mesh := _make_forged_blade_mesh()
	var blade_mat := SURFACES.make_material(Color(0.42, 0.84, 1.0), 0.19, 0.92, 914, 0.42)
	blade_mat.emission_enabled = true
	blade_mat.emission = Color(0.035, 0.24, 0.52)
	blade_mat.emission_energy_multiplier = 0.85
	blade.mesh = blade_mesh
	blade.material_override = blade_mat
	blade.position = Vector3(0.0, 0.12, 0.0)
	blade.rotation.z = -0.2
	blade_pivot.add_child(blade)
	var fuller := MeshInstance3D.new()
	fuller.name = "BladeFuller"
	var fuller_mesh := BoxMesh.new()
	fuller_mesh.size = Vector3(0.035, 0.88, 0.018)
	var fuller_mat := StandardMaterial3D.new()
	fuller_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	fuller_mat.albedo_color = Color(0.08, 0.62, 1.0)
	fuller_mat.emission_enabled = true
	fuller_mat.emission = Color(0.025, 0.32, 1.0)
	fuller_mat.emission_energy_multiplier = 2.4
	fuller.mesh = fuller_mesh
	fuller.material_override = fuller_mat
	fuller.position = Vector3(0.0, 0.72, -0.046)
	blade_pivot.add_child(fuller)

	var crossguard := MeshInstance3D.new()
	var guard_mesh := BoxMesh.new()
	guard_mesh.size = Vector3(0.46, 0.09, 0.12)
	guard_mesh.material = SURFACES.make_material(Color(0.55, 0.34, 0.12), 0.32, 0.84, 912, 0.8)
	crossguard.mesh = guard_mesh
	crossguard.position = Vector3(0.0, 0.15, 0.0)
	blade_pivot.add_child(crossguard)
	var grip := MeshInstance3D.new()
	var grip_mesh := CylinderMesh.new()
	grip_mesh.top_radius = 0.055
	grip_mesh.bottom_radius = 0.055
	grip_mesh.height = 0.34
	grip_mesh.material = SURFACES.make_material(Color(0.11, 0.055, 0.035), 0.82, 0.05, 913, 0.7)
	grip.mesh = grip_mesh
	grip.position = Vector3(0.0, -0.18, 0.0)
	blade_pivot.add_child(grip)


	# Layered forged-steel armour: chest plate, pauldrons, bracers, greaves and belt.
	var chest := MeshInstance3D.new()
	var chest_mesh := BoxMesh.new()
	chest_mesh.size = Vector3(0.72, 0.76, 0.22)
	var chest_mat := SURFACES.make_material(Color(0.19, 0.24, 0.32), 0.32, 0.82, 44, 1.3)
	chest_mesh.material = chest_mat
	chest.mesh = chest_mesh
	chest.position = Vector3(0, 1.12, -0.34)
	body_root.add_child(chest)
	for side in [-1.0, 1.0]:
		var pauldron := MeshInstance3D.new()
		var pauldron_mesh := SphereMesh.new()
		pauldron_mesh.radius = 0.32
		pauldron_mesh.height = 0.42
		pauldron_mesh.radial_segments = 12
		pauldron_mesh.rings = 6
		pauldron_mesh.material = SURFACES.make_material(Color(0.24, 0.29, 0.38), 0.3, 0.86, 51, 1.0)
		pauldron.mesh = pauldron_mesh
		pauldron.name = "HeroWarPauldron"
		pauldron.position = Vector3(side * 0.53, 1.56, 0.0)
		body_root.add_child(pauldron)
		var pauldron_rim := MeshInstance3D.new()
		pauldron_rim.name = "PauldronRim"
		var rim_mesh := TorusMesh.new()
		rim_mesh.inner_radius = 0.255
		rim_mesh.outer_radius = 0.30
		rim_mesh.rings = 8
		rim_mesh.ring_segments = 24
		rim_mesh.material = SURFACES.make_material(Color(0.42, 0.29, 0.13), 0.3, 0.9, 952, 0.8)
		pauldron_rim.mesh = rim_mesh
		pauldron_rim.position = Vector3(side * 0.53, 1.56, -0.08)
		pauldron_rim.rotation.x = PI * 0.5
		body_root.add_child(pauldron_rim)
		var shoulder_spike := MeshInstance3D.new()
		shoulder_spike.name = "ShoulderLance"
		var shoulder_spike_mesh := CylinderMesh.new()
		shoulder_spike_mesh.top_radius = 0.0
		shoulder_spike_mesh.bottom_radius = 0.13
		shoulder_spike_mesh.height = 0.52
		shoulder_spike_mesh.radial_segments = 5
		shoulder_spike_mesh.material = chest_mat
		shoulder_spike.mesh = shoulder_spike_mesh
		shoulder_spike.position = Vector3(side * 0.67, 1.82, 0.0)
		shoulder_spike.rotation.z = side * -0.52
		body_root.add_child(shoulder_spike)
		var bracer := MeshInstance3D.new()
		var bracer_mesh := CylinderMesh.new()
		bracer_mesh.top_radius = 0.14
		bracer_mesh.bottom_radius = 0.19
		bracer_mesh.height = 0.48
		bracer_mesh.material = chest_mat
		bracer.mesh = bracer_mesh
		bracer.position = Vector3(side * 0.56, 0.91, -0.02)
		bracer.rotation.z = side * -0.16
		body_root.add_child(bracer)
	# Layered waist faulds and articulated greaves break up the capsule silhouette.
	for side in [-1.0, 1.0]:
		var fauld := MeshInstance3D.new()
		fauld.name = "ArmorFauld"
		var fauld_mesh := BoxMesh.new()
		fauld_mesh.size = Vector3(0.31, 0.48, 0.13)
		fauld_mesh.material = SURFACES.make_material(Color(0.13, 0.18, 0.25), 0.34, 0.86, 930, 1.15)
		fauld.mesh = fauld_mesh
		fauld.position = Vector3(side * 0.32, 0.58, -0.22)
		fauld.rotation.z = side * -0.12
		body_root.add_child(fauld)
		var greave := MeshInstance3D.new()
		greave.name = "ForgedGreave"
		var greave_mesh := BoxMesh.new()
		greave_mesh.size = Vector3(0.27, 0.48, 0.14)
		greave_mesh.material = SURFACES.make_material(Color(0.16, 0.21, 0.29), 0.3, 0.9, 932, 1.2)
		greave.mesh = greave_mesh
		greave.position = Vector3(side * 0.23, 0.36, -0.19)
		body_root.add_child(greave)
		var knee := MeshInstance3D.new()
		knee.name = "KneeCop"
		var knee_mesh := SphereMesh.new()
		knee_mesh.radius = 0.17
		knee_mesh.height = 0.23
		knee_mesh.material = chest_mat
		knee.mesh = knee_mesh
		knee.position = Vector3(side * 0.23, 0.61, -0.23)
		body_root.add_child(knee)
	var chest_ridge := MeshInstance3D.new()
	chest_ridge.name = "ChestRidge"
	var chest_ridge_mesh := BoxMesh.new()
	chest_ridge_mesh.size = Vector3(0.12, 0.62, 0.055)
	var chest_ridge_mat := StandardMaterial3D.new()
	chest_ridge_mat.albedo_color = Color(0.04, 0.34, 0.58)
	chest_ridge_mat.emission_enabled = true
	chest_ridge_mat.emission = Color(0.015, 0.18, 0.52)
	chest_ridge_mat.emission_energy_multiplier = 1.15
	chest_ridge.mesh = chest_ridge_mesh
	chest_ridge.material_override = chest_ridge_mat
	chest_ridge.position = Vector3(0.0, 1.16, -0.47)
	body_root.add_child(chest_ridge)
	var belt := MeshInstance3D.new()
	var belt_mesh := BoxMesh.new()
	belt_mesh.size = Vector3(0.88, 0.14, 0.56)
	var belt_mat := SURFACES.make_material(Color(0.24, 0.12, 0.065), 0.82, 0.12, 62, 0.7)
	belt_mesh.material = belt_mat
	belt.mesh = belt_mesh
	belt.position = Vector3(0, 0.72, 0.02)
	body_root.add_child(belt)
	var cape := MeshInstance3D.new()
	cape_visual = cape
	var cape_mesh := BoxMesh.new()
	cape_mesh.size = Vector3(0.92, 1.22, 0.12)
	var cape_mat := SURFACES.make_material(Color(0.055, 0.025, 0.07), 0.96, 0.0, 73, 0.9)
	cape_mesh.material = cape_mat
	cape.mesh = cape_mesh
	cape.position = Vector3(0, 1.12, 0.43)
	cape.rotation.x = -0.12
	body_root.add_child(cape)
	var crest := MeshInstance3D.new()
	var crest_mesh := BoxMesh.new()
	crest_mesh.size = Vector3(0.12, 0.48, 0.08)
	var crest_mat := StandardMaterial3D.new()
	crest_mat.albedo_color = Color(0.18, 0.68, 1.0)
	crest_mat.emission_enabled = true
	crest_mat.emission = Color(0.05, 0.38, 1.0)
	crest_mat.emission_energy_multiplier = 1.4
	crest_mesh.material = crest_mat
	crest.mesh = crest_mesh
	crest.position = Vector3(0, 1.53, -0.48)
	body_root.add_child(crest)


	# Visible articulated limbs give the hero a readable human silhouette.
	for side in [-1.0, 1.0]:
		var upper_arm := MeshInstance3D.new()
		var arm_mesh := CapsuleMesh.new()
		arm_mesh.radius = 0.16
		arm_mesh.height = 0.78
		arm_mesh.material = material
		upper_arm.mesh = arm_mesh
		upper_arm.position = Vector3(side * 0.55, 1.12, -0.02)
		upper_arm.rotation.z = side * -0.28
		body_root.add_child(upper_arm)
		arm_parts.append(upper_arm)
		var leg := MeshInstance3D.new()
		var leg_mesh := CapsuleMesh.new()
		leg_mesh.radius = 0.19
		leg_mesh.height = 0.82
		leg_mesh.material = SURFACES.make_material(Color(0.075, 0.09, 0.13), 0.62, 0.32, 83, 0.9)
		leg.mesh = leg_mesh
		leg.position = Vector3(side * 0.23, 0.38, 0.0)
		body_root.add_child(leg)
		leg_parts.append(leg)
		var boot := MeshInstance3D.new()
		var boot_mesh := BoxMesh.new()
		boot_mesh.size = Vector3(0.38, 0.22, 0.56)
		boot_mesh.material = SURFACES.make_material(Color(0.09, 0.055, 0.04), 0.82, 0.08, 88, 0.7)
		boot.mesh = boot_mesh
		boot.position = Vector3(side * 0.23, 0.12, -0.12)
		body_root.add_child(boot)
	var neck := MeshInstance3D.new()
	var neck_mesh := CylinderMesh.new()
	neck_mesh.top_radius = 0.16
	neck_mesh.bottom_radius = 0.19
	neck_mesh.height = 0.22
	neck_mesh.material = head_mat
	neck.mesh = neck_mesh
	neck.position = Vector3(0, 1.82, 0)
	body_root.add_child(neck)

	var collision := CollisionShape3D.new()
	var shape := CapsuleShape3D.new()
	shape.radius = 0.48
	shape.height = 1.9
	collision.shape = shape
	collision.position.y = 0.96
	add_child(collision)

func _physics_process(delta: float) -> void:
	attack_cooldown = maxf(0.0, attack_cooldown - delta)
	attack_buffer_time = maxf(0.0, attack_buffer_time - delta)
	combo_chain_timer = maxf(0.0, combo_chain_timer - delta)
	if combo_chain_timer <= 0.0:
		combo_stage = 0
	special_cooldown = maxf(0.0, special_cooldown - delta)
	dash_cooldown = maxf(0.0, dash_cooldown - delta)
	dash_time = maxf(0.0, dash_time - delta)
	attack_step_time = maxf(0.0, attack_step_time - delta)
	invulnerable_time = maxf(0.0, invulnerable_time - delta)
	perfect_dodge_lockout = maxf(0.0, perfect_dodge_lockout - delta)

	var input := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	var direction := Vector3(input.x, 0.0, input.y)
	if direction.length() > 0.08:
		direction = direction.normalized()
		facing = direction
		rotation.y = lerp_angle(rotation.y, atan2(-facing.x, -facing.z), delta * 12.0)

	if Input.is_action_just_pressed("dash") and dash_cooldown <= 0.0:
		dash_time = 0.2
		dash_cooldown = dash_cooldown_duration
		_play_dash_wake()
		invulnerable_time = 0.28
		if game and game.has_method("player_dash"):
			game.player_dash(global_position, facing)

	if dash_time > 0.0:
		velocity.x = facing.x * DASH_SPEED
		velocity.z = facing.z * DASH_SPEED
	elif attack_step_time > 0.0:
		velocity.x = facing.x * attack_step_speed
		velocity.z = facing.z * attack_step_speed
	else:
		velocity.x = direction.x * (SPEED + movement_bonus)
		velocity.z = direction.z * (SPEED + movement_bonus)
	velocity.y -= 22.0 * delta
	if is_on_floor():
		velocity.y = -0.5
	move_and_slide()

	if Input.is_action_just_pressed("attack"):
		attack_buffer_time = ATTACK_BUFFER_DURATION
	if attack_buffer_time > 0.0 and attack_cooldown <= 0.0:
		attack_buffer_time = 0.0
		attack()
	if Input.is_action_just_pressed("special"):
		special_attack()


func _play_perfect_dodge_wake() -> void:
	if not is_instance_valid(dash_ring) or not is_instance_valid(dash_ring_material):
		return
	if dash_ring_tween and dash_ring_tween.is_running():
		dash_ring_tween.kill()
	dash_ring.visible = true
	dash_ring.scale = Vector3.ONE * 0.72
	dash_ring_material.albedo_color = Color(1.0, 0.76, 0.24, 0.96)
	dash_ring_material.emission = Color(1.0, 0.42, 0.055)
	dash_ring_material.emission_energy_multiplier = 3.2
	dash_ring_tween = create_tween()
	dash_ring_tween.set_parallel(true)
	dash_ring_tween.tween_property(dash_ring, "scale", Vector3.ONE * 2.8, 0.42).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	dash_ring_tween.tween_property(dash_ring_material, "albedo_color:a", 0.0, 0.42).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	dash_ring_tween.chain().tween_callback(func() -> void:
		if is_instance_valid(dash_ring):
			dash_ring.visible = false
	)

func _play_dash_wake() -> void:
	if not is_instance_valid(dash_ring) or not is_instance_valid(dash_ring_material):
		return
	if dash_ring_tween and dash_ring_tween.is_running():
		dash_ring_tween.kill()
	dash_ring.visible = true
	dash_ring.scale = Vector3.ONE * 0.42
	dash_ring_material.albedo_color = Color(0.12, 0.72, 1.0, 0.82)
	dash_ring_material.emission = Color(0.035, 0.42, 1.0)
	dash_ring_material.emission_energy_multiplier = 2.0
	dash_ring_tween = create_tween()
	dash_ring_tween.set_parallel(true)
	dash_ring_tween.tween_property(dash_ring, "scale", Vector3.ONE * 2.35, 0.34).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	dash_ring_tween.tween_property(dash_ring_material, "albedo_color:a", 0.0, 0.34).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	dash_ring_tween.chain().tween_callback(func() -> void:
		if is_instance_valid(dash_ring):
			dash_ring.visible = false
	)

func _process(delta: float) -> void:
	animation_clock += delta
	damage_flash = maxf(0.0, damage_flash - delta * 3.2)
	if is_instance_valid(body_root):
		if is_instance_valid(body_flash_material):
			body_flash_material.albedo_color = Color.WHITE.lerp(Color(1.0, 0.45, 0.38), clampf(damage_flash * 1.8, 0.0, 1.0))
		body_root.visible = invulnerable_time <= 0.0 or int(animation_clock * 18.0) % 2 == 0
	var planar_speed := Vector2(velocity.x, velocity.z).length()
	var gait := clampf(planar_speed / (SPEED + movement_bonus), 0.0, 1.5)
	# The mantle reacts to acceleration and the dash, giving the silhouette
	# secondary motion without adding a skeletal-animation dependency.
	if is_instance_valid(cape_visual):
		var dash_flare := clampf(dash_time / 0.2, 0.0, 1.0)
		var cape_target := -0.12 + gait * 0.16 + dash_flare * 0.34
		cape_visual.rotation.x = lerpf(cape_visual.rotation.x, cape_target + sin(animation_clock * 5.0) * 0.035 * gait, delta * 8.0)
		cape_visual.rotation.z = lerpf(cape_visual.rotation.z, sin(animation_clock * 3.4) * 0.025 * gait, delta * 6.0)
	if is_instance_valid(body_root):
		var lateral_lean := clampf(velocity.x / maxf(SPEED + movement_bonus, 0.1), -1.0, 1.0)
		body_root.rotation.z = lerpf(body_root.rotation.z, -lateral_lean * 0.045, delta * 9.0)
	var stride := sin(animation_clock * 10.5) * gait
	if is_instance_valid(body_visual):
		body_visual.position.y = 1.0 + absf(stride) * 0.045 + sin(animation_clock * 2.2) * 0.018
	if is_instance_valid(head_visual):
		head_visual.rotation.z = sin(animation_clock * 2.2) * 0.025
	for i in range(arm_parts.size()):
		if is_instance_valid(arm_parts[i]):
			arm_parts[i].rotation.x = stride * (0.42 if i == 0 else -0.42) - (attack_pose * 0.92 if i == 1 else 0.0)
			arm_parts[i].rotation.z = ((-1.0 if i == 0 else 1.0) * -0.28) - (attack_pose * 0.34 if i == 1 else 0.0)
	for i in range(leg_parts.size()):
		if is_instance_valid(leg_parts[i]):
			leg_parts[i].rotation.x = stride * (-0.55 if i == 0 else 0.55)

func attack() -> void:
	if attack_cooldown > 0.0 or health <= 0:
		return
	# On touch devices, a released movement stick should not force the player
	# to swing in an old direction. Light target assistance keeps melee readable.
	var move_intent := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	if move_intent.length() < 0.18 and game and game.has_method("get_attack_facing"):
		var assisted_facing: Vector3 = game.get_attack_facing(global_position, facing)
		if assisted_facing.length() > 0.1:
			facing = assisted_facing.normalized()
			rotation.y = atan2(-facing.x, -facing.z)
	if combo_chain_timer <= 0.0:
		combo_stage = 0
	combo_stage = (combo_stage % 3) + 1
	combo_chain_timer = 0.92 + combo_window_bonus
	var empowered := riposte_bonus > 0.0
	var damage_scale: float = [1.0, 1.12, 1.48][combo_stage - 1] * (1.0 + riposte_bonus)
	riposte_bonus = 0.0
	var reach_scale: float = [1.0, 1.06, 1.18][combo_stage - 1]
	attack_cooldown = [0.39, 0.40, 0.62][combo_stage - 1]
	if is_instance_valid(blade):
		var slash := create_tween()
		var windup := Vector3(0.0, -0.62, -0.95) if combo_stage == 1 else (Vector3(0.0, 0.62, -0.82) if combo_stage == 2 else Vector3(0.0, -0.9, -1.15))
		var follow_through := Vector3(0.0, 0.95, 0.82) if combo_stage == 1 else (Vector3(0.0, -0.95, 0.82) if combo_stage == 2 else Vector3(0.0, 1.15, 1.05))
		blade_pivot.rotation = windup
		slash.tween_property(blade_pivot, "rotation", follow_through, 0.11).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		slash.tween_property(blade_pivot, "rotation", Vector3.ZERO, 0.22).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)
		# A compact shoulder-and-torso recoil sells the weight of each strike.
		var recoil := create_tween()
		body_root.rotation.x = -0.10 if combo_stage < 3 else -0.18
		recoil.tween_property(body_root, "rotation:x", 0.055 if combo_stage == 3 else 0.025, 0.09).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		recoil.tween_property(body_root, "rotation:x", 0.0, 0.19).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	# The sword arm chambers and follows through with the blade instead of staying rigid.
	attack_pose = 1.0
	var arm_follow := create_tween()
	arm_follow.tween_property(self, "attack_pose", 0.0, 0.28).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	# A measured step-in gives each swing weight without turning attacks into a forced dash.
	attack_step_time = 0.105 if combo_stage < 3 else 0.15
	attack_step_speed = [4.0, 5.0, 7.0][combo_stage - 1]
	if game and game.has_method("player_attack"):
		game.player_attack(global_position, facing, ATTACK_RANGE * reach_scale, int(round(float(attack_damage) * damage_scale)), combo_stage == 3 or empowered)

func special_attack() -> void:
	if special_cooldown > 0.0 or health <= 0:
		return
	special_cooldown = special_cooldown_duration
	if game and game.has_method("player_special"):
		game.player_special(global_position, 5.8 + special_radius_bonus, attack_damage * 2 + special_damage_bonus)


func take_damage(amount: int) -> void:
	if health <= 0:
		return
	if invulnerable_time > 0.0:
		if dash_time > 0.0 and perfect_dodge_lockout <= 0.0:
			perfect_dodge_lockout = 0.7
			riposte_bonus = 0.65
			_play_perfect_dodge_wake()
			if game and game.has_method("player_perfect_dodge"):
				game.player_perfect_dodge(global_position)
		return
	health = maxi(0, health - amount)
	damage_flash = 1.0
	if game and game.has_method("player_hit_feedback"):
		game.player_hit_feedback(global_position)
	health_changed.emit(health, max_health)
	invulnerable_time = 0.35
	if health <= 0:
		died.emit()

func heal(amount: int) -> void:
	health = mini(max_health, health + amount)
	health_changed.emit(health, max_health)
