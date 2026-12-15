extends SceneTree

var current_stage := "boot"

func _initialize() -> void:
	var watchdog := create_timer(90.0, true)
	watchdog.timeout.connect(func():
		push_error("Gameplay smoke test timed out at: " + current_stage)
		quit(1)
	)
	call_deferred("_run_smoke_tests")

func _run_smoke_tests() -> void:
	current_stage = "mobile frame pacing defaults"
	assert(int(ProjectSettings.get_setting("application/run/max_fps", 0)) == 60, "Mobile-friendly default frame pacing must be capped at 60 FPS")
	print("SMOKE: mobile frame pacing defaults passed")

	current_stage = "procedural PBR surface pipeline"
	var surface_script := preload("res://scripts/surface_factory.gd")
	var test_surface: StandardMaterial3D = surface_script.make_material(Color(0.18, 0.22, 0.28), 0.62, 0.24, 99123, 1.1, true)
	assert(test_surface.albedo_texture != null, "PBR surface must generate an albedo map")
	assert(test_surface.normal_enabled and test_surface.normal_texture != null, "PBR surface must generate a tangent-space normal map")
	assert(test_surface.roughness_texture != null, "PBR surface must generate a roughness map")
	assert(test_surface.ao_enabled and test_surface.ao_texture != null, "PBR surface must generate an ambient-occlusion map")
	assert(test_surface.uv1_triplanar, "Architectural materials must use triplanar mapping to avoid stretched box UVs")
	var cached_surface: StandardMaterial3D = surface_script.make_material(Color(0.18, 0.22, 0.28), 0.62, 0.24, 99123, 1.1, true)
	assert(cached_surface.get_instance_id() == test_surface.get_instance_id(), "Identical surface signatures must reuse the same cached material instance")
	print("SMOKE: procedural PBR surface pipeline passed")

	current_stage = "load main scene"
	var packed := load("res://scenes/main.tscn") as PackedScene
	assert(packed != null, "Main scene must load")
	var game: Variant = packed.instantiate()
	root.add_child(game)
	await process_frame
	print("SMOKE: title scene ready")
	assert(str(game.game_state) == "menu", "Game should boot to title")
	assert(not game.find_child("attack_touch_button", true, false).visible, "Combat controls must stay hidden on the title screen")
	assert(game.find_child("CampaignModeMenu", true, false) != null, "Title screen must expose campaign and alternate modes")
	assert(game.find_child("ChapterSelect_0", true, false) != null, "First story chapter must be selectable")
	assert(game.find_child("ChapterSelect_1", true, false).disabled, "Uncleared story chapters must remain locked")
	assert(game.find_child("Mode_RiftSurvival", true, false) != null, "Rift Survival must be selectable")
	assert(game.find_child("Mode_BossRush", true, false) != null, "Boss Rush must be selectable")
	assert(game.find_child("Mode_RelicTrial", true, false) != null, "Relic Trial must be selectable as a distinct elite challenge")
	assert(game.find_child("Mode_EclipseSiege", true, false) != null, "Eclipse Siege must be selectable as the ten-wave campaign gauntlet")
	assert(game.find_child("ChapterSelect_2", true, false) != null, "The Hollow Crown chapter must have a selectable campaign entry")
	assert(game.find_child("ChapterSelect_2", true, false).disabled, "The final story realm must remain locked until the campaign is earned")
	assert(game.find_child("CampaignModeMenu", true, false).size.x <= game.get_viewport().get_visible_rect().size.x, "Campaign menu must fit the active viewport width")
	assert(game.find_child("CampaignModeMenu", true, false) is ScrollContainer, "Campaign menu must remain scrollable on short mobile screens")
	assert(game.find_child("CampaignModeMenu", true, false).size.y <= game.get_viewport().get_visible_rect().size.y, "Campaign menu must stay within the active viewport height")
	assert(game.find_child("CampaignModeMenu", true, false).offset_top + game.get_viewport().get_visible_rect().size.y * 0.5 >= 124.0, "Campaign menu must stay below the title banner on short screens")
	assert(game.find_child("CampaignModeList", true, false) != null, "Scrollable campaign menu must retain its full list of chapter and mode choices")
	assert(game.find_children("BasilicaWaterRipple_*", "MeshInstance3D", true, false).is_empty(), "Ashen March must not contain Basilica water effects")
	assert(game.find_child("CampaignModeMenu", true, false).find_child("ChapterSelect_0", true, false) != null, "Campaign menu must contain chapter select entries")
	assert(game.find_child("AshenWatchFort", true, false) != null, "Chapter one must build the Ashen March fort")
	assert(game.sfx_streams.size() == 6, "Six original combat sound effects must be generated")
	assert(game.sfx_players.size() == 6, "Combat audio must have a six-voice playback pool")
	assert(game.sfx_streams["slash"].data.size() > 4000, "Slash sound must contain playable PCM samples")
	assert(game.find_child("AshMotes", true, false) != null, "Ashen March must have subtle atmospheric ash motes")
	assert(game.find_child("AshenEmberCrucible", true, false) != null, "Ashen March must build its First Ember crucible")
	assert(game.find_children("EmberWardRing_*", "MeshInstance3D", true, false).size() == 3, "First Ember must have three animated ward rings")
	assert(game.find_child("TheRiftAperture", true, false) == null, "Campaign chapters must not reuse the old generic arena portal")
	assert(game.find_children("BasaltFracture_*", "MeshInstance3D", true, false).size() == 12, "Arena floor must contain the fractured basalt detail pass")
	assert(game.find_children("BasilicaBronzeBand_*", "MeshInstance3D", true, false).is_empty(), "Ashen March must not reuse Basilica architecture")
	game.sound_enabled = false
	game._save_settings()
	var saved_audio_settings := ConfigFile.new()
	assert(saved_audio_settings.load(game.save_path) == OK, "Audio settings must persist to the run save")
	assert(not bool(saved_audio_settings.get_value("settings", "sound_enabled", true)), "Muted state must persist")
	game.unlocked_chapter = 2
	game._save_run()
	var saved_campaign_progress := ConfigFile.new()
	assert(saved_campaign_progress.load(game.save_path) == OK, "Campaign progress save must be readable")
	assert(int(saved_campaign_progress.get_value("records", "unlocked_chapter", 0)) == 2, "Cleared chapter unlocks must persist across launches")
	game.unlocked_chapter = 0
	game._save_run()
	game.sound_enabled = true
	current_stage = "chapter environment streaming"
	game._build_world(1)
	await process_frame
	assert(game.find_child("BasilicaRibArch_0", true, false) != null, "Chapter two must build the Drowned Basilica")
	assert(game.find_children("ChapterWorldEnvironment", "WorldEnvironment", true, false).size() == 1, "Chapter streaming must keep exactly one active world environment")
	assert(game.find_child("FloodedNave", true, false) != null, "Basilica must have its flooded nave")
	assert(game.find_child("BasilicaSilt", true, false) != null, "Drowned Basilica must have drifting underwater silt")
	assert(game.find_children("BasilicaFloorInlay_*", "MeshInstance3D", true, false).size() == 12, "Basilica must use its own wet-stone floor inlays")
	assert(game.find_children("BasaltFracture_*", "MeshInstance3D", true, false).is_empty(), "Basilica must not reuse Ashen basalt fractures")
	var drowned_bell := game.find_child("DrownedBell", true, false) as MeshInstance3D
	var drowned_bell_rim := game.find_child("DrownedBellRim", true, false) as MeshInstance3D
	var drowned_bell_pivot := game.find_child("DrownedBellSwing", true, false) as Node3D
	assert(drowned_bell != null and drowned_bell_rim != null and drowned_bell_pivot != null, "Basilica must build its complete suspended bell landmark")
	assert(drowned_bell.get_parent() == drowned_bell_pivot and drowned_bell_rim.get_parent() == drowned_bell_pivot, "Bell and rim must swing together from one shared pivot")
	assert(game.find_children("BasilicaBronzeBand_*", "MeshInstance3D", true, false).size() == 28, "Basilica must have its own fourteen banded nave piers")
	assert(game.find_child("AshenWatchFort", true, false) == null, "Chapter transition must remove the previous location")
	assert(game.find_child("AshenEmberCrucible", true, false) == null, "Chapter transition must remove the old realm landmark")
	game._build_world(2)
	await process_frame
	assert(game.find_child("HollowThroneDais", true, false) != null, "Chapter three must build the Hollow Crown citadel")
	assert(game.find_child("HollowCrownMonolith", true, false) != null, "Hollow Crown must build its unique void monolith")
	assert(game.find_child("HollowEmbers", true, false) != null, "Hollow Crown must have suspended void motes")
	assert(game.find_children("VoidFissure_*", "MeshInstance3D", true, false).size() == 12, "Hollow Crown must have its own void-fissured ground")
	assert(game.find_children("BasilicaFloorInlay_*", "MeshInstance3D", true, false).is_empty(), "Hollow Crown must not reuse Basilica floor inlays")
	assert(game.find_child("AshenCliffFace_*", true, false) == null, "Hollow Crown must not reuse the Ashen March cliff set")
	game._build_world(0)
	await process_frame
	assert(game.find_child("AshenWatchFort", true, false) != null, "Returning to chapter one must rebuild its own location")

	current_stage = "persistent Forge mastery economy"
	assert(game.find_child("Mastery_blade", true, false) != null and game.find_child("Mastery_vitality", true, false) != null and game.find_child("Mastery_dash", true, false) != null, "Forge hub must expose all three permanent mastery paths")
	assert(game.find_child("ForgeShardWallet", true, false) != null, "Forge hub must show the persistent Ashen Shard balance")
	game.forge_shards = 30
	var mastery_wallet := Label.new()
	var mastery_button := Button.new()
	game._buy_mastery("blade", mastery_button, mastery_wallet)
	assert(game.blade_mastery_rank == 1 and game.forge_shards == 0, "Buying Tempered Edge must spend shards and permanently raise its mastery rank")
	assert(mastery_button.text.contains("RANK 1/5") and mastery_wallet.text.ends_with("0"), "Mastery purchase must update its rank and shard wallet immediately")
	var mastery_save := ConfigFile.new()
	assert(mastery_save.load(game.save_path) == OK, "Mastery purchases must persist to the player save")
	assert(int(mastery_save.get_value("mastery", "blade_rank", 0)) == 1, "Mastery rank must survive a restart")
	mastery_button.free()
	mastery_wallet.free()
	print("SMOKE: persistent Forge mastery economy passed")

	current_stage = "start run"
	game._start_game()
	await process_frame
	assert(str(game.game_state) == "playing", "Start button path must enter gameplay")
	current_stage = "readable enemy entrance telegraph"
	var saved_wave_remaining: int = game.wave_remaining
	var saved_spawn_timer: float = game.spawn_timer
	var saved_wave_transition: bool = game.wave_transition
	game.wave_remaining = 0
	game.spawn_timer = 99.0
	game.wave_transition = true
	var enemy_count_before_telegraph: int = game.enemies.size()
	var pending_before_telegraph: int = game.pending_enemy_spawns
	game._spawn_enemy()
	assert(game.pending_enemy_spawns == pending_before_telegraph + 1, "Enemy spawn must remain pending during its warning window")
	assert(game.find_child("EnemySpawnTelegraph", true, false) != null, "Enemy entrance must display a world-space warning ring")
	await create_timer(0.78).timeout
	assert(game.pending_enemy_spawns == pending_before_telegraph, "Enemy spawn warning must resolve its pending encounter count")
	assert(game.enemies.size() >= enemy_count_before_telegraph + 1, "Enemy must materialize after the warning window")
	game.wave_remaining = saved_wave_remaining
	game.spawn_timer = saved_spawn_timer
	game.wave_transition = saved_wave_transition
	print("SMOKE: readable enemy entrance telegraph passed")
	assert(game.find_child("HudTopBackplate", true, false) != null, "Combat HUD must have a readable top information plate")
	assert(game.find_child("HudThreatCount", true, false) != null, "Combat HUD must expose a live encounter threat counter")
	game._process(0.016)
	assert(str(game.threat_label.text).contains("FOES") or str(game.threat_label.text).contains("HOSTILES"), "Threat counter must identify remaining encounter enemies")
	assert(game.find_child("HudVitalityBackplate", true, false) != null, "Combat HUD must have a distinct vitality plate")
	game._apply_hud_compact_layout(true)
	assert(game.message_label.get_theme_font_size("font_size") == 22, "Compact combat messages must keep phone-sized typography after run start")
	game._process(0.016)
	var compact_brand := game.find_child("HudBrandLabel", true, false) as Label
	assert(compact_brand != null and compact_brand.visible and compact_brand.text == "FORGE", "Compact HUD must retain a visible, abbreviated game identity")
	assert(game.wave_label.text == "CH 1 / W01", "Compact HUD must abbreviate story progress for narrow screens")
	assert(game.kills_label.text.begins_with("K "), "Compact HUD must shorten the soul counter")
	game._apply_hud_compact_layout(false)
	assert(compact_brand.text == "SHADOWS  /  THE FORGE", "Expanded HUD must restore the full game identity")
	assert(compact_brand.get_theme_font_size("font_size") == 22, "Expanded HUD must restore brand typography")
	assert(game.wave_label.get_theme_font_size("font_size") == 18, "Expanded HUD must restore wave typography")
	assert(game.kills_label.get_theme_font_size("font_size") == 17, "Expanded HUD must restore kill-counter typography")
	assert(game.combo_label.get_theme_font_size("font_size") == 18, "Expanded HUD must restore combo typography")
	assert(game.message_label.get_theme_font_size("font_size") == 30, "Expanded HUD must restore full-size combat messages")
	assert(game.hud_top_row.get_theme_constant("separation") == 18, "Expanded HUD must restore top-row spacing")
	var hud_pause := game.find_child("HudPauseButton", true, false) as Button
	assert(is_instance_valid(hud_pause) and hud_pause.custom_minimum_size == Vector2(52, 36), "Expanded HUD must restore the full-size pause control")
	assert(game.find_child("attack_touch_button", true, false) != null, "Touch combat controls must expose a strike button")
	assert(game.find_child("dash_touch_button", true, false) != null, "Touch combat controls must expose a dash button")
	assert(game.find_child("special_touch_button", true, false) != null, "Touch combat controls must expose a Nova button")
	assert(game.find_child("dash_touch_button", true, false) is Button, "Dash touch control must expose cooldown feedback")
	assert(game.find_child("special_touch_button", true, false) is Button, "Nova touch control must expose cooldown feedback")
	assert(game.find_child("attack_touch_button", true, false).visible, "Touch combat controls must appear when the run starts")
	var strike_touch := game.find_child("attack_touch_button", true, false) as Button
	var dash_touch := game.find_child("dash_touch_button", true, false) as Button
	var nova_touch := game.find_child("special_touch_button", true, false) as Button
	assert(strike_touch.anchor_left == 1.0 and strike_touch.offset_right < 0.0, "Strike control must stay inset from the right screen edge")
	assert(dash_touch.anchor_left == 1.0 and dash_touch.offset_right < 0.0, "Dash control must stay inset from the right screen edge")
	assert(nova_touch.anchor_left == 1.0 and nova_touch.offset_right < 0.0, "Nova control must stay inset from the right screen edge")
	assert(is_instance_valid(game.player), "Player must spawn")
	assert(game.player.attack_damage == 37, "Permanent Tempered Edge mastery must improve starting sword damage")
	assert(game.story_chapter == 0 and game.game_mode == "story", "New game must enter the first story chapter by default")
	assert(str(game.message_label.text).contains("DASH TO EVADE") and str(game.message_label.text).contains("NOVA TO UNLEASH"), "Opening story beat must teach core combat verbs without a blocking tutorial")
	game._toggle_pause()
	await process_frame
	assert(paused and is_instance_valid(game.pause_panel), "Pause action must open a functioning pause overlay")
	assert(game.pause_panel.size.x <= game.get_viewport().get_visible_rect().size.x, "Pause panel must fit the active mobile viewport")
	assert(game.pause_panel.find_child("ReturnToForgeButton", true, false) != null, "Pause overlay must expose a return-to-forge action")
	var return_button: Button = game.pause_panel.find_child("ReturnToForgeButton", true, false)
	var return_connections := return_button.pressed.get_connections()
	assert(not return_connections.is_empty() and return_connections[0].callable.get_method() == "_return_to_forge", "Return to Forge must navigate to the campaign selector, not restart the run")
	var shake_option := game.pause_panel.find_child("ScreenShakeToggle", true, false) as Button
	var effects_option := game.pause_panel.find_child("ReducedEffectsToggle", true, false) as Button
	assert(is_instance_valid(shake_option) and is_instance_valid(effects_option), "Pause menu must expose screen-shake and reduced-effects accessibility settings")
	shake_option.pressed.emit()
	assert(not game.screen_shake_enabled and shake_option.text == "SCREEN SHAKE: OFF", "Screen-shake preference must apply immediately")
	effects_option.pressed.emit()
	assert(game.reduced_effects_enabled and effects_option.text == "VISUAL EFFECTS: REDUCED", "Reduced visual effects must apply immediately")
	game._spawn_burst(Vector3.ZERO, Color.WHITE, 12)
	var reduced_bursts: Array = game.get_children().filter(func(node): return node is GPUParticles3D)
	assert(not reduced_bursts.is_empty() and reduced_bursts.back().amount == 4, "Reduced-effects mode must lower burst particle load")
	var saved_preferences := ConfigFile.new()
	assert(saved_preferences.load(game.save_path) == OK, "Accessibility preferences must persist to the local save file")
	assert(not bool(saved_preferences.get_value("settings", "screen_shake_enabled", true)) and bool(saved_preferences.get_value("settings", "reduced_effects_enabled", false)), "Accessibility preferences must survive restarting the game")
	game._resume_game()
	var player: Variant = game.player
	player.dash_cooldown = 0.8
	player.special_cooldown = 2.4
	game._process(0.016)
	assert(str(game.find_child("dash_touch_button", true, false).text).contains("0.8"), "Dash button must show remaining cooldown")
	assert(str(game.find_child("special_touch_button", true, false).text).contains("2.4"), "Nova button must show remaining cooldown")
	player.dash_cooldown = 0.0
	player.special_cooldown = 0.0
	game._process(0.016)
	assert(game.find_child("dash_touch_button", true, false).text == "DASH", "Dash button must return to ready state")
	assert(game.find_child("special_touch_button", true, false).text == "NOVA", "Nova button must return to ready state")
	# A strike tapped just before recovery ends must not be discarded.
	player.combo_stage = 0
	player.combo_chain_timer = 0.0
	player.attack_cooldown = 0.10
	player.attack_buffer_time = player.ATTACK_BUFFER_DURATION
	player._physics_process(0.11)
	assert(player.combo_stage == 1, "Buffered strike input must execute on the first available recovery frame")
	assert(player.attack_buffer_time == 0.0 and player.attack_cooldown > 0.0, "A buffered strike must be consumed exactly once")
	player.attack_cooldown = 0.0
	player.combo_stage = 0
	player.combo_chain_timer = 0.0
	for frame_index in range(30):
		await process_frame
	assert(game.camera.global_position.y > player.global_position.y + 6.0, "Combat camera must frame the hero from an elevated tactical angle")
	var enemy_script: Script = load("res://scripts/enemy.gd")
	assert(player.find_child("BladeFuller", true, false) != null, "Hero sword must include its emissive fuller")
	assert(player.find_child("ForgedGreave", true, false) != null, "Hero must spawn with layered leg armor")
	assert(player.find_child("DashWakeRing", true, false) != null, "Hero must have a reusable spectral dash wake for evasive movement")
	assert(player.find_child("DashWakeRing", true, false).get_parent() == player, "Dash wake must remain visible outside the hero body invulnerability flicker")
	game.player_attack(player.global_position, Vector3.FORWARD, 0.1, 1, false, 2)
	assert(game.find_child("SlashArc_Stage_2", true, false) != null, "Second combo strike must use its own violet slash arc")
	assert(player.find_child("HeroWarPauldron", true, false) != null, "Hero must spawn with sculpted shoulder armor")
	assert(player.find_child("ShoulderLance", true, false) != null, "Hero armor must have a readable shoulder silhouette")
	var bolt_script: Script = load("res://scripts/forge_soul_bolt.gd")
	var bolt: Variant = bolt_script.new()
	game.add_child(bolt)
	bolt.setup(Vector3.ZERO, Vector3(0.0, 0.0, -8.0), 9, game)
	assert(bolt.find_child("SoulBoltTrail", true, false) != null, "Ash Seer bolts must carry an emissive particle trail")
	assert(bolt.find_child("SoulBoltCyanHalo", true, false) != null, "Ash Seer bolts must have layered rotating halo geometry")
	bolt.queue_free()
	assert(player.body_flash_material.roughness_texture != null, "Hero armour must use a roughness map")
	assert(player.body_flash_material.ao_texture != null, "Hero armour must use ambient occlusion")
	var swift_model: Variant = enemy_script.new()
	game.add_child(swift_model)
	swift_model.setup(player, game, 0, false, 1)
	assert(swift_model.find_child("SwiftShoulderFin", true, false) != null, "Swift Hollow must have its own silhouette")
	var brute_model: Variant = enemy_script.new()
	game.add_child(brute_model)
	brute_model.setup(player, game, 0, false, 2)
	assert(brute_model.find_child("BruteSiegeGauntlet", true, false) != null, "Brute Hollow must have heavy siege gauntlets")
	var seer_model: Variant = enemy_script.new()
	game.add_child(seer_model)
	seer_model.setup(player, game, 0, false, 3)
	assert(seer_model.find_child("AshSeerSoulBow", true, false) != null, "Ash Seer must carry its own soul-bow silhouette")
	var king_model: Variant = enemy_script.new()
	game.add_child(king_model)
	king_model.setup(player, game, 0, true, 2)
	assert(king_model.find_child("KingsFurnaceCore", true, false) != null, "Hollow King must have a distinct furnace core")
	assert(king_model.find_child("CinderWardenHorn", true, false) == null, "Hollow King must not reuse Cinder Warden horns")
	seer_model.position = player.global_position + Vector3(0.0, 0.0, -7.0)
	seer_model.attack_timer = 0.0
	seer_model._physics_process(0.016)
	assert(game.find_child("AshSeerTargetMark", true, false) != null, "Ash Seer must telegraph its ranged impact point")
	seer_model._physics_process(0.9)
	var seer_bolt: Node = game.find_child("ForgeSoulBolt", true, false)
	assert(is_instance_valid(seer_bolt), "Ash Seer must launch a real soul-bolt projectile after its windup")
	seer_bolt.free()
	swift_model.free()
	brute_model.free()
	seer_model.free()
	king_model.free()
	print("SMOKE: gameplay started")

	current_stage = "perfect dodge and riposte"
	var starting_health: int = player.health
	player.dash_time = 0.2
	player.invulnerable_time = 0.28
	player.take_damage(25)
	assert(player.health == starting_health, "Dash invulnerability must prevent damage")
	assert(is_equal_approx(player.riposte_bonus, 0.65), "Perfect dodge must charge riposte")
	assert(player.dash_ring.visible and player.dash_ring_material.albedo_color.r > 0.9, "Perfect dodge must turn the dash wake into a bright golden confirmation")
	assert(is_equal_approx(player.dash_ring_material.emission_energy_multiplier, 3.2), "Perfect dodge wake must use its enhanced golden emission")
	player._play_dash_wake()
	assert(is_equal_approx(player.dash_ring_material.emission_energy_multiplier, 2.0), "A normal dash must restore the cyan wake emission after a perfect dodge")
	player.attack()
	assert(is_equal_approx(player.riposte_bonus, 0.0), "Next attack must consume riposte")
	assert(player.attack_pose > 0.0, "Sword attack must animate the hero's weapon arm")
	print("SMOKE: perfect dodge and riposte passed")

	current_stage = "Nova impact confirmation"
	var nova_target: Variant = enemy_script.new()
	game.add_child(nova_target)
	nova_target.setup(player, game, 0, false, 0)
	nova_target.position = player.global_position + Vector3(0.0, 0.0, -2.0)
	nova_target.health = 100
	game.enemies.append(nova_target)
	var nova_hitstop_before: int = game.hitstop_serial
	game.player_special(player.global_position, 4.0, 20)
	assert(nova_target.health == 80, "Nova must apply its area damage to enemies inside the pulse")
	assert(game.hitstop_serial == nova_hitstop_before + 1, "A confirmed Nova hit must trigger one shared impact hit-stop")
	assert(game.find_children("*", "Label3D", true, false).size() > 0, "Nova hits must display floating damage confirmation")
	game.enemies.erase(nova_target)
	nova_target.free()

	current_stage = "single-beat melee hit-stop"
	var melee_targets: Array[Variant] = []
	for target_index in range(2):
		var melee_target: Variant = enemy_script.new()
		game.add_child(melee_target)
		melee_target.setup(player, game, 0, false, 0)
		melee_target.position = player.global_position + Vector3(float(target_index) * 0.45, 0.0, -2.0 - float(target_index) * 0.35)
		melee_target.health = 100
		game.enemies.append(melee_target)
		melee_targets.append(melee_target)
	var damage_labels_before: Array = game.get_children().filter(func(node): return node is Label3D and node.text == "20")
	var melee_hitstop_before: int = game.hitstop_serial
	var combo_before_melee: int = game.combo_count
	game.player_attack(player.global_position, Vector3(0.0, 0.0, -1.0), 3.2, 20, false, 2)
	assert(game.combo_count == combo_before_melee + 2, "One melee swing must register every enemy caught in its arc")
	assert(game.hitstop_serial == melee_hitstop_before + 1, "A multi-target melee swing must create one shared hit-stop beat, not reset it per target")
	var damage_labels: Array = game.get_children().filter(func(node): return node is Label3D and node.text == "20" and not damage_labels_before.has(node))
	assert(damage_labels.size() == 2, "Each confirmed melee target must receive a damage number")
	if damage_labels.size() == 2:
		assert(not damage_labels[0].position.is_equal_approx(damage_labels[1].position), "Simultaneous damage numbers must occupy distinct readable positions")
	for damage_label in damage_labels:
		damage_label.queue_free()
	for melee_target in melee_targets:
		game.enemies.erase(melee_target)
		melee_target.free()

	current_stage = "evaded enemy telegraph recovery"
	var windup_enemy: Variant = enemy_script.new()
	game.add_child(windup_enemy)
	windup_enemy.setup(player, game, 0, false, 0)
	windup_enemy.position = player.global_position + Vector3(0.0, 0.0, -12.0)
	windup_enemy.attack_windup = 0.5
	windup_enemy._physics_process(0.1)
	assert(is_equal_approx(windup_enemy.attack_windup, 0.4), "An enemy telegraph must finish while the player evades outside melee range")
	var health_before_evaded_strike: int = player.health
	windup_enemy._physics_process(0.5)
	assert(is_zero_approx(windup_enemy.attack_windup), "An evaded melee telegraph must resolve instead of remaining permanently committed")
	assert(player.health == health_before_evaded_strike, "A melee strike must miss cleanly when the player has escaped its impact radius")
	windup_enemy.free()

	current_stage = "Ash Seer ranged attack"
	var seer: Variant = enemy_script.new()
	game.add_child(seer)
	seer.setup(player, game, 0, false, 3)
	seer.position = player.global_position + Vector3(0.0, 0.2, -8.0)
	seer._physics_process(0.016)
	assert(seer.attack_windup > 0.0, "Ash Seer must telegraph a ranged attack at distance")
	var warned_impact: Vector3 = seer.ranged_aim_position
	var warned_marker: Node3D = game.find_child("AshSeerTargetMark", true, false)
	assert(is_instance_valid(warned_marker), "Ash Seer warning must be visible at the locked impact point")
	assert(warned_marker.global_position.distance_to(Vector3(warned_impact.x, 0.16, warned_impact.z)) < 0.1, "Ash Seer warning must match the locked shot destination")
	player.global_position += Vector3(3.0, 0.0, 0.0)
	seer._physics_process(0.8)
	var locked_bolt: Node3D = game.find_child("ForgeSoulBolt", true, false)
	assert(is_instance_valid(locked_bolt), "Ash Seer must launch a real soul-bolt projectile after its windup")
	var expected_bolt_direction: Vector3 = (warned_impact + Vector3.UP * 0.9 - locked_bolt.global_position).normalized()
	assert(locked_bolt.direction.distance_to(expected_bolt_direction) < 0.02, "Soul bolt must travel to the telegraphed position instead of tracking the moving player")
	locked_bolt.queue_free()
	player.global_position -= Vector3(3.0, 0.0, 0.0)
	seer.queue_free()
	print("SMOKE: Ash Seer ranged attack passed")

	current_stage = "enemy hit interruption"
	var interrupted_enemy: Variant = enemy_script.new()
	game.add_child(interrupted_enemy)
	interrupted_enemy.setup(player, game, 0, false, 0)
	interrupted_enemy.attack_windup = 0.5
	interrupted_enemy.attack_timer = 0.0
	interrupted_enemy.take_hit(1, Vector3.ZERO)
	assert(interrupted_enemy.attack_windup == 0.0, "Player hits must interrupt a standard enemy's committed windup")
	assert(interrupted_enemy.stagger_timer > 0.0 and interrupted_enemy.attack_timer >= 0.32, "Interrupted enemies must briefly stagger before recommitting")
	interrupted_enemy.queue_free()
	print("SMOKE: enemy hit interruption passed")

	current_stage = "enemy death"
	var enemy: Variant = enemy_script.new()
	game.add_child(enemy)
	enemy.setup(player, game, 0, false, 0)
	enemy.position = Vector3(2.0, 0.2, 0.0)
	game.enemies.append(enemy)
	var previous_kills: int = game.total_kills
	var previous_shards: int = game.forge_shards
	enemy.take_hit(10000, Vector3.ZERO)
	assert(game.total_kills == previous_kills + 1, "Enemy death must update run kill count")
	assert(game.forge_shards == previous_shards + 2, "A normal enemy kill must award two persistent Ashen Shards")
	assert(not game.enemies.has(enemy), "Dead enemy must leave active enemy list")
	assert(game.find_child("SoulReleaseRing", true, false) != null, "Enemy death must release a visible soul ring")
	print("SMOKE: enemy death and cleanup passed")

	current_stage = "boss entrance presentation"
	game.boss_entrance_impact(Vector3(0.0, 0.2, -19.0))
	assert(game.camera_fov_kick >= 4.0, "Boss entrance must trigger the camera reveal")
	current_stage = "cancel stale boss aftershocks on restart"
	player.invulnerable_time = 0.0
	var health_before_slam: int = player.health
	game.boss_slam(player.global_position, 2.0, 12, 2)
	assert(player.health == health_before_slam - 12, "Boss slam must apply its immediate impact")
	var health_after_slam: int = player.health
	game.run_generation += 1
	await create_timer(0.42, true).timeout
	assert(player.health == health_after_slam, "A delayed boss aftershock must not damage the next run after its generation changes")
	current_stage = "pause boss aftershock safely"
	player.invulnerable_time = 0.0
	game.boss_slam(player.global_position, 2.0, 12, 2)
	var health_before_pause_aftershock: int = player.health
	paused = true
	await create_timer(0.42, true).timeout
	assert(player.health == health_before_pause_aftershock, "A delayed boss aftershock must not resolve while the game is paused")
	paused = false
	player.invulnerable_time = 0.0
	await create_timer(0.42, true).timeout
	assert(player.health < health_before_pause_aftershock, "The delayed boss aftershock must resume after unpausing")

	current_stage = "realm hazard signatures"
	game.wave = 3
	game.story_chapter = 1
	game._begin_forge_hazard()
	assert(game.find_child("TideSurgeRing_0", true, false) != null, "Drowned Basilica hazard must telegraph a three-ring tidal surge")
	var tide_countdown := game.forge_hazard_marker.get_node_or_null("HazardCountdown") as Label3D
	assert(is_instance_valid(tide_countdown), "Realm hazard must show a readable 3D impact countdown")
	game._update_forge_hazard(0.3)
	assert(tide_countdown.text == "IMPACT IN 1.5", "Hazard countdown must update as the warning window closes")
	if is_instance_valid(game.forge_hazard_marker):
		game.forge_hazard_marker.queue_free()
	game.forge_hazard_active = false
	game.story_chapter = 2
	game._begin_forge_hazard()
	assert(game.find_child("VoidImplosionEye", true, false) != null, "Hollow Crown hazard must telegraph a void implosion eye")
	assert(game.find_child("VoidPullShard_0", true, false) != null, "Void implosion must have inward-facing shard markers")
	if is_instance_valid(game.forge_hazard_marker):
		game.forge_hazard_marker.queue_free()
	game.forge_hazard_active = false
	game.story_chapter = 0

	current_stage = "chapter enemy composition"
	game.story_chapter = 1
	game.wave = 3
	game.rng.seed = 8191
	var drowned_seer_can_spawn := false
	for roll_index in range(64):
		if game._roll_enemy_variant() == 3:
			drowned_seer_can_spawn = true
			break
	assert(drowned_seer_can_spawn, "Drowned Basilica must introduce ranged Ash Seers")
	game.story_chapter = 0
	game.wave = 1
	assert(game._roll_enemy_variant() == 0, "The first Ashen March wave must introduce basic melee enemies")
	game.story_chapter = 0

	current_stage = "chapter boss identities"
	var matriarch: Variant = enemy_script.new()
	game.add_child(matriarch)
	matriarch.setup(player, game, 0, true, 1)
	assert(matriarch.health == 610, "Drowned Matriarch must have chapter-specific health")
	assert(matriarch.find_child("MatriarchTideHalo", true, false) != null, "Drowned Matriarch must have its own tide halo")
	assert(matriarch.find_child("MatriarchTideHeart", true, false) != null, "Drowned Matriarch must have a unique tide-lit heart")
	assert(matriarch.find_child("MatriarchTideHalo", true, false).is_in_group("boss_signature_animated"), "Matriarch halo must have a living orbit animation")
	assert(matriarch.find_children("MatriarchTideFin", "MeshInstance3D", true, false).all(func(fin): return fin.is_in_group("boss_signature_animated")), "Matriarch tide fins must sway independently")
	assert(matriarch.find_child("KingsFurnaceCore", true, false) == null, "Drowned Matriarch must not reuse the Hollow King's furnace core")
	var hollow_king: Variant = enemy_script.new()
	game.add_child(hollow_king)
	hollow_king.setup(player, game, 0, true, 2)
	assert(hollow_king.health == 700, "Hollow King must be the strongest chapter boss")
	assert(hollow_king.find_children("HollowKingCrownShard_*", "MeshInstance3D", true, false).size() == 7, "Hollow King must wear a unique seven-shard crown")
	assert(hollow_king.find_children("HollowKingCrownShard_*", "MeshInstance3D", true, false).all(func(shard): return shard.is_in_group("boss_signature_animated")), "Hollow King crown shards must levitate with staggered idle motion")
	matriarch.free()
	hollow_king.free()

	current_stage = "boss phase progression"
	var boss: Variant = enemy_script.new()
	game.add_child(boss)
	boss.setup(player, game, 0, true, 0)
	boss.target = player
	boss.attack_windup = 0.5
	boss.take_hit(240, Vector3.ZERO)
	assert(is_equal_approx(boss.attack_windup, 0.4), "Bosses must resist full interrupts while still losing a little windup time")
	assert(boss.health == 280, "Boss damage must reduce health before phase transition")
	boss._update_boss_phase()
	assert(boss.boss_phase == 2, "Boss must enter phase two below 285 health")
	assert(game.hud.find_children("BossPhaseBanner_*", "Label", true, false).size() >= 1, "Phase two must announce the guardian escalation with a HUD banner")
	boss.take_hit(170, Vector3.ZERO)
	assert(boss.health == 110, "Second boss hit must reduce health below phase-three threshold")
	boss._physics_process(0.016)
	assert(boss.boss_phase == 3, "Boss must enter phase three below 130 health")
	assert(game.hud.find_children("BossPhaseBanner_*", "Label", true, false).size() >= 2, "Phase three must trigger a second escalation announcement")
	current_stage = "boss charge contact"
	player.invulnerable_time = 0.0
	player.global_position = Vector3(0.0, 0.2, 0.0)
	boss.global_position = player.global_position - Vector3(0.0, 0.0, 1.7)
	boss.boss_charge_direction = Vector3(0.0, 0.0, 1.0)
	boss.boss_charge_time = 0.2
	boss.boss_charge_hit = false
	var health_before_charge: int = player.health
	boss._physics_process(0.016)
	assert(boss.boss_charge_hit, "Boss charge must register a single contact")
	assert(player.health < health_before_charge, "Boss charge contact must damage the player")
	boss.take_hit(1000, Vector3.ZERO)
	assert(game.boss_defeated, "Defeating the Hollow King must complete the boss encounter")
	boss.queue_free()
	print("SMOKE: boss phase transitions passed")

	current_stage = "upgrade progression"
	game._show_upgrade_choice()
	await process_frame
	assert(is_instance_valid(game.upgrade_panel), "Wave transition must show upgrade choices")
	var upgrade_viewport_width: float = game.get_viewport().get_visible_rect().size.x
	assert(game.upgrade_panel.size.x <= upgrade_viewport_width, "Upgrade panel must fit the active mobile viewport")
	var upgrade_stack: VBoxContainer = game.upgrade_panel.get_child(0)
	var upgrade_button: Button = upgrade_stack.get_child(2)
	assert(upgrade_button.custom_minimum_size.x <= game.upgrade_panel.size.x - 20.0, "Upgrade choices must fit inside the responsive panel")
	game._choose_upgrade({"kind": "edge"})
	assert(game.wave == 2, "Choosing a blessing must advance to the next wave")
	game._choose_upgrade({"kind": "harvest"})
	assert(game.wave == 3 and game.soul_leech == 6, "Eclipse Feed must unlock healing on kills")
	player.health = player.max_health - 20
	var health_before_leech: int = player.health
	var leech_victim: Variant = enemy_script.new()
	game.add_child(leech_victim)
	leech_victim.setup(player, game, 0, false, 0)
	game.enemies.append(leech_victim)
	leech_victim.take_hit(10000, Vector3.ZERO)
	assert(player.health == health_before_leech + 6, "Eclipse Feed must restore 6 vitality on a kill")
	print("SMOKE: upgrade progression and soul harvest passed")

	current_stage = "Forge eruption hazard"
	game.wave = 3
	player.health = player.max_health
	player.invulnerable_time = 0.0
	player.global_position = Vector3.ZERO
	game._begin_forge_hazard()
	assert(is_instance_valid(game.forge_hazard_marker), "Forge hazard must show a readable warning ring")
	game.forge_hazard_position = player.global_position
	game.forge_hazard_timer = 0.01
	var health_before_eruption: int = player.health
	game._update_forge_hazard(0.02)
	assert(player.health < health_before_eruption, "Standing in the Forge eruption must cause damage")
	if is_instance_valid(game.forge_hazard_marker):
		game.forge_hazard_marker.queue_free()
	game.forge_hazard_marker = null
	game.forge_hazard_active = false
	player.global_position = Vector3(16.2, 0.2, 0.0)
	game.rng.seed = 4821
	game._begin_forge_hazard()
	var edge_warning_offset: Vector3 = game.forge_hazard_position - player.global_position
	edge_warning_offset.y = 0.0
	assert(edge_warning_offset.length() >= 4.0, "Arena-edge hazards must preserve enough distance for a meaningful dodge")
	if is_instance_valid(game.forge_hazard_marker):
		game.forge_hazard_marker.queue_free()
	game.forge_hazard_marker = null
	game.forge_hazard_active = false
	player.global_position = Vector3.ZERO
	print("SMOKE: Forge eruption warning, damage and edge dodge space passed")

	current_stage = "pause and resume"
	game._toggle_pause()
	assert(paused, "Pause action must pause the scene tree")
	assert(not game.find_child("attack_touch_button", true, false).visible, "Combat controls must hide behind the pause menu")
	game._resume_game()
	assert(not paused, "Resume action must unpause the scene tree")
	assert(game.find_child("attack_touch_button", true, false).visible, "Combat controls must return after resuming")
	assert(game.find_child("ReturnToForgeButton", true, false) != null, "Pause menu must offer a route back to the forge title screen")
	current_stage = "alternate mode wave setup"
	game.game_mode = "survival"
	game.wave = 0
	game._start_wave()
	assert(game.wave == 1 and game.wave_remaining == 6, "Rift Survival must begin with six enemies in its first wave")
	assert(game.message_label.text.begins_with("RIFT SURVIVAL"), "Rift Survival must show its own mode introduction")
	game.game_mode = "trial"
	game.wave = 0
	game._start_wave()
	assert(game.wave == 1 and game.wave_remaining == 8, "Relic Trial must begin with an expanded elite wave")
	assert(game.message_label.text.begins_with("RELIC TRIAL"), "Relic Trial must show its own challenge introduction")
	player.health = player.max_health - 40
	var trial_health: int = player.health
	var trial_max_health: int = player.max_health
	var trial_attack_damage: int = player.attack_damage
	game._start_wave()
	assert(game.wave == 2 and game.wave_remaining == 10, "Relic Trial must escalate enemy counts between rounds")
	assert(player.health == trial_health and player.max_health == trial_max_health, "Relic Trial must not grant automatic healing or vitality")
	assert(player.attack_damage == trial_attack_damage, "Relic Trial must not grant automatic free power blessings")
	game.game_mode = "boss_rush"
	game.story_chapter = 2
	game.wave = 4
	game._start_wave()
	assert(game.wave == 5 and game.wave_remaining == 0, "Boss Rush must skip directly to the final encounter")
	assert(game.message_label.text.begins_with("BOSS RUSH"), "Boss Rush must show its own mode introduction")
	game.game_mode = "eclipse_siege"
	game.wave = 4
	game._start_wave()
	assert(game.wave == 5 and game.wave_remaining == 0, "Eclipse Siege must open its first seal gate on wave five")
	assert(game.message_label.text.begins_with("SEAL GATE 1"), "Eclipse Siege must identify its first seal encounter")
	game.game_state = "won"
	game.wave = 5
	game.boss_defeated = true
	game._start_wave()
	assert(game.wave == 6 and game.wave_remaining == 16, "Eclipse Siege must resume with a full second-realm wave after its first seal")
	assert(game.find_child("RealmTransitionFade", true, false) != null, "Eclipse Siege must conceal its realm change with a cinematic transition")
	await create_timer(1.0, true).timeout
	assert(game.story_chapter == 2 and game.find_child("HollowCrownMonolith", true, false) != null, "Eclipse Siege must move the actual world into the Hollow Crown after wave five")
	game.wave = 9
	game._start_wave()
	assert(game.wave == 10 and game.wave_remaining == 0, "Eclipse Siege must reserve wave ten for its final seal boss")
	assert(game.message_label.text.begins_with("SEAL GATE 2"), "Eclipse Siege must identify its final seal encounter")
	game.game_mode = "boss_rush"
	current_stage = "campaign transition hazard cleanup"
	game.story_chapter = 0
	var campaign_hazard := Node3D.new()
	campaign_hazard.name = "CampaignTransitionHazard"
	game.add_child(campaign_hazard)
	game.forge_hazard_marker = campaign_hazard
	game.forge_hazard_active = true
	game.forge_hazard_timer = 0.6
	player.dash_cooldown = 0.8
	player.special_cooldown = 3.5
	player.riposte_bonus = 0.65
	player.combo_stage = 2
	game.game_state = "won"
	game._continue_campaign()
	assert(game.find_child("CampaignTransitionFade", true, false) != null, "Story chapter continuation must begin with a cinematic fade")
	await create_timer(1.1, true).timeout
	assert(game.find_child("CampaignTransitionFade", true, false) == null, "Story chapter fade must clear before gameplay resumes")
	assert(game.story_chapter == 1 and game.game_state == "playing", "Campaign continuation must enter the next realm")
	assert(not game.forge_hazard_active and game.forge_hazard_marker == null, "Campaign transition must clear the previous realm's hazard marker")
	assert(game.forge_hazard_timer == 0.0 and game.forge_hazard_position == Vector3.ZERO, "Campaign transition must reset realm hazard state")
	assert(player.dash_cooldown == 0.0 and player.special_cooldown == 0.0, "A new chapter must restore both movement abilities")
	assert(player.riposte_bonus == 0.0 and player.combo_stage == 0, "A new chapter must clear temporary combat-chain state")
	if is_instance_valid(game.result_panel):
		game.result_panel.queue_free()
	game.game_state = "playing"

	current_stage = "restart selected mode"
	game.game_state = "won"
	var stale_hazard := Node3D.new()
	stale_hazard.name = "StaleHazardTelegraph"
	game.add_child(stale_hazard)
	game.forge_hazard_marker = stale_hazard
	game.forge_hazard_active = true
	game.forge_hazard_timer = 0.4
	game._run_again()
	assert(game.game_mode == "boss_rush" and game.wave == 5, "Retry must restart the same selected mode")
	assert(not game.boss_spawned and not game.boss_defeated, "Retry must clear prior guardian encounter state")
	assert(not game.wave_transition and game.wave_remaining == 0, "Retry must clear previous wave transition state")
	assert(game.soul_leech == 0 and game.combo_count == 0, "Retry must reset run-only combat upgrades and combo state")
	assert(not game.forge_hazard_active and game.forge_hazard_marker == null, "Retry must remove stale realm hazard telegraphs")
	assert(game.forge_hazard_timer == 0.0 and game.forge_hazard_position == Vector3.ZERO, "Retry must reset hazard timing and position")
	assert(is_instance_valid(game.player), "Retry must create a fresh player")
	assert(not game.boss_status_label.visible, "Retry must clear the previous guardian status banner")
	print("GAMEPLAY_SMOKE_TESTS: PASS")
	game.queue_free()
	await process_frame
	quit(0)
