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

export interface ISettings {
    apiKeys: string
    apiURL: string
    apiURLPath: string
    apiModel: string
    customModelName?: string
    provider: Provider
    geminiAPIURL: string
    geminiAPIKey: string
    geminiAPIModel: string
    claudeAPIURL: string
    claudeAPIURLPath: string
    claudeAPIModel: string
    claudeAPIKey: string
    claudeCustomModelName: string
    claudeThinking: boolean
    claudeThinkingLevel: 'low' | 'medium' | 'high'
    thinkingEnabled: boolean
    noModelsAPISupport: boolean
    autoTranslate: boolean
    defaultTranslateMode: Exclude<TranslateMode, 'big-bang'> | 'nop'
    defaultTargetLanguage: string
    writingTargetLanguage: string
    alwaysShowIcons: boolean
    hotkey?: string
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
    pinned?: boolean
    autoCollect?: boolean
    fontSize: number
    uiFontSize: number
    iconSize: number
    useCompactLookup?: boolean
}
