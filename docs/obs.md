# OBS browser source

The stage page renders the avatar on a transparent canvas, ready for an OBS browser source.

## Requirements

- OBS Studio 33.0.2 or newer on Windows. Version 33.0.1 and earlier cannot run WebGPU in a browser source and show a black source.
- Browser source hardware acceleration enabled: Settings, Advanced, Sources.
- The server running (`bun run dev` or `bun run start`).

## Add the source

1. Add a **Browser** source.
2. Set the URL to `http://127.0.0.1:4177/stage`, or the address in `aerial.config.ts`.
3. Set the width and height to `output.width` and `output.height` from `aerial.config.ts`. The default is 1920 by 1080.
4. Leave the custom CSS as OBS provides it. The page already has a transparent background.

The page reads `/api/config` every two seconds. Changes to the output size, frame rate and background apply without reloading the source.

## Diagnostics

Open `/stage?debug=1` in a browser, or use it as the URL in OBS, to show an overlay with:

- the GPU adapter and the multisampling level
- the canvas size, background mode and target frame rate
- the measured frame rate, with average and worst frame times
- the GPU time of the render pass, where the GPU can measure it
- a graph of recent frame times, with the frame budget marked
- whether the context is secure, WebGPU is present and a camera API exists

Add `&probe=camera` to also open the camera once and report the stream size or the error name. A normal browser asks for permission; a browser source may not be able to.

Add `&preview=1` to see a checkerboard behind the transparent canvas. Other parameters are listed in [rendering.md](rendering.md).

## Troubleshooting

| Symptom                    | Check                                                                               |
| -------------------------- | ----------------------------------------------------------------------------------- |
| Black source in OBS        | OBS is older than 33.0.2, or browser source hardware acceleration is off            |
| A red message on the page  | The message names the failure, for example a missing adapter or a shader error      |
| Low frame rate in OBS      | Set the source frame rate to match `output.fps`, and turn off the preview if unused |
| The page reloads by itself | The GPU device was lost. The page reloads once the driver recovers                  |
