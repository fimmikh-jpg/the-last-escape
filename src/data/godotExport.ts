export interface BlueprintFile {
  filename: string;
  label: string;
  language: string;
  description: string;
  content: string;
}

export const GODOT_BLUEPRINT_FILES: BlueprintFile[] = [
  {
    filename: 'project.godot',
    label: 'project.godot',
    language: 'ini',
    description: 'Godot 4.3 project manifest preconfigured for Android & Windows offline builds.',
    content: `; Engine configuration file for Godot 4.x
config_version=5

[application]
config/name="The Last Escape"
config/description="Offline 3D educational horror-survival game teaching 100 C++ topics."
run/main_scene="res://scenes/title_screen.tscn"
config/features=PackedStringArray("4.3", "GL Compatibility")
config/icon="res://assets/icon.png"

[autoload]
GameState="*res://scripts/game_state.gd"
AudioManager="*res://scripts/audio_manager.gd"
SaveSystem="*res://scripts/save_system.gd"

[display]
window/size/viewport_width=1280
window/size/viewport_height=720
window/handheld/orientation=0
window/stretch/mode="canvas_items"

[rendering]
renderer/rendering_method="gl_compatibility"
renderer/rendering_method.mobile="gl_compatibility"
textures/vram_compression/import_etc2_astc=true
`,
  },
  {
    filename: 'scripts/game_state.gd',
    label: 'game_state.gd',
    language: 'gdscript',
    description: 'Shared offline state & progression store identical across Android and Windows.',
    content: `extends Node

const SAVE_PATH := "user://the_last_escape_save.json"
const TOTAL_ROOMS := 100
const MAX_CANDLES := 7

var player_name: String = "Explorer"
var character_gender: String = "boy"
var current_room_id: int = 1
var completed_rooms: Array[int] = []
var completed_lessons: Array[int] = []
var chapter_tests: Dictionary = {}
var final_exam_passed: bool = false
var final_pass_percent: int = 70
var rooms_data: Array = []

func _ready() -> void:
\tload_curriculum()
\tload_progress()

func load_curriculum() -> void:
\tvar file := FileAccess.open("res://data/curriculum_100_rooms.json", FileAccess.READ)
\tif file:
\t\tvar parsed = JSON.parse_string(file.get_as_text())
\t\tif parsed is Dictionary and parsed.has("rooms"):
\t\t\trooms_data = parsed["rooms"]

func save_progress() -> void:
\tvar payload := {
\t\t"player_name": player_name,
\t\t"character_gender": character_gender,
\t\t"current_room_id": current_room_id,
\t\t"completed_rooms": completed_rooms,
\t\t"completed_lessons": completed_lessons,
\t\t"chapter_tests": chapter_tests,
\t\t"final_exam_passed": final_exam_passed,
\t\t"final_pass_percent": final_pass_percent
\t}
\tvar file := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
\tif file:
\t\tfile.store_string(JSON.stringify(payload, "\\t"))

func load_progress() -> void:
\tif not FileAccess.file_exists(SAVE_PATH):
\t\treturn
\tvar file := FileAccess.open(SAVE_PATH, FileAccess.READ)
\tif file:
\t\tvar data = JSON.parse_string(file.get_as_text())
\t\tif data is Dictionary:
\t\t\tplayer_name = data.get("player_name", "Explorer")
\t\t\tcharacter_gender = data.get("character_gender", "boy")
\t\t\tcurrent_room_id = data.get("current_room_id", 1)
\t\t\tcompleted_rooms = data.get("completed_rooms", [])
\t\t\tcompleted_lessons = data.get("completed_lessons", [])
\t\t\tchapter_tests = data.get("chapter_tests", {})
\t\t\tfinal_exam_passed = data.get("final_exam_passed", false)
\t\t\tfinal_pass_percent = data.get("final_pass_percent", 70)
`,
  },
  {
    filename: 'scripts/player_controller.gd',
    label: 'player_controller.gd',
    language: 'gdscript',
    description: 'Cross-platform WASD + mouse look (Windows) and touch joystick (Android).',
    content: `extends CharacterBody3D

@export var move_speed: float = 5.0
@export var look_sensitivity: float = 0.003
@onready var camera_pivot: Node3D = $CameraPivot

var touch_move_vec: Vector2 = Vector2.ZERO
var gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity")

func _unhandled_input(event: InputEvent) -> void:
\tif event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
\t\trotate_y(-event.relative.x * look_sensitivity)
\t\tcamera_pivot.rotate_x(-event.relative.y * look_sensitivity)
\t\tcamera_pivot.rotation.x = clamp(camera_pivot.rotation.x, -0.7, 0.7)
\telif event.is_action_pressed("interact"):
\t\ttry_interact()

func _physics_process(delta: float) -> void:
\tif not is_on_floor():
\t\tvelocity.y -= gravity * delta

\tvar kb_dir := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
\tvar input_vec := kb_dir if kb_dir.length() > 0.05 else touch_move_vec
\tvar direction := (transform.basis * Vector3(input_vec.x, 0, input_vec.y)).normalized()

\tvelocity.x = direction.x * move_speed
\tvelocity.z = direction.z * move_speed
\tmove_and_slide()

func try_interact() -> void:
\tvar ray: RayCast3D = $CameraPivot/InteractRay
\tif ray and ray.is_colliding():
\t\tvar collider = ray.get_collider()
\t\tif collider.has_method("on_interact"):
\t\t\tcollider.on_interact()
`,
  },
  {
    filename: 'scripts/candle_ghost_manager.gd',
    label: 'candle_ghost_manager.gd',
    language: 'gdscript',
    description: '7-candle lifeline progression, flickering lights, ghost approach, and door escape.',
    content: `extends Node3D

signal room_failed
signal room_escaped

var candles: int = 7
var ghost_target_z: float = -12.0

@onready var ghost_node: Node3D = $Ghost
@onready var door_pivot: Node3D = $ExitDoorPivot
@onready var room_light: OmniLight3D = $RoomLight

func reset_room() -> void:
\tcandles = 7
\tupdate_horror_state()

func on_wrong_answer() -> void:
\tcandles = max(0, candles - 1)
\tupdate_horror_state()
\tif candles == 0:
\t\temit_signal("room_failed")

func update_horror_state() -> void:
\t# 7: normal, 6: sounds, 5: flicker, 4: shadow, 3: visible, 2: close, 1: max suspense
\tghost_node.visible = candles <= 4
\tmatch candles:
\t\t4: ghost_target_z = -9.0
\t\t3: ghost_target_z = -6.5
\t\t2: ghost_target_z = -4.2
\t\t1: ghost_target_z = -2.4
\t\t_: ghost_target_z = -12.0

\tvar tween := create_tween()
\ttween.tween_property(ghost_node, "position:z", ghost_target_z, 0.8)

func on_room_cleared() -> void:
\tghost_node.visible = false
\tvar tween := create_tween()
\ttween.tween_property(door_pivot, "rotation:y", deg_to_rad(95.0), 1.0)
\ttween.parallel().tween_property(room_light, "light_energy", 3.2, 0.8)
\temit_signal("room_escaped")
`,
  },
  {
    filename: 'PLAY_STORE_PUBLISHING_GUIDE.md',
    label: 'Play Store Guide',
    language: 'markdown',
    description: 'Google Play Store release checklist, Privacy/Families policy draft, and ethical monetization plan.',
    content: `# The Last Escape — Google Play Store & Windows Release Kit

> **Status Note:** This game is NOT yet published to Google Play. Use this checklist when compiling native binaries with Godot 4.

## 1. Android Export (APK & AAB)
- Engine: Godot 4.3 (GL Compatibility renderer for older phones).
- Install Android Build Template + OpenJDK 17 + Android SDK Platform 34+.
- Package ID: \`com.thelastescape.cppsurvival\`
- Orientation: Landscape (Sensor Landscape).
- Permissions: NONE required for core offline gameplay (no location, contacts, camera, or storage scraping).
- Generate release keystore (\`keytool -genkey -v -keystore release.keystore ...\`).
- Export \`.apk\` for device testing and signed \`.aab\` (Android App Bundle) for Play Console upload.

## 2. Windows PC Export
- In Godot 4: Project -> Export -> Windows Desktop.
- Export \`TheLastEscape.exe\` (with embedded PCK or companion .pck).
- Optionally wrap in an Inno Setup installer with Start Menu shortcut & uninstaller.

## 3. Store Listing Assets
- App Icon: 512×512 PNG (included in /public/pwa-512x512.png).
- Feature Graphic: 1024×500 PNG.
- Screenshots: At least 4 landscape screenshots (Title, 3D Room, Lesson Panel, Quiz/Candles).
- Content Rating: IARC questionnaire (mild fantasy suspense, non-graphic educational horror).

## 4. Child Safety & Privacy Policy Draft
- Collects zero personal data (players choose an optional nickname only).
- All 100 rooms, 100 lessons, 500 questions, audio, and saves remain 100% local on-device.
- No internet login, no chat with strangers, no multiplayer, no location, no contacts.
- Designed to meet Google Play Families Policy requirements.

## 5. Optional Compliant Monetization Models
- **Model A (Recommended):** Paid premium one-time purchase (no ads ever).
- **Model B:** Free full Chapter 1–2 preview or full free offline game with optional cosmetic outfit/mansion-theme packs behind a parental gate.
- **Rules if ads are ever considered:**
  - Never interrupt a lesson, quiz, chapter test, or final exam.
  - Non-personalized, child-safe Families-certified ad SDK only.
  - Completely optional — never blocks offline play or completing all 100 rooms.
`,
  },
  {
    filename: 'build_windows_godot.bat',
    label: 'build_windows.bat',
    language: 'bat',
    description: 'Local Windows helper script for exporting TheLastEscape.exe once Godot 4 is installed on your PC.',
    content: `@echo off
REM The Last Escape v1.0.0 - Local Windows Export Helper Script
REM NOTE: This script does NOT bundle a compiled EXE. Install Godot 4.3 first.

where godot4 >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Godot 4 CLI (godot4) not found in PATH.
  echo Download Godot 4.3 from https://godotengine.org/download/windows/
  pause
  exit /b 1
)

if not exist "builds\\windows" mkdir "builds\\windows"
echo Exporting The Last Escape v1.0.0 for Windows Desktop...
godot4 --headless --export-release "Windows Desktop" "builds\\windows\\TheLastEscape.exe"
echo Done! Check builds\\windows\\TheLastEscape.exe
pause
`,
  },
];
