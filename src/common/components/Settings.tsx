import React, { useCallback, useEffect, useId, useMemo, useReducer, useRef, useState } from 'react'
import _ from 'underscore'
import { Tabs, Tab, StyledTabList, StyledTabPanel } from 'baseui-sd/tabs-motion'
import icon from '../assets/images/icon-large.png'
import beams from '../assets/images/beams.jpg'
import toast from 'react-hot-toast'
import * as utils from '../utils'
import { Client as Styletron } from 'styletron-engine-atomic'
import { Provider as StyletronProvider } from 'styletron-react'
import { BaseProvider } from 'baseui-sd'
import { Input } from 'baseui-sd/input'
import { createForm } from './Form'
import { Button } from 'baseui-sd/button'
import { TranslateMode } from '../translate'
import { Select, Value, Option, Options } from 'baseui-sd/select'
import { Checkbox } from 'baseui-sd/checkbox'
import { DEFAULT_PREFERRED_LANGUAGES, LangCode, supportedLanguages } from '../lang'
import { useRecordHotkeys } from 'react-hotkeys-hook'
import { createUseStyles } from 'react-jss'
import clsx from 'clsx'
import { ISettings, IThemedStyleProps, ThemeType } from '../types'
import { useTheme } from '../hooks/useTheme'
import { IoCloseCircle, IoRefreshSharp, IoSettingsOutline, IoSyncOutline } from 'react-icons/io5'
import { useTranslation } from 'react-i18next'
import AppConfig from '../../../package.json'
import { useSettings } from '../hooks/useSettings'
import { IoIosSave } from 'react-icons/io'
import { useThemeType } from '../hooks/useThemeType'
import { useLiveQuery } from 'dexie-react-hooks'
import { GlobalSuspense } from './GlobalSuspense'
import { Provider, engineIcons, getEngine } from '../engines'
import { IModel } from '../engines/interfaces'
import { BsKeyboard } from 'react-icons/bs'
import { Cell, Grid } from 'baseui-sd/layout-grid'
import Toaster from './Toaster'
import { builtinActionModes, CUSTOM_MODEL_ID } from '../constants'
import { sortModelOptions } from './model-option-filter'
import useResizeObserver from 'use-resize-observer'
import NumberInput from './NumberInput'
import { WebDAVSettings } from './WebDAVSettings'
import { settingKeys } from '../settings-schema'
import { SyncError, type SettingsChanges } from '../webdav-sync'
import { applyWebDAVChanges, getWebDAVState, withWebDAVLock } from '../webdav-schedule'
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

interface IPreferredLanguagesSelectorProps {
    value?: LangCode[]
    onChange?: (value: LangCode[]) => void
    onBlur?: () => void
}

function PreferredLanguagesSelector({ value, onChange, onBlur }: IPreferredLanguagesSelectorProps) {
    const selected = value && value.length > 0 ? value : DEFAULT_PREFERRED_LANGUAGES
    return (
        <Select
            multi
            closeOnSelect={false}
            clearable={false}
            onBlur={onBlur}
            size='compact'
            options={langOptions}
            value={selected.map((id) => ({ id }))}
            onChange={({ value: nextValue }) => {
                const nextIds = nextValue.map((item) => item.id as LangCode).filter(Boolean)
                if (nextIds.length === 0) {
                    return
                }
                onChange?.(nextIds)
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
            options={[
                { label: t('Nop'), id: 'nop' },
                ...builtinActionModes.map((item) => ({
                    label: t(item.name),
                    id: item.mode,
                })),
            ]}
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
                          },
                      ]
                    : []
            }
            onChange={(params) => {
                onChange?.(params.value[0].id as ThemeType)
            }}
            options={[
                { label: t('Follow the System'), id: 'followTheSystem' },
                { label: t('Dark'), id: 'dark' },
                { label: t('Light'), id: 'light' },
            ]}
        />
    )
}

interface IThinkingLevelSelectorProps {
    value?: string
    onChange?: (value: string) => void
    onBlur?: () => void
}

function ThinkingLevelSelector({ value, onChange, onBlur }: IThinkingLevelSelectorProps) {
    const { t } = useTranslation()

    return (
        <Select
            size='compact'
            onBlur={onBlur}
            searchable={false}
            clearable={false}
            value={[{ id: value || 'medium' }]}
            onChange={(params) => {
                onChange?.(params.value[0].id as string)
                onBlur?.()
            }}
            options={[
                { id: 'low', label: t('Low') },
                { id: 'medium', label: t('Medium') },
                { id: 'high', label: t('High') },
            ]}
        />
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
    currentProvider: Provider
    provider: Provider
    apiKey?: string
    value?: string
    onChange?: (value: string) => void
    onBlur?: () => void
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
}: APIModelSelectorProps) {
    const { t } = useTranslation()
    const { theme } = useTheme()
    const [isLoading, setIsLoading] = useState(false)
    const [options, setOptions] = useState<APIModelOption[]>([])
    const [errMsg, setErrMsg] = useState<string>()
    const [refreshFlag, refresh] = useReducer((x: number) => x + 1, 0)

    useEffect(() => {
        let current = true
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
                setErrMsg(e.message)
            } finally {
                if (current) setIsLoading(false)
            }
        })()
        return () => {
            current = false
        }
    }, [apiKey, currentProvider, provider, refreshFlag])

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
    const selectOptions = useMemo(() => {
        const list = ordered.map((option) => ({
            id: option.id,
            label: option.name,
            description: option.description,
        }))
        if (value && !list.some((opt) => opt.id === value)) {
            list.unshift({
                id: value,
                label: value === CUSTOM_MODEL_ID ? t('Custom Model Name') : value,
                description: undefined,
            })
        }
        return list
    }, [ordered, t, value])

    return (
        <div>
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                }}
            >
                <Select
                    isLoading={isLoading}
                    size='compact'
                    onBlur={onBlur}
                    searchable
                    creatable
                    clearable={false}
                    placeholder={t('Search or enter a model ID')}
                    value={
                        value
                            ? [
                                  {
                                      id: value,
                                      label:
                                          selectOptions.find((opt) => opt.id === value)?.label ??
                                          (value === CUSTOM_MODEL_ID ? t('Custom Model Name') : value),
                                  },
                              ]
                            : []
                    }
                    onChange={(params) => {
                        const chosen = params.value[0]
                        if (chosen?.id) {
                            onChange?.(String(chosen.id))
                        }
                    }}
                    options={selectOptions}
                    getOptionLabel={({ option }) => (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <div style={{ fontSize: '14px', color: theme.colors.contentPrimary }}>{option?.label}</div>
                            {option?.description && (
                                <div style={{ fontSize: '12px', color: theme.colors.contentTertiary }}>
                                    {option.description}
                                </div>
                            )}
                        </div>
                    )}
                    getValueLabel={({ option }) => option.label}
                />
                <Button
                    type='button'
                    size='compact'
                    kind='secondary'
                    aria-label={t('Refresh models')}
                    title={t('Refresh models')}
                    onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        refresh()
                    }}
                >
                    <IoRefreshSharp size={16} />
                </Button>
            </div>
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    marginTop: errMsg ? 4 : 0,
                }}
            >
                {errMsg && (
                    <div role='alert' style={{ color: 'red', fontSize: '12px' }}>
                        {errMsg}
                    </div>
                )}
            </div>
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

const useStyles = createUseStyles({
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
        height: '32px',
        lineHeight: '32px',
        padding: '0 14px',
        borderRadius: '4px',
        width: '300px',
        cursor: 'pointer',
        border: '1px dashed transparent',
        backgroundColor: props.theme.colors.backgroundTertiary,
        color: props.theme.colors.primary,
    }),
    'keyText': {
        minWidth: 0,
        overflowWrap: 'anywhere',
    },
    'clearHotkey': {
        position: 'absolute',
        top: '10px',
        insetInlineEnd: '12px',
    },
    'caption': {
        marginTop: '4px',
        fontSize: '11px',
        color: '#999',
    },
    'recording': {
        animation: '$recording 2s infinite',
    },
    '@keyframes recording': {
        '0%': {
            backgroundColor: 'transparent',
        },
        '50%': {
            backgroundColor: 'rgb(238, 238, 238)',
            borderColor: '#999',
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

const addProviderIcons = (options: Options) => {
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
        return {
            ...item,
            label: (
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
            ),
        }
    })
}

interface IProviderSelectorProps {
    value?: Provider
    onChange?: (value: Provider) => void
}

export function ProviderSelector({ value, onChange }: IProviderSelectorProps) {
    const options = [
        { label: 'OpenAI (OpenAI-Compatible)', id: 'OpenAI' },
        { label: 'Claude', id: 'Claude' },
        { label: 'Gemini', id: 'Gemini' },
    ] as {
        label: string
        id: Provider
    }[]

    return (
        <Select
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
            options={addProviderIcons(options)}
        />
    )
}

const { Form, FormItem, useForm } = createForm<ISettings>()

interface IInnerSettingsProps {
    showFooter?: boolean
    showSync?: boolean
    onSave?: (oldSettings: ISettings) => void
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

export function InnerSettings({ onSave, showFooter = false, showSync = false }: IInnerSettingsProps) {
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

    console.debug('render settings')

    const headerOffset = navHeight ? Math.ceil(navHeight) : 127

    const actions = (
        <div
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
                </div>
                <Tabs
                    overrides={tabsOverrides}
                    activeKey={activeTab}
                    onChange={({ activeKey }) => {
                        setActiveTab(activeKey as string)
                    }}
                    fill='fixed'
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
                        <div style={{ display: activeTab === 'general' ? 'block' : 'none' }}>
                            <FormItem name='i18n' label={t('i18n')}>
                                <Ii18nSelector onBlur={onBlur} />
                            </FormItem>
                            <FormItem name='provider' label={t('Default service provider')} required>
                                <ProviderSelector />
                            </FormItem>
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
                                <FormItem name='claudeThinking' label={t('Enable Extended Thinking')}>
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
                                        </div>
                                    }
                                >
                                    <Input type='password' size='compact' name='apiKey' onBlur={onBlur} />
                                </FormItem>
                                <FormItem
                                    name='noModelsAPISupport'
                                    label={t('No models API support')}
                                    caption={t(
                                        "Some providers claiming to be compatible with OpenAI's API do not actually support OpenAI's standard model API. Therefore, we have no choice but to offer this option. If you choose this option (and then need to click the save button), we will not attempt to dynamically fetch the latest model list from the model API, but will only use a fixed model list and custom models."
                                    )}
                                >
                                    <MyCheckbox onBlur={onBlur} />
                                </FormItem>
                                <FormItem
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
                            <FormItem
                                name='thinkingEnabled'
                                label={t('Enable Thinking')}
                                caption={t(
                                    'Disable thinking for faster translations. Reasoning models think by default, which significantly slows down simple tasks.'
                                )}
                            >
                                <MyCheckbox onBlur={onBlur} />
                            </FormItem>
                            <FormItem name='defaultTranslateMode' label={t('Default Action')}>
                                <TranslateModeSelector onBlur={onBlur} />
                            </FormItem>
                            <FormItem name='defaultTargetLanguage' label={t('Default target language')}>
                                <LanguageSelector onBlur={onBlur} />
                            </FormItem>
                            <FormItem
                                name='preferredLanguages'
                                label={t('Dropdown languages')}
                                caption={t('Select the languages shown in the translator dropdown menus.')}
                            >
                                <PreferredLanguagesSelector onBlur={onBlur} />
                            </FormItem>
                            <FormItem name='themeType' label={t('Theme')}>
                                <ThemeTypeSelector onBlur={onBlur} />
                            </FormItem>
                            <FormItem
                                name='fontSize'
                                label={t('Font size')}
                                caption={t('Controls the font size of the input box and the translation text.')}
                            >
                                <NumberInput size='compact' min={8} max={40} step={1} />
                            </FormItem>
                            <FormItem
                                name='uiFontSize'
                                label={t('UI font size')}
                                caption={t('Controls the font size of the app interface (toolbar, menus, labels).')}
                            >
                                <NumberInput size='compact' min={8} max={24} step={1} />
                            </FormItem>
                            <FormItem name='alwaysShowIcons' label={t('Show icon when text is selected')}>
                                <MyCheckbox onBlur={onBlur} />
                            </FormItem>
                            <FormItem name='autoTranslate' label={t('Auto Translate')}>
                                <AutoTranslateCheckbox onBlur={onBlur} />
                            </FormItem>
                            <FormItem name='selectInputElementsText' label={t('Word selection in input')}>
                                <SelectInputElementsCheckbox onBlur={onBlur} />
                            </FormItem>
                        </div>
                        <div style={{ display: activeTab === 'shortcuts' ? 'block' : 'none' }}>
                            <FormItem name='hotkey' label={t('Hotkey')}>
                                <HotkeyRecorder onBlur={onBlur} testId='hotkey-recorder' />
                            </FormItem>
                        </div>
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
        </div>
    )
}
