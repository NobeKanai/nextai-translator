/* eslint-disable @typescript-eslint/no-explicit-any */
import { createParser } from 'eventsource-parser'
import { IBrowser, ISettings } from './types'
import { getUniversalFetch } from './universal-fetch'
import { parse as bestEffortJSONParse } from 'best-effort-json-parser'
import {
    OPENAI_CHAT_COMPLETIONS_API_PATH,
    OPENAI_PREFERRED_DEFAULT_MODEL,
    OPENAI_RETIRED_DEFAULT_MODEL,
} from './openai-api-path'
import { markPerf } from './perf'
import { settingKeys } from './settings-schema'
import { throwIfAborted } from './abort'

// Hotkeys used to be stored as 'ctrl-shift-y'; today they are 'ctrl+shift+y'.
// Only convert the old separator, otherwise the '-' key in 'ctrl+-' becomes '+'.
export function normalizeHotkey(hotkey: string | undefined): string {
    const trimmed = hotkey?.trim() ?? ''
    return trimmed.includes('+') ? trimmed : trimmed.replace(/-/g, '+')
}

export const defaultAPIURL = 'https://api.openai.com'
export const defaultAPIURLPath = OPENAI_CHAT_COMPLETIONS_API_PATH
export const defaultProvider = 'OpenAI'
export const defaultAPIModel = OPENAI_PREFERRED_DEFAULT_MODEL

export const defaultChatGPTAPIAuthSessionAPIURL = 'https://chat.openai.com/api/auth/session'
export const defaultChatGPTWebAPI = 'https://chat.openai.com/backend-api'
export const defaultGeminiAPIURL = 'https://generativelanguage.googleapis.com'
// MiniMax serves the same API from two hosts; API keys only work on the host of the platform that issued them.
export const miniMaxGlobalAPIURL = 'https://api.minimax.io'
export const miniMaxChinaAPIURL = 'https://api.minimaxi.com'
export const defaultChatGPTModel = 'text-davinci-002-render-sha'

export const defaultAutoTranslate = false
export const defaultTargetLanguage = 'zh-Hans'
export const defaultWritingTargetLanguage = 'en'
export const defaultSelectInputElementsText = true
export const defaultReadSelectedWordsFromInputElementsText = false
export const defaulti18n = 'en'

export async function getApiKey(): Promise<string> {
    const settings = await getSettings()
    const apiKeys = (settings.apiKeys ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    return apiKeys[Math.floor(Math.random() * apiKeys.length)] ?? ''
}

export async function getAzureApiKey(): Promise<string> {
    const settings = await getSettings()
    const apiKeys = (settings.azureAPIKeys ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    return apiKeys[Math.floor(Math.random() * apiKeys.length)] ?? ''
}

export async function getSettings(): Promise<ISettings> {
    const browser = await getBrowser()
    const items = await browser.storage.sync.get(settingKeys)

    const settings = Object.fromEntries(
        Object.entries(items).filter(([, value]) => value !== null && value !== undefined)
    ) as unknown as ISettings
    if (!settings.apiKeys) {
        settings.apiKeys = ''
    }
    if (!settings.apiURL) {
        settings.apiURL = defaultAPIURL
    }
    if (!settings.apiURLPath) {
        settings.apiURLPath = defaultAPIURLPath
    }
    if (!settings.apiModel) {
        settings.apiModel = defaultAPIModel
    }
    if (
        settings.apiModel === OPENAI_RETIRED_DEFAULT_MODEL &&
        (settings.provider ?? defaultProvider) === 'OpenAI' &&
        settings.apiURL.replace(/\/+$/, '') === defaultAPIURL
    ) {
        // Most people on gpt-5-nano never picked it: it was the default, and
        // OpenAI shuts it down on 2026-12-11. A proxy at another URL may keep
        // serving the name, so leave those alone (#1963).
        settings.apiModel = defaultAPIModel
    }
    if (!settings.provider) {
        settings.provider = defaultProvider
    }
    if (settings.autoTranslate === undefined || settings.autoTranslate === null) {
        settings.autoTranslate = defaultAutoTranslate
    }
    if (!settings.defaultTranslateMode) {
        settings.defaultTranslateMode = 'translate'
    }
    if (!settings.defaultTargetLanguage) {
        settings.defaultTargetLanguage = defaultTargetLanguage
    }
    if (!settings.writingTargetLanguage) {
        settings.writingTargetLanguage = defaultWritingTargetLanguage
    }
    if (settings.alwaysShowIcons === undefined || settings.alwaysShowIcons === null) {
        settings.alwaysShowIcons = true
    }
    if (!settings.i18n) {
        settings.i18n = defaulti18n
    }
    if (settings.selectInputElementsText === undefined || settings.selectInputElementsText === null) {
        settings.selectInputElementsText = defaultSelectInputElementsText
    }
    if (
        settings.readSelectedWordsFromInputElementsText === undefined ||
        settings.readSelectedWordsFromInputElementsText === null
    ) {
        settings.readSelectedWordsFromInputElementsText = defaultReadSelectedWordsFromInputElementsText
    }
    if (!settings.themeType) {
        settings.themeType = 'followTheSystem'
    }
    if (settings.tts?.provider && settings.tts.provider !== 'WebSpeech') {
        settings.tts = { ...settings.tts, provider: 'WebSpeech' }
    }
    if (settings.provider === 'Azure') {
        if (!settings.azureAPIKeys) {
            settings.azureAPIKeys = settings.apiKeys
        }
        if (!settings.azureAPIURL) {
            settings.azureAPIURL = settings.apiURL
        }
        if (!settings.azureAPIURLPath) {
            settings.azureAPIURLPath = settings.apiURLPath
        }
        if (!settings.azureAPIModel) {
            settings.azureAPIModel = settings.apiModel
        }
    }
    if (settings.provider === 'ChatGPT') {
        if (!settings.chatgptModel) {
            settings.chatgptModel = settings.apiModel
        }
    }
    if (!settings.languageDetectionEngine) {
        settings.languageDetectionEngine = 'baidu'
    }
    if (!settings.ollamaAPIURL) {
        settings.ollamaAPIURL = 'http://127.0.0.1:11434'
    }
    if (!settings.miniMaxAPIModel) {
        settings.miniMaxAPIModel = 'MiniMax-M3'
    }
    if (!settings.miniMaxAPIURL) {
        settings.miniMaxAPIURL = miniMaxGlobalAPIURL
    }
    if (!settings.groqAPIURL) {
        settings.groqAPIURL = 'https://api.groq.com'
    }
    if (!settings.groqAPIURLPath) {
        settings.groqAPIURLPath = '/openai/v1/chat/completions'
    }
    if (!settings.liteLLMAPIURL) {
        settings.liteLLMAPIURL = 'http://localhost:4000'
    }
    if (!settings.claudeAPIURL) {
        settings.claudeAPIURL = 'https://api.anthropic.com'
    }
    if (!settings.claudeAPIURLPath) {
        settings.claudeAPIURLPath = '/v1/messages'
    }
    if (settings.geminiAPIURL === undefined || settings.geminiAPIURL === null) {
        settings.geminiAPIURL = defaultGeminiAPIURL
    }
    if (settings.fontSize === undefined || settings.fontSize === null) {
        settings.fontSize = 15
    }
    if (settings.uiFontSize === undefined || settings.uiFontSize === null) {
        settings.uiFontSize = 14
    }
    if (settings.iconSize === undefined || settings.iconSize === null) {
        settings.iconSize = 15
    }
    if (settings.azMaxWords === undefined || settings.azMaxWords === null) {
        settings.azMaxWords = 1024
    }
    if (settings.ollamaModelLifetimeInMemory === undefined || settings.ollamaModelLifetimeInMemory === null) {
        settings.ollamaModelLifetimeInMemory = '5m'
    }
    if (settings.thinkingEnabled === undefined || settings.thinkingEnabled === null) {
        settings.thinkingEnabled = false
    }
    return settings
}

export async function setSettings(settings: Partial<ISettings>) {
    const browser = await getBrowser()
    await browser.storage.sync.set(settings)
}

export async function getBrowser(): Promise<IBrowser> {
    return (await import('webextension-polyfill')).default
}

export const isBrowserExtensionOptions = () => {
    if (typeof window === 'undefined') {
        return false
    }
    return window['__IS_OT_BROWSER_EXTENSION_OPTIONS__' as any] !== undefined
}

export const isBrowserExtensionContentScript = () => {
    if (typeof window === 'undefined') {
        return false
    }
    return window['__IS_OT_BROWSER_EXTENSION_CONTENT_SCRIPT__' as any] !== undefined
}

export const isDarkMode = async () => {
    const settings = await getSettings()
    if (settings.themeType === 'followTheSystem') {
        return window.matchMedia('(prefers-color-scheme: dark)').matches
    }
    return settings.themeType === 'dark'
}

export const isFirefox = () => /firefox/i.test(navigator.userAgent)

export const isUsingOpenAIOfficialAPIEndpoint = async () => {
    const settings = await getSettings()
    return settings.provider === defaultProvider && settings.apiURL === defaultAPIURL
}

export const isUsingOpenAIOfficial = async () => {
    const settings = await getSettings()
    return settings.provider === 'ChatGPT' || (await isUsingOpenAIOfficialAPIEndpoint())
}

// Quote a CSV field; a double quote inside it is written as two, otherwise
// one quote in the text ends the field early and shifts every column after it.
function toCsvField(value: unknown) {
    return '"' + `${value}`.replace(/"/g, '""') + '"'
}

function buildCsv<T extends Record<string, string | number>>(rows: T[]) {
    const columns = Object.keys(rows[0])
    let csvFile = ''
    for (const key of columns) {
        csvFile += key + ','
    }
    csvFile += '\r\n'
    const processRow = function (row: T) {
        let s = ''
        for (const key of columns) {
            if (key === 'updatedAt') {
                s += '\t' + `${row[key]}` + ','
            } else {
                s += toCsvField(row[key]) + ','
            }
        }
        return s + '\r\n'
    }

    for (let i = 0; i < rows.length; i++) {
        csvFile += processRow(rows[i])
    }
    return csvFile
}

// js to csv
export async function exportToCsv<T extends Record<string, string | number>>(filename: string, rows: T[]) {
    if (!rows.length) return
    filename += '.csv'
    const csvFile = buildCsv(rows)

    const link = document.createElement('a')
    if (link.download !== undefined) {
        link.setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent('\ufeff' + csvFile))
        link.setAttribute('download', filename)
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
    }
}

interface FetchSSEOptions extends RequestInit {
    onMessage(data: string): Promise<void>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onError(error: any): void
    onStatusCode?: (statusCode: number) => void
    fetcher?: (input: string, options: RequestInit) => Promise<Response>
    usePartialArrayJSONParser?: boolean
    isJSONStream?: boolean
}

export async function fetchSSE(input: string, options: FetchSSEOptions) {
    const {
        onMessage,
        onError,
        onStatusCode,
        usePartialArrayJSONParser = false,
        isJSONStream = false,
        fetcher = getUniversalFetch(),
        ...fetchOptions
    } = options

    let prevArrayJSONPartial = ''
    let prevArrayJSONPartialIndex = 0
    const partialArrayJSONParser = async ({ value, done }: { value: string; done: boolean }) => {
        if (done && !value) {
            return
        }

        try {
            const parsedResponse = bestEffortJSONParse(prevArrayJSONPartial + value)
            prevArrayJSONPartial += value
            parsedResponse.slice(prevArrayJSONPartialIndex).forEach((data: string) => {
                onMessage(JSON.stringify(data))
            })
            prevArrayJSONPartialIndex = parsedResponse.length
        } catch (e) {
            console.error('streaming json parser error', e)
            console.error('streaming json parser value', value)
            return
        }
    }

    let prevJSONPartial = ''
    const partialJSONParser = async ({ value, done }: { value: string; done: boolean }) => {
        if (done && !value) {
            return
        }

        const buffer = prevJSONPartial + value
        try {
            const parsedResponse = JSON.parse(buffer)
            prevJSONPartial = ''
            onMessage(JSON.stringify(parsedResponse))
            return
        } catch (e) {
            // Not one complete object: a chunk can also carry several newline-delimited objects
            // (Cohere), or end in the middle of one. Parsing the whole buffer as one value failed
            // for the rest of the stream in the first case.
        }
        let pending = ''
        for (const line of buffer.split('\n')) {
            const candidate = pending + line
            if (!candidate.trim()) {
                continue
            }
            try {
                onMessage(JSON.stringify(JSON.parse(candidate)))
                pending = ''
            } catch (e) {
                // Lines are cut at '\n', which JSON forbids inside a string, so joining them back
                // without it cannot change a value.
                pending = candidate
            }
        }
        prevJSONPartial = pending
    }

    const sseParser = createParser(async (event) => {
        if (event.type === 'event') {
            await onMessage(event.data)
        }
    })

    const { signal } = fetchOptions
    throwIfAborted(signal)

    markPerf('dispatch')

    const resp = await fetcher(input, fetchOptions)
    throwIfAborted(signal)
    markPerf('headers')
    onStatusCode?.(resp.status)
    if (resp.status !== 200) {
        const error = await resp.json()
        throwIfAborted(signal)
        onError(error)
        return
    }
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const reader = resp.body!.getReader()
    // The fetcher may not end the body on abort; cancelling settles a pending
    // read().
    const onAbort = () => {
        reader.cancel().catch(() => undefined)
    }
    signal?.addEventListener('abort', onAbort)
    // One decoder for the whole response, and `{ stream: true }` on every
    // chunk: a network chunk can end in the middle of a multi-byte character
    // (any CJK text hits this constantly), and decoding each chunk in
    // isolation turned those halves into replacement characters.
    const decoder = new TextDecoder()
    try {
        let isFirstChunk = true
        // eslint-disable-next-line no-constant-condition
        while (true) {
            const { done, value } = await reader.read()
            throwIfAborted(signal)
            if (done) {
                break
            }
            if (isFirstChunk) {
                isFirstChunk = false
                markPerf('first-byte')
            }
            const str = decoder.decode(value, { stream: true })
            if (isJSONStream) {
                partialJSONParser({ value: str, done })
            } else {
                if (usePartialArrayJSONParser) {
                    partialArrayJSONParser({ value: str, done })
                } else {
                    sseParser.feed(str)
                }
            }
        }
    } finally {
        signal?.removeEventListener('abort', onAbort)
        reader.releaseLock()
    }
}

export function getAssetUrl(asset: string) {
    return new URL(asset, import.meta.url).href
}
export const isMacOS = navigator.userAgent.includes('Mac OS X')
export const isWindows = navigator.userAgent.includes('Windows')

/** Maps a provider name to its API key field in ISettings. */
export function getAPIKeyForProvider(provider: string, settings: ISettings): string | undefined {
    switch (provider) {
        case 'OpenAI':
            return settings.apiKeys
        case 'Azure':
            return settings.azureAPIKeys
        case 'Claude':
            return settings.claudeAPIKey
        case 'Gemini':
            return settings.geminiAPIKey
        case 'Groq':
            return settings.groqAPIKey
        case 'DeepSeek':
            return settings.deepSeekAPIKey
        case 'Cerebras':
            return settings.cerebrasAPIKey
        case 'TeamoRouter':
            return settings.teamoRouterAPIKey
        case 'OpenRouter':
            return settings.openRouterAPIKey
        case 'LiteLLM':
            return settings.liteLLMAPIKey
        case 'Moonshot':
            return settings.moonshotAPIKey
        case 'MiniMax':
            return settings.miniMaxAPIKey
        case 'Cohere':
            return settings.cohereAPIKey
        case 'Kimi':
            return settings.kimiAccessToken
        case 'ChatGLM':
            return settings.chatglmAccessToken
        case 'ChatGPT':
        case 'Ollama':
            return undefined
        default:
            return undefined
    }
}
