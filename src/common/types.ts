import type { miniMaxM4ThinkingLevels } from './constants'
import { Theme } from 'baseui-sd/theme'
import { TranslateMode } from './translate'
import { TTSProvider } from './tts/types'
import { Provider } from './engines'
import { LangCode } from './lang'

/* eslint-disable @typescript-eslint/no-explicit-any */
interface ISync {
    get(keys: string[]): Promise<Record<string, any>>
    set(items: Record<string, any>): Promise<void>
}

interface IStorage {
    local?: ISync
    sync: ISync
}

interface IRuntimeOnMessage {
    addListener(callback: (message: any, sender: any, sendResponse: any) => void): void
    removeListener(callback: (message: any, sender: any, sendResponse: any) => void): void
}

interface IRuntime {
    onMessage: IRuntimeOnMessage
    sendMessage(message: any): void
    getURL(path: string): string
}

interface II18n {
    detectLanguage(text: string): Promise<{ languages: { language: string; percentage: number }[] }>
}

export interface IBrowser {
    storage: IStorage
    runtime: IRuntime
    i18n: II18n
}

export type BaseThemeType = 'light' | 'dark'
export type ThemeType = BaseThemeType | 'followTheSystem'

export interface IThemedStyleProps {
    theme: Theme
    themeType: BaseThemeType
    showLogo?: boolean
}

export type LanguageDetectionEngine = 'google' | 'baidu' | 'bing' | 'local'

export interface ISettings {
    apiKeys: string
    apiURL: string
    apiURLPath: string
    apiModel: string
    provider: Provider
    chatgptModel: string
    azureAPIKeys: string
    azureAPIURL: string
    azureAPIURLPath: string
    azureAPIModel: string
    azMaxWords: number
    miniMaxGroupID: string
    miniMaxAPIKey: string
    miniMaxAPIModel: string
    miniMaxM4ThinkingLevel?: 'auto' | (typeof miniMaxM4ThinkingLevels)[number]
    miniMaxAPIURL: string
    geminiAPIURL: string
    geminiAPIKey: string
    geminiAPIModel: string
    moonshotAPIKey: string
    moonshotAPIModel: string
    deepSeekAPIKey: string
    deepSeekAPIModel: string
    autoTranslate: boolean
    defaultTranslateMode: Exclude<TranslateMode, 'big-bang'> | 'nop'
    defaultTargetLanguage: string
    alwaysShowIcons: boolean
    hotkey?: string
    writingTargetLanguage: string
    themeType?: ThemeType
    i18n?: string
    tts?: {
        voices?: {
            lang: LangCode
            voice: string
        }[]
        provider?: TTSProvider
        volume?: number
        rate?: number
    }
    selectInputElementsText?: boolean
    readSelectedWordsFromInputElementsText?: boolean
    pinned?: boolean
    autoCollect?: boolean
    languageDetectionEngine?: LanguageDetectionEngine
    customModelName?: string
    ollamaAPIURL: string
    ollamaAPIModel: string
    ollamaCustomModelName: string
    ollamaModelLifetimeInMemory: string
    thinkingEnabled: boolean
    groqAPIURL: string
    groqAPIURLPath: string
    groqAPIModel: string
    groqAPIKey: string
    groqCustomModelName: string
    claudeAPIURL: string
    claudeAPIURLPath: string
    claudeAPIModel: string
    claudeAPIKey: string
    claudeCustomModelName: string
    kimiAccessToken: string
    kimiRefreshToken: string
    chatglmAccessToken: string
    chatglmRefreshToken: string
    cohereAPIKey: string
    cohereAPIModel: string
    cerebrasAPIKey: string
    cerebrasAPIModel: string
    teamoRouterAPIKey: string
    teamoRouterAPIModel: string
    openRouterAPIKey: string
    openRouterAPIModel: string
    liteLLMAPIURL: string
    liteLLMAPIKey: string
    liteLLMAPIModel: string
    fontSize: number
    uiFontSize: number
    iconSize: number
    noModelsAPISupport: boolean
    claudeThinking: boolean
    claudeThinkingLevel: 'low' | 'medium' | 'high'
    useCompactLookup?: boolean
}
