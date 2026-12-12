# Breakwater playtest

[Play the game](https://aeneasr.github.io/astra6.3-game/) · [Watch the highlights](https://aeneasr.github.io/astra6.3-game/Gameplay.mp4) · [Watch the uncut run](https://aeneasr.github.io/astra6.3-game/Recovery.mp4)

The comparison used the 49.93-second [Aftershock trailer on the creator’s page](https://www.spawn.co/@mattshumer/aftershock).
Direct playback of the Reddit post was unavailable. The two edits may differ.
Breakwater uses its own district, characters, objectives and synthesized sounds.
No frames, sound clips or code from the reference are in the game.

## One complete run

The [uncut recording](https://aeneasr.github.io/astra6.3-game/Recovery.mp4)
uses a planned sequence of mouse and keyboard inputs on [build 65dd4d1](https://github.com/aeneasr/astra6.3-game/commit/65dd4d1).
The player collects the third cell at about 00:18, starts Airlift at 00:22,
grabs the pod at 00:30 and throws it at 00:34. The pod swings under the
helicopter as it turns to leave. The take ends at 00:46.

Chromium captured 2,751 frames at 1920 × 1080 with stereo game audio.
A flash and tone test found a recording delay. The export moves the sound
60 ms earlier to correct it. Audio ends 74 ms before the last video frame.
The [highlights](https://aeneasr.github.io/astra6.3-game/Gameplay.mp4)
use six separate takes at normal speed and a 20 ms audio fade at each cut.
The rooftop shot at 00:11–00:17 uses the [updated camera](https://github.com/aeneasr/astra6.3-game/commit/06a9607).
The other five takes use the same build as the uncut run. The live game
also tells keyboard players to hold F to grapple.

## What the reviewers compared

Four AI reviewers checked the video sequence, individual frames, sound
and movement separately. The trailer cuts between cameras and mixes speech
and music with the effects. It shows no control inputs. It gives a reference
for what the player can see and hear, but it cannot establish input delay
or the original movement speed.

| Check | Trailer | Breakwater highlights |
| --- | --- | --- |
| Camera | The car stays visible until it hits at about 00:15. | At 00:23–00:25 the camera follows the car to the gate. Street view returns in time to see the wave approach. |
| Screenshots | At 00:17–00:20 the track buckles above a wet street. At 00:22–00:30 the camera shows several buildings at once. | At 00:08–00:11 the railcar rotates and bounces more than the connected cars in the trailer. At 00:42 upper floors tilt together, then split into slabs of similar size. |
| Sound | The rail impact gives way to a high metal squeal and smaller collisions. | The scrape is less pronounced. At 00:08 the rail crash follows the flash by about 40 ms. At 00:24 the gate burst follows by about 20 ms. The collapse has a narrower stereo image. |
| Movement | The opening walk is about two steps per second. The operator turns quickly near 00:20. | At 00:01–00:03 the rescue operator moves at a faster jog. The camera holds its distance through the stop and turn. The player jumps through the new opening at 00:06–00:07. |

| A tagged car opens the gate | Lumen Tower loses support |
| --- | --- |
| [![Water crosses Tide Street after the gate breaks.](docs/gate.jpg)](docs/gate.jpg) | [![Lumen Tower leans above the dust from the first collapse.](docs/cascade.jpg)](docs/cascade.jpg) |

Both images are unedited 1920 × 1080 game frames. The sound reviewer heard
no clipping or dropouts after activation. The train, gate and collapse takes
measured −16.1, −18.3 and −14.9 LUFS respectively. Their highest true peak
was −1.8 dBTP.

The movement reviewer found a sudden camera change when the player reached
a roof. [Compare the two cameras](https://aeneasr.github.io/astra6.3-game/Roof-comparison.mp4)
at 00:04.2. The parapet hides most of the player on the left. On the right
the camera checks clearance at the landing point while the player is still
climbing. The replay used the same 117 input events. In the fixed-step
simulation the largest camera movement near the ledge fell from 2.34 m
to 0.18 m per step. The player’s path and aim stayed the same.

## What changed during play

Four independent AI players tried successive builds without route instructions.
They chose keyboard and mouse inputs from screenshots. The recorder kept mistakes
and retries, but paused between inputs while the players decided what to do.
The times below refer to recorded action. The game clock can show a longer time.
Separate reviewers checked the moving footage and stereo audio.

| First recovery | What the player did | Follow-up |
| --- | --- | --- |
| About 46 s | Put a tag on a car and threw it at the floodgate. The wave carried the last cell back. | Holding aim during a long throw now follows the car until impact. |
| About 47 s | Used a different tool at each objective, tried to move the wreck and completed four runs. | The tether can tow a derailed coach. The harbor edge has signs and a warning. |
| About 49 s | Tried to grab a cell 9 m away and caught the car behind it. Later, the player saw a train hit the gap left by the tags and completed Airlift on the first throw. | A clear shot with the tether pulls the cell. The next grab requires a fresh press. |
| About 34 s | Pulled the tower cell from 21 m away, then caught the train cell in slow motion as the wave arrived. | The player used the new cue and delivered the rescue pod in first person. |

## Repeatable checks

Run `npm test` and `npm run test:playwright` as described in the [build instructions](README.md#build-from-source).
The seven simulation tests include a complete recovery and helicopter departure,
a roof landing, a train tow and a partial pull followed by a second grab. Two Chromium tests
cover the first click, damage, mixed mouse and touch input, the guide and rebuild.

The offline file also ran in Chromium, Firefox and WebKit with the network
disabled. Each browser recovered from a WebGL context loss during play and
while paused. Touch tests used browser emulation.

At 1920 × 1080 on an Apple M4 Max, three short Chromium input replays averaged
60 animation callbacks per second. During a separate run with several sessions
active, the recorded video averaged 34 frames per second. Replaying that input
without recording averaged 59.95 callbacks per second over 107 seconds. The
cause of the slowdown is unresolved. Use hardware acceleration for play.
