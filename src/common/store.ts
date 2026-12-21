import { create } from 'zustand'

interface ITranslatorState {
    externalOriginalText?: string
    translatedText?: string
    isTranslating?: boolean
    showSettings: boolean
}

export const useTranslatorStore = create<ITranslatorState>()(() => ({
    externalOriginalText: undefined,
    translatedText: undefined,
    isTranslating: undefined,
    showSettings: false,
}))

export const setExternalOriginalText = (text: string) => useTranslatorStore.setState({ externalOriginalText: text })
export const setStoreTranslatedText = (text: string) => useTranslatorStore.setState({ translatedText: text })
export const setStoreIsTranslating = (isTranslating: boolean) => useTranslatorStore.setState({ isTranslating })
export const setStoreShowSettings = (showSettings: boolean | ((prev: boolean) => boolean)) =>
    useTranslatorStore.setState((state) => ({
        showSettings: typeof showSettings === 'function' ? showSettings(state.showSettings) : showSettings,
    }))
