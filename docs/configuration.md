# Configuration

Settings live in `aerial.config.ts` at the project root. The file is TypeScript, like `gambrel.config.ts`, so editors check it as you type.

```ts
import { defineConfig } from './src/config/define.ts'

export default defineConfig({
  profile: 'default',
  server: { host: '127.0.0.1', port: 4177 },
  output: {
    width: 1920,
    height: 1080,
    fps: 60,
    background: { kind: 'transparent' }
  }
})
```

Every setting is optional. Missing settings use the defaults below.

## Settings

| Setting             | Default       | Meaning                                                                                       |
| ------------------- | ------------- | --------------------------------------------------------------------------------------------- |
| `profile`           | `default`     | Name of the active profile. Lowercase letters, digits, dashes                                 |
| `server.host`       | `127.0.0.1`   | Interface the server listens on. Loopback keeps it private                                    |
| `server.port`       | `4177`        | Port the server listens on, from 1 to 65535                                                   |
| `output.width`      | `1920`        | Render width in pixels, from 16 to 8192                                                       |
| `output.height`     | `1080`        | Render height in pixels, from 16 to 8192                                                      |
| `output.fps`        | `60`          | Target frame rate, from 1 to 240                                                              |
| `output.background` | `transparent` | `{ kind: 'transparent' }` or `{ kind: 'color', color: '#rrggbb' }`, with optional `#rrggbbaa` |

## Validation

The file is checked when the server starts and every time it changes. Unknown settings and invalid values are reported together, each with its path, for example `config.server.port must be an integer from 1 to 65535`. A typo in a setting name is an error, not a silent no-op.

## Live reload

While the server runs, saving `aerial.config.ts` reloads it. Each load runs in a fresh Bun process, so the server always reads the current file and never a cached copy. If the new file is invalid, the error is logged and the last valid configuration stays active. Changes to `server.host` and `server.port` apply after a restart.

## Environment variables

| Variable | Meaning                 |
| -------- | ----------------------- |
| `HOST`   | Overrides `server.host` |
| `PORT`   | Overrides `server.port` |

Copy `.env.example` to `.env` to set them. The `.env` file is never committed.

## HTTP

- `GET /api/health` returns the app name and version.
- `GET /api/config` returns the active configuration.
- `GET /stage` serves the stage page for an OBS browser source. Add `?debug=1` for diagnostics.
