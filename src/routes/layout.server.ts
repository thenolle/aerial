import type { Context } from '@gambrel/core'
import type { Loader, RouteParams } from '@gambrel/router'
import { meta } from '../shared/meta.ts'

type LayoutData = { title: string }

export const loader: Loader<RouteParams, LayoutData, Context> = () => ({ title: meta.name })