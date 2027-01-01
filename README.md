# Toofan Nagar (तूफ़ान नगर)

An original open-world browser game set in six invented Indian cities. You play Chiku, a tiffin runner up against Gullu Seth, who wants to flatten the old bazaar.

- Six cities joined by seven bridges and a train
- Eight vehicles, from a scooter to a city bus
- Six story missions, auto fares, police, day and night, rain and snow
- Written in plain JavaScript with three.js. There is no build step.

## Run it

You need Python 3 and an internet connection (three.js and the fonts load from the web).

```
python3 -m http.server 8080 --bind 127.0.0.1
```

Then open http://localhost:8080. Opening `index.html` directly will not work, because the models load over HTTP.

## Graphics levels

Choose a level on the start or pause screen. The first visit picks one from the graphics chip.

| Level | For | What it draws |
|---|---|---|
| Low | Older laptops, Intel HD/UHD graphics, 4 GB of memory | Lighter models, 720p picture, simple shadows, shorter view |
| HDRI | Most newer laptops | High-range sky lighting, reflections, glow, full surface textures |
| Ultra | Gaming laptops and Apple M chips | Full models, sharpest shadows, longest reflections, biggest crowds |

If a level crashes, the next visit starts one level lower. The game needs WebGL 2: if the start button says "3D is switched off", turn on graphics acceleration in the browser settings.

## Physics and light

- Springs and dampers at every wheel: bodies dive, squat, lean and bounce through potholes and craters
- Ground that keeps tyre ruts, footprints, skid marks and blast craters (HDRI and Ultra)
- Sea surface solved as a wave field: hulls, swimmers and rain push it, and waves bounce off the sea wall (HDRI and Ultra)
- Light beams in the air from the sun, lamps and headlights, and signs that light nearby walls (HDRI and Ultra)
- Slow motion on `Z`, and for a moment in big crashes, explosions, takedowns and dives

## Phones

It also runs in Chrome on Android and Safari on iPhone, with on-screen controls. Phones always play in landscape. Android goes full screen on the first tap. Phones download lighter files (about 24 MB instead of 66 MB). On iPhone, use **Share, then Add to Home Screen** to play without the browser bar.

## Controls

| Key | Action |
|---|---|
| W A S D | Move and drive |
| Mouse | Look around |
| E | Enter or leave a vehicle or boat, buy chai |
| Shift, Space | Sprint, jump or handbrake |
| F, X, Q | Punch, take down, throw chappal |
| M | Map and trains |
| H, R, N | Horn, radio station, next song |
| T | Pick up fares in an auto |
| C, P | Camera, pause |

The full list is on the start screen, where blood can also be switched off.

## Music

The radio plays tunes composed for this game. **Add my songs** plays audio files from your own computer. They stay in your browser and are never uploaded.

## Credits

- Body shapes, skins, hair and some clothes: [MakeHuman](http://www.makehumancommunity.org) (CC0)
- Surface photographs: [Poly Haven](https://polyhaven.com) (CC0)
- 3D library: [three.js](https://threejs.org) (MIT)

The cities, characters, story, vehicles and music are original. Vehicles are unbranded, and faces are not based on real people.

The Python scripts in `tools/` rebuild the models from the MakeHuman and Poly Haven sources, which are not included here.
