import { describe, expect, it } from 'vitest'
import { DEFAULT_PREFERRED_LANGUAGES, getFilteredLanguages, sourceLanguages, targetLanguages } from './index'
import { isSettingValue } from '../settings-schema'

describe('preferred dropdown languages', () => {
    it('defaults to English, Simplified Chinese, and Japanese', () => {
        expect(DEFAULT_PREFERRED_LANGUAGES).toEqual(['en', 'zh-Hans', 'ja'])
        const source = getFilteredLanguages(sourceLanguages, undefined)
        const target = getFilteredLanguages(targetLanguages, undefined)
        expect(source.map(([code]) => code)).toEqual(['en', 'zh-Hans', 'ja'])
        expect(target.map(([code]) => code)).toEqual(['en', 'zh-Hans', 'ja'])
    })

    it('preserves user selection order and deduplicates entries', () => {
        const filtered = getFilteredLanguages(targetLanguages, ['ja', 'fr', 'en', 'ja'])
        expect(filtered.map(([code]) => code)).toEqual(['ja', 'fr', 'en'])
    })

    it('includes the currently active language when outside the preferred list', () => {
        const filtered = getFilteredLanguages(sourceLanguages, ['en', 'zh-Hans', 'ja'], 'fr')
        expect(filtered.map(([code]) => code)).toEqual(['en', 'zh-Hans', 'ja', 'fr'])
    })

    it('does not duplicate the active language when it is already preferred', () => {
        const filtered = getFilteredLanguages(sourceLanguages, ['en', 'zh-Hans', 'ja'], 'ja')
        expect(filtered.map(([code]) => code)).toEqual(['en', 'zh-Hans', 'ja'])
    })

    it('falls back to all languages when no preferred language matches the list', () => {
        const filtered = getFilteredLanguages(sourceLanguages, ['en-US'])
        expect(filtered).toEqual(sourceLanguages)
    })

    it('validates preferredLanguages in settings-schema', () => {
        expect(isSettingValue('preferredLanguages', ['en', 'zh-Hans', 'ja'])).toBe(true)
        expect(isSettingValue('preferredLanguages', [])).toBe(false)
        expect(isSettingValue('preferredLanguages', ['not-a-lang'])).toBe(false)
        expect(isSettingValue('preferredLanguages', 'en')).toBe(false)
    })
})
