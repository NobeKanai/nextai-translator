import React from 'react'
import { act } from 'react-dom/test-utils'
import { createRoot, Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Client as Styletron } from 'styletron-engine-atomic'
import { Provider as StyletronProvider } from 'styletron-react'
import { BaseProvider, LightTheme } from 'baseui-sd'

const mockPermissionsRequest = vi.fn().mockResolvedValue(true)
const mockSyncWebDAV = vi.fn().mockResolvedValue({ fingerprints: {} })
const mockSaveWebDAVState = vi.fn().mockResolvedValue(undefined)
let mockSavedState: Record<string, unknown> | null = {
    url: 'https://dav.example.com/dav/',
    username: 'alice',
}

vi.mock('webextension-polyfill', () => ({
    default: {
        permissions: {
            request: (...args: unknown[]) => mockPermissionsRequest(...args),
        },
        alarms: {
            create: vi.fn(),
            clear: vi.fn(),
        },
        storage: {
            sync: {
                get: vi.fn().mockResolvedValue({}),
                set: vi.fn().mockResolvedValue(undefined),
            },
        },
    },
}))

vi.mock('dexie-react-hooks', () => ({
    useLiveQuery: () => mockSavedState,
}))

vi.mock('../webdav-schedule', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../webdav-schedule')>()
    return {
        ...actual,
        getWebDAVState: vi.fn(async () => mockSavedState),
        readLegacyWebDAVState: vi.fn(() => undefined),
        saveWebDAVState: (...args: unknown[]) => mockSaveWebDAVState(...args),
        syncWebDAV: (...args: unknown[]) => mockSyncWebDAV(...args),
        withWebDAVLock: <T,>(run: () => Promise<T>) => run(),
    }
})

vi.mock('../hooks/useTheme', () => ({
    useTheme: () => ({ theme: LightTheme, themeType: 'light' as const }),
}))

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, params?: Record<string, string>) =>
            params ? key.replace(/\{\{(\w+)\}\}/g, (_, k) => params[k] ?? '') : key,
    }),
}))

import { WebDAVSettings } from './WebDAVSettings'

describe('WebDAVSettings sync feedback', () => {
    let container: HTMLDivElement
    let root: Root
    let engine: Styletron

    beforeEach(() => {
        vi.useFakeTimers()
        mockPermissionsRequest.mockClear()
        mockSyncWebDAV.mockClear()
        mockSaveWebDAVState.mockClear()
        mockSavedState = {
            url: 'https://dav.example.com/dav/',
            username: 'alice',
            lastSuccess: Date.now(),
        }
        container = document.createElement('div')
        document.body.appendChild(container)
        root = createRoot(container)
        engine = new Styletron()
    })

    afterEach(async () => {
        vi.useRealTimers()
        await act(async () => {
            root.unmount()
        })
        container.remove()
    })

    async function renderWebDAV(disabled = false) {
        await act(async () => {
            root.render(
                <StyletronProvider value={engine}>
                    <BaseProvider theme={LightTheme}>
                        <WebDAVSettings disabled={disabled} applySettings={vi.fn().mockResolvedValue(undefined)} />
                    </BaseProvider>
                </StyletronProvider>
            )
        })
        // Flush dynamic webextension-polyfill import in useEffect
        await act(async () => {
            await Promise.resolve()
        })
    }

    it('morphs Sync now into Synced with status feedback and settles back after dwell', async () => {
        await renderWebDAV(false)
        const syncButton = container.querySelector('button[aria-label="Sync now"]') as HTMLButtonElement
        expect(syncButton).toBeTruthy()
        expect(syncButton.textContent).toContain('Sync now')

        await act(async () => {
            syncButton.click()
            await Promise.resolve()
            await Promise.resolve()
        })

        expect(mockSyncWebDAV).toHaveBeenCalledTimes(1)
        expect(syncButton.textContent).toContain('Synced')
        expect(container.querySelector('[role="status"]')?.textContent).toBe('Settings synced.')

        await act(async () => {
            vi.advanceTimersByTime(2500)
        })

        expect(syncButton.textContent).toContain('Sync now')
        expect(container.querySelector('[role="status"]')?.textContent).toBe('Settings synced.')
    })

    it('shows unsaved-settings warning and disables Sync now when disabled', async () => {
        await renderWebDAV(true)
        const syncButton = container.querySelector('button[aria-label="Sync now"]') as HTMLButtonElement
        expect(syncButton.disabled).toBe(true)
        expect(container.textContent).toContain('Save your settings before syncing.')
    })
})
