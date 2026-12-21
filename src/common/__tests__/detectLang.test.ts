import { describe, expect, it } from 'vitest'
import { detectLang, localDetectLang } from '../lang'

describe('detectLang', () => {
    it('detects Chinese, English, Japanese, and Korean locally without network calls', async () => {
        expect(await detectLang('要求')).toBe('zh-Hans')
        expect(await detectLang('翻譯經常中譯中')).toBe('zh-Hant')
        expect(await detectLang('hello world')).toBe('en')
        expect(await detectLang('こんにちは世界')).toBe('ja')
        expect(await detectLang('안녕하세요')).toBe('ko')
    })
})

describe('localDetectLang', () => {
    it('detects simplified and traditional Chinese', async () => {
        expect(await localDetectLang('要求')).toBe('zh-Hans')
        expect(await localDetectLang('翻譯經常中譯中')).toBe('zh-Hant')
    })
})
