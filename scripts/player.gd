extends CharacterBody3D
class_name ForgePlayer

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

func _ready() -> void:
	_build_body()

func _build_body() -> void:
	var capsule := CapsuleMesh.new()
	capsule.radius = 0.48
	capsule.height = 1.9
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.12, 0.16, 0.23)
	material.metallic = 0.72
	material.roughness = 0.3
	capsule.material = material
	var body_mesh := MeshInstance3D.new()
	body_mesh.mesh = capsule
	body_mesh.position.y = 1.0
	add_child(body_mesh)

	var head := MeshInstance3D.new()
	var head_mesh := SphereMesh.new()
	head_mesh.radius = 0.32
	head_mesh.height = 0.64
	var head_mat := StandardMaterial3D.new()
	head_mat.albedo_color = Color(0.72, 0.55, 0.39)
	head_mat.roughness = 0.8
	head_mesh.material = head_mat
	head.mesh = head_mesh
	head.position = Vector3(0, 2.02, 0)
	add_child(head)

	var mantle := MeshInstance3D.new()
	var mantle_mesh := BoxMesh.new()
	mantle_mesh.size = Vector3(1.2, 0.22, 0.72)
	var mantle_mat := StandardMaterial3D.new()
	mantle_mat.albedo_color = Color(0.035, 0.045, 0.075)
	mantle_mat.metallic = 0.5
	mantle.mesh = mantle_mesh
	mantle.material_override = mantle_mat
	mantle.position = Vector3(0, 1.48, 0.08)
	add_child(mantle)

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
	blade.position = Vector3(0.62, 1.0, -0.1)
	blade.rotation.z = -0.2
	add_child(blade)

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
	if Input.is_action_just_pressed("special"):
		special_attack()

func attack() -> void:
	if attack_cooldown > 0.0 or health <= 0:
		return
	attack_cooldown = 0.48
	if is_instance_valid(blade):
		var slash := create_tween()
		blade.rotation.z = -0.2
		slash.tween_property(blade, "rotation:z", 1.05, 0.09).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		slash.tween_property(blade, "rotation:z", -0.2, 0.16).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)
	if game and game.has_method("player_attack"):
		game.player_attack(global_position, facing, ATTACK_RANGE, attack_damage)

func special_attack() -> void:
	if special_cooldown > 0.0 or health <= 0:
		return
	special_cooldown = 7.0
	if game and game.has_method("player_special"):
		game.player_special(global_position, 5.8, attack_damage * 2)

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
