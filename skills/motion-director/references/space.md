# Kinetic sculpture · 立体动态装置

Use this rig when the action depends on parallax, an opening, moving cast shadows or focus passing from one object to another. It traces solid elliptical plates with holes and one sphere in a window-lit studio. The plates share an axis. Their spacing, size, tilt, activation and material response can vary. Choose a scene editor with appropriate modeling and simulation tools for arbitrary meshes, characters, deforming geometry or collision dynamics.

先用一句话定义因果关系，例如“珠子触碰第一片瓷环，转动传向远端，镜头穿过去看它如何收拢”。选一个最容易穿帮的镜头，先小尺寸渲染，再检查近景是否挡住动机、光影能否说清远近、回望后是否还认得原来的装置。横竖画面需要分别取景。

## Render a four-second study

Set `SKILL` to the installed skill directory. From the repository root, use `SKILL=skills/motion-director`. Use a new output path each time.

```sh
python3 "$SKILL/scripts/space.py" --init seed
python3 "$SKILL/scripts/space.py" --init seed-tall --portrait
python3 "$SKILL/scripts/space.py" seed/scene.json --layout seed/layout.json
python3 "$SKILL/scripts/review.py" seed/plan.json --layout seed/layout.json
python3 "$SKILL/scripts/space.py" seed/scene.json --frame 57 \
  --width 640 --samples 8 --backend cpu --out seed/open.png
python3 "$SKILL/scripts/space.py" seed/scene.json --samples 32 --backend cpu --out seed/cut.mp4
python3 "$SKILL/scripts/review.py" seed/plan.json seed/cut.mp4 \
  --layout seed/layout.json --out seed/review --step 10 --evidence
```

Use `seed-tall` throughout for the vertical version. Its camera moves higher and rolls toward the axis as the plates spread. The seeded plans contain 120 frames at 30 fps with no audio. The two projects share geometry and timing. Both are independent local copies.

- Python 3.10+ and the standard library handle initialization, validation and layout projection. Running `space.py scene.json` alone checks every frame centre.
- Rendering also needs `clang++` with C++17 and Clang vector extensions, plus FFmpeg with PNG, libx264 and AAC for scored movies. [Review](review.md) also uses ffprobe. The renderer compiles the bundled host in a temporary folder beside the output. Use a local folder that allows executable files and hard links.
- `--backend auto` selects Metal on native arm64 macOS and CPU elsewhere. Metal builds the [shader from source](https://developer.apple.com/documentation/metal/mtldevice/makelibrary(source:options:)) at runtime. Select `--backend cpu` if the device or framework is unavailable. Both paths were exercised on an Apple M5 with Clang 21 and FFmpeg 8.1. Other platforms and cross-device pixel identity remain unverified.
- `--frame 57` gives a PNG at absolute frame 57. `--shot seed` renders a single shot as MP4 with the same absolute animation clock. Omit both to export the full movie. `--width` sets an even preview width and rounds the proportional height to the nearest even number. Both dimensions must be even and within 16–8192. Review a preview against matching dimensions, length and audio policy.
- `--samples` controls rays per pixel, from 1 to 128, default 16. Try 8 for motion, 32 for a study, then 64–128 for thin edges and defocus. Each ray also samples shutter time, lens position and light direction. Inspect a fine edge and its shadow at full size. Output uses 8-bit H.264, 4:2:0, BT.709 for MP4.
- For an audible film, change `plan.audio` to `required` and [render a score](sound.md). Pass `--audio score.wav` with the full-length PCM WAV even for one shot. The selected interval uses [sample-accurate trimming](https://ffmpeg.org/ffmpeg-filters.html#atrim) and a reset audio clock. Omitting audio on a required plan yields a silent intermediate for later muxing.

## Edit the scene

Keep `plan.json` beside `scene.json`. Follow the [shared frame plan](review.md). Keyframes are zero-based, strictly increasing integers. Single keys hold. Each channel uses a cubic curve with slopes limited at direction changes. Values hold outside the keyed interval. Times are absolute except for camera keys, which restart at each shot. When changing cadence or duration, retime the tracks, cue frames and score together.

| Field | Meaning |
| --- | --- |
| `geometry.plates` and `profile` | 1–128 plates along X with the stack centred at X = 0. Optional radius multiplier per plate in [0.05, 1]. |
| `major`, `minor`, `height` | Outer semiaxes before profile scaling and the axis height above Y = 0. Keep minor ≤ major ≤ height. At zero rotation the major axis is vertical. |
| `pitch`, `thickness`, `aperture` | Centre spacing is a scalar or a list of `[frame, spacing]`. Keep thickness ≤ 99% of the smallest spacing. Aperture scales the inner semiaxes by 0.1–0.99. A higher value gives a thinner ring. |
| `bead.radius`, `bead.keys` | Sphere radius and `[frame, x, y, z]` in the same world units as the plates. |
| `rotor.initial`, `start`, `delay`, `rise` | Initial angle in degrees, first activation frame, delay in frames from first plate to last, then the duration of each plate's eased engagement. |
| `rotor.keys` | `[frame, spin, twist, amplitude, cycles, phase, follow]`. Spin, twist, amplitude and phase use unwrapped degrees. Cycles count waves across the stack. Follow goes from 0 at a fixed origin to 1 at the bead's clamped X position. |
| `camera.<shot id>` | `[localFrame, eyeX, eyeY, eyeZ, targetX, targetY, targetZ, verticalFov, lensRadius, focusDistance, roll]`. Angles are in degrees. A zero lens radius gives pinhole focus. Keep the aim distinct from the eye and off the exact vertical axis. |
| `shutter`, `shot_shutters` | Fraction of a frame, 0–1. Optional per-shot overrides such as `{"eye": 0.92}`. Sampling stays inside each shot. |
| `materials` | Six-digit sRGB hex values for `ceramic`, `glaze`, `brass`, `bead` and `plaster`. The local texture follows the plate. The window mask stays in world space. |
| `light` | `sun` points toward the light with positive Y. `radius` controls penumbra, `power` direct light, `fill` ambient light, `exposure` output gain and `falloff` wide-angle corner darkening. |

For a plate at fractional position `u` from 0 to 1, subtract the tracked bead fraction multiplied by `follow` to get `v`. Its engaged rotation in degrees is `spin + twist × v + amplitude × sin(2π × cycles × v + phase × π/180)`. For a readable travelling peak, start with `spin = 180`, `phase = 0`, `follow = 1` and move the bead above the stack. A changing pitch can open or compress the intervening shadows.

## Check framing and clearance

`--layout new.json` exports projections at the plan size as a separate preflight. By default it checks both subjects in every shot. For a close-up that intentionally crops the structure, specify only the subjects which must stay fully in frame. A shot omitted from this explicit map still gets the physical checks. For example, a film with a close-up, a wide shot and a trip through the opening can use this field in `scene.json`.

```json
{
  "framing": {
    "close": ["bead"],
    "wide": ["stack", "bead"]
  }
}
```

The boxes cover the sphere and both outer end caps of each plate under a pinhole camera at each frame centre. Crossing the camera plane flags clipping. Overlap is allowed because the bead can pass in front of the plates. The boxes exclude defocus, shutter blur and shadows. They cannot establish that a subject is visible behind another object. Re-export the layout after changing the scene or plan and inspect the decoded frames.

The renderer checks the bead and a conservative sphere around the lens against the floor, each other and the plates at sampled times. A clearance warning names the frame and plate when possible. Enlarge the opening, adjust the path or reduce lens radius, then retest the whole passage. A clean centre check still leaves between-frame motion to verify. The studio uses approximate reflections, ambient occlusion, softened bevel normals and a bounded light field. The paths are choreographed. No force or collision solver drives the motion.

成片检查要保留实际证据。`--layout` 能定位越界，透视重叠、擦镜速度、焦点、阴影和节拍仍需对照输出画面与声音。先验横竖版各自的镜位，再确认交付尺寸、节奏和音轨。
