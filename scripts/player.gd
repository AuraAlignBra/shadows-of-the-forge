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
var special_cooldown := 0.0
var attack_damage := STARTING_ATTACK_DAMAGE
var movement_bonus := 0.0
var dash_cooldown := 0.0
var dash_time := 0.0
var invulnerable_time := 0.0
var facing := Vector3.FORWARD
var game: Node3D
var blade: MeshInstance3D
var blade_pivot: Node3D
var body_root: Node3D
var body_visual: MeshInstance3D
var head_visual: MeshInstance3D
var arm_parts: Array[MeshInstance3D] = []
var leg_parts: Array[MeshInstance3D] = []
var animation_clock := 0.0

func _ready() -> void:
	_build_body()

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
	body_mesh.position.y = 1.0
	body_root.add_child(body_mesh)

	var head := MeshInstance3D.new()
	head_visual = head
	var head_mesh := SphereMesh.new()
	head_mesh.radius = 0.32
	head_mesh.height = 0.64
	var head_mat := StandardMaterial3D.new()
	head_mat.albedo_color = Color(0.72, 0.55, 0.39)
	head_mat.roughness = 0.78
	head_mesh.material = head_mat
	head.mesh = head_mesh
	head.position = Vector3(0, 2.02, 0)
	body_root.add_child(head)

	var mantle := MeshInstance3D.new()
	var mantle_mesh := BoxMesh.new()
	mantle_mesh.size = Vector3(1.2, 0.22, 0.72)
	var mantle_mat := StandardMaterial3D.new()
	mantle_mat.albedo_color = Color(0.035, 0.045, 0.075)
	mantle_mat.metallic = 0.5
	mantle.mesh = mantle_mesh
	mantle.material_override = mantle_mat
	mantle.position = Vector3(0, 1.48, 0.08)
	body_root.add_child(mantle)

	blade_pivot = Node3D.new()
	blade_pivot.position = Vector3(0.58, 1.05, -0.12)
	body_root.add_child(blade_pivot)
	blade = MeshInstance3D.new()
	var blade_mesh := BoxMesh.new()
	blade_mesh.size = Vector3(0.12, 1.25, 0.18)
	var blade_mat := StandardMaterial3D.new()
	blade_mat.albedo_color = Color(0.22, 0.78, 1.0)
	blade_mat.emission_enabled = true
	blade_mat.emission = Color(0.08, 0.45, 1.0)
	blade_mat.emission_energy_multiplier = 1.8
	blade.mesh = blade_mesh
	blade.material_override = blade_mat
	blade.position = Vector3(0.0, 0.56, 0.0)
	blade.rotation.z = -0.2
	blade_pivot.add_child(blade)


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
		pauldron.position = Vector3(side * 0.53, 1.56, 0.0)
		body_root.add_child(pauldron)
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
	var belt := MeshInstance3D.new()
	var belt_mesh := BoxMesh.new()
	belt_mesh.size = Vector3(0.88, 0.14, 0.56)
	var belt_mat := SURFACES.make_material(Color(0.24, 0.12, 0.065), 0.82, 0.12, 62, 0.7)
	belt_mesh.material = belt_mat
	belt.mesh = belt_mesh
	belt.position = Vector3(0, 0.72, 0.02)
	body_root.add_child(belt)
	var cape := MeshInstance3D.new()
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
	special_cooldown = maxf(0.0, special_cooldown - delta)
	dash_cooldown = maxf(0.0, dash_cooldown - delta)
	dash_time = maxf(0.0, dash_time - delta)
	invulnerable_time = maxf(0.0, invulnerable_time - delta)

	var input := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
	var direction := Vector3(input.x, 0.0, input.y)
	if direction.length() > 0.08:
		direction = direction.normalized()
		facing = direction
		rotation.y = lerp_angle(rotation.y, atan2(-facing.x, -facing.z), delta * 12.0)

	if Input.is_action_just_pressed("dash") and dash_cooldown <= 0.0:
		dash_time = 0.2
		dash_cooldown = 1.1
		invulnerable_time = 0.28
		if game and game.has_method("player_dash"):
			game.player_dash(global_position, facing)

	if dash_time > 0.0:
		velocity.x = facing.x * DASH_SPEED
		velocity.z = facing.z * DASH_SPEED
	else:
		velocity.x = direction.x * (SPEED + movement_bonus)
		velocity.z = direction.z * (SPEED + movement_bonus)
	velocity.y -= 22.0 * delta
	if is_on_floor():
		velocity.y = -0.5
	move_and_slide()

	if Input.is_action_just_pressed("attack"):
		attack()
	if Input.is_action_just_pressed("special"):
		special_attack()


func _process(delta: float) -> void:
	animation_clock += delta
	var planar_speed := Vector2(velocity.x, velocity.z).length()
	var gait := clampf(planar_speed / (SPEED + movement_bonus), 0.0, 1.5)
	var stride := sin(animation_clock * 10.5) * gait
	if is_instance_valid(body_visual):
		body_visual.position.y = 1.0 + absf(stride) * 0.045 + sin(animation_clock * 2.2) * 0.018
	if is_instance_valid(head_visual):
		head_visual.rotation.z = sin(animation_clock * 2.2) * 0.025
	for i in range(arm_parts.size()):
		if is_instance_valid(arm_parts[i]):
			arm_parts[i].rotation.x = stride * (0.42 if i == 0 else -0.42)
			arm_parts[i].rotation.z = (-1.0 if i == 0 else 1.0) * -0.28
	for i in range(leg_parts.size()):
		if is_instance_valid(leg_parts[i]):
			leg_parts[i].rotation.x = stride * (-0.55 if i == 0 else 0.55)

func attack() -> void:
	if attack_cooldown > 0.0 or health <= 0:
		return
	attack_cooldown = 0.48
	if is_instance_valid(blade):
		var slash := create_tween()
		blade_pivot.rotation = Vector3(0, -0.45, -0.75)
		slash.tween_property(blade_pivot, "rotation", Vector3(0.0, 0.95, 0.8), 0.10).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		slash.tween_property(blade_pivot, "rotation", Vector3.ZERO, 0.2).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)
	if game and game.has_method("player_attack"):
		game.player_attack(global_position, facing, ATTACK_RANGE, attack_damage)

func special_attack() -> void:
	if special_cooldown > 0.0 or health <= 0:
		return
	special_cooldown = 7.0
	if game and game.has_method("player_special"):
		game.player_special(global_position, 5.8, attack_damage * 2)


func take_damage(amount: int) -> void:
	if invulnerable_time > 0.0 or health <= 0:
		return
	health = maxi(0, health - amount)
	health_changed.emit(health, max_health)
	invulnerable_time = 0.35
	if health <= 0:
		died.emit()

func heal(amount: int) -> void:
	health = mini(max_health, health + amount)
	health_changed.emit(health, max_health)
