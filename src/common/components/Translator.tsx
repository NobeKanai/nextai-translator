import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast/headless'
import { Client as Styletron } from 'styletron-engine-atomic'
import { Provider as StyletronProvider } from 'styletron-react'
import { BaseProvider } from 'baseui-sd'
import { Textarea } from 'baseui-sd/textarea'
import { createUseStyles } from 'react-jss'
import { IoSettingsOutline } from 'react-icons/io5'
import { TiArrowBack } from 'react-icons/ti'
import { TbArrowsExchange } from 'react-icons/tb'
import { MdHistory, MdOutlineGTranslate, MdOutlineSummarize, MdPalette } from 'react-icons/md'
import {
    detectLang,
    getFilteredLanguages,
    getLangConfig,
    pickTranslateAutoTargetLang,
    sourceLanguages,
    targetLanguages,
    LangCode,
} from '../lang'
import { translate, TranslateMode } from '../translate'
import { Select, Value, Option } from 'baseui-sd/select'
import { RxEraser, RxReload, RxStop } from 'react-icons/rx'
import { clsx } from 'clsx'
import { Button } from 'baseui-sd/button'
import { ErrorBoundary } from 'react-error-boundary'
import { ErrorFallback } from '../components/ErrorFallback'
import { isBrowserExtensionContentScript } from '../utils'
import { InnerSettings } from './Settings'
import { containerID, popupCardInnerContainerId, zIndex } from '../../browser-extension/content_script/consts'
import { LRUCache } from 'lru-cache'
import { ISettings, IThemedStyleProps } from '../types'
import { useTheme } from '../hooks/useTheme'
import { Tooltip } from './Tooltip'
import { useSettings } from '../hooks/useSettings'
import { HistoryItem } from '../internal-services/db'
import { CopyButton } from './CopyButton'
import { historyService } from '../services/history'
import { TranslationHistory } from './TranslationHistory'
import { IconType } from 'react-icons'
import { IoIosRocket } from 'react-icons/io'
import _ from 'underscore'
import { GlobalSuspense } from './GlobalSuspense'
import LogoWithText, { type LogoWithTextRef } from './LogoWithText'
import Toaster from './Toaster'
import { useDeepCompareCallback } from 'use-deep-compare'
import { useTranslatorStore, setStoreTranslatedText, setStoreIsTranslating, setStoreShowSettings } from '../store'
import { Provider, engineIcons, getEngine, providerToEngine } from '../engines'
import { builtinActionModes } from '../constants'
import color from 'color'

const cache = new LRUCache({
    max: 500,
    maxSize: 5000,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    sizeCalculation: (_value, _key) => {
        return 1
    },
})

function genLangOptions(langs: [LangCode, string][]): Value {
    return langs.reduce((acc, [id, label]) => {
        return [
            ...acc,
            {
                id,
                label,
            } as Option,
        ]
    }, [] as Value)
}

const modeIcons: Record<TranslateMode, IconType> = {
    translate: MdOutlineGTranslate,
    polishing: MdPalette,
    summarize: MdOutlineSummarize,
}

const isProviderValue = (value: unknown): value is Provider => {
    return typeof value === 'string' && Object.prototype.hasOwnProperty.call(providerToEngine, value)
}

const useStyles = createUseStyles({
    'popupCard': {
        height: '100%',
        boxSizing: 'border-box',
    },
    'footer': (props: IThemedStyleProps) => ({
        boxSizing: 'border-box',
        color: props.theme.colors.contentSecondary,
        position: 'fixed',
        width: '100%',
        height: '42px',
        left: '0',
        bottom: '0',
        paddingLeft: '6px',
        paddingRight: '6px',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        backdropFilter: 'blur(10px)',
    }),
    'footerActions': {
        marginInlineStart: 'auto',
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: '8px',
    },
    'poweredBy': (props: IThemedStyleProps) => ({
        fontSize: props.theme.sizing.scale300,
        color: props.theme.colors.contentInverseTertiary,
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: '4px',
    }),
    'brand': {
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: '3px',
    },
    'popupCardHeaderContainer': (props: IThemedStyleProps) => ({
        'display': 'flex',
        'flexDirection': 'row',
        'cursor': 'move',
        'alignItems': 'center',
        'padding': '8px 16px',
        'borderBottom': `1px solid ${props.theme.colors.borderTransparent}`,
        'minWidth': '612px',
        '-ms-user-select': 'none',
        '-webkit-user-select': 'none',
        'user-select': 'none',
    }),
    'paragraph': {
        'margin': '0.5em 0',
        '-ms-user-select': 'text',
        '-webkit-user-select': 'text',
        'user-select': 'text',
    },
    'popupCardHeaderButtonGroup': () => ({
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: '5px',
        marginInlineStart: '10px',
    }),
    'popupCardHeaderActionsContainer': (props: IThemedStyleProps) => ({
        'box-sizing': 'border-box',
        'display': 'flex',
        'flexShrink': 0,
        'flexDirection': 'row',
        'alignItems': 'center',
        'padding': props.showLogo ? '5px 10px' : '5px 10px 5px 0px',
        'gap': '10px',
    }),
    'from': {
        display: 'flex',
        color: '#999',
        fontSize: '12px',
        flexShrink: 0,
    },
    'arrow': {
        display: 'flex',
        color: '#999',
        cursor: 'pointer',
    },
    'to': {
        display: 'flex',
        color: '#999',
        fontSize: '12px',
        flexShrink: 0,
    },
    'popupCardContentContainer': () => ({
        display: 'flex',
        flexDirection: 'column',
    }),
    'popupCardEditorContainer': (props: IThemedStyleProps) => ({
        'display': 'flex',
        'flexDirection': 'column',
        'padding': '16px',
        '& textarea::-webkit-scrollbar': {
            width: '6px',
            height: '6px',
        },
        '& textarea::-webkit-scrollbar-button': {
            display: 'none',
            width: 0,
            height: 0,
        },
        '& textarea::-webkit-scrollbar-track': {
            background: 'transparent',
        },
        '& textarea::-webkit-scrollbar-thumb': {
            backgroundColor: props.themeType === 'dark' ? 'rgba(255, 255, 255, 0.25)' : 'rgba(0, 0, 0, 0.22)',
            borderRadius: '3px',
        },
        '& textarea::-webkit-scrollbar-thumb:hover': {
            backgroundColor: props.themeType === 'dark' ? 'rgba(255, 255, 255, 0.4)' : 'rgba(0, 0, 0, 0.38)',
        },
        '@supports not selector(::-webkit-scrollbar)': {
            '& textarea': {
                scrollbarWidth: 'thin',
                scrollbarColor:
                    props.themeType === 'dark'
                        ? 'rgba(255, 255, 255, 0.25) transparent'
                        : 'rgba(0, 0, 0, 0.22) transparent',
            },
        },
    }),
    'editorWrapper': {
        position: 'relative',
    },
    'editorResizeHandle': (props: IThemedStyleProps) => ({
        'position': 'absolute',
        'left': 0,
        'right': 0,
        'bottom': '-3px',
        'height': '7px',
        'cursor': 'ns-resize',
        'zIndex': 2,
        'display': 'flex',
        'alignItems': 'center',
        'justifyContent': 'center',
        'userSelect': 'none',
        'touchAction': 'none',
        '&::after': {
            content: '""',
            width: '36px',
            height: '3px',
            borderRadius: '2px',
            backgroundColor: 'transparent',
            transition: 'background-color 150ms ease',
        },
        '&:hover::after': {
            backgroundColor: props.themeType === 'dark' ? 'rgba(255, 255, 255, 0.35)' : 'rgba(0, 0, 0, 0.25)',
        },
    }),
    'editorResizeHandleActive': (props: IThemedStyleProps) => ({
        '&::after': {
            backgroundColor: props.themeType === 'dark' ? 'rgba(255, 255, 255, 0.45)' : 'rgba(0, 0, 0, 0.35)',
        },
    }),
    'popupCardTranslatedContainer': (props: IThemedStyleProps) => ({
        'position': 'relative',
        'padding': '26px 16px 16px 16px',
        'border-top': `1px solid ${props.theme.colors.borderTransparent}`,
        '-ms-user-select': 'none',
        '-webkit-user-select': 'none',
        'user-select': 'none',
    }),
    'actionStr': (props: IThemedStyleProps) => ({
        position: 'absolute',
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: '6px',
        top: '0',
        left: '50%',
        transform: 'translateX(-50%) translateY(-50%)',
        fontSize: '10px',
        padding: '2px 12px',
        borderRadius: '4px',
        background: props.theme.colors.backgroundTertiary,
        color: props.theme.colors.contentSecondary,
    }),
    'error': {
        background: '#f8d7da',
    },
    'caret': {
        marginInlineStart: '4px',
        borderInlineEnd: '0.2em solid #777',
        animation: '$caret 500ms steps(44) infinite',
    },
    '@keyframes caret': {
        '50%': {
            borderColor: 'transparent',
        },
    },
    'popupCardTranslatedContentContainer': (props: IThemedStyleProps) => ({
        'marginTop': '-14px',
        'display': 'flex',
        'overflowY': 'auto',
        'color': props.themeType === 'dark' ? props.theme.colors.contentSecondary : props.theme.colors.contentPrimary,
        '-ms-user-select': 'text',
        '-webkit-user-select': 'text',
        'user-select': 'text',
        '& *': {
            '-ms-user-select': 'text',
            '-webkit-user-select': 'text',
            'user-select': 'text',
        },
        '& > div': {
            width: '100%',
        },
        '&::-webkit-scrollbar': {
            width: '6px',
            height: '6px',
        },
        '&::-webkit-scrollbar-button': {
            display: 'none',
            width: 0,
            height: 0,
        },
        '&::-webkit-scrollbar-track': {
            background: 'transparent',
        },
        '&::-webkit-scrollbar-thumb': {
            backgroundColor: props.themeType === 'dark' ? 'rgba(255, 255, 255, 0.25)' : 'rgba(0, 0, 0, 0.22)',
            borderRadius: '3px',
        },
        '&::-webkit-scrollbar-thumb:hover': {
            backgroundColor: props.themeType === 'dark' ? 'rgba(255, 255, 255, 0.4)' : 'rgba(0, 0, 0, 0.38)',
        },
        '@supports not selector(::-webkit-scrollbar)': {
            scrollbarWidth: 'thin',
            scrollbarColor:
                props.themeType === 'dark'
                    ? 'rgba(255, 255, 255, 0.25) transparent'
                    : 'rgba(0, 0, 0, 0.22) transparent',
        },
    }),
    'errorMessage': {
        'display': 'flex',
        'color': 'red',
        'alignItems': 'center',
        'gap': '4px',
        '& *': {
            '-ms-user-select': 'text',
            '-webkit-user-select': 'text',
            'user-select': 'text',
        },
    },
    'actionButtonsContainer': {
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: '12px',
        marginTop: '4px',
    },
    'actionButton': (props: IThemedStyleProps) => ({
        color: props.theme.colors.contentSecondary,
        cursor: 'pointer',
        display: 'flex',
        paddingTop: '6px',
        paddingBottom: '6px',
    }),
    'enterHint': {
        color: '#999',
        fontSize: '14px',
        transform: 'scale(0.9)',
        marginInlineEnd: '-16px',
    },
    'writing': {
        'marginInlineStart': '3px',
        'width': '10px',
        '&::after': {
            content: '"✍️"',
            animation: '$writing 1.3s infinite',
        },
    },
    '@keyframes writing': {
        '50%': {
            marginInlineStart: '-3px',
            marginBottom: '-3px',
        },
    },
    'flexPlaceHolder': {
        marginInlineEnd: 'auto',
    },
})

interface IActionStrItem {
    beforeStr: string
    afterStr: string
}

const actionStrItems: Record<TranslateMode, IActionStrItem> = {
    polishing: {
        beforeStr: 'Polishing...',
        afterStr: 'Polished',
    },
    translate: {
        beforeStr: 'Translating...',
        afterStr: 'Translated',
    },
    summarize: {
        beforeStr: 'Summarizing...',
        afterStr: 'Summarized',
    },
}

export interface IInnerTranslatorProps {
    uuid?: string
    writing?: boolean
    autoFocus?: boolean
    showSettingsIcon?: boolean
    showSettings?: boolean
    defaultShowSettings?: boolean
    containerStyle?: React.CSSProperties
    editorRows?: number
    showLogo?: boolean
    showSync?: boolean
    onSettingsSave?: (oldSettings: ISettings) => void
    onSettingsShow?: (isShow: boolean) => void
}

export interface ITranslatorProps extends IInnerTranslatorProps {
    engine: Styletron
}

export function Translator(props: ITranslatorProps) {
    const { theme } = useTheme()

    return (
        <ErrorBoundary FallbackComponent={ErrorFallback}>
            <div>
                <StyletronProvider value={props.engine}>
                    <BaseProvider theme={theme} zIndex={isBrowserExtensionContentScript() ? Number(zIndex) : undefined}>
                        <GlobalSuspense>
                            <InnerTranslator {...props} />
                        </GlobalSuspense>
                    </BaseProvider>
                </StyletronProvider>
            </div>
        </ErrorBoundary>
    )
}

function InnerTranslator(props: IInnerTranslatorProps) {
    const showSettings = useTranslatorStore((state) => state.showSettings)
    const setShowSettings = setStoreShowSettings

    useEffect(() => {
        setShowSettings(props.showSettings ?? false)
    }, [props.showSettings, props.uuid, setShowSettings])

    const { onSettingsShow } = props

    useEffect(() => {
        onSettingsShow?.(showSettings)
    }, [onSettingsShow, showSettings])

    const { showLogo = true } = props

    const [isHistoryOpen, setIsHistoryOpen] = useState(false)

    const [translationFlag, forceTranslate] = useReducer((x: number) => x + 1, 0)
    const translationIDRef = useRef(0)
    const skipNextTranslateRef = useRef(false)
    const historyEntryIdRef = useRef<number | null>(null)
    const lastHistoryKeyRef = useRef<string | null>(null)

    const editorRef = useRef<HTMLTextAreaElement>(null)
    const { t, i18n } = useTranslation()
    const { settings } = useSettings()

    useEffect(() => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (settings?.i18n !== (i18n as any).language) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ;(i18n as any).changeLanguage(settings?.i18n)
        }
    }, [i18n, settings.i18n])

    useEffect(() => {
        if (!settings) {
            return
        }
        const engine = getEngine(settings.provider)
        engine.getModel().then((model) => {
            setTranslateDeps((prev) => {
                return {
                    ...prev,
                    provider: settings.provider,
                    engineModel: model,
                }
            })
        })
    }, [settings])

    useEffect(() => {
        const editor = editorRef.current
        if (!editor) {
            return undefined
        }
        editor.focus()
        editor.spellcheck = false
    }, [props.uuid, showSettings])

    const [activeMode, setActiveMode] = useState<TranslateMode | undefined>(() =>
        settings?.defaultTranslateMode && settings.defaultTranslateMode !== 'nop'
            ? settings.defaultTranslateMode
            : undefined
    )

    useEffect(() => {
        if (settings?.defaultTranslateMode && settings.defaultTranslateMode !== 'nop') {
            setActiveMode(settings.defaultTranslateMode)
        }
    }, [settings.defaultTranslateMode])

    useEffect(() => {
        editorRef.current?.focus()
    }, [activeMode])

    const headerRef = useRef<HTMLDivElement>(null)
    const logoWithTextRef = useRef<LogoWithTextRef>(null)
    const containerRef = useRef<HTMLDivElement>(null)
    const editorContainerRef = useRef<HTMLDivElement>(null)
    const translatedContainerRef = useRef<HTMLDivElement>(null)
    const translatedContentRef = useRef<HTMLDivElement>(null)
    const actionButtonsRef = useRef<HTMLDivElement>(null)

    const { theme, themeType } = useTheme()
    // The stock dark theme fills a primary button near-white, which glares at night (#1984).
    const quietPrimaryButtonStyle =
        themeType === 'dark'
            ? {
                  'backgroundColor': 'rgba(255, 255, 255, 0.2)',
                  'color': theme.colors.contentPrimary,
                  ':hover': { backgroundColor: 'rgba(255, 255, 255, 0.26)' },
                  ':active': { backgroundColor: 'rgba(255, 255, 255, 0.32)' },
              }
            : undefined

    // The footer's icon buttons share the dimmer tone of the other icon buttons (#1992).
    const footerIconButtonStyle = {
        'zIndex': 1003,
        'color': theme.colors.contentSecondary,
        ':hover': {
            color: theme.colors.contentPrimary,
            backgroundColor: themeType === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)',
        },
    }

    const styles = useStyles({
        theme,
        themeType,
        showLogo,
    })
    const [isLoading, setIsLoading] = useState(false)
    const [editableText, setEditableText] = useState('')
    const [editorHeight, setEditorHeight] = useState<number>()
    const [isResizingEditor, setIsResizingEditor] = useState(false)
    const resizeCleanupRef = useRef<(() => void) | null>(null)
    const [translatedText, setTranslatedText] = useState('')

    useEffect(() => {
        return () => {
            resizeCleanupRef.current?.()
        }
    }, [])

    const handleEditorResizeStart = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0 || !editorRef.current) {
            return
        }
        e.preventDefault()
        e.stopPropagation()
        resizeCleanupRef.current?.()

        const startY = e.clientY
        const startHeight = editorRef.current.getBoundingClientRect().height
        const prevCursor = document.body.style.cursor
        document.body.style.cursor = 'ns-resize'
        setIsResizingEditor(true)

        const onPointerMove = (moveEvent: PointerEvent) => {
            const nextHeight = Math.min(Math.max(Math.round(startHeight + (moveEvent.clientY - startY)), 52), 480)
            setEditorHeight(nextHeight)
        }

        const cleanup = () => {
            window.removeEventListener('pointermove', onPointerMove)
            window.removeEventListener('pointerup', cleanup)
            window.removeEventListener('pointercancel', cleanup)
            document.body.style.cursor = prevCursor
            setIsResizingEditor(false)
            resizeCleanupRef.current = null
        }

        resizeCleanupRef.current = cleanup
        window.addEventListener('pointermove', onPointerMove)
        window.addEventListener('pointerup', cleanup)
        window.addEventListener('pointercancel', cleanup)
    }, [])
    const [translatedLines, setTranslatedLines] = useState<string[]>([])
    const isWordModeRef = useRef(false)

    useEffect(() => {
        setStoreTranslatedText(translatedText)
    }, [translatedText])

    useEffect(() => {
        setStoreIsTranslating(isLoading)
    }, [isLoading])

    const [translateDeps, setTranslateDeps] = useState<{
        sourceLang?: LangCode
        targetLang?: LangCode
        text: string
        mode?: TranslateMode
        provider?: Provider
        engineModel?: string
    }>({
        sourceLang: undefined,
        targetLang: undefined,
        text: '',
        mode: undefined,
        provider: undefined,
        engineModel: undefined,
    })

    const translateDepsRef = useRef(translateDeps)
    useEffect(() => {
        translateDepsRef.current = translateDeps
    }, [translateDeps])

    // Streamed tokens are buffered and flushed on a timer: re-rendering the
    // whole result on every token is a >100ms long task for long texts,
    // which freezes the UI and makes clicks unresponsive. The very first token
    // bypasses the buffer, because holding it back for the coalescing window is
    // pure added latency exactly where users notice it most.
    const streamBufferRef = useRef('')
    const streamFlushTimerRef = useRef<number | null>(null)
    const hasPaintedFirstTokenRef = useRef(false)
    const resetStreamBuffer = useCallback(() => {
        streamBufferRef.current = ''
        hasPaintedFirstTokenRef.current = false
        if (streamFlushTimerRef.current !== null) {
            window.clearTimeout(streamFlushTimerRef.current)
            streamFlushTimerRef.current = null
        }
    }, [])

    const targetLangRef = useRef<LangCode | undefined>(undefined)

    const getTranslateDeps = useCallback(
        async function (text: string, mode: TranslateMode): Promise<typeof translateDeps> {
            const newSourceLang = await detectLang(text)
            setSourceLang(newSourceLang)
            const isTranslate = mode === 'translate'
            const currentTargetLang = targetLangRef.current
            const newTargetLang = (() => {
                if (
                    isTranslate &&
                    (!stopAutomaticallyChangeTargetLang.current || newSourceLang === currentTargetLang)
                ) {
                    return pickTranslateAutoTargetLang(
                        newSourceLang,
                        settings?.defaultTargetLanguage,
                        settings?.writingTargetLanguage
                    )
                }
                if (!currentTargetLang) {
                    if (settings?.defaultTargetLanguage) {
                        return settings.defaultTargetLanguage as LangCode
                    }
                    return newSourceLang
                }
                return currentTargetLang
            })()
            setTargetLang(newTargetLang)
            return {
                ...translateDepsRef.current,
                sourceLang: newSourceLang,
                targetLang: newTargetLang,
                text,
            }
        },
        [settings.defaultTargetLanguage, settings.writingTargetLanguage]
    )

    const { externalOriginalText } = useTranslatorStore()

    useEffect(() => {
        if (externalOriginalText === undefined) {
            return
        }
        setActiveMode((mode) => {
            if (!mode) {
                setTranslateDeps((v) => {
                    return {
                        ...v,
                        text: externalOriginalText,
                    }
                })
                return mode
            }
            setEditableText(externalOriginalText)
            getTranslateDeps(externalOriginalText, mode).then((v) => {
                setTranslateDeps({
                    ...v,
                    mode,
                })
            })
            return mode
        })
    }, [externalOriginalText, getTranslateDeps, props.uuid])

    useEffect(() => {
        setEditableText(translateDeps.text)
    }, [translateDeps.text])

    useEffect(() => {
        setTranslatedLines(translatedText.split('\n'))
    }, [translatedText])

    const [errorMessage, setErrorMessage] = useState('')
    const startLoading = useCallback(() => {
        setIsLoading(true)
    }, [])
    const stopLoading = useCallback(() => {
        setIsLoading(false)
    }, [])
    const [sourceLang, setSourceLang] = useState<LangCode>('en')
    const [targetLang, setTargetLang] = useState<LangCode>()
    const sourceLangOptions = useMemo(
        () => genLangOptions(getFilteredLanguages(sourceLanguages, settings.preferredLanguages, sourceLang)),
        [settings.preferredLanguages, sourceLang]
    )
    const targetLangOptions = useMemo(
        () => genLangOptions(getFilteredLanguages(targetLanguages, settings.preferredLanguages, targetLang)),
        [settings.preferredLanguages, targetLang]
    )
    useEffect(() => {
        targetLangRef.current = targetLang
    }, [targetLang])
    const stopAutomaticallyChangeTargetLang = useRef(false)

    useEffect(() => {
        if (!activeMode) {
            return
        }

        getTranslateDeps(editorRef.current?.value ?? '', activeMode).then((newTranslateDeps) => {
            setTranslateDeps({
                ...newTranslateDeps,
                mode: activeMode,
            })
        })
    }, [activeMode, getTranslateDeps])

    const [actionStr, setActionStr] = useState('')

    useEffect(() => {
        const editor = editorRef.current
        if (!editor) return
        editor.dir = getLangConfig(sourceLang).direction
    }, [sourceLang, actionStr])

    // The result is in the target language, so its panel follows the target direction. Polishing
    // rewrites the text in its own language, so there the panel follows the source direction.
    const translatedLanguageDirection = useMemo(() => {
        const resultLang =
            translateDeps.mode === 'polishing'
                ? translateDeps.sourceLang ?? sourceLang
                : translateDeps.targetLang ?? targetLang ?? sourceLang
        return getLangConfig(resultLang).direction
    }, [sourceLang, targetLang, translateDeps.mode, translateDeps.sourceLang, translateDeps.targetLang])

    useEffect(() => {
        const popupCardInnerContainer: HTMLDivElement | null | undefined = document
            .querySelector(`#${containerID}`)
            ?.shadowRoot?.querySelector(`#${popupCardInnerContainerId}`)

        if (!popupCardInnerContainer) {
            return
        }

        const calculateTranslatedContentMaxHeight = (): number => {
            const { innerHeight } = window
            const { height: resizedHeight, maxHeight: availableHeight } = popupCardInnerContainer.style
            const maxHeight = parseInt(resizedHeight || availableHeight) || innerHeight

            const editorHeight = editorContainerRef.current?.offsetHeight || 0
            const actionButtonsHeight = actionButtonsRef.current?.offsetHeight || 0
            const headerHeight = headerRef.current?.offsetHeight || 0
            const { paddingTop, paddingBottom } = getComputedStyle(translatedContainerRef.current as HTMLDivElement)
            const { paddingTop: containerPaddingTop, paddingBottom: containerPaddingBottom } = getComputedStyle(
                containerRef.current as HTMLDivElement
            )
            const paddingVertical =
                parseInt(paddingTop) +
                parseInt(paddingBottom) +
                parseInt(containerPaddingTop) +
                parseInt(containerPaddingBottom)

            return maxHeight - headerHeight - editorHeight - actionButtonsHeight - paddingVertical
        }

        const resizeHandle: ResizeObserverCallback = _.debounce(() => {
            const $translatedContent = translatedContentRef.current
            if ($translatedContent) {
                const translatedContentMaxHeight = calculateTranslatedContentMaxHeight()
                $translatedContent.style.maxHeight = `${translatedContentMaxHeight}px`
            }
        }, 500)

        const observer = new ResizeObserver(resizeHandle)
        observer.observe(popupCardInnerContainer)
        return () => {
            observer.disconnect()
        }
    }, [showSettings])

    const translateText = useDeepCompareCallback(
        async (signal: AbortSignal) => {
            if (skipNextTranslateRef.current) {
                skipNextTranslateRef.current = false
                stopLoading()
                return
            }
            translationIDRef.current += 1
            if (translationIDRef.current > 1024) {
                translationIDRef.current = 0
            }
            const translationID = translationIDRef.current
            const { text, sourceLang, targetLang, mode } = translateDeps
            if (!text || !sourceLang || !targetLang || !mode) {
                stopLoading()
                return
            }
            const actionStrItem = actionStrItems[mode]
            const modeMeta = builtinActionModes.find((item) => item.mode === mode)
            const persistHistory = async (resultText: string) => {
                if (!resultText || !resultText.trim()) {
                    return
                }
                if (
                    !translateDeps.text ||
                    !translateDeps.sourceLang ||
                    !translateDeps.targetLang ||
                    !translateDeps.mode
                ) {
                    return
                }
                const dedupeKey = `${translateDeps.text}__${resultText}__${translateDeps.sourceLang}__${translateDeps.targetLang}__${translateDeps.mode}`
                if (lastHistoryKeyRef.current === dedupeKey) {
                    return
                }
                try {
                    if (historyEntryIdRef.current !== null) {
                        await historyService.update(historyEntryIdRef.current, {
                            translatedText: resultText,
                        })
                    } else {
                        const history = await historyService.create({
                            text: translateDeps.text,
                            translatedText: resultText,
                            sourceLang: translateDeps.sourceLang,
                            targetLang: translateDeps.targetLang,
                            actionName: modeMeta?.name,
                            actionMode: translateDeps.mode,
                            provider: translateDeps.provider ?? settings.provider,
                            engineModel: translateDeps.engineModel ?? settings.apiModel,
                            wordMode: isWordModeRef.current,
                        })
                        historyEntryIdRef.current = history.id ?? null
                    }
                    lastHistoryKeyRef.current = dedupeKey
                } catch (error) {
                    console.error('Failed to persist history', error)
                }
            }
            const beforeTranslate = () => {
                historyEntryIdRef.current = null
                lastHistoryKeyRef.current = null
                let nextActionStr = actionStrItem.beforeStr
                if (mode === 'translate' && sourceLang === targetLang) {
                    nextActionStr = 'Polishing...'
                }
                setActionStr(nextActionStr)
                resetStreamBuffer()
                setTranslatedText('')
                setErrorMessage('')
                startLoading()
            }
            const afterTranslate = (reason: string) => {
                stopLoading()
                if (reason !== 'stop' && reason !== 'eos' && reason !== 'end_turn') {
                    if (reason === 'length' || reason === 'max_tokens') {
                        toast(t('Chars Limited'), {
                            duration: 5000,
                            icon: '😥',
                        })
                    } else {
                        setActionStr((actionStr_) => {
                            let errMsg = `${actionStr_} failed, finish_reason: ${reason}`
                            if (reason === 'content_filter') {
                                errMsg = `很抱歉！由于您使用的 LLM 有敏感词限制，很不幸这个请求已经触发了敏感词，请您接受这个结果。`
                            }
                            setErrorMessage(errMsg)
                            return 'Error'
                        })
                    }
                } else {
                    let nextActionStr = actionStrItem.afterStr
                    if (mode === 'translate' && sourceLang === targetLang) {
                        nextActionStr = 'Polished'
                    }
                    setActionStr(nextActionStr)
                }
            }
            beforeTranslate()
            const cachedKey = `translate:${translateDeps.provider ?? ''}:${
                translateDeps.engineModel ?? ''
            }:${mode}:${sourceLang}:${targetLang}:${text}:${translationFlag}`
            const cachedValue = cache.get(cachedKey)
            if (cachedValue) {
                const cachedText = cachedValue as string
                afterTranslate('stop')
                setTranslatedText(cachedText)
                void persistHistory(cachedText)
                return
            }
            let isStopped = false
            try {
                await translate({
                    mode,
                    signal,
                    text,
                    detectFrom: sourceLang,
                    detectTo: targetLang,
                    onMessage: async (message) => {
                        if (signal.aborted || !message.content) {
                            return
                        }
                        isWordModeRef.current = message.isWordMode
                        if (message.isFullText) {
                            resetStreamBuffer()
                            setTranslatedText(message.content)
                            return
                        }
                        streamBufferRef.current += message.content
                        if (streamFlushTimerRef.current !== null) {
                            return
                        }
                        const flush = () => {
                            streamFlushTimerRef.current = null
                            if (signal.aborted) {
                                return
                            }
                            const chunk = streamBufferRef.current
                            streamBufferRef.current = ''
                            setTranslatedText((translatedText) => translatedText + chunk)
                        }
                        if (!hasPaintedFirstTokenRef.current) {
                            hasPaintedFirstTokenRef.current = true
                            flush()
                            return
                        }
                        streamFlushTimerRef.current = window.setTimeout(flush, 120)
                    },
                    onFinish: (reason) => {
                        if (signal.aborted) {
                            return
                        }
                        const pending = streamBufferRef.current
                        resetStreamBuffer()
                        afterTranslate(reason)
                        setTranslatedText((translatedText) => {
                            const result = translatedText + pending
                            cache.set(cachedKey, result)
                            void persistHistory(result)
                            return result
                        })
                    },
                    onError: (error) => {
                        if (signal.aborted) {
                            return
                        }
                        setActionStr('Error')
                        setErrorMessage(error)
                    },
                })
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
            } catch (error: any) {
                if (signal.aborted || error?.name === 'AbortError') {
                    isStopped = true
                    return
                }
                setActionStr('Error')
                setErrorMessage((error as Error).toString())
            } finally {
                if (!isStopped && translationID === translationIDRef.current) {
                    stopLoading()
                    isStopped = true
                }
            }
        },
        [translateDeps, translationFlag, startLoading, stopLoading, t]
    )

    const translateControllerRef = useRef<AbortController | null>(null)
    useEffect(() => {
        translateControllerRef.current = new AbortController()
        const { signal } = translateControllerRef.current
        translateText(signal)
        return () => {
            translateControllerRef.current?.abort()
        }
    }, [translateText])

    const handleHistoryRestore = useCallback(
        (item: HistoryItem) => {
            const matchedMode = builtinActionModes.find((action) => action.mode === item.actionMode)?.mode
            if (matchedMode) {
                setActiveMode(matchedMode)
            }
            historyEntryIdRef.current = item.id ?? null
            lastHistoryKeyRef.current = null
            setSourceLang(item.sourceLang)
            setTargetLang(item.targetLang)
            setEditableText(item.text)
            setTranslatedText(item.translatedText)
            setActionStr('')
            setErrorMessage('')
            const prev = translateDepsRef.current
            const nextMode = matchedMode ?? prev.mode
            const providerFromHistory = isProviderValue(item.provider) ? item.provider : undefined
            const next = {
                ...prev,
                text: item.text,
                sourceLang: item.sourceLang,
                targetLang: item.targetLang,
                mode: nextMode,
                provider: providerFromHistory ?? prev.provider ?? settings.provider,
                engineModel: item.engineModel ?? prev.engineModel,
            }
            skipNextTranslateRef.current = JSON.stringify(prev) !== JSON.stringify(next)
            setTranslateDeps(next)
        },
        [settings.provider]
    )

    useEffect(() => {
        if (!props.defaultShowSettings) {
            return
        }
        if (!settings) {
            return
        }
        if (settings.provider === 'OpenAI' && !settings.apiKeys) {
            setShowSettings(true)
            return
        }
        if (settings.provider === 'Claude' && !settings.claudeAPIKey) {
            setShowSettings(true)
            return
        }
        if (settings.provider === 'Gemini' && !settings.geminiAPIKey) {
            setShowSettings(true)
            return
        }
    }, [props.defaultShowSettings, setShowSettings, settings])

    const clearTranslation = () => {
        setTranslatedText('')
        setTranslateDeps((v) => {
            return {
                ...v,
                text: '',
            }
        })
    }

    const clearInput = () => {
        setEditableText('')
        clearTranslation()
        editorRef.current?.focus()
    }

    const handleStopGenerating = () => {
        translateControllerRef.current?.abort('stop')
        stopLoading()
        setActionStr('Stopped')
    }

    const [isScrolledToBottom, setIsScrolledToBottom] = useState(false)

    useEffect(() => {
        const isOnBottom = () => {
            const scrollTop = document.documentElement.scrollTop
            const windowHeight = window.innerHeight
            const documentHeight = document.documentElement.scrollHeight
            return scrollTop + windowHeight >= documentHeight
        }

        setIsScrolledToBottom(isOnBottom())

        const onScroll = () => {
            setIsScrolledToBottom(isOnBottom())
        }

        window.addEventListener('scroll', onScroll)
        window.addEventListener('resize', onScroll)
        const observer = new MutationObserver(onScroll)
        observer.observe(document.body, {
            childList: true,
            subtree: true,
        })
        return () => {
            window.removeEventListener('scroll', onScroll)
            window.removeEventListener('resize', onScroll)
            observer.disconnect()
        }
    }, [showSettings])

    const showSubmitButton = () => {
        if (!editableText) {
            return false
        }
        return editableText !== translateDeps.text
    }

    const handleSubmit = useCallback(
        (e: React.SyntheticEvent<HTMLButtonElement> | React.KeyboardEvent<HTMLTextAreaElement>) => {
            e.preventDefault()
            e.stopPropagation()
            skipNextTranslateRef.current = false
            const submittedMode: TranslateMode = activeMode ?? 'translate'
            if (!activeMode) {
                setActiveMode(submittedMode)
            }
            const text = editorRef.current?.value ?? editableText
            getTranslateDeps(text, submittedMode)
                .then((v) => {
                    const deps = { ...v, mode: submittedMode }
                    const unchanged = JSON.stringify(translateDepsRef.current) === JSON.stringify(deps)
                    setTranslateDeps(deps)
                    if (unchanged) {
                        forceTranslate()
                    }
                })
                .catch((error) => {
                    console.error('submit failed:', error)
                    toast(String(error), { duration: 5000, icon: '❌' })
                })
        },
        [activeMode, editableText, getTranslateDeps]
    )

    const getFooterBackgroundColor = useCallback(() => {
        return color(theme.colors.backgroundPrimary).alpha(0.5).string()
    }, [theme.colors.backgroundPrimary])

    return (
        <div
            className={clsx(styles.popupCard, {
                'yetone-dark': themeType === 'dark',
            })}
            ref={containerRef}
            style={{
                background: theme.colors.backgroundPrimary,
                paddingBottom: showSettings ? '0px' : '42px',
                fontSize: settings.uiFontSize,
            }}
        >
            {showSettings && (
                <InnerSettings
                    showSync={props.showSync}
                    onSave={(oldSettings) => {
                        props.onSettingsSave?.(oldSettings)
                    }}
                />
            )}
            <div
                style={{
                    display: !showSettings ? 'block' : 'none',
                }}
            >
                <div style={props.containerStyle}>
                    <div
                        ref={headerRef}
                        className={styles.popupCardHeaderContainer}
                        data-tauri-drag-region
                        style={{
                            cursor: showLogo ? 'move' : 'default',
                        }}
                    >
                        {showLogo ? (
                            <LogoWithText ref={logoWithTextRef} />
                        ) : (
                            <div style={{ flexShrink: 0, marginInlineEnd: 'auto' }} />
                        )}
                        <div className={styles.popupCardHeaderActionsContainer}>
                            <div className={styles.from}>
                                <Select
                                    size='mini'
                                    clearable={false}
                                    options={sourceLangOptions}
                                    value={[{ id: sourceLang }]}
                                    overrides={{
                                        Root: {
                                            style: {
                                                minWidth: '110px',
                                            },
                                        },
                                    }}
                                    onChange={({ value }) => {
                                        const langId = value.length > 0 ? value[0].id : sourceLangOptions[0].id
                                        setSourceLang(langId as LangCode)
                                        setTranslateDeps((v) => {
                                            return {
                                                ...v,
                                                text: editableText,
                                                sourceLang: langId as LangCode,
                                            }
                                        })
                                    }}
                                />
                            </div>
                            <div
                                className={styles.arrow}
                                onClick={() => {
                                    setTranslateDeps((v) => ({
                                        ...v,
                                        text: translatedText,
                                        sourceLang: targetLang ?? 'en',
                                        targetLang: sourceLang,
                                    }))
                                    setSourceLang(targetLang ?? 'en')
                                    setTargetLang(sourceLang)
                                    editorRef.current?.focus()
                                }}
                            >
                                <Tooltip content='Exchange' placement='top'>
                                    <div style={{ display: 'flex' }}>
                                        <TbArrowsExchange />
                                    </div>
                                </Tooltip>
                            </div>
                            <div className={styles.to}>
                                <Select
                                    disabled={activeMode === 'polishing'}
                                    size='mini'
                                    clearable={false}
                                    options={targetLangOptions}
                                    value={[{ id: targetLang }]}
                                    overrides={{
                                        Root: {
                                            style: {
                                                minWidth: '110px',
                                            },
                                        },
                                    }}
                                    onChange={({ value }) => {
                                        stopAutomaticallyChangeTargetLang.current = true
                                        const langId = value.length > 0 ? value[0].id : targetLangOptions[0].id
                                        setTargetLang(langId as LangCode)
                                        setTranslateDeps((v) => {
                                            return {
                                                ...v,
                                                text: editableText,
                                                targetLang: langId as LangCode,
                                            }
                                        })
                                    }}
                                />
                            </div>
                        </div>
                        <div className={styles.popupCardHeaderButtonGroup}>
                            {builtinActionModes.map((action) => {
                                const Icon = modeIcons[action.mode]
                                const isActive = action.mode === activeMode
                                return (
                                    <Tooltip key={action.mode} content={t(action.name)} placement='top'>
                                        <Button
                                            size='mini'
                                            kind={isActive ? 'primary' : 'secondary'}
                                            overrides={{
                                                Root: {
                                                    style: {
                                                        height: '27px',
                                                        display: 'flex',
                                                        flexDirection: 'row',
                                                        alignItems: 'center',
                                                        gap: '4px',
                                                        ...(isActive ? quietPrimaryButtonStyle : undefined),
                                                    },
                                                },
                                            }}
                                            onClick={() => {
                                                setActiveMode(action.mode)
                                                if (action.mode === 'polishing') {
                                                    setTargetLang(sourceLang)
                                                }
                                            }}
                                        >
                                            <Icon size={15} />
                                            {isActive && (
                                                <div
                                                    style={{
                                                        maxWidth: 100,
                                                        whiteSpace: 'nowrap',
                                                        overflow: 'hidden',
                                                        textOverflow: 'ellipsis',
                                                    }}
                                                >
                                                    {t(action.name)}
                                                </div>
                                            )}
                                        </Button>
                                    </Tooltip>
                                )
                            })}
                        </div>
                    </div>
                    <div className={styles.popupCardContentContainer}>
                        <div ref={editorContainerRef} className={styles.popupCardEditorContainer}>
                            <div className={styles.editorWrapper}>
                                <Textarea
                                    inputRef={editorRef}
                                    autoFocus={props.autoFocus}
                                    overrides={{
                                        Root: {
                                            style: ({ $isFocused }) => ({
                                                fontSize: `${settings.fontSize}px !important`,
                                                width: '100%',
                                                borderRadius: '0px',
                                                ...($isFocused && themeType === 'dark'
                                                    ? {
                                                          borderTopColor: 'rgba(255, 255, 255, 0.4)',
                                                          borderRightColor: 'rgba(255, 255, 255, 0.4)',
                                                          borderBottomColor: 'rgba(255, 255, 255, 0.4)',
                                                          borderLeftColor: 'rgba(255, 255, 255, 0.4)',
                                                      }
                                                    : {}),
                                            }),
                                        },
                                        Input: {
                                            style: {
                                                fontSize: `${settings.fontSize}px !important`,
                                                lineHeight: 'max(20px, 1.3em) !important',
                                                padding: '4px 8px',
                                                color:
                                                    themeType === 'dark'
                                                        ? theme.colors.contentSecondary
                                                        : theme.colors.contentPrimary,
                                                fontFamily: 'inherit',
                                                textalign: 'start',
                                                ...(editorHeight !== undefined ? { height: `${editorHeight}px` } : {}),
                                            },
                                        },
                                    }}
                                    value={editableText}
                                    size='mini'
                                    resize='none'
                                    rows={
                                        props.editorRows
                                            ? props.editorRows
                                            : Math.min(Math.max(editableText.split('\n').length, 3), 12)
                                    }
                                    onChange={(e) => {
                                        setEditableText(e.target.value)
                                        if (!e.target.value) {
                                            clearTranslation()
                                        }
                                    }}
                                    onKeyDown={(e) => {
                                        e.stopPropagation()
                                        if (e.key !== 'Enter' || e.shiftKey) {
                                            return
                                        }
                                        if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) {
                                            return
                                        }
                                        handleSubmit(e)
                                    }}
                                    onKeyUp={(e) => {
                                        e.stopPropagation()
                                    }}
                                    onKeyPress={(e) => {
                                        e.stopPropagation()
                                        if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault()
                                        }
                                    }}
                                />
                                <div
                                    role='separator'
                                    aria-orientation='horizontal'
                                    aria-label='Resize input height'
                                    className={clsx(styles.editorResizeHandle, {
                                        [styles.editorResizeHandleActive]: isResizingEditor,
                                    })}
                                    onPointerDown={handleEditorResizeStart}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onDoubleClick={() => setEditorHeight(undefined)}
                                />
                            </div>
                            <div
                                style={{
                                    display: 'flex',
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    paddingTop: showSubmitButton() ? 8 : 0,
                                    height: showSubmitButton() ? 28 : 0,
                                    transition: 'all 0.3s linear',
                                    overflow: 'hidden',
                                }}
                            >
                                <div className={styles.flexPlaceHolder} />
                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 10,
                                    }}
                                >
                                    <div className={styles.enterHint}>
                                        {'Press <Enter> to submit, <Shift+Enter> for a new line.'}
                                    </div>
                                    <Button
                                        size='mini'
                                        onClick={handleSubmit}
                                        startEnhancer={<IoIosRocket size={13} />}
                                        overrides={{
                                            StartEnhancer: {
                                                style: {
                                                    marginInlineEnd: '6px',
                                                },
                                            },
                                            BaseButton: {
                                                style: {
                                                    fontWeight: 'normal',
                                                    fontSize: '12px',
                                                    padding: '4px 8px',
                                                    ...quietPrimaryButtonStyle,
                                                },
                                            },
                                        }}
                                    >
                                        {t('Submit')}
                                    </Button>
                                </div>
                            </div>
                            <div className={styles.actionButtonsContainer}>
                                <div style={{ marginInlineStart: 'auto' }}></div>
                                {!!editableText.length && (
                                    <>
                                        {isLoading && (
                                            <Tooltip content={t('Stop')} placement='bottom'>
                                                <div className={styles.actionButton} onClick={handleStopGenerating}>
                                                    <RxStop size={18} />
                                                </div>
                                            </Tooltip>
                                        )}
                                        {!isLoading && translatedText && (
                                            <Tooltip content={t('Retry')} placement='bottom'>
                                                <div onClick={() => forceTranslate()} className={styles.actionButton}>
                                                    <RxReload size={18} />
                                                </div>
                                            </Tooltip>
                                        )}
                                        <CopyButton text={editableText} styles={styles}></CopyButton>
                                        <Tooltip content={t('Clear input')} placement='bottom'>
                                            <div className={styles.actionButton} onClick={clearInput}>
                                                <RxEraser size={16} />
                                            </div>
                                        </Tooltip>
                                    </>
                                )}
                            </div>
                        </div>
                        {translateDeps.text !== '' && activeMode === translateDeps.mode && (
                            <div
                                className={styles.popupCardTranslatedContainer}
                                ref={translatedContainerRef}
                                dir={translatedLanguageDirection}
                            >
                                {actionStr && (
                                    <div
                                        className={clsx({
                                            [styles.actionStr]: true,
                                            [styles.error]: !!errorMessage,
                                        })}
                                    >
                                        <div>{actionStr}</div>
                                        {isLoading ? (
                                            <span className={styles.writing} key={'1'} />
                                        ) : errorMessage ? (
                                            <span key={'2'}>😢</span>
                                        ) : translateControllerRef.current?.signal.aborted &&
                                          translateControllerRef.current?.signal.reason === 'stop' ? (
                                            <span key={'3'}>⏹️</span>
                                        ) : (
                                            <span key={'4'}>👍</span>
                                        )}
                                    </div>
                                )}
                                {errorMessage ? (
                                    <div className={styles.errorMessage}>
                                        <span>{errorMessage}</span>
                                        <Tooltip content={t('Retry')} placement='bottom'>
                                            <div onClick={() => forceTranslate()} className={styles.actionButton}>
                                                <RxReload size={18} />
                                            </div>
                                        </Tooltip>
                                    </div>
                                ) : (
                                    <div
                                        style={{
                                            width: '100%',
                                        }}
                                    >
                                        <div
                                            ref={translatedContentRef}
                                            className={styles.popupCardTranslatedContentContainer}
                                            style={{
                                                fontSize: settings.fontSize,
                                            }}
                                        >
                                            <div>
                                                {translatedLines.map((line, i) => (
                                                    <div className={styles.paragraph} key={i}>
                                                        {line}
                                                        {isLoading && i === translatedLines.length - 1 && (
                                                            <span className={styles.caret} />
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                        {translatedText && (
                                            <div ref={actionButtonsRef} className={styles.actionButtonsContainer}>
                                                <div style={{ marginInlineEnd: 'auto' }} />
                                                {!isLoading && (
                                                    <Tooltip content={t('Retry')} placement='bottom'>
                                                        <div
                                                            onClick={() => forceTranslate()}
                                                            className={styles.actionButton}
                                                        >
                                                            <RxReload size={18} />
                                                        </div>
                                                    </Tooltip>
                                                )}
                                                <CopyButton text={translatedText} styles={styles}></CopyButton>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
            {props.showSettingsIcon && (
                <div
                    className={styles.footer}
                    style={{
                        boxShadow: isScrolledToBottom ? undefined : theme.lighting.shadow700,
                        backgroundColor: getFooterBackgroundColor(),
                    }}
                >
                    <Tooltip content={showSettings ? t('Go to Translator') : t('Go to Settings')} placement='right'>
                        <Button
                            size='mini'
                            kind='tertiary'
                            overrides={{
                                Root: {
                                    style: footerIconButtonStyle,
                                },
                            }}
                            onClick={async (e) => {
                                e.stopPropagation()
                                e.preventDefault()
                                if (isBrowserExtensionContentScript()) {
                                    const browser = (await import('webextension-polyfill')).default
                                    await browser.runtime.sendMessage({
                                        type: 'openOptionsPage',
                                    })
                                } else {
                                    setShowSettings((s: boolean) => !s)
                                }
                            }}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 6,
                                    fontSize: '11px',
                                }}
                            >
                                {showSettings ? (
                                    <TiArrowBack size={15} />
                                ) : (
                                    <IoSettingsOutline
                                        style={{
                                            display: 'block',
                                        }}
                                        size={18}
                                    />
                                )}
                                {showSettings ? t('Go back') : ''}
                            </div>
                        </Button>
                    </Tooltip>
                    {!showSettings && (
                        <div className={styles.poweredBy}>
                            Powered by{' '}
                            <div className={styles.brand}>
                                {React.createElement(engineIcons[settings.provider], {
                                    size: 10,
                                })}
                                {settings.provider}
                            </div>
                            {translateDeps.engineModel && ` ${translateDeps.engineModel}`}
                            {settings.provider === 'Claude' && settings.claudeThinking && ' · Thinking Mode'}
                        </div>
                    )}
                    {!showSettings && (
                        <div className={styles.footerActions}>
                            <Tooltip content={t('History')} placement='top'>
                                <Button
                                    size='mini'
                                    kind='tertiary'
                                    overrides={{
                                        Root: {
                                            style: footerIconButtonStyle,
                                        },
                                    }}
                                    onClick={(event) => {
                                        event.stopPropagation()
                                        event.preventDefault()
                                        setIsHistoryOpen(true)
                                    }}
                                >
                                    <div
                                        style={{
                                            display: 'flex',
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 6,
                                        }}
                                    >
                                        <MdHistory size={18} />
                                    </div>
                                </Button>
                            </Tooltip>
                        </div>
                    )}
                </div>
            )}
            {isHistoryOpen ? (
                <TranslationHistory
                    isOpen
                    activeMode={activeMode}
                    onClose={() => setIsHistoryOpen(false)}
                    onRestore={handleHistoryRestore}
                />
            ) : null}
            <Toaster />
        </div>
    )
}
