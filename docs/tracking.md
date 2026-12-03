# Face tracking

Face tracking runs in the browser with MediaPipe's Face Landmarker. Camera frames never leave the machine: the page reads the webcam, runs the model locally and sends only head angles and expression values to the server.

## Setup

```sh
bun install
bun run models
bun run dev
```

`bun run models` downloads the face model once into `public/models`. MediaPipe's WebAssembly files are copied from `node_modules` into `public/mediapipe` whenever routes are generated, so nothing loads from a CDN while the app runs.

## Use

1. Open `http://127.0.0.1:4177/tracker` and allow the camera. The page shows the preview, the detection rate, the inference time and the current pose in degrees.
2. Open `/stage?debug=1`. The overlay shows the tracked pose, and the television head follows it. When tracking stops for half a second, the head returns to its idle motion.

## Direction

If the head turns the wrong way, flip the sign of that axis in `src/tracking/mapping.ts`.

## Tab throttling

Browsers slow timers in hidden tabs. The tracker drives detection from a worker timer, which keeps running. To check it, minimize the tracker window and watch the detection rate on the stage overlay's tracking line or reopen the tracker page; the `page` line reads `hidden` while it is minimized.

## What is sent

Each frame has a timestamp, whether a face is present, three head angles and seven expression values. The server relays frames to open stage pages and keeps only the latest one in memory.
