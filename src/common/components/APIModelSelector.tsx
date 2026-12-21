import React, { useCallback, useEffect, useId, useMemo, useReducer, useRef, useState } from 'react'
import { Button } from 'baseui-sd/button'
import { Input } from 'baseui-sd/input'
import { createUseStyles } from 'react-jss'
import { useTranslation } from 'react-i18next'
import { IoChevronDown, IoRefreshSharp } from 'react-icons/io5'
import { CUSTOM_MODEL_ID } from '../constants'
import { Provider, getEngine } from '../engines'
import { IModel } from '../engines/interfaces'
import { useTheme } from '../hooks/useTheme'
import { OPENAI_PREFERRED_DEFAULT_MODEL } from '../openai-api-path'
import { IThemedStyleProps } from '../types'
import { filterModelOptions, sortModelOptions } from './model-option-filter'

export interface APIModelSelectorProps {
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
    isCustomEntry?: boolean
}

const useStyles = createUseStyles({
    row: {
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: '4px',
    },
    combobox: {
        position: 'relative',
        flex: 1,
        minWidth: 0,
    },
    toggleButton: (props: IThemedStyleProps) => ({
        'display': 'flex',
        'alignItems': 'center',
        'justifyContent': 'center',
        'border': 'none',
        'background': 'transparent',
        'padding': '0 2px',
        'cursor': 'pointer',
        'color': props.theme.colors.contentSecondary,
        '&:hover': {
            color: props.theme.colors.contentPrimary,
        },
    }),
    dropdown: (props: IThemedStyleProps) => ({
        'position': 'absolute',
        'top': 'calc(100% + 4px)',
        'left': 0,
        'right': 0,
        'zIndex': 1005,
        'maxHeight': '280px',
        'overflowY': 'auto',
        'background': props.theme.colors.backgroundPrimary,
        'border': `1px solid ${props.theme.colors.borderOpaque}`,
        'borderRadius': '4px',
        'boxShadow': props.theme.lighting.shadow600,
        'padding': '4px 0',
        'margin': 0,
        'listStyle': 'none',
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
        '@supports not selector(::-webkit-scrollbar)': {
            scrollbarWidth: 'thin',
            scrollbarColor:
                props.themeType === 'dark'
                    ? 'rgba(255, 255, 255, 0.25) transparent'
                    : 'rgba(0, 0, 0, 0.22) transparent',
        },
    }),
    option: (props: IThemedStyleProps) => ({
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
        padding: '6px 12px',
        cursor: 'pointer',
        color: props.theme.colors.contentPrimary,
        fontSize: '14px',
        lineHeight: '1.4',
    }),
    optionHighlighted: (props: IThemedStyleProps) => ({
        backgroundColor: props.theme.colors.backgroundTertiary,
    }),
    optionSelected: {
        fontWeight: 600,
    },
    optionDescription: (props: IThemedStyleProps) => ({
        fontSize: '12px',
        color: props.theme.colors.contentTertiary,
    }),
    emptyOption: (props: IThemedStyleProps) => ({
        padding: '8px 12px',
        fontSize: '13px',
        color: props.theme.colors.contentTertiary,
    }),
})

export function APIModelSelector({
    currentProvider,
    provider,
    apiKey,
    value,
    onChange,
    onBlur,
}: APIModelSelectorProps) {
    const { t } = useTranslation()
    const { theme, themeType } = useTheme()
    const styles = useStyles({ theme, themeType })
    const listboxId = useId()
    const inputRef = useRef<HTMLInputElement>(null)
    const optionRefs = useRef<(HTMLLIElement | null)[]>([])

    const formatDisplayValue = useCallback(
        (modelValue?: string) => {
            if (!modelValue) return ''
            return modelValue === CUSTOM_MODEL_ID ? t('Custom Model Name') : modelValue
        },
        [t]
    )

    const [isLoading, setIsLoading] = useState(false)
    const [options, setOptions] = useState<APIModelOption[]>([])
    const [errMsg, setErrMsg] = useState<string>()
    const [refreshFlag, refresh] = useReducer((x: number) => x + 1, 0)

    const [inputText, setInputText] = useState(() => formatDisplayValue(value))
    const [isOpen, setIsOpen] = useState(false)
    const [isFiltering, setIsFiltering] = useState(false)
    const [highlightedIndex, setHighlightedIndex] = useState(-1)

    const prevValueRef = useRef(value)
    const userEditedRef = useRef(false)

    // Sync local text only when `value` actually changes from outside (e.g., provider switch, sync, fallback).
    useEffect(() => {
        if (value !== prevValueRef.current) {
            prevValueRef.current = value
            setInputText(formatDisplayValue(value))
            setIsFiltering(false)
        }
    }, [formatDisplayValue, value])

    useEffect(() => {
        userEditedRef.current = false
    }, [provider])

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
        if (provider !== currentProvider || options.length === 0 || value || userEditedRef.current) {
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

    const dropdownItems = useMemo<APIModelOption[]>(() => {
        const base = isFiltering ? filterModelOptions(ordered, inputText) : ordered
        const trimmed = inputText.trim()
        if (
            isFiltering &&
            trimmed &&
            !ordered.some((opt) => opt.id.toLowerCase() === trimmed.toLowerCase()) &&
            trimmed !== t('Custom Model Name')
        ) {
            return [
                ...base,
                {
                    id: trimmed,
                    name: t('Use {{model}}', { model: trimmed }),
                    isCustomEntry: true,
                },
            ]
        }
        return base
    }, [inputText, isFiltering, ordered, t])

    useEffect(() => {
        if (highlightedIndex >= 0) {
            optionRefs.current[highlightedIndex]?.scrollIntoView?.({ block: 'nearest' })
        }
    }, [highlightedIndex])

    const selectOption = useCallback(
        (option: APIModelOption) => {
            const nextValue = option.id
            setInputText(formatDisplayValue(nextValue))
            setIsFiltering(false)
            setIsOpen(false)
            setHighlightedIndex(-1)
            onChange?.(nextValue)
        },
        [formatDisplayValue, onChange]
    )

    const commitTypedValue = useCallback(() => {
        if (!isFiltering) return
        const trimmed = inputText.trim()
        if (!trimmed) {
            return
        }
        const exactMatch = ordered.find((opt) => opt.id === trimmed)
        const nextValue = exactMatch ? exactMatch.id : trimmed
        setInputText(formatDisplayValue(nextValue))
        setIsFiltering(false)
        if (nextValue !== value) {
            onChange?.(nextValue)
        }
    }, [formatDisplayValue, inputText, isFiltering, onChange, ordered, value])

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault()
            if (!isOpen) {
                setIsOpen(true)
                setHighlightedIndex(dropdownItems.length > 0 ? 0 : -1)
            } else if (dropdownItems.length > 0) {
                setHighlightedIndex((prev) => (prev + 1) % dropdownItems.length)
            }
            return
        }
        if (e.key === 'ArrowUp') {
            e.preventDefault()
            if (!isOpen) {
                setIsOpen(true)
                setHighlightedIndex(dropdownItems.length > 0 ? dropdownItems.length - 1 : -1)
            } else if (dropdownItems.length > 0) {
                setHighlightedIndex((prev) => (prev <= 0 ? dropdownItems.length - 1 : prev - 1))
            }
            return
        }
        if (e.key === 'Escape') {
            if (isOpen) {
                e.preventDefault()
                setIsOpen(false)
                setHighlightedIndex(-1)
            }
            return
        }
        if (e.key === 'Enter' && isOpen) {
            e.preventDefault()
            if (highlightedIndex >= 0 && dropdownItems[highlightedIndex]) {
                selectOption(dropdownItems[highlightedIndex])
            } else {
                commitTypedValue()
                setIsOpen(false)
                setHighlightedIndex(-1)
            }
        }
    }

    return (
        <div>
            <div className={styles.row}>
                <div className={styles.combobox}>
                    <Input
                        inputRef={inputRef}
                        size='compact'
                        autoComplete='off'
                        placeholder={t('Search or enter a model ID')}
                        value={inputText}
                        onFocus={() => {
                            setIsOpen(true)
                            setHighlightedIndex(-1)
                        }}
                        onChange={(e) => {
                            userEditedRef.current = true
                            setInputText(e.currentTarget.value)
                            setIsFiltering(true)
                            setIsOpen(true)
                            setHighlightedIndex(-1)
                        }}
                        onKeyDown={handleKeyDown}
                        onBlur={() => {
                            setIsOpen(false)
                            setHighlightedIndex(-1)
                            commitTypedValue()
                            onBlur?.()
                        }}
                        overrides={{
                            Input: {
                                props: {
                                    'role': 'combobox',
                                    'aria-expanded': isOpen,
                                    'aria-controls': listboxId,
                                    'aria-autocomplete': 'list',
                                },
                            },
                        }}
                        endEnhancer={
                            <button
                                type='button'
                                tabIndex={-1}
                                aria-label={t('Model list')}
                                className={styles.toggleButton}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                    if (isOpen) {
                                        setIsOpen(false)
                                    } else {
                                        setIsOpen(true)
                                        inputRef.current?.focus()
                                    }
                                }}
                            >
                                <IoChevronDown size={14} />
                            </button>
                        }
                    />
                    {isOpen && (dropdownItems.length > 0 || isLoading) && (
                        <ul
                            id={listboxId}
                            role='listbox'
                            className={styles.dropdown}
                            onMouseDown={(e) => e.preventDefault()}
                        >
                            {isLoading && dropdownItems.length === 0 ? (
                                <li className={styles.emptyOption}>Loading...</li>
                            ) : (
                                dropdownItems.map((option, idx) => {
                                    const isHighlighted = idx === highlightedIndex
                                    const isSelected = !option.isCustomEntry && option.id === value
                                    return (
                                        <li
                                            key={option.isCustomEntry ? `__use__:${option.id}` : option.id}
                                            ref={(el) => {
                                                optionRefs.current[idx] = el
                                            }}
                                            role='option'
                                            aria-selected={isSelected}
                                            className={[
                                                styles.option,
                                                isHighlighted ? styles.optionHighlighted : '',
                                                isSelected ? styles.optionSelected : '',
                                            ]
                                                .filter(Boolean)
                                                .join(' ')}
                                            onMouseEnter={() => setHighlightedIndex(idx)}
                                            onClick={() => selectOption(option)}
                                        >
                                            <div>{option.name}</div>
                                            {option.description && (
                                                <div className={styles.optionDescription}>{option.description}</div>
                                            )}
                                        </li>
                                    )
                                })
                            )}
                        </ul>
                    )}
                </div>
                <Button
                    type='button'
                    size='compact'
                    kind='secondary'
                    isLoading={isLoading}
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
