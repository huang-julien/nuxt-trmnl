export interface TrmnlCloudScreen {
  url: string
  filename: string
  /** Seconds the TRMNL cloud asks the device to sleep. */
  refreshRate: number
}

export interface FetchTrmnlCloudScreenOptions {
  /** Move the dashboard's playlist to its next screen. @default false */
  advance?: boolean
  /** @default 'https://trmnl.com' */
  baseUrl?: string
}

/**
 * The screen the TRMNL dashboard shows on a device registered there.
 * `accessToken` is that device's API key, from its settings on the dashboard.
 * Return it as `image` from a `defineTrmnlDisplayHandler()` callback. `null` when the cloud has nothing to show.
 */
export async function fetchTrmnlCloudScreen(
  accessToken: string,
  options: FetchTrmnlCloudScreenOptions = {},
): Promise<TrmnlCloudScreen | null> {
  const { advance = false, baseUrl = 'https://trmnl.com' } = options
  const response = await fetch(`${baseUrl}/api/display${advance ? '' : '/current'}`, {
    headers: { 'access-token': accessToken },
  })
  if (!response.ok) return null

  const body = (await response.json().catch(() => null)) as {
    status?: number
    image_url?: string
    filename?: string
    refresh_rate?: number
  } | null
  // `/api/display` answers status 0, `/api/display/current` 200.
  if (!body?.image_url || !body.filename || (body.status !== 0 && body.status !== 200)) return null
  return {
    url: body.image_url,
    filename: body.filename,
    refreshRate: Number(body.refresh_rate) || 900,
  }
}
