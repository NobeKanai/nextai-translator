import React, { useCallback, useEffect, useId, useMemo, useReducer, useRef, useState } from 'react'
import _ from 'underscore'
import { Tabs, Tab, StyledTabList, StyledTabPanel } from 'baseui-sd/tabs-motion'
import icon from '../assets/images/icon-large.png'
import beams from '../assets/images/beams.jpg'
import wechat from '../assets/images/wechat.png'
import alipay from '../assets/images/alipay.png'
import toast from 'react-hot-toast'
import * as utils from '../utils'
import { Client as Styletron } from 'styletron-engine-atomic'
import { Provider as StyletronProvider } from 'styletron-react'
import { BaseProvider, LightTheme } from 'baseui-sd'
import { Input } from 'baseui-sd/input'
import { createForm } from './Form'
import { Button, ButtonProps } from 'baseui-sd/button'
import { TranslateMode } from '../translate'
import { Select, Value, Option, SelectProps, Options } from 'baseui-sd/select'
import { Checkbox } from 'baseui-sd/checkbox'
import { LangCode, supportedLanguages } from '../lang'
import { useRecordHotkeys } from 'react-hotkeys-hook'
import { createUseStyles } from 'react-jss'
import clsx from 'clsx'
import { ISettings, IThemedStyleProps, LanguageDetectionEngine, ThemeType } from '../types'
import { useTheme } from '../hooks/useTheme'
import { IoCloseCircle, IoRefreshSharp, IoSettingsOutline, IoSyncOutline } from 'react-icons/io5'
import { useTranslation } from 'react-i18next'
import AppConfig from '../../../package.json'
import { useSettings } from '../hooks/useSettings'
import { defaultTTSProvider, langCode2TTSLang, ttsLangTestTextMap } from '../tts'
import { RiDeleteBin5Line } from 'react-icons/ri'
import { IoIosHelpCircleOutline, IoIosSave, IoMdAdd } from 'react-icons/io'
import { TTSProvider } from '../tts/types'
import { useThemeType } from '../hooks/useThemeType'
import { Slider } from 'baseui-sd/slider'
import { useLiveQuery } from 'dexie-react-hooks'
import { actionService } from '../services/action'
import { Action } from '../internal-services/db'
import { GlobalSuspense } from './GlobalSuspense'
import { Modal, ModalBody, ModalButton, ModalFooter, ModalHeader } from 'baseui-sd/modal'
import { Provider, engineIcons, getEngine } from '../engines'
import { IModel } from '../engines/interfaces'
import { BsKeyboard } from 'react-icons/bs'
import { Cell, Grid } from 'baseui-sd/layout-grid'
import {
    II18nPromotionContent,
    IPromotionResponse,
    fetchPromotions,
    II18nPromotionContentItem,
    choicePromotionItem,
    IPromotionItem,
} from '../services/promotion'
import useSWR from 'swr'
import { Markdown } from './Markdown'
import { usePromotionShowed } from '../hooks/usePromotionShowed'
import { Skeleton } from 'baseui-sd/skeleton'
import { SpeakerIcon } from './SpeakerIcon'
import Toaster from './Toaster'
import { RxSpeakerLoud } from 'react-icons/rx'
import { Notification } from 'baseui-sd/notification'
import { usePromotionNeverDisplay } from '../hooks/usePromotionNeverDisplay'
import { CUSTOM_MODEL_ID } from '../constants'
import { filterModelOptions, isDatedModel, sortModelOptions } from './model-option-filter'
import modelPickerStyles from './ModelPicker.module.css'
import useResizeObserver from 'use-resize-observer'
import NumberInput from './NumberInput'
import { WebDAVSettings } from './WebDAVSettings'
import { SettingsGroup, SettingsRow } from './SettingsRow'
import settingsRowStyles from './SettingsRow.module.css'
import { SegmentedControl } from './SegmentedControl'
import { settingKeys } from '../settings-schema'
import { SyncError, type SettingsChanges } from '../webdav-sync'
import { applyWebDAVChanges, getWebDAVState, withWebDAVLock } from '../webdav-schedule'
import { DurationPicker } from './DurationPicker'
import {
    getRecommendedOpenAIAPIPath,
    OPENAI_CHAT_COMPLETIONS_API_PATH,
    OPENAI_PREFERRED_DEFAULT_MODEL,
    OPENAI_RESPONSES_API_PATH,
} from '../openai-api-path'

const langOptions: Value = supportedLanguages.reduce((acc, [id, label]) => {
    return [
        ...acc,
        {
            id,
            label,
        } as Option,
    ]
}, [] as Value)

interface ILanguageSelectorProps {
    value?: string
    onChange?: (value: string) => void
    onBlur?: () => void
}

const linkStyle = {
    color: 'inherit',
    opacity: 0.8,
    cursor: 'pointer',
    outline: 'none',
}

function LanguageSelector({ value, onChange, onBlur }: ILanguageSelectorProps) {
    return (
        <Select
            onBlur={onBlur}
            size='compact'
            clearable={false}
            options={langOptions}
            value={value ? [{ id: value }] : []}
            onChange={({ value }) => {
                const selected = value[0]
                onChange?.(selected?.id as string)
            }}
        />
    )
}

interface ITranslateModeSelectorProps {
    value?: TranslateMode | 'nop'
    onChange?: (value: TranslateMode | 'nop') => void
    onBlur?: () => void
}

function TranslateModeSelector({ value, onChange, onBlur }: ITranslateModeSelectorProps) {
    const actions = useLiveQuery(() => actionService.list())
    const { t } = useTranslation()

    return (
        <Select
            size='compact'
            onBlur={onBlur}
            searchable={false}
            clearable={false}
            value={
                value && [
                    {
                        id: value,
                    },
                ]
            }
            onChange={(params) => {
                onChange?.(params.value[0].id as TranslateMode | 'nop')
            }}
            options={
                [
                    { label: t('Nop'), id: 'nop' },
                    ...(actions?.map((item) => ({
                        label: item.mode ? t(item.name) : item.name,
                        id: item.mode ? item.mode : String(item.id),
                    })) ?? []),
                ] as {
                    label: string
                    id: string
                }[]
            }
        />
    )
}

interface IThemeTypeSelectorProps {
    value?: ThemeType
    onChange?: (value: ThemeType) => void
    onBlur?: () => void
}

function ThemeTypeSelector({ value, onChange, onBlur }: IThemeTypeSelectorProps) {
    const { t } = useTranslation()

    return (
        <SegmentedControl<ThemeType>
            aria-label={t('Theme')}
            value={value}
            onChange={onChange}
            onBlur={onBlur}
            options={[
                { label: t('Follow the System'), id: 'followTheSystem' },
                { label: t('Dark'), id: 'dark' },
                { label: t('Light'), id: 'light' },
            ]}
        />
    )
}

interface ILanguageDetectionEngineSelectorProps {
    value?: LanguageDetectionEngine
    onChange?: (value: LanguageDetectionEngine) => void
    onBlur?: () => void
}

function LanguageDetectionEngineSelector({ value, onChange, onBlur }: ILanguageDetectionEngineSelectorProps) {
    const { t } = useTranslation()

    return (
        <SegmentedControl<LanguageDetectionEngine>
            aria-label={t('Language detection engine')}
            value={value}
            onChange={onChange}
            onBlur={onBlur}
            options={[
                { label: t('Baidu'), id: 'baidu' },
                { label: t('Google'), id: 'google' },
                { label: t('Bing'), id: 'bing' },
                { label: t('Local'), id: 'local' },
            ]}
        />
    )
}

interface IMiniMaxAPIURLSelectorProps {
    value?: string
    onChange?: (value: string) => void
    onBlur?: () => void
}

function MiniMaxAPIURLSelector({ value, onChange, onBlur }: IMiniMaxAPIURLSelectorProps) {
    const { t } = useTranslation()

    return (
        <SegmentedControl<string>
            aria-label={t('API URL')}
            value={value || utils.miniMaxGlobalAPIURL}
            onChange={onChange}
            onBlur={onBlur}
            options={[
                { label: t('Global'), title: 'api.minimax.io', id: utils.miniMaxGlobalAPIURL },
                { label: t('Mainland China'), title: 'api.minimaxi.com', id: utils.miniMaxChinaAPIURL },
            ]}
        />
    )
}

interface IThinkingLevelSelectorProps {
    miniMaxM4?: boolean
    value?: string
    onChange?: (value: string) => void
    onBlur?: () => void
}

function ThinkingLevelSelector({ value, onChange, onBlur, miniMaxM4 = false }: IThinkingLevelSelectorProps) {
    const { t } = useTranslation()

    return (
        <SegmentedControl<string>
            aria-label={t('Thinking Level')}
            value={value || (miniMaxM4 ? 'auto' : 'medium')}
            onChange={(level) => {
                onChange?.(level)
                onBlur?.()
            }}
            onBlur={onBlur}
            options={[
                ...(miniMaxM4 ? [{ id: 'auto', label: t('Provider default') }] : []),
                { id: 'low', label: t('Low') },
                { id: 'medium', label: t('Medium') },
                { id: 'high', label: t('High') },
                ...(miniMaxM4
                    ? [
                          { id: 'xhigh', label: t('Extra high') },
                          { id: 'max', label: t('Maximum') },
                      ]
                    : []),
            ]}
        />
    )
}

const useTTSSettingsStyles = createUseStyles({
    voiceSelector: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '6px',
        width: '100%',
    },
    tickBar: (props: IThemedStyleProps) => ({
        color: props.theme.colors.contentPrimary,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingRight: '16px',
        paddingLeft: '16px',
    }),
})

interface ISpeakerButtonProps extends ButtonProps {
    iconSize?: number
    provider?: TTSProvider
    lang: LangCode
    voice: string
    rate?: number
    volume?: number
    text?: string
}

function SpeakerButton({
    iconSize = 13,
    provider,
    text: text_,
    lang,
    voice,
    rate,
    volume,
    ...buttonProps
}: ISpeakerButtonProps) {
    const text = text_ ?? ttsLangTestTextMap[lang]

    return (
        <Button
            shape='circle'
            size='mini'
            {...buttonProps}
            onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                const target = e.target as HTMLButtonElement
                target.querySelector('div')?.click()
            }}
        >
            <SpeakerIcon
                size={iconSize}
                provider={provider}
                text={text}
                lang={lang}
                voice={voice}
                rate={rate}
                volume={volume}
            />
        </Button>
    )
}

interface ITTSVoicesSettingsProps {
    value?: ISettings['tts']
    onChange?: (value: ISettings['tts']) => void
    onBlur?: () => void
}

const ttsProviderOptions: {
    label: string
    id: TTSProvider
    title?: string
}[] = [{ label: 'System Default', id: 'WebSpeech' }]

function TTSVoicesSettings({ value, onChange, onBlur }: ITTSVoicesSettingsProps) {
    console.debug('render tts voices settings')

    const { t } = useTranslation()
    const { theme, themeType } = useTheme()

    const styles = useTTSSettingsStyles({ theme, themeType })

    const [showLangSelector, setShowLangSelector] = useState(false)

    const [supportedVoices, setSupportedVoices] = useState<SpeechSynthesisVoice[]>([])

    const { data: webSpeechVoices, isLoading: isVoicesLoading } = useSWR('webSpeechVoices', async () => {
        return speechSynthesis.getVoices()
    })

    useEffect(() => {
        setSupportedVoices(webSpeechVoices ?? [])
    }, [webSpeechVoices])

    const getLangOptions = useCallback(
        (lang: string) => {
            return supportedLanguages.reduce((acc, [langCode, label]) => {
                const ttsLang = langCode2TTSLang[langCode]
                if (ttsLang && supportedVoices.find((v) => v.lang === ttsLang)) {
                    if (value?.voices?.find((item) => item.lang === langCode) && langCode !== lang) {
                        return acc
                    }
                    return [
                        ...acc,
                        {
                            id: langCode,
                            label,
                        } as Option,
                    ]
                }
                return acc
            }, [] as Value)
        },
        [value?.voices, supportedVoices]
    )

    const getVoiceOptions = useCallback(
        (lang: LangCode) => {
            const ttsLang = langCode2TTSLang[lang]
            return supportedVoices
                .filter((v) => v.lang.split('-')[0] === lang || v.lang === ttsLang)
                .filter((v, idx, items) => items.findIndex((item) => item.name === v.name) === idx)
                .map((sv) => ({
                    id: sv.voiceURI,
                    label: (
                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 8,
                            }}
                            key={sv.voiceURI}
                        >
                            <SpeakerButton
                                shape='round'
                                kind='secondary'
                                iconSize={12}
                                overrides={{
                                    Root: {
                                        style: {
                                            padding: '4px',
                                        },
                                    },
                                }}
                                provider={value?.provider}
                                lang={lang}
                                voice={sv.voiceURI}
                                volume={value?.volume}
                                rate={value?.rate}
                            />
                            {sv.name}
                        </div>
                    ),
                    lang: sv.lang,
                }))
        },
        [supportedVoices, value?.provider, value?.rate, value?.volume]
    )

    const handleDeleteLang = useCallback(
        (lang: string) => {
            const voices = value?.voices ?? []
            const newVoices = voices.filter((item) => {
                return item.lang !== lang
            })
            onChange?.({ ...value, voices: newVoices })
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [value]
    )

    const handleChangeLang = useCallback(
        (prevLang: LangCode, newLang: LangCode) => {
            const voices = value?.voices ?? []
            const newVoices = voices.map((item) => {
                if (item.lang === prevLang) {
                    return {
                        lang: newLang,
                        voice: '',
                    }
                }
                return item
            })
            onChange?.({ ...value, voices: newVoices })
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [value]
    )

    const handleAddLang = useCallback(
        (lang: LangCode) => {
            const voices = value?.voices ?? []
            onChange?.({
                ...value,
                voices: [
                    ...voices,
                    {
                        lang,
                        voice: '',
                    },
                ],
            })
            setShowLangSelector(false)
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [value]
    )

    const handleChangeVoice = useCallback(
        (lang: string, voice: string) => {
            const voices = value?.voices ?? []
            const newVoices = voices.map((item) => {
                if (item.lang === lang) {
                    return {
                        ...item,
                        voice,
                    }
                }
                return item
            })
            onChange?.({ ...value, voices: newVoices })
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [value]
    )

    const handleChangeProvider = useCallback(
        (provider: TTSProvider) => {
            onChange?.({ ...value, provider })
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [value]
    )

    return (
        <>
            <SettingsRow label={t('Provider')}>
                <SegmentedControl
                    aria-label={t('Provider')}
                    options={ttsProviderOptions.map((option) => ({ ...option, label: t(option.label) }))}
                    value={value?.provider ?? defaultTTSProvider}
                    onChange={handleChangeProvider}
                    onBlur={onBlur}
                />
            </SettingsRow>
            <SettingsRow label={t('Rate')}>
                <Slider
                    min={1}
                    max={20}
                    step={1}
                    value={[value?.rate ?? 10]}
                    onChange={(params) => onChange?.({ ...value, rate: params.value[0] })}
                    overrides={{
                        ThumbValue: () => null,
                        InnerThumb: () => null,
                        TickBar: () => (
                            <div className={styles.tickBar}>
                                <div>{t('Slow')}</div>
                                <div>{t('Fast')}</div>
                            </div>
                        ),
                    }}
                />
            </SettingsRow>
            <SettingsRow label={t('Volume')}>
                <Slider
                    min={0}
                    max={100}
                    step={1}
                    value={[value?.volume ?? 100]}
                    onChange={(params) => onChange?.({ ...value, volume: params.value[0] })}
                    overrides={{
                        ThumbValue: () => null,
                        InnerThumb: () => null,
                        TickBar: () => (
                            <div className={styles.tickBar}>
                                <div>{t('Quiet')}</div>
                                <div>{t('Loud')}</div>
                            </div>
                        ),
                    }}
                />
            </SettingsRow>
            <SettingsRow label={t('Voice')} wide>
                <div>
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 10,
                        }}
                    >
                        {isVoicesLoading && <Skeleton rows={6} height='300px' width='100%' animation />}
                        {!isVoicesLoading &&
                            (value?.voices ?? []).map(({ lang, voice }) => {
                                const langOptions = getLangOptions(lang)
                                const selectedLang = langOptions.find((opt) => opt.id === lang)
                                const voiceOptions = getVoiceOptions(lang)
                                const selectedVoice = voiceOptions.find((opt) => opt.id === voice)
                                return (
                                    <div className={styles.voiceSelector} key={lang}>
                                        <Select
                                            key={`lang-${lang}`}
                                            size='mini'
                                            clearable={false}
                                            options={langOptions}
                                            placeholder={t('Please select a language')}
                                            overrides={{
                                                Root: {
                                                    style: {
                                                        flex: '1 1 128px',
                                                        minWidth: 0,
                                                    },
                                                },
                                            }}
                                            onChange={({ option }) => handleChangeLang(lang, option?.id as LangCode)}
                                            value={selectedLang ? [{ id: selectedLang.id }] : undefined}
                                        />
                                        <Select
                                            size='mini'
                                            options={voiceOptions}
                                            placeholder={t('Please select a voice')}
                                            overrides={{
                                                Root: {
                                                    style: {
                                                        flex: '2 1 180px',
                                                        minWidth: 0,
                                                    },
                                                },
                                            }}
                                            value={selectedVoice ? [{ id: selectedVoice.id }] : undefined}
                                            onChange={({ option }) => handleChangeVoice(lang, option?.id as string)}
                                            clearable={false}
                                            onBlur={onBlur}
                                            autoFocus={!selectedVoice}
                                        />
                                        <Button
                                            shape='circle'
                                            size='mini'
                                            overrides={{
                                                Root: {
                                                    style: {
                                                        flexShrink: 0,
                                                    },
                                                },
                                            }}
                                            onClick={(e) => {
                                                e.preventDefault()
                                                e.stopPropagation()
                                                handleDeleteLang(lang)
                                            }}
                                        >
                                            <RiDeleteBin5Line size={12} />
                                        </Button>
                                    </div>
                                )
                            })}
                    </div>
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            marginTop: 10,
                        }}
                    >
                        {showLangSelector && (
                            <Select
                                size='mini'
                                placeholder={t('Please select a language')}
                                clearable={false}
                                options={getLangOptions('')}
                                onChange={({ option }) => handleAddLang(option?.id as LangCode)}
                                autoFocus
                            />
                        )}
                        <Button
                            size='mini'
                            overrides={{
                                Root: {
                                    style: {
                                        flexShrink: 0,
                                    },
                                },
                            }}
                            startEnhancer={() => <IoMdAdd size={12} />}
                            onClick={(e) => {
                                e.preventDefault()
                                e.stopPropagation()
                                setShowLangSelector(true)
                            }}
                        >
                            {t('Add')}
                        </Button>
                    </div>
                </div>
            </SettingsRow>
        </>
    )
}

interface Ii18nSelectorProps {
    value?: string
    onChange?: (value: string) => void
    onBlur?: () => void
}

function Ii18nSelector({ value, onChange, onBlur }: Ii18nSelectorProps) {
    const { i18n } = useTranslation()

    const options = [
        { label: 'English', id: 'en' },
        { label: '简体中文', id: 'zh-Hans' },
        { label: '繁體中文', id: 'zh-Hant' },
        { label: '日本語', id: 'ja' },
        { label: '한국어', id: 'ko' },
        { label: 'ไทย', id: 'th' },
        { label: 'Türkçe', id: 'tr' },
        { label: 'Português (Brasil)', id: 'pt-BR' },
        { label: 'العربية', id: 'ar' },
    ]

    return (
        <Select
            size='compact'
            onBlur={onBlur}
            searchable={false}
            clearable={false}
            value={
                value
                    ? [
                          {
                              id: value,
                              label: options.find((option) => option.id === value)?.label || 'en',
                          },
                      ]
                    : undefined
            }
            onChange={(params) => {
                onChange?.(params.value[0].id as string)
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                ;(i18n as any).changeLanguage(params.value[0].id as string)
            }}
            options={options}
        />
    )
}

interface APIModelSelectorProps {
    'currentProvider': Provider
    'provider': Provider
    'apiKey'?: string
    'value'?: string
    'onChange'?: (value: string) => void
    'onBlur'?: () => void
    'rowLabel'?: React.ReactNode
    'rowCaption'?: React.ReactNode
    'aria-labelledby'?: string
}

interface APIModelOption {
    id: string
    name: string
    description?: string
}

export function APIModelSelector({
    currentProvider,
    provider,
    apiKey,
    value,
    onChange,
    onBlur,
    rowLabel,
    rowCaption,
    'aria-labelledby': labelledBy,
}: APIModelSelectorProps) {
    const { t } = useTranslation()
    const [isLoading, setIsLoading] = useState(false)
    const [options, setOptions] = useState<APIModelOption[]>([])
    const [errMsg, setErrMsg] = useState<string>()
    const [isChatGPTNotLogin, setIsChatGPTNotLogin] = useState(false)
    const [refreshFlag, refresh] = useReducer((x: number) => x + 1, 0)
    const [modelList, setModelList] = useState<'basic' | 'advanced'>('basic')
    const groupName = useId()
    const searchInput = useRef<HTMLInputElement>(null)

    useEffect(() => {
        let current = true
        setIsChatGPTNotLogin(false)
        setErrMsg('')
        setOptions([])
        setIsLoading(false)
        if (provider !== currentProvider) {
            return
        }
        const engine = getEngine(provider)
        setIsLoading(true)
        ;(async () => {
            try {
                const models = await engine.listModels(apiKey)
                if (!current) return
                setOptions(
                    models.map((model: IModel) => ({
                        id: model.id,
                        name: model.name,
                        description: model.description,
                    }))
                )
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
            } catch (e: any) {
                if (!current) return
                if (
                    provider === 'ChatGPT' &&
                    e.message &&
                    (e.message.includes('not login') || e.message.includes('Forbidden'))
                ) {
                    setIsChatGPTNotLogin(true)
                }
                setErrMsg(e.message)
            } finally {
                if (current) setIsLoading(false)
            }
        })()
        return () => {
            current = false
        }
    }, [apiKey, currentProvider, provider, refreshFlag])

    const [query, setQuery] = useState('')
    useEffect(() => {
        setQuery('')
    }, [currentProvider, provider])

    useEffect(() => {
        if (provider !== currentProvider || options.length === 0 || value) {
            return
        }
        const optionIDs = options.map((option) => option.id)
        const fallback =
            provider === 'OpenAI' && optionIDs.includes(OPENAI_PREFERRED_DEFAULT_MODEL)
                ? OPENAI_PREFERRED_DEFAULT_MODEL
                : optionIDs.find((id) => id !== CUSTOM_MODEL_ID) ?? optionIDs[0]
        if (fallback) {
            onChange?.(fallback)
        }
    }, [currentProvider, onChange, options, provider, value])

    const ordered = useMemo(() => sortModelOptions(options), [options])
    const selected = ordered.find((option) => option.id === value)
    const currentOption: APIModelOption | undefined =
        value && !selected ? { id: value, name: value === CUSTOM_MODEL_ID ? t('Custom Model Name') : value } : undefined
    const selectedName = (selected ?? currentOption)?.name
    const available = currentOption ? sortModelOptions([...ordered, currentOption]) : ordered
    const visible = filterModelOptions(
        modelList === 'basic' ? available.filter((option) => !isDatedModel(option)) : available,
        query
    )
    const custom = query.trim()
    const canUseCustom = custom.length > 0 && !available.some((option) => option.id === custom)

    function choose(model: string) {
        setQuery('')
        onChange?.(model)
    }

    return (
        <div
            className={modelPickerStyles.picker}
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) onBlur?.()
            }}
        >
            {(rowLabel || selectedName) && (
                <div className={modelPickerStyles.heading}>
                    {rowLabel}
                    {selectedName && (
                        <span className={modelPickerStyles.selectedModel} title={selectedName}>
                            {selectedName}
                        </span>
                    )}
                </div>
            )}
            {rowCaption}
            <div className={modelPickerStyles.searchControls}>
                <SegmentedControl
                    aria-label={t('Model list')}
                    value={modelList}
                    options={[
                        { id: 'basic', label: t('Basic') },
                        { id: 'advanced', label: t('Advanced') },
                    ]}
                    onChange={setModelList}
                />
                <Input
                    size='compact'
                    inputRef={searchInput}
                    aria-label={t('Search or enter a model ID')}
                    placeholder={t('Search or enter a model ID')}
                    value={query}
                    onChange={(event) => setQuery(event.currentTarget.value)}
                    onKeyDown={(event) => {
                        if (event.key !== 'Enter' || event.nativeEvent.isComposing || !custom) return
                        event.preventDefault()
                        if (visible.some((option) => option.id === custom) || (canUseCustom && visible.length === 0)) {
                            choose(custom)
                        }
                    }}
                />
                <Button
                    type='button'
                    size='compact'
                    kind='secondary'
                    className={settingsRowStyles.modelRefresh}
                    aria-label={t('Refresh models')}
                    title={t('Refresh models')}
                    isLoading={isLoading}
                    onClick={refresh}
                >
                    <IoRefreshSharp size={15} aria-hidden='true' />
                </Button>
            </div>
            {visible.length > 0 && (
                <div
                    className={modelPickerStyles.options}
                    role='radiogroup'
                    aria-labelledby={labelledBy}
                    aria-label={labelledBy ? undefined : t('API Model')}
                >
                    {visible.map((option) => (
                        <label
                            key={option.id}
                            className={modelPickerStyles.option}
                            title={option.description || option.id}
                            onMouseDown={(event) => {
                                // Keep the search field focused until the choice commits on WebKit.
                                if (document.activeElement === searchInput.current) event.preventDefault()
                            }}
                        >
                            <input
                                type='radio'
                                name={groupName}
                                checked={option.id === value}
                                onChange={() => choose(option.id)}
                            />
                            <span className={modelPickerStyles.chip}>{option.name}</span>
                        </label>
                    ))}
                </div>
            )}
            {canUseCustom && (
                <div className={modelPickerStyles.custom}>
                    <button
                        type='button'
                        className={modelPickerStyles.chip}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                            searchInput.current?.focus()
                            choose(custom)
                        }}
                    >
                        {t('Use {{model}}', { model: custom })}
                    </button>
                </div>
            )}
            {selected?.description && <p className={modelPickerStyles.description}>{selected.description}</p>}
            {errMsg && <div role='alert'>{errMsg}</div>}
            {isChatGPTNotLogin && (
                <div>
                    {t('Please login to ChatGPT Web')}{' '}
                    <a href='https://chat.openai.com' target='_blank' rel='noreferrer' style={linkStyle}>
                        Login
                    </a>
                </div>
            )}
        </div>
    )
}

interface AutoTranslateCheckboxProps {
    value?: boolean
    onChange?: (value: boolean) => void
    onBlur?: () => void
}

function AutoTranslateCheckbox({ value, onChange, onBlur }: AutoTranslateCheckboxProps) {
    return (
        <Checkbox
            checkmarkType='toggle_round'
            checked={value}
            onChange={(e) => {
                onChange?.(e.target.checked)
                onBlur?.()
            }}
        />
    )
}

interface MyCheckboxProps {
    value?: boolean
    onChange?: (value: boolean) => void
    onBlur?: () => void
}

function MyCheckbox({ value, onChange, onBlur }: MyCheckboxProps) {
    return (
        <Checkbox
            checkmarkType='toggle_round'
            checked={value}
            onChange={(e) => {
                onChange?.(e.target.checked)
                onBlur?.()
            }}
        />
    )
}

interface SelectInputElementsProps {
    value?: boolean
    onChange?: (value: boolean) => void
    onBlur?: () => void
}

function SelectInputElementsCheckbox({ value, onChange, onBlur }: SelectInputElementsProps) {
    return (
        <Checkbox
            checkmarkType='toggle_round'
            checked={value}
            onChange={(e) => {
                onChange?.(e.target.checked)
                onBlur?.()
            }}
        />
    )
}

interface ReadSelectedWordsFromInputElementsProps {
    value?: boolean
    onChange?: (value: boolean) => void
    onBlur?: () => void
}

function ReadSelectedWordsFromInputElementsCheckbox({
    value,
    onChange,
    onBlur,
}: ReadSelectedWordsFromInputElementsProps) {
    return (
        <Checkbox
            checkmarkType='toggle_round'
            checked={value}
            onChange={(e) => {
                onChange?.(e.target.checked)
                onBlur?.()
            }}
        />
    )
}

interface UseCompactLookupCheckboxProps {
    value?: boolean
    onChange?: (value: boolean) => void
    onBlur?: () => void
}

function UseCompactLookupCheckbox({ value, onChange, onBlur }: UseCompactLookupCheckboxProps) {
    return (
        <Checkbox
            checkmarkType='toggle_round'
            checked={value}
            onChange={(e) => {
                onChange?.(e.target.checked)
                onBlur?.()
            }}
        />
    )
}

const useStyles = createUseStyles({
    headerPromotion: (props: IThemedStyleProps) => {
        return {
            '& p': {
                margin: '1px 0',
            },
            '& a': {
                color: props.theme.colors.contentPrimary,
                textDecoration: 'underline',
            },
        }
    },
    promotion: (props: IThemedStyleProps) => {
        return {
            'display': 'flex',
            'flexDirection': 'column',
            'gap': '4px',
            'borderRadius': '12px',
            'padding': '10px 14px',
            'color': props.themeType === 'dark' ? props.theme.colors.black : props.theme.colors.contentPrimary,
            'backgroundColor': props.theme.colors.warning100,
            '& p': {
                margin: '2px 0',
            },
            '& a': {
                color: props.themeType === 'dark' ? props.theme.colors.black : props.theme.colors.contentPrimary,
                textDecoration: 'underline',
            },
        }
    },
    disclaimer: (props: IThemedStyleProps) => {
        return {
            'color': props.theme.colors.contentPrimary,
            'lineHeight': 1.8,
            '& a': {
                color: props.theme.colors.contentPrimary,
                textDecoration: 'underline',
            },
        }
    },
    footer: (props: IThemedStyleProps) => ({
        color: props.theme.colors.contentSecondary,
        position: 'absolute',
        cursor: 'pointer',
        bottom: '16px',
        insetInlineStart: '6px',
        lineHeight: '1',
    }),
})

const useHotkeyRecorderStyles = createUseStyles({
    'hotkeyRecorder': (props: IThemedStyleProps) => ({
        position: 'relative',
        boxSizing: 'border-box',
        width: '100%',
        minHeight: 'var(--settings-control-size)',
        display: 'flex',
        alignItems: 'center',
        padding: '6px 28px 6px 10px',
        fontSize: 'var(--settings-control-font-size)',
        lineHeight: 'var(--settings-control-line-height)',
        borderRadius: '8px',
        cursor: 'pointer',
        border: '1px dashed transparent',
        backgroundColor: props.themeType === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
        color: props.theme.colors.primary,
        transition: 'all 0.2s ease',
    }),
    'keyText': {
        minWidth: 0,
        overflowWrap: 'anywhere',
    },
    'clearHotkey': {
        position: 'absolute',
        top: '50%',
        transform: 'translateY(-50%)',
        insetInlineEnd: '10px',
    },
    'caption': (props: IThemedStyleProps) => ({
        marginTop: '4px',
        fontSize: '11px',
        color: props.theme.colors.contentTertiary,
    }),
    'recording': {
        animation: '$recording 2s infinite',
    },
    '@keyframes recording': {
        '0%': {
            backgroundColor: 'transparent',
        },
        '50%': {
            backgroundColor: 'rgba(128,128,128,0.12)',
            borderColor: 'rgba(128,128,128,0.4)',
        },
        '100%': {
            backgroundColor: 'transparent',
        },
    },
})

interface IHotkeyRecorderProps {
    value?: string
    onChange?: (value: string) => void
    onBlur?: () => void
    testId?: string
}

function HotkeyRecorder({ value, onChange, onBlur, testId }: IHotkeyRecorderProps) {
    const { theme, themeType } = useTheme()

    const { t } = useTranslation()

    const styles = useHotkeyRecorderStyles({ themeType, theme })
    const [keys, { start, stop, isRecording }] = useRecordHotkeys()

    const [hotKeys, setHotKeys] = useState<string[]>([])
    useEffect(() => {
        if (value) {
            setHotKeys(
                utils
                    .normalizeHotkey(value)
                    .split('+')
                    .map((k) => k.trim())
                    .filter(Boolean)
            )
        }
    }, [value])

    useEffect(() => {
        let keys_ = Array.from(keys)
        if (keys_ && keys_.length > 0) {
            keys_ = keys_.map((k) => (k.toLowerCase() === 'meta' ? 'CommandOrControl' : k))
            setHotKeys(keys_)
            onChange?.(keys_.join('+'))
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [keys])

    useEffect(() => {
        if (!isRecording) {
            onChange?.(hotKeys.join('+'))
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [hotKeys, isRecording])

    useEffect(() => {
        const stopRecording = () => {
            if (isRecording) {
                stop()
                onBlur?.()
            }
        }
        document.addEventListener('click', stopRecording)
        return () => {
            document.removeEventListener('click', stopRecording)
        }
    }, [isRecording, onBlur, stop])

    function clearHotkey() {
        onChange?.('')
        setHotKeys([])
    }

    return (
        <div>
            <div
                onClick={(e) => {
                    e.stopPropagation()
                    e.currentTarget.focus()
                    if (!isRecording) {
                        start()
                    } else {
                        stop()
                    }
                }}
                data-testid={testId}
                className={clsx(styles.hotkeyRecorder, {
                    [styles.recording]: isRecording,
                })}
            >
                <span className={styles.keyText}>{hotKeys.join(' + ')}</span>
                {!isRecording && hotKeys.length > 0 ? (
                    <IoCloseCircle
                        className={styles.clearHotkey}
                        onClick={(e: React.MouseEvent<SVGElement>) => {
                            e.stopPropagation()
                            clearHotkey()
                        }}
                    />
                ) : null}
            </div>
            <div className={styles.caption}>
                {isRecording ? t('Please press the hotkey you want to set.') : t('Click above to set hotkeys.')}
            </div>
        </div>
    )
}

interface IAddProviderIconsProps {
    options: Options
    currentProvider?: Provider
    hasPromotion?: boolean
    theme: typeof LightTheme
}

const addProviderIcons = ({ options, currentProvider, hasPromotion, theme }: IAddProviderIconsProps) => {
    if (!Array.isArray(options)) {
        return options
    }
    return options.map((item) => {
        if (typeof item.label !== 'string') {
            return item
        }
        const icon = engineIcons[item.id as Provider]
        if (!icon) {
            return item
        }
        let label = (
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                }}
            >
                {React.createElement(icon, { size: 10 }, [])}
                {item.label}
            </div>
        )
        if (item.id === 'OpenAI') {
            label = (
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                    }}
                >
                    {label}
                    {hasPromotion && currentProvider !== 'OpenAI' && (
                        <div
                            style={{
                                width: '0.45rem',
                                height: '0.45rem',
                                borderRadius: '50%',
                                backgroundColor: theme.colors.warning300,
                            }}
                        />
                    )}
                </div>
            )
        }
        return {
            ...item,
            label,
        }
    })
}

interface IProviderSelectorProps {
    value?: Provider
    onChange?: (value: Provider) => void
    hasPromotion?: boolean
}

export function ProviderSelector({ value, onChange, hasPromotion }: IProviderSelectorProps) {
    const { theme } = useTheme()
    const { t } = useTranslation()

    let overrides: SelectProps['overrides'] = undefined
    if (hasPromotion && value !== 'OpenAI') {
        overrides = {
            ControlContainer: {
                style: {
                    borderColor: theme.colors.warning300,
                },
            },
        }
    }

    const options = [
        { label: 'OpenAI', id: 'OpenAI' },
        { label: 'TeamoRouter', id: 'TeamoRouter' },
        { label: 'OpenRouter', id: 'OpenRouter' },
        { label: 'LiteLLM', id: 'LiteLLM' },
        { label: 'Claude', id: 'Claude' },
        { label: `Kimi (${t('Free')})`, id: 'Kimi' },
        { label: `${t('ChatGLM')} (${t('Free')})`, id: 'ChatGLM' },
        { label: 'ChatGPT (Web)', id: 'ChatGPT' },
        { label: 'Cohere', id: 'Cohere' },
        { label: `Ollama (${t('Local Model')})`, id: 'Ollama' },
        { label: 'Gemini', id: 'Gemini' },
        { label: 'Azure', id: 'Azure' },
        { label: 'MiniMax', id: 'MiniMax' },
        { label: 'Moonshot', id: 'Moonshot' },
        { label: 'Groq', id: 'Groq' },
        { label: 'DeepSeek', id: 'DeepSeek' },
        { label: 'Cerebras', id: 'Cerebras' },
    ] as {
        label: string
        id: Provider
    }[]

    return (
        <Select
            overrides={overrides}
            size='compact'
            searchable={false}
            clearable={false}
            value={
                value && [
                    {
                        id: value,
                    },
                ]
            }
            onChange={(params) => {
                onChange?.(params.value[0].id as Provider | 'OpenAI')
            }}
            options={addProviderIcons({
                options,
                currentProvider: value,
                hasPromotion,
                theme,
            })}
        />
    )
}

const { Form, FormItem, useForm } = createForm<ISettings>({ layout: 'settings' })

interface IInnerSettingsProps {
    showFooter?: boolean
    showSync?: boolean
    onSave?: (oldSettings: ISettings) => void
    headerPromotionID?: string
    openaiAPIKeyPromotionID?: string
}

interface ISettingsProps extends IInnerSettingsProps {
    engine: Styletron
}

export function Settings({ engine, ...props }: ISettingsProps) {
    const { theme } = useTheme()
    return (
        <StyletronProvider value={engine}>
            <BaseProvider theme={theme}>
                <GlobalSuspense>
                    <InnerSettings {...props} />
                </GlobalSuspense>
            </BaseProvider>
        </StyletronProvider>
    )
}

interface IPerActionModelConfigProps {
    settings: ISettings
    hidden?: boolean
}

// Persist selected action across Settings open/close cycles
let lastSelectedActionId: number | undefined

function PerActionModelConfig({ settings, hidden }: IPerActionModelConfigProps) {
    const { t } = useTranslation()
    const actions = useLiveQuery(() => actionService.list(), [])
    const [selectedActionId, setSelectedActionId] = useState<number | undefined>(lastSelectedActionId)
    const [selectedAction, setSelectedAction] = useState<Action | undefined>(undefined)
    const [useCustomModel, setUseCustomModel] = useState(false)
    const [actionProvider, setActionProvider] = useState<Provider | undefined>(undefined)
    const [actionModel, setActionModel] = useState<string | undefined>(undefined)
    const [isCustomModelName, setIsCustomModelName] = useState(false)
    const [actionThinking, setActionThinking] = useState(false)
    const [actionThinkingLevel, setActionThinkingLevel] = useState<string>('medium')

    // When actions load, default to first action (or restore last selection)
    useEffect(() => {
        if (actions && actions.length > 0 && selectedActionId === undefined) {
            setSelectedActionId(actions[0].id)
        }
    }, [actions, selectedActionId])

    // Persist selected action for next Settings open
    useEffect(() => {
        lastSelectedActionId = selectedActionId
    }, [selectedActionId])

    // When selected action changes, load its settings
    useEffect(() => {
        if (!actions || selectedActionId === undefined) return
        const action = actions.find((a) => a.id === selectedActionId)
        setSelectedAction(action)
        if (action) {
            const hasCustom = !!(action.provider || action.apiModel)
            setUseCustomModel(hasCustom)
            setActionProvider(action.provider || settings.provider)
            setActionModel(action.apiModel || '')
            setIsCustomModelName(false)
            setActionThinking(action.thinking ?? false)
            setActionThinkingLevel(action.thinkingLevel ?? 'medium')
        }
    }, [actions, selectedActionId, settings.provider])

    const handleSave = useCallback(
        async (provider?: Provider, model?: string, enabled?: boolean, thinking?: boolean, thinkingLevel?: string) => {
            if (!selectedAction) return
            const shouldEnable = enabled !== undefined ? enabled : useCustomModel
            if (shouldEnable) {
                await actionService.update(selectedAction, {
                    provider: provider ?? actionProvider,
                    apiModel: model ?? actionModel,
                    thinking: thinking ?? actionThinking,
                    thinkingLevel: (thinkingLevel ?? actionThinkingLevel) as 'low' | 'medium' | 'high',
                })
            } else {
                // Explicitly clear per-action overrides
                await actionService.update(selectedAction, {
                    provider: undefined,
                    apiModel: undefined,
                    thinking: undefined,
                    thinkingLevel: undefined,
                })
            }
        },
        [selectedAction, useCustomModel, actionProvider, actionModel, actionThinking, actionThinkingLevel]
    )

    const actionOptions = useMemo(() => {
        if (!actions) return []
        return actions.map((action) => ({
            id: action.id,
            label: action.mode ? t(action.name) : action.name,
        }))
    }, [actions, t])

    const apiKey = actionProvider ? utils.getAPIKeyForProvider(actionProvider, settings) : undefined

    return (
        <SettingsGroup title={t('Per-Action Model')} hidden={hidden}>
            <SettingsRow label={t('Select an action to configure its model')}>
                <Select
                    size='compact'
                    searchable={false}
                    clearable={false}
                    value={selectedActionId !== undefined ? [{ id: selectedActionId }] : []}
                    onChange={(params) => {
                        const id = params.value[0]?.id as number
                        setSelectedActionId(id)
                    }}
                    options={actionOptions}
                />
            </SettingsRow>
            {selectedAction && (
                <>
                    <SettingsRow
                        label={t('Use custom model for this action')}
                        compact
                        caption={!useCustomModel ? t('Using global settings') : undefined}
                    >
                        <Checkbox
                            checked={useCustomModel}
                            onChange={(e) => {
                                const checked = (e.target as HTMLInputElement).checked
                                setUseCustomModel(checked)
                                handleSave(actionProvider, actionModel, checked)
                            }}
                        />
                    </SettingsRow>
                    {useCustomModel && (
                        <>
                            <SettingsRow label={t('Action Provider')}>
                                <ProviderSelector
                                    value={actionProvider}
                                    onChange={(provider) => {
                                        setActionProvider(provider)
                                        setActionModel('')
                                        handleSave(provider, '', true)
                                    }}
                                />
                            </SettingsRow>
                            <SettingsRow label={t('Action Model')} inlineLabel>
                                <APIModelSelector
                                    currentProvider={actionProvider || settings.provider}
                                    provider={actionProvider || settings.provider}
                                    apiKey={apiKey}
                                    value={isCustomModelName ? CUSTOM_MODEL_ID : actionModel}
                                    onChange={(model) => {
                                        if (model === CUSTOM_MODEL_ID) {
                                            setIsCustomModelName(true)
                                            setActionModel('')
                                        } else {
                                            setIsCustomModelName(false)
                                            setActionModel(model)
                                            handleSave(actionProvider, model, true)
                                        }
                                    }}
                                />
                            </SettingsRow>
                            {isCustomModelName && (
                                <SettingsRow label={t('Custom Model Name')}>
                                    <Input
                                        size='compact'
                                        placeholder='e.g. claude-sonnet-4-20250514'
                                        value={actionModel || ''}
                                        onChange={(e) => {
                                            const val = (e.target as HTMLInputElement).value
                                            setActionModel(val)
                                        }}
                                        onBlur={() => {
                                            handleSave(actionProvider, actionModel, true)
                                        }}
                                    />
                                </SettingsRow>
                            )}
                            {actionProvider === 'Claude' && (
                                <>
                                    <SettingsRow label={t('Enable Extended Thinking')} compact>
                                        <Checkbox
                                            checked={actionThinking}
                                            onChange={(e) => {
                                                const checked = (e.target as HTMLInputElement).checked
                                                setActionThinking(checked)
                                                handleSave(
                                                    actionProvider,
                                                    actionModel,
                                                    true,
                                                    checked,
                                                    actionThinkingLevel
                                                )
                                            }}
                                        />
                                    </SettingsRow>
                                    {actionThinking && (
                                        <SettingsRow label={t('Thinking Level')}>
                                            <ThinkingLevelSelector
                                                value={actionThinkingLevel}
                                                onChange={(level) => {
                                                    setActionThinkingLevel(level)
                                                    handleSave(actionProvider, actionModel, true, actionThinking, level)
                                                }}
                                            />
                                        </SettingsRow>
                                    )}
                                </>
                            )}
                        </>
                    )}
                </>
            )}
        </SettingsGroup>
    )
}

// Defined once, outside any render: a component created inside a render is a new type every time,
// so React would remount the whole tab bar and every panel on each re-render, e.g. while resizing.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function SettingsTabList(props: any) {
    return (
        <Grid behavior='fluid'>
            <Cell span={12}>
                <StyledTabList {...props} />
            </Cell>
        </Grid>
    )
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function SettingsTabPanel(props: any) {
    return (
        <Grid>
            <Cell span={[1, 2, 3]}>
                <StyledTabPanel {...props} />
            </Cell>
        </Grid>
    )
}

export function InnerSettings({
    onSave,
    showFooter = false,
    showSync = false,
    openaiAPIKeyPromotionID,
    headerPromotionID,
}: IInnerSettingsProps) {
    const { data: promotions, mutate: refetchPromotions } = useSWR<IPromotionResponse>('promotions', fetchPromotions)

    useEffect(() => {
        const timer = setInterval(
            () => {
                refetchPromotions()
            },
            1000 * 60 * 10
        )
        return () => {
            clearInterval(timer)
        }
    }, [refetchPromotions])

    const showWebDAV = utils.isBrowserExtensionOptions() || showSync

    const { theme, themeType } = useTheme()
    const isDarkTheme = themeType === 'dark'
    const beamsBackground = `url(${utils.getAssetUrl(beams)}) no-repeat center center`
    // The beams artwork is light; dim it in dark mode so the header matches the page.
    const headerBackground = isDarkTheme
        ? `linear-gradient(rgba(24, 24, 24, 0.88), rgba(24, 24, 24, 0.88)), ${beamsBackground}`
        : beamsBackground

    const { refreshThemeType } = useThemeType()

    const { t, i18n } = useTranslation()

    const [loading, setLoading] = useState(false)
    const { settings, setSettings } = useSettings()
    const [values, setValues] = useState<ISettings>(settings)
    const isMiniMaxM4 = values.provider === 'MiniMax' && values.miniMaxAPIModel === 'MiniMax-M4'
    const [prevValues, setPrevValues] = useState<ISettings>(values)

    const valuesRef = useRef(values)
    useEffect(() => {
        valuesRef.current = values
    }, [values])
    const prevValuesRef = useRef(prevValues)
    useEffect(() => {
        prevValuesRef.current = prevValues
    }, [prevValues])

    const [form] = useForm()
    const lastWebDAVSync = useLiveQuery(
        async () => (showWebDAV ? (await getWebDAVState())?.lastSuccess : undefined),
        [showWebDAV]
    )

    useEffect(() => {
        if (!lastWebDAVSync) return
        void (async () => {
            const synced = await utils.getSettings()
            setSettings(synced)
            refreshThemeType()
            if (synced.i18n && _.isEqual(valuesRef.current, prevValuesRef.current)) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                await (i18n as any).changeLanguage(synced.i18n)
            }
        })().catch(() => console.warn('Could not refresh synced settings.'))
    }, [i18n, lastWebDAVSync, refreshThemeType, setSettings])

    useEffect(() => {
        form.setFieldsValue(values)
    }, [form, values])

    useEffect(() => {
        if (settings) {
            // A settings refresh (SWR revalidates at arbitrary moments)
            // must never clobber unsaved in-progress edits: overwriting
            // `values` here resets the whole form, which reverted a model
            // picked in the combobox back to its stored value.
            if (!_.isEqual(valuesRef.current, prevValuesRef.current)) {
                return
            }
            setValues(settings)
            setPrevValues(settings)
        }
    }, [settings])

    const onChange = useCallback(
        (changes: Partial<ISettings>, values_: ISettings) => {
            let nextValues = values_
            const shouldRecomputeOpenAIPath =
                values_.provider === 'OpenAI' &&
                (changes.provider !== undefined ||
                    changes.apiModel !== undefined ||
                    (values_.apiModel === CUSTOM_MODEL_ID && changes.customModelName !== undefined))

            if (shouldRecomputeOpenAIPath) {
                const selectedModel =
                    values_.apiModel === CUSTOM_MODEL_ID ? values_.customModelName ?? '' : values_.apiModel
                const recommendedPath = getRecommendedOpenAIAPIPath(selectedModel)
                const normalizedPath =
                    recommendedPath === OPENAI_RESPONSES_API_PATH
                        ? OPENAI_RESPONSES_API_PATH
                        : OPENAI_CHAT_COMPLETIONS_API_PATH
                if (nextValues.apiURLPath !== normalizedPath) {
                    nextValues = {
                        ...nextValues,
                        apiURLPath: normalizedPath,
                    }
                    form.setFieldsValue({
                        apiURLPath: normalizedPath,
                    })
                }
            }

            setValues(nextValues)
        },
        [form]
    )

    const updateSavedForm = useCallback(
        (saved: ISettings, submitted: ISettings) => {
            const edits = Object.fromEntries(
                Object.entries(valuesRef.current).filter(
                    ([key, value]) => !_.isEqual(value, submitted[key as keyof ISettings])
                )
            )
            const next = { ...saved, ...edits }
            form.setFields(settingKeys.map((name) => ({ name, value: next[name] })))
            valuesRef.current = next
            prevValuesRef.current = saved
            setValues(next)
            setPrevValues(saved)
        },
        [form]
    )

    const saveFormSettings = useCallback(
        async (data: ISettings, submitted: ISettings) => {
            if (!showWebDAV) {
                await utils.setSettings(data)
                return data
            }
            // A background pull may have updated other fields after this form was opened.
            const changes = Object.fromEntries(
                Object.entries(data).filter(
                    ([key, value]) => !_.isEqual(value, prevValuesRef.current[key as keyof ISettings])
                )
            )
            return withWebDAVLock(async () => {
                if (Object.keys(changes).length) await utils.setSettings(changes)
                const saved = await utils.getSettings()
                updateSavedForm(saved, submitted)
                return saved
            })
        },
        [showWebDAV, updateSavedForm]
    )

    const onSubmit = useCallback(
        async (data: ISettings) => {
            const submitted = valuesRef.current
            setLoading(true)
            const oldSettings = await utils.getSettings()
            const saved = await saveFormSettings(data, submitted)

            if (saved.themeType) {
                refreshThemeType()
            }

            toast(t('Saved'), {
                icon: '👍',
                duration: 3000,
            })
            setLoading(false)
            setSettings(saved)
            onSave?.(oldSettings)
        },
        [onSave, saveFormSettings, setSettings, refreshThemeType, t]
    )

    const applySyncedSettings = useCallback(
        async (changes: SettingsChanges) => {
            if (!_.isEqual(valuesRef.current, prevValuesRef.current)) {
                throw new SyncError('local-changed')
            }
            const oldSettings = await utils.getSettings()
            await applyWebDAVChanges((await utils.getBrowser()).storage.sync, changes)
            const synced = await utils.getSettings()
            // The form's usual merge would retain members deleted from nested settings.
            form.setFields(settingKeys.map((name) => ({ name, value: synced[name] })))
            setValues(synced)
            setPrevValues(synced)
            setSettings(synced)
            refreshThemeType()
            if (synced.i18n !== oldSettings.i18n) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                await (i18n as any).changeLanguage(synced.i18n)
            }
            onSave?.(oldSettings)
        },
        [form, i18n, onSave, refreshThemeType, setSettings]
    )

    const onBlur = useCallback(async () => {
        if (!_.isEqual(values, prevValues)) {
            const saved = await saveFormSettings(values, values)
            if (!showWebDAV) setPrevValues(saved)
        }
    }, [prevValues, saveFormSettings, showWebDAV, values])

    const styles = useStyles({ theme, themeType })

    const scrollerRef = useRef<HTMLDivElement>(null)
    const isExtensionOptions = utils.isBrowserExtensionOptions()
    const hasInnerScroller = isExtensionOptions
    const formId = useId()

    const [isScrolledToBottom, setIsScrolledToBottom] = useState(false)

    useEffect(() => {
        if (!showFooter) {
            return undefined
        }
        const scroller = scrollerRef.current
        const isOnBottom = () => {
            if (hasInnerScroller && scroller) {
                return scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1
            }

            const scrollTop = document.documentElement.scrollTop

            const windowHeight = window.innerHeight

            const documentHeight = document.documentElement.scrollHeight

            return scrollTop + windowHeight >= documentHeight
        }

        setIsScrolledToBottom(isOnBottom())

        const onScroll = () => {
            setIsScrolledToBottom(isOnBottom())
        }

        const scrollTarget = hasInnerScroller && scroller ? scroller : window
        scrollTarget.addEventListener('scroll', onScroll)
        window.addEventListener('resize', onScroll)
        const observer = new MutationObserver(onScroll)
        observer.observe(document.body, {
            childList: true,
            subtree: true,
        })
        return () => {
            scrollTarget.removeEventListener('scroll', onScroll)
            window.removeEventListener('resize', onScroll)
            observer.disconnect()
        }
    }, [showFooter, hasInnerScroller])

    const [showBuyMeACoffee, setShowBuyMeACoffee] = useState(false)

    const [activeTab, setActiveTab] = useState('general')

    const [isScrolled, setIsScrolled] = useState(window.scrollY > 0)

    // The header is fixed over the page, so the page starts below its real height (#1987).
    const navRef = useRef<HTMLElement>(null)
    const { height: navHeight = 0 } = useResizeObserver<HTMLElement>({ ref: navRef, box: 'border-box' })

    useEffect(() => {
        const scroller = scrollerRef.current
        const scrollTarget = hasInnerScroller && scroller ? scroller : window
        const onScroll = () => {
            setIsScrolled(hasInnerScroller && scroller ? scroller.scrollTop > 0 : window.scrollY > 0)
        }
        scrollTarget.addEventListener('scroll', onScroll)
        return () => {
            scrollTarget.removeEventListener('scroll', onScroll)
        }
    }, [hasInnerScroller])

    const tabsOverrides = {
        // The stock highlight eases in and out over 400ms, so it sets off slowly and trails the
        // click; follow it at once instead (#1997).
        TabHighlight: {
            style: ({ $animate }: { $animate?: boolean }) =>
                $animate
                    ? {
                          'transitionProperty': 'transform, width',
                          'transitionDuration': '200ms',
                          'transitionTimingFunction': 'cubic-bezier(.23, 1, .32, 1)',
                          '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0ms' },
                      }
                    : {},
        },
        Root: {
            style: {
                '& button:hover': {
                    background: 'transparent !important',
                },
            },
        },
        TabList: {
            style: { overflowX: 'auto' },
            component: SettingsTabList,
        },
    }

    const tabOverrides = {
        TabPanel: {
            style: {
                padding: '0px',
            },
            component: SettingsTabPanel,
        },
        ArtworkContainer: {
            style: { flexShrink: 0 },
        },
        Tab: {
            style: {
                'color': isDarkTheme ? theme.colors.contentPrimary : theme.colors.black,
                'background': 'transparent',
                'flexGrow': 1,
                'flexShrink': 0,
                'flexBasis': 'auto',
                'whiteSpace': 'nowrap',
                ':hover': {
                    background: `${isDarkTheme ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.35)'} !important`,
                },
                ':active': {
                    background: `${isDarkTheme ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.45)'} !important`,
                },
            },
        },
    }

    const getI18nPromotionContent = (contentItem: II18nPromotionContentItem) => {
        let c =
            contentItem.content[
                (values.i18n as keyof II18nPromotionContent | undefined) ?? contentItem.fallback_language
            ]
        if (!c) {
            c = contentItem.content[contentItem.fallback_language]
        }
        return c
    }

    const renderI18nPromotionContent = (contentItem: II18nPromotionContentItem) => {
        if (contentItem.format === 'text') {
            return <span>{getI18nPromotionContent(contentItem)}</span>
        }

        if (contentItem.format === 'html') {
            return (
                <div
                    dangerouslySetInnerHTML={{
                        __html: getI18nPromotionContent(contentItem) ?? '',
                    }}
                />
            )
        }

        if (contentItem.format === 'markdown') {
            return <Markdown linkTarget='_blank'>{getI18nPromotionContent(contentItem) ?? ''}</Markdown>
        }

        return <div />
    }

    const [disclaimerAgreeLink, setDisclaimerAgreeLink] = useState<string>()
    const [disclaimerPromotion, setDisclaimerPromotion] = useState<IPromotionItem>()

    const [openaiAPIKeyPromotion, setOpenaiAPIKeyPromotion] = useState<IPromotionItem>()

    useEffect(() => {
        let disposed = false
        if (openaiAPIKeyPromotionID) {
            setOpenaiAPIKeyPromotion(promotions?.openai_api_key?.find((item) => item.id === openaiAPIKeyPromotionID))
        } else {
            choicePromotionItem(promotions?.openai_api_key).then((item) => {
                if (!disposed) {
                    setOpenaiAPIKeyPromotion(item)
                }
            })
        }
        return () => {
            disposed = true
        }
    }, [openaiAPIKeyPromotionID, promotions?.openai_api_key])

    const [headerPromotion, setHeaderPromotion] = useState<IPromotionItem>()

    useEffect(() => {
        let disposed = false
        if (headerPromotionID) {
            setHeaderPromotion(promotions?.settings_header?.find((item) => item.id === headerPromotionID))
        } else {
            choicePromotionItem(promotions?.settings_header).then((item) => {
                if (!disposed) {
                    setHeaderPromotion(item)
                }
            })
        }
        return () => {
            disposed = true
        }
    }, [headerPromotionID, promotions?.settings_header])

    const { promotionShowed: openaiAPIKeyPromotionShowed, setPromotionShowed: setOpenaiAPIKeyPromotionShowed } =
        usePromotionShowed(openaiAPIKeyPromotion)

    const { setPromotionShowed: setHeaderPromotionShowed } = usePromotionShowed(headerPromotion)

    useEffect(() => {
        setHeaderPromotionShowed(true)
    }, [setHeaderPromotionShowed])

    const {
        promotionNeverDisplay: headerPromotionNeverDisplay,
        setPromotionNeverDisplay: setHeaderPromotionNeverDisplay,
    } = usePromotionNeverDisplay(headerPromotion)

    const isOpenAI = values.provider === 'OpenAI'

    useEffect(() => {
        if (isOpenAI) {
            setOpenaiAPIKeyPromotionShowed(true)
        }
    }, [setOpenaiAPIKeyPromotionShowed, isOpenAI])

    console.debug('render settings')

    const headerOffset = navHeight ? Math.ceil(navHeight) : 127

    // The save button floats at the bottom right. On desktop it sits outside the scrolling part, below.
    const actions = (
        <div
            className={settingsRowStyles.actions}
            style={{
                position: isExtensionOptions ? 'static' : 'fixed',
                flexShrink: 0,
                bottom: '7px',
                insetInlineEnd: '25px',
                paddingTop: isExtensionOptions ? '10px' : undefined,
                paddingBottom: isExtensionOptions ? '10px' : undefined,
                paddingInline: isExtensionOptions ? '25px' : undefined,
                display: 'flex',
                alignItems: 'center',
                flexDirection: 'row',
                zIndex: 1000,
                gap: 10,
            }}
        >
            <div
                style={{
                    marginInlineEnd: 'auto',
                }}
            />
            <Button
                isLoading={loading}
                size='mini'
                startEnhancer={<IoIosSave size={12} />}
                overrides={{
                    BaseButton: {
                        // On desktop the button sits outside the form, so it names the form it saves (#1999).
                        props: { form: formId },
                        // Same quiet fill as the translator's active buttons in the dark theme (#1985, #1992).
                        style:
                            themeType === 'dark'
                                ? {
                                      'backgroundColor': 'rgba(255, 255, 255, 0.2)',
                                      'color': theme.colors.contentPrimary,
                                      ':hover': { backgroundColor: 'rgba(255, 255, 255, 0.26)' },
                                      ':active': { backgroundColor: 'rgba(255, 255, 255, 0.32)' },
                                  }
                                : {},
                    },
                }}
            >
                {t('Save')}
            </Button>
        </div>
    )

    return (
        <div
            style={{
                paddingTop: isExtensionOptions ? undefined : headerOffset + 9,
                paddingBottom: isExtensionOptions ? undefined : '32px',
                background: theme.colors.backgroundPrimary,
                minWidth: 400,
                ...(isExtensionOptions ? { display: 'flex', flexDirection: 'column', height: '100vh' } : {}),
            }}
            data-testid='settings-container'
        >
            <nav
                ref={navRef}
                style={{
                    position: isExtensionOptions ? 'sticky' : 'fixed',
                    left: 0,
                    top: 0,
                    zIndex: 999,
                    width: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    background: headerBackground,
                    boxSizing: 'border-box',
                    boxShadow: isScrolled ? theme.lighting.shadow600 : undefined,
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'row',
                        alignItems: 'center',
                        color: isDarkTheme ? theme.colors.contentPrimary : '#333',
                        gap: 10,
                        padding: '14px 25px 12px 25px',
                    }}
                >
                    <img width='22' src={utils.getAssetUrl(icon)} alt='logo' />
                    <h2
                        style={{
                            margin: 0,
                            display: 'flex',
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                        }}
                    >
                        NextAI Translator
                        {AppConfig?.version ? (
                            <a
                                href='https://github.com/nextai-translator/nextai-translator/releases'
                                target='_blank'
                                rel='noreferrer'
                                style={linkStyle}
                            >
                                {AppConfig.version}
                            </a>
                        ) : null}
                    </h2>
                    <div
                        style={{
                            flexGrow: 1,
                        }}
                    />
                    <div>
                        <Button
                            kind='secondary'
                            size='mini'
                            onClick={(e) => {
                                e.stopPropagation()
                                setShowBuyMeACoffee(true)
                            }}
                        >
                            {'❤️  ' + t('Buy me a coffee')}
                        </Button>
                    </div>
                </div>
                <Tabs
                    overrides={tabsOverrides}
                    activeKey={activeTab}
                    onChange={({ activeKey }) => {
                        setActiveTab(activeKey as string)
                    }}
                    fill='intrinsic'
                    renderAll
                >
                    <Tab
                        title={t('General')}
                        key='general'
                        artwork={() => {
                            return <IoSettingsOutline size={14} />
                        }}
                        overrides={tabOverrides}
                    />
                    <Tab
                        title={t('TTS')}
                        key='tts'
                        artwork={() => {
                            return <RxSpeakerLoud size={14} />
                        }}
                        overrides={tabOverrides}
                    />
                    <Tab
                        title={t('Shortcuts')}
                        key='shortcuts'
                        artwork={() => {
                            return <BsKeyboard size={14} />
                        }}
                        overrides={{
                            ...tabOverrides,
                            Tab: {
                                ...tabOverrides.Tab,
                                props: {
                                    'data-testid': 'shortcuts',
                                },
                            },
                        }}
                    />
                    {showWebDAV && (
                        <Tab
                            title={t('Sync')}
                            key='webdav'
                            artwork={() => <IoSyncOutline size={14} aria-hidden='true' />}
                            overrides={tabOverrides}
                        />
                    )}
                </Tabs>
            </nav>
            <div
                ref={scrollerRef}
                onFocus={
                    isExtensionOptions
                        ? (e) => {
                              // Visually hidden checkboxes have no box of their own, so the browser may not scroll
                              // them into view: bring their row into the box instead.
                              const target = e.target as HTMLElement
                              ;(target.closest('[data-baseweb]') ?? target).scrollIntoView({ block: 'nearest' })
                          }
                        : undefined
                }
                style={
                    isExtensionOptions
                        ? {
                              flex: '1 1 auto',
                              minHeight: 0,
                              overflowY: 'auto',
                              scrollbarGutter: 'stable',
                              paddingBottom: 16,
                          }
                        : undefined
                }
            >
                {headerPromotion && !headerPromotionNeverDisplay && (
                    <div
                        className={styles.headerPromotion}
                        onClick={(e) => {
                            if ((e.target as HTMLElement).tagName === 'A') {
                                const href = (e.target as HTMLAnchorElement).href
                                if (href && href.startsWith('http')) {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    setDisclaimerPromotion(headerPromotion)
                                    setDisclaimerAgreeLink(href)
                                }
                            }
                        }}
                    >
                        <Notification
                            overrides={{
                                Body: {
                                    style: {
                                        width: 'auto',
                                        fontSize: '12px',
                                        lineHeight: '1.6',
                                        marginTop: '10px',
                                        marginBottom: '0px',
                                        paddingInlineStart: '14px',
                                        paddingInlineEnd: '8px',
                                        paddingTop: '6px',
                                        paddingBottom: '6px',
                                        color: theme.colors.contentPrimary,
                                    },
                                },
                            }}
                            closeable={headerPromotion.can_never_display}
                            onClose={() => {
                                setHeaderPromotionNeverDisplay(true)
                            }}
                        >
                            {renderI18nPromotionContent(headerPromotion.promotion)}
                        </Notification>
                    </div>
                )}
                {showWebDAV && (
                    <div hidden={activeTab !== 'webdav'} style={{ padding: '20px 25px' }}>
                        <WebDAVSettings
                            disabled={loading || !_.isEqual(values, prevValues)}
                            applySettings={applySyncedSettings}
                        />
                    </div>
                )}
                <Form
                    autoComplete='off'
                    autoCapitalize='off'
                    form={form}
                    id={formId}
                    style={{
                        display: activeTab === 'webdav' ? 'none' : undefined,
                        padding: '20px 25px',
                        paddingBottom: utils.isBrowserExtensionOptions() ? 0 : undefined,
                    }}
                    onFinish={onSubmit}
                    initialValues={values}
                    onValuesChange={onChange}
                >
                    <div>
                        <SettingsGroup title={t('Appearance')} hidden={activeTab !== 'general'}>
                            <FormItem name='i18n' label={t('i18n')}>
                                <Ii18nSelector onBlur={onBlur} />
                            </FormItem>
                            <FormItem name='themeType' label={t('Theme')}>
                                <ThemeTypeSelector onBlur={onBlur} />
                            </FormItem>
                            <FormItem
                                compact
                                name='fontSize'
                                label={t('Font size')}
                                caption={t('Controls the font size of the input box and the translation text.')}
                            >
                                <NumberInput
                                    size='compact'
                                    min={8}
                                    max={40}
                                    step={1}
                                    overrides={{ Root: { style: { width: '104px' } } }}
                                />
                            </FormItem>
                            <FormItem
                                compact
                                name='uiFontSize'
                                label={t('UI font size')}
                                caption={t('Controls the font size of the app interface (toolbar, menus, labels).')}
                            >
                                <NumberInput
                                    size='compact'
                                    min={8}
                                    max={24}
                                    step={1}
                                    overrides={{ Root: { style: { width: '104px' } } }}
                                />
                            </FormItem>
                        </SettingsGroup>
                        <SettingsGroup title={t('Translation provider')} hidden={activeTab !== 'general'}>
                            <FormItem
                                name='provider'
                                label={
                                    <div
                                        style={{
                                            display: 'flex',
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 10,
                                        }}
                                    >
                                        {t('Default service provider')}
                                        {openaiAPIKeyPromotion !== undefined && !openaiAPIKeyPromotionShowed && (
                                            <div
                                                style={{
                                                    width: '0.45rem',
                                                    height: '0.45rem',
                                                    borderRadius: '50%',
                                                    backgroundColor: theme.colors.warning300,
                                                }}
                                            />
                                        )}
                                    </div>
                                }
                                required
                                caption={
                                    values.provider === 'Ollama' ? (
                                        <div>
                                            {t('Go to the')}{' '}
                                            <a
                                                target='_blank'
                                                href='https://github.com/ollama/ollama#ollama'
                                                rel='noreferrer'
                                                style={linkStyle}
                                            >
                                                Ollama Homepage
                                            </a>{' '}
                                            {t('to learn how to install and setup.')}
                                        </div>
                                    ) : undefined
                                }
                            >
                                <ProviderSelector
                                    hasPromotion={openaiAPIKeyPromotion !== undefined && !openaiAPIKeyPromotionShowed}
                                />
                            </FormItem>
                            <div
                                style={{
                                    display: values.provider === 'Ollama' ? 'block' : 'none',
                                }}
                            >
                                <FormItem
                                    name='ollamaAPIURL'
                                    label={t('API URL')}
                                    required={values.provider === 'Ollama'}
                                    caption={t('Generally, there is no need to modify this item.')}
                                >
                                    <Input size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    name='ollamaModelLifetimeInMemory'
                                    label={t('The survival time of the Ollama model in memory')}
                                    required={values.provider === 'Ollama'}
                                >
                                    <DurationPicker size='compact' />
                                </FormItem>
                                <FormItem
                                    inlineLabel
                                    name='ollamaAPIModel'
                                    label={t('API Model')}
                                    required={values.provider === 'Ollama'}
                                    caption={
                                        <div>
                                            <div>
                                                {t(
                                                    'Model needs to first use the `ollama pull` command to download locally, please view all models from this page:'
                                                )}{' '}
                                                <a
                                                    target='_blank'
                                                    href='https://ollama.com/library'
                                                    rel='noreferrer'
                                                    style={linkStyle}
                                                >
                                                    Models
                                                </a>
                                            </div>
                                        </div>
                                    }
                                >
                                    <APIModelSelector
                                        provider='Ollama'
                                        currentProvider={values.provider}
                                        onBlur={onBlur}
                                    />
                                </FormItem>
                                <div
                                    style={{
                                        display: values.ollamaAPIModel === CUSTOM_MODEL_ID ? 'block' : 'none',
                                    }}
                                >
                                    <FormItem
                                        name='ollamaCustomModelName'
                                        label={t('Custom Model Name')}
                                        required={
                                            values.provider === 'Ollama' && values.ollamaAPIModel === CUSTOM_MODEL_ID
                                        }
                                    >
                                        <Input autoComplete='off' size='compact' />
                                    </FormItem>
                                </div>
                            </div>
                            <div
                                style={{
                                    display: values.provider === 'Groq' ? 'block' : 'none',
                                }}
                            >
                                <FormItem
                                    required={values.provider === 'Groq'}
                                    name='groqAPIKey'
                                    label='Groq API Key'
                                    caption={
                                        <div>
                                            {t('Go to the')}{' '}
                                            <a
                                                target='_blank'
                                                href='https://console.groq.com/keys'
                                                rel='noreferrer'
                                                style={linkStyle}
                                            >
                                                GroqCloud
                                            </a>{' '}
                                            {t('to get your API Key.')}
                                        </div>
                                    }
                                >
                                    <Input type='password' size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    inlineLabel
                                    name='groqAPIModel'
                                    label={t('API Model')}
                                    required={values.provider === 'Groq'}
                                >
                                    <APIModelSelector
                                        provider='Groq'
                                        currentProvider={values.provider}
                                        apiKey={values.groqAPIKey}
                                        onBlur={onBlur}
                                    />
                                </FormItem>
                                <div
                                    style={{
                                        display: values.groqAPIModel === CUSTOM_MODEL_ID ? 'block' : 'none',
                                    }}
                                >
                                    <FormItem
                                        name='groqCustomModelName'
                                        label={t('Custom Model Name')}
                                        required={values.provider === 'Groq' && values.groqAPIModel === CUSTOM_MODEL_ID}
                                    >
                                        <Input autoComplete='off' size='compact' />
                                    </FormItem>
                                </div>
                                <FormItem
                                    name='groqAPIURL'
                                    label={t('API URL')}
                                    required={values.provider === 'Groq'}
                                    caption={t('Generally, there is no need to modify this item.')}
                                >
                                    <Input size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    name='groqAPIURLPath'
                                    label={t('API URL Path')}
                                    required={values.provider === 'Groq'}
                                    caption={t('Generally, there is no need to modify this item.')}
                                >
                                    <Input size='compact' onBlur={onBlur} />
                                </FormItem>
                            </div>
                            <div
                                style={{
                                    display: values.provider === 'Claude' ? 'block' : 'none',
                                }}
                            >
                                <FormItem
                                    required={values.provider === 'Claude'}
                                    name='claudeAPIKey'
                                    label='Claude API Key'
                                    caption={
                                        <div>
                                            {t('Go to the')}{' '}
                                            <a
                                                target='_blank'
                                                href='https://console.anthropic.com/settings/keys'
                                                rel='noreferrer'
                                                style={linkStyle}
                                            >
                                                Anthropic Console
                                            </a>{' '}
                                            {t('to get your API Key.')}
                                        </div>
                                    }
                                >
                                    <Input type='password' size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    inlineLabel
                                    name='claudeAPIModel'
                                    label={t('API Model')}
                                    required={values.provider === 'Claude'}
                                >
                                    <APIModelSelector
                                        provider='Claude'
                                        currentProvider={values.provider}
                                        apiKey={values.claudeAPIKey}
                                        onBlur={onBlur}
                                    />
                                </FormItem>
                                <div
                                    style={{
                                        display: values.claudeAPIModel === CUSTOM_MODEL_ID ? 'block' : 'none',
                                    }}
                                >
                                    <FormItem
                                        name='claudeCustomModelName'
                                        label={t('Custom Model Name')}
                                        required={
                                            values.provider === 'Claude' && values.claudeAPIModel === CUSTOM_MODEL_ID
                                        }
                                    >
                                        <Input autoComplete='off' size='compact' />
                                    </FormItem>
                                </div>
                                <FormItem compact name='claudeThinking' label={t('Enable Extended Thinking')}>
                                    <MyCheckbox onBlur={onBlur} />
                                </FormItem>
                                <div
                                    style={{
                                        display: values.claudeThinking ? 'block' : 'none',
                                    }}
                                >
                                    <FormItem name='claudeThinkingLevel' label={t('Thinking Level')}>
                                        <ThinkingLevelSelector onBlur={onBlur} />
                                    </FormItem>
                                </div>
                                <FormItem
                                    name='claudeAPIURL'
                                    label={t('API URL')}
                                    required={values.provider === 'Claude'}
                                    caption={t('Generally, there is no need to modify this item.')}
                                >
                                    <Input size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    name='claudeAPIURLPath'
                                    label={t('API URL Path')}
                                    required={values.provider === 'Claude'}
                                    caption={t('Generally, there is no need to modify this item.')}
                                >
                                    <Input size='compact' onBlur={onBlur} />
                                </FormItem>
                            </div>
                            <div
                                style={{
                                    display: values.provider === 'Gemini' ? 'block' : 'none',
                                }}
                            >
                                <FormItem
                                    name='geminiAPIURL'
                                    label={t('API URL')}
                                    required={values.provider === 'Gemini'}
                                >
                                    <Input size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    required={values.provider === 'Gemini'}
                                    name='geminiAPIKey'
                                    label='Gemini API Key'
                                    caption={
                                        <div>
                                            {t('Go to the')}{' '}
                                            <a
                                                target='_blank'
                                                href='https://makersuite.google.com/app/apikey'
                                                rel='noreferrer'
                                                style={linkStyle}
                                            >
                                                Google AI Studio
                                            </a>{' '}
                                            {t('to get your API Key.')}
                                        </div>
                                    }
                                >
                                    <Input type='password' size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    inlineLabel
                                    name='geminiAPIModel'
                                    label={t('API Model')}
                                    required={values.provider === 'Gemini'}
                                >
                                    <APIModelSelector
                                        provider='Gemini'
                                        currentProvider={values.provider}
                                        apiKey={values.geminiAPIKey}
                                        onBlur={onBlur}
                                    />
                                </FormItem>
                            </div>
                            <div
                                style={{
                                    display: values.provider === 'Cohere' ? 'block' : 'none',
                                }}
                            >
                                <FormItem
                                    required={values.provider === 'Cohere'}
                                    name='cohereAPIKey'
                                    label='Cohere API Key'
                                    caption={
                                        <div>
                                            {t('Go to the')}{' '}
                                            <a
                                                target='_blank'
                                                href='https://dashboard.cohere.com/api-keys'
                                                rel='noreferrer'
                                                style={linkStyle}
                                            >
                                                Cohere Dashboard
                                            </a>{' '}
                                            {t('to get your API Key.')}
                                        </div>
                                    }
                                >
                                    <Input type='password' size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    inlineLabel
                                    name='cohereAPIModel'
                                    label={t('API Model')}
                                    required={values.provider === 'Cohere'}
                                >
                                    <APIModelSelector
                                        provider='Cohere'
                                        currentProvider={values.provider}
                                        apiKey={values.cohereAPIKey}
                                        onBlur={onBlur}
                                    />
                                </FormItem>
                            </div>
                            <div
                                style={{
                                    display: values.provider === 'DeepSeek' ? 'block' : 'none',
                                }}
                            >
                                <FormItem
                                    required={values.provider === 'DeepSeek'}
                                    name='deepSeekAPIKey'
                                    label='DeepSeek API Key'
                                    caption={
                                        <div>
                                            {t('Go to the')}{' '}
                                            <a
                                                target='_blank'
                                                href='https://platform.deepseek.com/api_keys'
                                                rel='noreferrer'
                                                style={linkStyle}
                                            >
                                                DeepSeek Dashboard
                                            </a>{' '}
                                            {t('to get your API Key.')}
                                        </div>
                                    }
                                >
                                    <Input type='password' size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    inlineLabel
                                    name='deepSeekAPIModel'
                                    label={t('API Model')}
                                    required={values.provider === 'DeepSeek'}
                                >
                                    <APIModelSelector
                                        provider='DeepSeek'
                                        currentProvider={values.provider}
                                        apiKey={values.deepSeekAPIKey}
                                        onBlur={onBlur}
                                    />
                                </FormItem>
                            </div>
                            <div
                                style={{
                                    display: values.provider === 'OpenAI' ? 'block' : 'none',
                                }}
                            >
                                <FormItem
                                    required={values.provider === 'OpenAI'}
                                    name='apiKeys'
                                    label={t('API Key')}
                                    caption={
                                        <div
                                            style={{
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: 3,
                                            }}
                                        >
                                            <div>
                                                {t('Go to the')}{' '}
                                                <a
                                                    target='_blank'
                                                    href='https://platform.openai.com/account/api-keys'
                                                    rel='noreferrer'
                                                    style={linkStyle}
                                                >
                                                    {t('OpenAI page')}
                                                </a>{' '}
                                                {t(
                                                    'to get your API Key. You can separate multiple API Keys with English commas to achieve quota doubling and load balancing.'
                                                )}
                                            </div>
                                            {openaiAPIKeyPromotion && (
                                                <div className={styles.promotion}>
                                                    <div
                                                        onClick={(e) => {
                                                            if ((e.target as HTMLElement).tagName === 'A') {
                                                                const href = (e.target as HTMLAnchorElement).href
                                                                if (href && href.startsWith('http')) {
                                                                    e.preventDefault()
                                                                    e.stopPropagation()
                                                                    setDisclaimerPromotion(openaiAPIKeyPromotion)
                                                                    setDisclaimerAgreeLink(href)
                                                                }
                                                            }
                                                        }}
                                                    >
                                                        {renderI18nPromotionContent(openaiAPIKeyPromotion.promotion)}
                                                    </div>
                                                    {openaiAPIKeyPromotion.configuration_doc_link && (
                                                        <div
                                                            style={{
                                                                display: 'flex',
                                                                flexDirection: 'row',
                                                                alignItems: 'center',
                                                                gap: 3,
                                                            }}
                                                        >
                                                            <IoIosHelpCircleOutline size={12} />
                                                            <a
                                                                href={openaiAPIKeyPromotion.configuration_doc_link}
                                                                target='_blank'
                                                                rel='noreferrer'
                                                            >
                                                                {t('How to Use')}
                                                            </a>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    }
                                >
                                    <Input type='password' size='compact' name='apiKey' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    compact
                                    name='noModelsAPISupport'
                                    label={t('No models API support')}
                                    caption={t(
                                        "Some providers claiming to be compatible with OpenAI's API do not actually support OpenAI's standard model API. Therefore, we have no choice but to offer this option. If you choose this option (and then need to click the save button), we will not attempt to dynamically fetch the latest model list from the model API, but will only use a fixed model list and custom models."
                                    )}
                                >
                                    <MyCheckbox onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    inlineLabel
                                    name='apiModel'
                                    label={t('API Model')}
                                    required={values.provider === 'OpenAI'}
                                >
                                    <APIModelSelector
                                        provider='OpenAI'
                                        currentProvider={values.provider}
                                        apiKey={values.apiKeys}
                                        onBlur={onBlur}
                                    />
                                </FormItem>
                                <div
                                    style={{
                                        display: values.apiModel === CUSTOM_MODEL_ID ? 'block' : 'none',
                                    }}
                                >
                                    <FormItem
                                        name='customModelName'
                                        label={t('Custom Model Name')}
                                        required={values.provider === 'OpenAI' && values.apiModel === CUSTOM_MODEL_ID}
                                    >
                                        <Input autoComplete='off' size='compact' />
                                    </FormItem>
                                </div>
                                <FormItem name='apiURL' label={t('API URL')} required={values.provider === 'OpenAI'}>
                                    <Input size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    name='apiURLPath'
                                    label={t('API URL Path')}
                                    required={values.provider === 'OpenAI'}
                                >
                                    <Input size='compact' />
                                </FormItem>
                            </div>
                            <div
                                style={{
                                    display: values.provider === 'Azure' ? 'block' : 'none',
                                }}
                            >
                                <FormItem
                                    required={values.provider === 'Azure'}
                                    name='azureAPIKeys'
                                    label={t('API Key')}
                                    caption={
                                        <div>
                                            {t('Go to the')}{' '}
                                            <a
                                                target='_blank'
                                                href='https://learn.microsoft.com/en-us/azure/cognitive-services/openai/chatgpt-quickstart?tabs=command-line&pivots=rest-api#retrieve-key-and-endpoint'
                                                rel='noreferrer'
                                                style={linkStyle}
                                            >
                                                {t('Azure OpenAI Service page')}
                                            </a>{' '}
                                            {t(
                                                'to get your API Key. You can separate multiple API Keys with English commas to achieve quota doubling and load balancing.'
                                            )}
                                        </div>
                                    }
                                >
                                    <Input type='password' size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    inlineLabel
                                    name='azureAPIModel'
                                    label={t('API Model')}
                                    required={values.provider === 'Azure'}
                                >
                                    <APIModelSelector
                                        provider='Azure'
                                        currentProvider={values.provider}
                                        apiKey={values.azureAPIKeys}
                                        onBlur={onBlur}
                                    />
                                </FormItem>
                                <FormItem
                                    name='azureAPIURL'
                                    label={t('API URL')}
                                    required={values.provider === 'Azure'}
                                >
                                    <Input size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    name='azureAPIURLPath'
                                    label={t('API URL Path')}
                                    required={values.provider === 'Azure'}
                                >
                                    <Input size='compact' />
                                </FormItem>
                                <FormItem
                                    compact
                                    name='azMaxWords'
                                    label='Max Tokens'
                                    required={values.provider === 'Azure'}
                                >
                                    <NumberInput size='compact' />
                                </FormItem>
                            </div>
                            <div
                                style={{
                                    display: values.provider === 'ChatGPT' ? 'block' : 'none',
                                }}
                            >
                                <FormItem
                                    inlineLabel
                                    name='chatgptModel'
                                    label={t('API Model')}
                                    required={values.provider === 'ChatGPT'}
                                >
                                    <APIModelSelector
                                        provider='ChatGPT'
                                        currentProvider={values.provider}
                                        onBlur={onBlur}
                                    />
                                </FormItem>
                            </div>
                            <div
                                style={{
                                    display: values.provider === 'MiniMax' ? 'block' : 'none',
                                }}
                            >
                                <FormItem
                                    name='miniMaxAPIURL'
                                    label={t('API URL')}
                                    required={values.provider === 'MiniMax'}
                                >
                                    <MiniMaxAPIURLSelector onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    required={values.provider === 'MiniMax'}
                                    name='miniMaxAPIKey'
                                    label='MiniMax API Key'
                                    caption={
                                        <div>
                                            {t('Go to the')}{' '}
                                            <a
                                                target='_blank'
                                                href={
                                                    values.miniMaxAPIURL === utils.miniMaxChinaAPIURL
                                                        ? 'https://platform.minimaxi.com/user-center/basic-information/interface-key'
                                                        : 'https://platform.minimax.io/user-center/basic-information/interface-key'
                                                }
                                                rel='noreferrer'
                                                style={linkStyle}
                                            >
                                                {t('MiniMax page')}
                                            </a>{' '}
                                            {t('to get your API Key.')}
                                        </div>
                                    }
                                >
                                    <Input type='password' size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    inlineLabel
                                    name='miniMaxAPIModel'
                                    label={t('API Model')}
                                    required={values.provider === 'MiniMax'}
                                >
                                    <APIModelSelector
                                        provider='MiniMax'
                                        currentProvider={values.provider}
                                        onBlur={onBlur}
                                        apiKey={values.miniMaxAPIKey}
                                    />
                                </FormItem>
                                {isMiniMaxM4 && (
                                    <FormItem
                                        name='miniMaxM4ThinkingLevel'
                                        label={t('Thinking Level')}
                                        caption={t('MiniMax-M4 always thinks. Its default level is Maximum.')}
                                    >
                                        <ThinkingLevelSelector miniMaxM4 onBlur={onBlur} />
                                    </FormItem>
                                )}
                            </div>
                            <div
                                style={{
                                    display: values.provider === 'Moonshot' ? 'block' : 'none',
                                }}
                            >
                                <FormItem
                                    required={values.provider === 'Moonshot'}
                                    name='moonshotAPIKey'
                                    label='Moonshot API Key'
                                    caption={
                                        <div>
                                            {t('Go to the')}{' '}
                                            <a
                                                target='_blank'
                                                href='https://www.moonshot.cn/'
                                                rel='noreferrer'
                                                style={linkStyle}
                                            >
                                                Moonshot Page
                                            </a>{' '}
                                            {t('to get your API Key.')}
                                        </div>
                                    }
                                >
                                    <Input type='password' size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    inlineLabel
                                    name='moonshotAPIModel'
                                    label={t('API Model')}
                                    required={values.provider === 'Moonshot'}
                                >
                                    <APIModelSelector
                                        provider='Moonshot'
                                        currentProvider={values.provider}
                                        onBlur={onBlur}
                                        apiKey={values.moonshotAPIKey}
                                    />
                                </FormItem>
                            </div>
                            <div
                                style={{
                                    display: values.provider === 'Cerebras' ? 'block' : 'none',
                                }}
                            >
                                <FormItem
                                    required={values.provider === 'Cerebras'}
                                    name='cerebrasAPIKey'
                                    label='Cerebras API Key'
                                    caption={
                                        <div>
                                            {t('Go to the')}{' '}
                                            <a
                                                target='_blank'
                                                href='https://cloud.cerebras.ai/'
                                                rel='noreferrer'
                                                style={linkStyle}
                                            >
                                                Cerebras Page
                                            </a>{' '}
                                            {t('to get your API Key.')}
                                        </div>
                                    }
                                >
                                    <Input type='password' size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    inlineLabel
                                    name='cerebrasAPIModel'
                                    label={t('API Model')}
                                    required={values.provider === 'Cerebras'}
                                >
                                    <APIModelSelector
                                        provider='Cerebras'
                                        currentProvider={values.provider}
                                        apiKey={values.cerebrasAPIKey}
                                        onBlur={onBlur}
                                    />
                                </FormItem>
                            </div>
                            <div
                                style={{
                                    display: values.provider === 'TeamoRouter' ? 'block' : 'none',
                                }}
                            >
                                <FormItem
                                    required={values.provider === 'TeamoRouter'}
                                    name='teamoRouterAPIKey'
                                    label='TeamoRouter API Key'
                                    caption={
                                        <div>
                                            {t('Go to the')}{' '}
                                            <a
                                                target='_blank'
                                                href='https://teamorouter.com/?utm_source=nextai_translator&utm_medium=referral&utm_campaign=ai_directory'
                                                rel='noreferrer'
                                                style={linkStyle}
                                            >
                                                TeamoRouter Page
                                            </a>{' '}
                                            {t('to get your API Key.')}
                                        </div>
                                    }
                                >
                                    <Input type='password' size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    inlineLabel
                                    name='teamoRouterAPIModel'
                                    label={t('API Model')}
                                    required={values.provider === 'TeamoRouter'}
                                >
                                    <APIModelSelector
                                        provider='TeamoRouter'
                                        currentProvider={values.provider}
                                        apiKey={values.teamoRouterAPIKey}
                                        onBlur={onBlur}
                                    />
                                </FormItem>
                            </div>
                            <div
                                style={{
                                    display: values.provider === 'OpenRouter' ? 'block' : 'none',
                                }}
                            >
                                <FormItem
                                    required={values.provider === 'OpenRouter'}
                                    name='openRouterAPIKey'
                                    label='OpenRouter API Key'
                                    caption={
                                        <div>
                                            {t('Go to the')}{' '}
                                            <a
                                                target='_blank'
                                                href='https://openrouter.ai/settings/keys'
                                                rel='noreferrer'
                                                style={linkStyle}
                                            >
                                                OpenRouter Page
                                            </a>{' '}
                                            {t('to get your API Key.')}
                                        </div>
                                    }
                                >
                                    <Input type='password' size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    inlineLabel
                                    name='openRouterAPIModel'
                                    label={t('API Model')}
                                    required={values.provider === 'OpenRouter'}
                                >
                                    <APIModelSelector
                                        provider='OpenRouter'
                                        currentProvider={values.provider}
                                        apiKey={values.openRouterAPIKey}
                                        onBlur={onBlur}
                                    />
                                </FormItem>
                            </div>
                            <div
                                style={{
                                    display: values.provider === 'LiteLLM' ? 'block' : 'none',
                                }}
                            >
                                <FormItem
                                    required={values.provider === 'LiteLLM'}
                                    name='liteLLMAPIURL'
                                    label={t('API URL')}
                                    caption='The base URL of your LiteLLM proxy server, e.g. http://localhost:4000'
                                >
                                    <Input size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    required={values.provider === 'LiteLLM'}
                                    name='liteLLMAPIKey'
                                    label='LiteLLM API Key'
                                    caption='Your LiteLLM proxy virtual key or master key. Leave blank if your proxy has no authentication.'
                                >
                                    <Input type='password' size='compact' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    inlineLabel
                                    name='liteLLMAPIModel'
                                    label={t('API Model')}
                                    required={values.provider === 'LiteLLM'}
                                >
                                    <APIModelSelector
                                        provider='LiteLLM'
                                        currentProvider={values.provider}
                                        apiKey={values.liteLLMAPIKey}
                                        onBlur={onBlur}
                                    />
                                </FormItem>
                            </div>
                            {!isMiniMaxM4 && (
                                <FormItem
                                    compact
                                    name='thinkingEnabled'
                                    label={t('Enable Thinking')}
                                    caption={t(
                                        'Disable thinking for faster translations. Reasoning models think by default, which significantly slows down simple tasks.'
                                    )}
                                >
                                    <MyCheckbox onBlur={onBlur} />
                                </FormItem>
                            )}
                        </SettingsGroup>
                        <SettingsGroup title={t('Translation preferences')} hidden={activeTab !== 'general'}>
                            <FormItem name='defaultTranslateMode' label={t('Default Action')}>
                                <TranslateModeSelector onBlur={onBlur} />
                            </FormItem>
                            <FormItem name='defaultTargetLanguage' label={t('Default target language')}>
                                <LanguageSelector onBlur={onBlur} />
                            </FormItem>
                            <FormItem name='languageDetectionEngine' label={t('Language detection engine')}>
                                <LanguageDetectionEngineSelector onBlur={onBlur} />
                            </FormItem>
                            <FormItem compact name='alwaysShowIcons' label={t('Show icon when text is selected')}>
                                <MyCheckbox onBlur={onBlur} />
                            </FormItem>
                            <FormItem compact name='autoTranslate' label={t('Auto Translate')}>
                                <AutoTranslateCheckbox onBlur={onBlur} />
                            </FormItem>
                            <FormItem compact name='selectInputElementsText' label={t('Word selection in input')}>
                                <SelectInputElementsCheckbox onBlur={onBlur} />
                            </FormItem>
                            <FormItem
                                compact
                                name='useCompactLookup'
                                label={t('Compact inline lookup mode')}
                                caption={t(
                                    'When enabled, text selection translation shows a compact popup with only the translated result'
                                )}
                            >
                                <UseCompactLookupCheckbox onBlur={onBlur} />
                            </FormItem>
                        </SettingsGroup>
                        <PerActionModelConfig settings={values} hidden={activeTab !== 'general'} />
                        <SettingsGroup hidden={activeTab !== 'tts'}>
                            <FormItem
                                compact
                                name='readSelectedWordsFromInputElementsText'
                                label={t('Read the selected words in input')}
                            >
                                <ReadSelectedWordsFromInputElementsCheckbox onBlur={onBlur} />
                            </FormItem>
                            <FormItem name='tts' noStyle>
                                <TTSVoicesSettings onBlur={onBlur} />
                            </FormItem>
                        </SettingsGroup>
                        <SettingsGroup hidden={activeTab !== 'shortcuts'}>
                            <FormItem name='hotkey' label={t('Hotkey')}>
                                <HotkeyRecorder onBlur={onBlur} testId='hotkey-recorder' />
                            </FormItem>
                        </SettingsGroup>
                    </div>
                    {!hasInnerScroller && actions}
                </Form>
            </div>
            {hasInnerScroller && actions}
            <Toaster />
            {showFooter && (
                <div
                    className={styles.footer}
                    style={{
                        boxShadow: isScrolledToBottom ? undefined : theme.lighting.shadow700,
                    }}
                />
            )}
            <Modal
                isOpen={showBuyMeACoffee}
                onClose={() => setShowBuyMeACoffee(false)}
                closeable
                size='auto'
                autoFocus
                animate
            >
                <ModalHeader
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                    }}
                >
                    {'❤️  ' + t('Buy me a coffee')}
                </ModalHeader>
                <ModalBody>
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 10,
                        }}
                    >
                        <div>{t('If you find this tool helpful, you can buy me a cup of coffee.')}</div>
                        <div>
                            <img width='330' src={wechat} />
                        </div>
                        <div>
                            <img width='330' src={alipay} />
                        </div>
                    </div>
                </ModalBody>
            </Modal>
            <Modal
                isOpen={!!disclaimerPromotion}
                onClose={() => setDisclaimerPromotion(undefined)}
                closeable
                size='auto'
                autoFocus
                animate
            >
                <ModalHeader>{t('Disclaimer')}</ModalHeader>
                <ModalBody className={styles.disclaimer}>
                    {disclaimerPromotion ? renderI18nPromotionContent(disclaimerPromotion.disclaimer) : ''}
                </ModalBody>
                <ModalFooter>
                    <ModalButton
                        size='compact'
                        kind='tertiary'
                        onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                            e.preventDefault()
                            e.stopPropagation()
                            setDisclaimerPromotion(undefined)
                        }}
                    >
                        {t('Disagree')}
                    </ModalButton>
                    <ModalButton
                        size='compact'
                        onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                            e.stopPropagation()
                            e.preventDefault()
                            window.open(disclaimerAgreeLink)
                        }}
                    >
                        {t('Agree and continue')}
                    </ModalButton>
                </ModalFooter>
            </Modal>
        </div>
    )
}
