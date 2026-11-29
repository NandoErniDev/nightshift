# NIGHTSHIFT

A browser 3D open-city night driving game. Handcrafted procedural city, real rigid-body vehicle physics, five game modes, deep customization — no asset downloads, everything is generated at runtime.

**Live:** https://nightshift.naerdev.ch

![Nightshift](shots/03-driving.png)

## What is it

You drive a car through a rain-slick neon city at night: wide avenues, narrow side streets, intersections with working traffic lights, a tunnel, a cable-stayed bridge, two multi-storey car parks, skyscrapers, residential blocks, an industrial strip, a stadium, a monorail and a ferris wheel. Traffic follows the road graph and obeys signals, pedestrians walk the block perimeters, the clock rolls through the night and rain comes and goes.

## Controls

| Key | Action |
| --- | --- |
| `W` / `↑` | Throttle |
| `S` / `↓` | Brake, then reverse |
| `A` `D` / `←` `→` | Steer |
| `Space` | Handbrake (drift) |
| `C` | Camera: chase → far → hood |
| `R` | Recover car onto the nearest road |
| `Esc` | Pause |
| Gamepad | Left stick steer, RT/LT throttle/brake, A handbrake |

## Modes

- **Free Drive** — explore with no limits.
- **Time Trial** — five checkpoints, beat the clock, medal times.
- **Checkpoint Run** — a longer route, one mistake costs you.
- **Drift Challenge** — score angle × speed × time, chain drifts for multipliers.
- **Speed Challenge** — hit the traps above the target speed.

Progress (XP, rank, best results, credits, owned cars, paint/wheels/mods) is saved to `localStorage`.

## Vehicles

| Car | Character |
| --- | --- |
| **Vanta GT** | rear-drive sports coupé, the all-rounder |
| **Kōsei RS** | light, nimble, loves to rotate |
| **Bastion V8** | heavy muscle, huge torque, lazy steering |
| **Meridian X** | all-wheel-drive hypercar, brutal and planted |

Each has its own mass, engine force, grip, suspension, gearbox, top speed and downforce. Paint, rim colour, wheel style, tint, spoiler and underglow are per-car and persist.

## Tech

- **React 19 + TypeScript (strict)** with **@react-three/fiber** and **drei**.
- **Rapier** (`@react-three/rapier` / `@dimforge/rapier3d-compat`) for the physics world: one dynamic body per car and kinematic bodies for traffic.
- **Custom raycast-suspension vehicle model** (`src/game/vehicle/physics.ts`): four suspension rays with spring/damper, per-wheel friction circle, load transfer, rear/front/all-wheel drive, handbrake grip loss, aero drag and downforce, roll resistance and automatic recovery. Forces are applied inside Rapier's pre-step hook, so the car behaves the same at 30 fps and 144 fps.
- **Procedural city** (`src/game/city/`): deterministic seeded layout, merged geometry per chunk and facade variant, two LOD levels, chunk streaming around the camera, instanced street furniture, canvas-generated textures (facades, asphalt, water, neon, sky).
- **Traffic and pedestrians** on the road graph with a signal state machine and car-following.
- **Audio** is fully synthesised with the Web Audio API (engine, tyres, rain, wind, impacts, UI).
- **HUD** updates through `requestAnimationFrame` against a mutable telemetry object instead of re-rendering React 60 times a second.
- **Quality presets** (Low / Medium / High) control pixel ratio, shadows, bloom, rain count, traffic count and view distance, plus adaptive resolution when the frame rate drops.

## Run it

```bash
npm install
npm run dev        # http://localhost:3002
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

## Layout

```
src/
  App.tsx                  canvas, physics root, screen routing
  game/
    config.ts              vehicles, quality presets, city + palette constants
    state.ts               persisted store (settings, progress, customization)
    input.ts               keyboard/gamepad, telemetry singleton
    city/                  layout, chunks, materials, textures, street furniture,
                           infrastructure, landmarks, traffic signals
    vehicle/               physics model, car mesh, camera rig
    traffic/               traffic + pedestrians
    gameplay/              session rules, gates, director
    world/                 atmosphere, lighting, weather, rain, post
    audio/                 synthesised audio engine
    ui/                    HUD, minimap, intro, garage, screens
  styles.css               design system and all UI
```

## Notes

- Everything is generated in code — no textures, models or audio files are downloaded at runtime.
- The build is a single static bundle; any static host works.
