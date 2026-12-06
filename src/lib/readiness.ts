export type Readiness = { ready: boolean; enabled: boolean; active: boolean; missing: string[] }

export function parseReadiness(data: unknown): Readiness {
  const r = (data ?? {}) as Partial<Readiness>
  return { ready: Boolean(r.ready), enabled: Boolean(r.enabled), active: Boolean(r.active), missing: Array.isArray(r.missing) ? r.missing : [] }
}
