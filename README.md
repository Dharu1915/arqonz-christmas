# Arqonz Christmas 2026 — The World of Connections

Immersive 3D Christmas microsite. **Current status: Phase 6 (production) complete except the public deployment.**

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production bundle in dist/
npm run preview    # serve the production build
```

Quality can be forced for testing with `?quality=high|medium|low`.

## Stack
React 19 · Vite · TypeScript · three.js · React Three Fiber · Drei · @react-three/postprocessing · GSAP · Framer Motion · Zustand · Web Audio API.

## Architecture

```
src/
  state/experienceStore.ts   UI-facing state: phase, quality profile, sound, reduced-motion
  scene/
    world.ts                 single source of truth: track curve, terrain height, moon, sightlines
    director/director.ts     GSAP timelines + mutable `stage`/`cam` values (no per-frame React renders)
    camera/CameraRig.tsx     damped shot following, pointer/touch parallax, handheld drift, portrait FOV
    environment/             NightSky, Mountains, SnowTerrain, PineForest, Railway, SnowRocks,
                             DistantVillage, GroundMist, Snowfall, Lighting
    train/                   Locomotive, Cars (tender, coaches), SteamSmoke, HeadlampFX, trainState
    santa/                   Santa rig, procedural geometry, santaState (gestures and expression)
    station/Station.tsx      platform, canopy, station house, Christmas tree, gifts
    destinations/            Village (plots, markers), one file per destination, kit (parts and drawn panels),
                             showcase (live story state)
    Baked.tsx                merges static meshes into one draw call per material
    effects/PostFX.tsx       bloom, ACES tone mapping, saturation, light vignette (lite chain on mobile)
    look.ts                  the animated-film look: soft light, rim light, rounded shapes
    Experience.tsx           Canvas, adaptive DPR, performance monitor (lazy-loaded)
  ui/                        LoadingScreen, IntroOverlay (hero, CTA, skip), JourneyOverlay (station), MapPanel, DestinationPanel, Brand, SoundToggle, Fallback
  data/destinations.ts       all destination copy, steps and product links
  lib/                       noise, quality detection, generative ambient audio
```

Scene logic never imports UI; UI talks to the scene only through `director` functions
(`startIntro`, `enterExperience`, `skipJourney`, `santaInteract`, `exploreWorld`, `visit`, `selectStep`, `backToMap`, …) and the store's `phase`.

Phases: `boot → intro → ready → journey → station → map ⇄ destination`, with `wish` reachable from both; after all six visits → `finale → reveal`.

## Phase 1 deliverable
- Snowy alpine valley: domain-warped ridged mountains with slope-based snow and height haze,
  sculpted snowfield with glitter, ~2,600 instanced snow-laden spruces (fewer on lower tiers), snow-capped boulders.
- Night sky shader: moon with halo, faint turquoise aurora, moonlit cloud banks, 5k twinkling stars.
- GPU snowfall (camera-wrapped particle box) + out-of-focus foreground flakes.
- Railway: swept rail profiles, instanced sleepers with snow caps, ballast bed, Victorian lanterns
  that ignite front-to-back with warm ground light pools and real point lights near the camera.
- Volumetric-style lighting: layered drifting ground mist, headlamp beam cone, anamorphic lens streaks.
- Intro sequence: dark → stars → snow → lanterns → distant train headlights → headline + CTA.
  Skip-intro, sound toggle (generative wind + celesta), reduced-motion support, WebGL fallback,
  error boundary, adaptive quality tiers (high/medium/low).

## Phase 2 deliverable
- Steam locomotive, tender with gifts and two lit coaches, each car following the curved track from its bogies.
  Wheels, side rods and pistons are driven by distance travelled; smoke beats follow the driving wheels.
- Journey: trackside pass → tracking shot → wide station arrival → Santa at the cab window (about 21 s, skippable).
- Santa: blinks, smiles, watches the visitor, waves, presents a gift and points. Click him, or use "Say hello to Santa".
- Synthesised whistle, chuffs, brake hiss, station bell and sparkle (only while sound is on).
- Integrated GPUs get the low tier at reduced 3D resolution; text stays sharp.

Animated parts inside `<Baked>` must carry `userData={DYNAMIC}`, or they will be frozen into the merged mesh.

## Phase 3 deliverable
- Village map above the valley: six plots on levelled ground (`PAD_LAYOUT` in `world.ts`), lit paths, gift markers
  that turn turquoise once visited. Select by 3D click, pin or panel; phones get one card at a time.
- DesignIQ studio, Procurement hall, AQIQ lab, VastuIQ observatory, SkillPro village and Marketplace city,
  each with its own architecture and a stepped story. Stories autoplay until the visitor picks a step;
  with reduced motion they never autoplay. City districts are clickable.
- Simulated content is labelled on screen: the AQIQ reply, quotations, profiles and the Vastu zones are illustrations.
  Nothing is sent to a server. Visited places are kept in `sessionStorage` only.
- Plots mount one by one after the train arrives, so they do not slow the opening.

## Phase 4 deliverable
- **Gifts**: one of Santa's gifts waits at every destination. Click it in 3D or in the panel to open it.
- **Progress**: six gift icons in the top bar (outline, turquoise = visited, gold = gift opened).
- **Map navigation**: drag to pan, scroll to zoom, arrow keys or swipe to change place, click to select, then enter.
  Inside a destination, scroll, swipe or left/right arrows move through the story; Escape returns to the map.
- **Coming-soon previews**: Agentic AI Automation and Land Intelligence rise from the snow during the finale.
  They are labelled COMING SOON in the scene, map and panel, have no links, and show simulated content only.
- **Wish generator** (`src/scene/wishes/`, `src/ui/WishPanel.tsx`): the words form in golden particles, fly to the
  Christmas star and leave a new star in the sky. Maximum 120 characters.
- Visits, gifts and wishes live in `sessionStorage` only (this tab, this session). There is no network request.

## Phase 5 deliverable
- **Grand Transformation** (`startFinale` in the director, scene parts in `src/scene/finale/`): offered once all six places
  are visited. About 33 seconds, skippable, and can be watched again from the map. The camera rises, the lights withdraw, then a
  ring of light leaves the station and wakes each building as it passes; turquoise pathways and golden particles connect
  the six places; the great tree lights up; the train runs through the village with Santa waving; closing line.
  Afterwards the map keeps the connections and the lit tree.
- `wakeable()` patches the shared glowing materials, so one uniform switches buildings on by distance. No extra lights.
- **Brand reveal** (`src/ui/RevealOverlay.tsx`): logo in a sweep of golden light, tagline, greeting, Explore / Replay /
  Back to the village. The 3D scene stops rendering while it is covered.
- "Replay experience" wraps the gifts again and clears visits. Wishes stay.
- **Sound** (`src/lib/audio.ts`): an original theme, synthesised live and re-arranged for each part of the story. Music, train,
  effects and wind are mixed separately; the train fades with camera distance; big moments duck the music. Off by
  default, and paused in background tabs.
- Reduced motion: the finished village and closing line are shown without flights or waves.

## Phase 6 deliverable
- **Loading:** `index.html` paints the loader before any script arrives. `Warmup.tsx` compiles all shaders in small slices
  before the first frame, so the page no longer freezes for seconds. (The station sign became a canvas texture for the same reason.)
- **Phones:** sharper rendering where the device can take it (lowered automatically if frames drop), safe areas for notches,
  a layout for phones held sideways, and the wish box stays above the on-screen keyboard.
- **Resilience:** `ContextGuard` + `SceneLost` offer a fresh start if the device takes the GPU away; visits, gifts and wishes are kept.
- **Security headers** in `vercel.json`: strict Content-Security-Policy (own files only). Framing is allowed only on
  arqonz.com. Adding analytics, a chat widget or any other external script means extending that policy.
- **Link preview:** `public/og.jpg` and Open Graph tags. Re-capture the image once the official logo is in place.

### Deploy to Vercel
The project builds with no settings or secrets. Either import the Git repository at vercel.com/new, or from this folder:

    npx vercel login
    npx vercel          # private preview link
    npx vercel --prod   # public site

Link previews use Vercel's production domain automatically. Set `SITE_URL` (for example `https://christmas.example.com`)
in the project's environment variables to override it.

### Known notes
- The browser console shows one `THREE.Clock` deprecation notice. It comes from React Three Fiber, not this project.
- Until `arqonz-logo.svg` is added, the browser logs a 404 for it and the plain company name is shown.

## Animated-film restyle
All scenic models were restyled from realistic to a rounded, colourful animated-film look. It is an original style: no
studio's characters, models or branding are used.
- `src/scene/look.ts` patches the lighting shader (soft wrap and rim light) and swaps plain boxes and cylinders for rounded
  ones inside `<Baked>`. Weak GPUs get fewer, simpler rounded shapes.
- Trees, mountains, rocks, far cottages, gifts, people, the train's proportions and Santa were remodelled; every palette
  was brightened. The realistic version is the first commit on `main`.

### Santa
Remodelled from the client's reference picture: closed happy eyes, full swept beard, drooping hat, gold buckle, brown
gloves and boots, one hand on his hip. Forms are in `santaGeometry.ts`, the rig and gestures in `Santa.tsx`.

## Production assets still required
Everything in the scene is procedural today. These need to be supplied or commissioned:

| Asset | Path | Notes |
|---|---|---|
| **Official Arqonz logo** | `public/brand/arqonz-logo.svg` | **Missing.** Until it is added, the header shows the plain text "ARQONZ" (no substitute logo is drawn). Light/white version for dark backgrounds. |
| Christmas locomotive | `public/models/locomotive.glb` | Rigged wheels/rods, smoke emitter socket, headlamp sockets, cab window, Draco/meshopt, ≤ 3 MB. Procedural model in use until supplied; swap inside `train/Locomotive.tsx`. |
| Santa character | `public/models/santa.glb` | Skinned, clips: idle, wave, look-at, smile (morph), present-gift, point. ≤ 4 MB. Procedural model in use until supplied; mounts at `LOCO.santaMount`. |
| Hero spruce (optional) | `public/models/spruce.glb` | Would replace the procedural spruce at the same pivot/scale. |
| Six destination buildings (optional) | `public/models/<destination>.glb` | Procedural models in use. Each would replace the matching `Building` component; footprint within a 16 m radius, front facing +Z, ≤ 1.5 MB each. |
| Recorded score + foley (optional) | `public/audio/` | The current soundtrack is synthesised with Web Audio; a recorded score could replace it. |

## Confirmed links
- Official site: https://www.arqonz.com (used for the brand link / fallback CTA).
- Product links live in `src/data/destinations.ts`. They come from the official site's own navigation and each
  returned a page on 2026-12-15: `/designiq/`, `/dashboard/rfqs/` (e-Negotiation; may ask for sign-in), `/aqiq/`,
  `/vastuiq/`, `/courses/` (SkillPro), `/products/`, `/experts-and-suppliers/`, `/properties/`, `/services/`.
- The official site has no dedicated "projects" page, so that district has no link.

## Deployment (Vercel)
`vercel.json` is included (Vite preset, `dist/` output, immutable caching for hashed assets).
Import the folder as a Vercel project, or run `npx vercel` from this directory.
