import { isEqual } from 'underscore'
import { isRecord } from './settings-schema'
import {
    mergeSettings,
    type ConflictItem,
    type ConflictPreference,
    type SettingsChanges,
    type SettingsSnapshot,
    type SyncBaseline,
} from './webdav-merge'

export { webdavSettingKeys } from './webdav-merge'
export type { ConflictPreference, SettingsChanges, SettingsSnapshot, SyncBaseline } from './webdav-merge'

export interface WebDAVConnection {
    url: string
    username: string
    password: string
}

export interface ConflictResolution {
    preference: ConflictPreference
    snapshot: { local: string; remote: string }
}

export class SyncConflict extends Error {
    constructor(
        readonly items: ConflictItem[],
        readonly snapshot: ConflictResolution['snapshot']
    ) {
        super('conflict')
    }
}

interface SyncOptions {
    connection: WebDAVConnection
    fetch: (url: string, init: RequestInit) => Promise<Response>
    readLocal: () => Promise<SettingsSnapshot>
    writeLocal: (settings: SettingsChanges) => Promise<void>
    baseline?: SyncBaseline
    resolution?: ConflictResolution
}

export class SyncError extends Error {
    constructor(
        readonly code: string,
        readonly status?: number
    ) {
        super(code)
    }
}

const MAX_FILE_BYTES = 512 * 1024
const REQUEST_TIMEOUT_MS = 15000
const SETTINGS_DIRECTORY = 'nextai-translator/'
const SETTINGS_FILENAME = 'nextai-settings.json'

export function isSyncBaseline(value: unknown): value is SyncBaseline {
    return (
        isRecord(value) &&
        isRecord(value.fingerprints) &&
        Object.values(value.fingerprints).every((hash) => typeof hash === 'string' && /^[A-Za-z0-9+/]{43}=$/.test(hash))
    )
}

export function webdavURL(input: string): URL {
    let url: URL
    try {
        url = new URL(input.trim())
    } catch {
        throw new SyncError('url')
    }
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (
        (url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) ||
        url.username ||
        url.password ||
        url.search ||
        url.hash
    ) {
        throw new SyncError('url')
    }
    // The earlier settings screen accepted a complete JSON file URL.
    if (!url.pathname.endsWith('/') && !/\.json$/i.test(url.pathname)) {
        url.pathname += '/'
    }
    return url
}

function canUpdateWithETag(etag: string | null, address: URL): boolean {
    if (!etag) {
        return false
    }
    if (/^"[\x21\x23-\x7e\x80-\xff]*"$/.test(etag)) {
        return true
    }
    // Nutstore sends an unquoted base64url tag and expects it verbatim in If-Match.
    return (
        address.origin === 'https://dav.jianguoyun.com' &&
        address.pathname.startsWith('/dav/') &&
        /^[A-Za-z0-9_-]{22}$/.test(etag)
    )
}

function base64(bytes: Uint8Array): string {
    return btoa(Array.from(bytes, (value) => String.fromCharCode(value)).join(''))
}

async function fingerprintValue(value: unknown): Promise<string> {
    const encoder = new TextEncoder()
    const canonical = JSON.stringify(value, (_key, item: unknown) =>
        isRecord(item)
            ? Object.fromEntries(
                  Object.keys(item)
                      .sort()
                      .map((name) => [name, item[name]])
              )
            : item
    )
    const digest = await crypto.subtle.digest('SHA-256', encoder.encode(canonical))
    return base64(new Uint8Array(digest))
}

export function serializeSettings(settings: SettingsSnapshot): string {
    return JSON.stringify(settings, null, 2)
}

function parseSettings(body: string): SettingsSnapshot {
    try {
        const settings: unknown = JSON.parse(body)
        if (!isRecord(settings)) {
            throw new Error()
        }
        return settings
    } catch {
        throw new SyncError('file')
    }
}

async function readFile(response: Response): Promise<string> {
    const reader = response.body?.getReader()
    if (!reader) {
        throw new SyncError('file')
    }
    const decoder = new TextDecoder()
    let size = 0
    let body = ''
    try {
        for (;;) {
            const { done, value } = await reader.read()
            if (done) {
                return body + decoder.decode()
            }
            size += value.byteLength
            if (size > MAX_FILE_BYTES) {
                throw new SyncError('size')
            }
            body += decoder.decode(value, { stream: true })
        }
    } finally {
        await reader.cancel().catch(() => undefined)
        reader.releaseLock()
    }
}

async function withResponse<T>(
    request: SyncOptions['fetch'],
    url: string,
    init: RequestInit,
    handle: (response: Response) => Promise<T>
): Promise<T> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    try {
        const response = await request(url, {
            ...init,
            signal: controller.signal,
            redirect: 'error',
            credentials: 'omit',
            cache: 'no-store',
        })
        try {
            return await handle(response)
        } finally {
            if (!response.bodyUsed) {
                await response.body?.cancel().catch(() => undefined)
            }
        }
    } catch (error) {
        if (error instanceof SyncError) {
            throw error
        }
        throw new SyncError(controller.signal.aborted ? 'timeout' : 'network')
    } finally {
        clearTimeout(timer)
    }
}

export function validateWebDAVConnection(connection: WebDAVConnection): URL {
    const address = webdavURL(connection.url)
    if (connection.username.includes(':') || (!connection.username && connection.password)) {
        throw new SyncError('credentials')
    }
    return address
}

export async function synchronizeSettings({
    connection,
    fetch,
    readLocal,
    writeLocal,
    baseline,
    resolution,
}: SyncOptions): Promise<SyncBaseline> {
    const address = validateWebDAVConnection(connection)
    const collection = address.pathname.endsWith('/') ? new URL(SETTINGS_DIRECTORY, address).href : undefined
    const url = collection ? new URL(SETTINGS_FILENAME, collection).href : address.href
    const headers: Record<string, string> = {}
    if (connection.username) {
        headers.Authorization =
            'Basic ' + base64(new TextEncoder().encode(connection.username + ':' + connection.password))
    }
    const local = await readLocal()
    const { remote, etag } = await withResponse(fetch, url, { headers }, async (response) => {
        // Nutstore returns 409 when the app's folder has not been created yet.
        if (response.status === 404 || response.status === 410 || (collection && response.status === 409)) {
            return { remote: undefined, etag: null }
        }
        if (response.status === 409) {
            throw new SyncError('missing-folder', 409)
        }
        if (response.status === 401) {
            throw new SyncError('unauthorized', 401)
        }
        if (response.status !== 200) {
            throw new SyncError('http', response.status)
        }
        return {
            remote: parseSettings(await readFile(response)),
            etag: response.headers.get('ETag'),
        }
    })
    const snapshot = {
        local: await fingerprintValue(local),
        remote: await fingerprintValue({ remote, etag }),
    }
    if (resolution && !isEqual(resolution.snapshot, snapshot)) {
        throw new SyncError('conflict-changed')
    }
    const { merged, changes, conflicts, fingerprints } = await mergeSettings({
        local,
        remote: remote ?? {},
        fingerprint: fingerprintValue,
        baseline,
        preference: resolution?.preference,
    })
    if (conflicts.length && !resolution) {
        throw new SyncConflict(conflicts, snapshot)
    }

    if (!isEqual(local, await readLocal())) {
        throw new SyncError('local-changed')
    }
    if (!isEqual(remote, merged)) {
        // An existing file may only be replaced with an exact version match.
        if (remote && !canUpdateWithETag(etag, address)) {
            throw new SyncError('etag')
        }
        const body = serializeSettings(merged)
        if (new TextEncoder().encode(body).byteLength > MAX_FILE_BYTES) {
            throw new SyncError('size')
        }
        const upload = () =>
            withResponse(
                fetch,
                url,
                {
                    method: 'PUT',
                    headers: {
                        ...headers,
                        'Content-Type': 'application/json',
                        ...(etag ? { 'If-Match': etag } : { 'If-None-Match': '*' }),
                    },
                    body,
                },
                async (response) => response.status
            )
        let status = await upload()
        if (!remote && collection && (status === 404 || status === 409)) {
            const created = await withResponse(
                fetch,
                collection,
                { method: 'MKCOL', headers },
                async (response) => response.status
            )
            if (created === 401) {
                throw new SyncError('unauthorized', created)
            }
            // A concurrent client may already have created the collection.
            if (created !== 201 && created !== 200 && created !== 204 && created !== 405) {
                if (created === 404 || created === 409) {
                    throw new SyncError('missing-folder', created)
                }
                throw new SyncError('create-folder', created)
            }
            status = await upload()
        }
        if (status === 401) {
            throw new SyncError('unauthorized', status)
        }
        if (status === 409 || (collection && status === 404)) {
            throw new SyncError('missing-folder', status)
        }
        if (status === 412) {
            throw new SyncError('remote-changed', status)
        }
        if (![200, 201, 204].includes(status)) {
            throw new SyncError('http', status)
        }
    }
    if (Object.keys(changes).length) {
        if (!isEqual(local, await readLocal())) {
            throw new SyncError('local-changed')
        }
        await writeLocal(changes)
    }
    return { fingerprints }
}
