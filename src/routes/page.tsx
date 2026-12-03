/** @jsxImportSource @gambrel/view */
import {
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DescriptionList,
  StatCard,
  StatusBadge,
  Toolbar,
  ToolbarGroup
} from '@gambrel/components'
import { Activity, Monitor, Server, Settings, Video } from '@gambrel/icons'
import type { LoaderData, PageProps, RouteParams } from '@gambrel/router'
import type { Child } from '@gambrel/view'
import type { loader } from './page.server.ts'

export default function HomePage(props: PageProps<RouteParams, LoaderData<typeof loader>>): Child {
  const { version, profile, resolution, fps, background, address, stageUrl } = props.data
  const link = buttonVariants({ variant: 'outline', size: 'sm' })

  return (
    <div class="studio">
      <Toolbar class="studio-bar">
        <ToolbarGroup>
          <Monitor size={26} />
          <h1 class="brand">aerial</h1>
        </ToolbarGroup>
        <ToolbarGroup>
          <StatusBadge tone="success">transmitting</StatusBadge>
          <StatusBadge>v{version}</StatusBadge>
        </ToolbarGroup>
      </Toolbar>

      <p class="lead">A private avatar studio. This server hosts its pages and its local API.</p>

      <div class="stats">
        <StatCard label="Resolution" value={resolution} detail="pixels" />
        <StatCard label="Frame rate" value={fps} detail="frames per second" />
        <StatCard label="Background" value={background} detail="output" />
        <StatCard label="Profile" value={profile} detail="active" />
      </div>

      <div class="panels">
        <Card>
          <CardHeader>
            <CardTitle>
              <Video size={18} />
              Stage
            </CardTitle>
            <CardDescription>The avatar output, for an OBS browser source</CardDescription>
          </CardHeader>
          <CardContent>
            <DescriptionList
              items={[
                { term: 'URL', description: <code>{stageUrl}</code> },
                { term: 'Size', description: resolution },
                { term: 'Background', description: background }
              ]}
            />
            <div class="actions">
              <a class={link} href="/stage">
                <Monitor size={14} />
                Open stage
              </a>
              <a class={link} href="/stage?debug=1">
                <Activity size={14} />
                Diagnostics
              </a>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <Server size={18} />
              Local API
            </CardTitle>
            <CardDescription>Served on {address}</CardDescription>
          </CardHeader>
          <CardContent>
            <DescriptionList
              items={[
                { term: 'Health', description: <code>GET /api/health</code> },
                { term: 'Config', description: <code>GET /api/config</code> }
              ]}
            />
            <div class="actions">
              <a class={link} href="/api/health">
                <Activity size={14} />
                Health
              </a>
              <a class={link} href="/api/config">
                <Settings size={14} />
                Config
              </a>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <Settings size={18} />
              Configuration
            </CardTitle>
            <CardDescription>Typed settings, reloaded as the file changes</CardDescription>
          </CardHeader>
          <CardContent>
            <DescriptionList
              items={[
                { term: 'File', description: <code>aerial.config.ts</code> },
                { term: 'Reload', description: 'automatic' },
                { term: 'Address', description: <code>{address}</code> }
              ]}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
