/** @jsxImportSource @gambrel/view */
import type { LayoutProps, LoaderData, RouteParams } from '@gambrel/router'
import type { Child } from '@gambrel/view'
import type { loader } from './layout.server.ts'

export default function RootLayout(props: LayoutProps<RouteParams, LoaderData<typeof loader>>): Child {
  return (
    <html lang="en" class="dark">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="dark" />
        <meta name="robots" content="noindex, nofollow" />
        <title>{props.data.title}</title>
        <link rel="stylesheet" href="/static/components.css" />
        <link rel="stylesheet" href="/static/aerial.css" />
      </head>

      <body>
        <div class="shell">
          <div class="antennae" aria-hidden="true">
            <span></span>
            <span></span>
          </div>
          <main id="main" class="screen">
            {props.children}
          </main>
        </div>
      </body>
    </html>
  )
}
