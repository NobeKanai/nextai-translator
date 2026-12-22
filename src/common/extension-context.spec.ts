import { afterEach, describe, expect, it, vi } from 'vitest'

let mockBrowser: Record<string, unknown> = {}

vi.mock('webextension-polyfill', () => ({
    get default() {
        return mockBrowser
    },
}))

const { getSettings, isExtensionContextValid, isExtensionContextInvalidatedError } = await import('./utils')

describe('extension context & storage safety', () => {
    const g = globalThis as { chrome?: { runtime?: { id?: string } }; browser?: { runtime?: { id?: string } } }
    const originalChrome = g.chrome
    const originalBrowser = g.browser

    afterEach(() => {
        g.chrome = originalChrome
        g.browser = originalBrowser
        mockBrowser = {}
    })

    it('returns default settings instead of throwing when browser.storage is undefined', async () => {
        mockBrowser = { storage: undefined }
        const settings = await getSettings()
        expect(settings.provider).toBe('OpenAI')
        expect(settings.preferredLanguages).toEqual(['en', 'zh-Hans', 'ja'])
    })

    it('detects invalidated extension context when chrome.runtime.id is missing', () => {
        g.browser = undefined
        g.chrome = { runtime: { id: 'ext-id' } }
        expect(isExtensionContextValid()).toBe(true)
        expect(isExtensionContextInvalidatedError(new Error('Other error'))).toBe(false)
        expect(isExtensionContextInvalidatedError(new Error('Extension context invalidated.'))).toBe(true)

        g.chrome = { runtime: {} }
        expect(isExtensionContextValid()).toBe(false)
        expect(isExtensionContextInvalidatedError(new Error('Any error'))).toBe(true)
    })
})
