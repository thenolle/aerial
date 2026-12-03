/** @jsxImportSource @gambrel/view */
import type { LoaderData, PageProps, RouteParams } from '@gambrel/router'
import type { Child } from '@gambrel/view'
import type { loader } from './page.server.ts'

export default function HomePage(props: PageProps<RouteParams, LoaderData<typeof loader>>): Child {
  const { version, profile, output, background } = props.data

  return (
    <section class="panel">
      <p class="eyebrow">transmitting</p>
      <h1>aerial</h1>
      <p class="lead">A private avatar studio. This server hosts its pages and its local API.</p>
      <dl>
        <dt>Version</dt>
        <dd>{version}</dd>
        <dt>Profile</dt>
        <dd>{profile}</dd>
        <dt>Output</dt>
        <dd>{output}</dd>
        <dt>Background</dt>
        <dd>{background}</dd>
      </dl>
      <ul class="links">
        <li><a href="/api/health">/api/health</a></li>
        <li><a href="/api/config">/api/config</a></li>
      </ul>
    </section>
  )
}