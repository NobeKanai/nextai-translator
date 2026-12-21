import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Modal, ModalBody, ModalHeader } from 'baseui-sd/modal'
import { Input } from 'baseui-sd/input'
import { Select, Value, Option } from 'baseui-sd/select'
import { Button } from 'baseui-sd/button'
import { Checkbox } from 'baseui-sd/checkbox'
import { createUseStyles } from 'react-jss'
import { useTranslation } from 'react-i18next'
import { useTheme } from '../hooks/useTheme'
import { HistoryItem } from '../internal-services/db'
import { historyService } from '../services/history'
import { useLiveQuery } from 'dexie-react-hooks'
import { Tooltip } from './Tooltip'
import { LuStar, LuStarOff } from 'react-icons/lu'
import { RxTrash, RxCopy } from 'react-icons/rx'
import { MdReplay } from 'react-icons/md'
import color from 'color'
import toast from 'react-hot-toast/headless'
import { builtinActionModes } from '../constants'
import { TranslateMode } from '../translate'

interface TranslationHistoryProps {
    isOpen: boolean
    activeMode?: TranslateMode
    onClose: () => void
    onRestore: (item: HistoryItem) => void
}

const useStyles = createUseStyles({
    body: {
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        maxHeight: '70vh',
        width: 'min(720px, 90vw)',
    },
    controls: {
        display: 'grid',
        gridTemplateColumns: '1fr 220px auto',
        gap: '12px',
        alignItems: 'center',
    },
    historyList: {
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        overflowY: 'auto',
        paddingRight: '4px',
    },
    historyItem: {
        borderRadius: '12px',
        padding: '12px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
    },
    historyMeta: {
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: '12px',
        gap: '8px',
        flexWrap: 'wrap',
    },
    historyText: {
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
    },
    historyTextLabel: {
        fontSize: '11px',
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        fontWeight: 600,
    },
    historyTextBlock: {
        fontSize: '14px',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
    },
    historyActions: {
        display: 'flex',
        flexDirection: 'row',
        gap: '8px',
        alignItems: 'center',
        flexWrap: 'wrap',
    },
    divider: {
        height: '1px',
        opacity: 0.4,
        borderRadius: '1px',
    },
    empty: {
        fontSize: '14px',
        textAlign: 'center',
        padding: '32px 0',
    },
})

const ALL_MODES_OPTION_ID = '__all__'

function useModeOptions(t: (key: string) => string): Option[] {
    return useMemo(() => {
        const base: Option = {
            id: ALL_MODES_OPTION_ID,
            label: t('All Actions'),
        }
        return [
            base,
            ...builtinActionModes.map((action) => ({
                id: action.mode,
                label: t(action.name),
            })),
        ]
    }, [t])
}

export function TranslationHistory(props: TranslationHistoryProps) {
    const { isOpen, onClose, activeMode, onRestore } = props
    const isActive = isOpen
    const { t } = useTranslation()
    const { theme, themeType } = useTheme()
    const styles = useStyles()
    const searchInputRef = useRef<HTMLInputElement>(null)
    const [search, setSearch] = useState('')
    const [favoritesOnly, setFavoritesOnly] = useState(false)
    const modeOptions = useModeOptions(t)
    const [selectedMode, setSelectedMode] = useState<string>(ALL_MODES_OPTION_ID)
    const selectedModeOption = useMemo(() => {
        return modeOptions.find((option) => option.id === selectedMode) ?? modeOptions[0]
    }, [modeOptions, selectedMode])
    const selectValue: Value = selectedModeOption ? [selectedModeOption] : []

    useEffect(() => {
        if (!isActive) {
            return
        }
        const timer = window.setTimeout(() => {
            searchInputRef.current?.focus()
        }, 120)
        return () => {
            window.clearTimeout(timer)
        }
    }, [isActive])

    useEffect(() => {
        if (isOpen) {
            return
        }
        setSearch('')
        setFavoritesOnly(false)
        setSelectedMode(ALL_MODES_OPTION_ID)
    }, [isOpen])

    const historyItems = useLiveQuery(
        () => {
            if (!isActive) {
                return []
            }
            return historyService.list({
                search,
                favoritesOnly,
                limit: 200,
                actionMode: selectedMode === ALL_MODES_OPTION_ID ? undefined : (selectedMode as TranslateMode),
            })
        },
        [isActive, search, favoritesOnly, selectedMode],
        []
    )

    const handleRestore = useCallback(
        (item: HistoryItem) => {
            onRestore(item)
        },
        [onRestore]
    )

    const onToggleFavorite = async (item: HistoryItem) => {
        if (item.id === undefined) {
            return
        }
        await historyService.updateFavorite(item.id, !item.favorite)
    }

    const onDelete = async (item: HistoryItem) => {
        if (item.id === undefined) {
            return
        }
        await historyService.delete(item.id)
    }

    const onClear = async () => {
        if (!historyItems?.length) {
            return
        }
        const confirmed = window.confirm(t('Clear All History?'))
        if (!confirmed) {
            return
        }
        await historyService.clear()
    }

    const formatTimestamp = (timestamp: number) => {
        try {
            return new Intl.DateTimeFormat(undefined, {
                dateStyle: 'medium',
                timeStyle: 'short',
            }).format(new Date(timestamp))
        } catch {
            return new Date(timestamp).toLocaleString()
        }
    }

    const historyCountLabel = historyItems?.length ? ` (${historyItems.length})` : ''
    const headerTitle = (
        <>
            {t('History')}
            {historyCountLabel}
        </>
    )

    const renderControls = (styleOverride?: React.CSSProperties) => (
        <div className={styles.controls} style={styleOverride}>
            <Input
                inputRef={searchInputRef}
                value={search}
                clearable
                placeholder={t('Search History')}
                size='compact'
                onChange={(e) => setSearch(e.currentTarget.value)}
                onClear={() => setSearch('')}
            />
            <Select
                size='compact'
                clearable={false}
                options={modeOptions}
                value={selectValue}
                onChange={({ value }) => {
                    const nextId = String(value[0]?.id ?? ALL_MODES_OPTION_ID)
                    setSelectedMode((current) => (current === nextId ? current : nextId))
                }}
            />
            <Checkbox checked={favoritesOnly} onChange={(event) => setFavoritesOnly(event.currentTarget.checked)}>
                {t('Favorites Only')}
            </Checkbox>
        </div>
    )

    const bodyContent = (
        <div className={styles.body}>
            {isActive ? renderControls() : null}
            <div className={styles.historyList}>
                {isActive && historyItems && historyItems.length > 0 ? (
                    historyItems.map((item) => {
                        const matchedAction = builtinActionModes.find((action) => action.mode === item.actionMode)
                        const isActiveAction = activeMode !== undefined && matchedAction?.mode === activeMode
                        const borderColor = isActiveAction ? theme.colors.accent : theme.colors.borderOpaque
                        const backgroundColor =
                            themeType === 'dark'
                                ? color(theme.colors.backgroundPrimary)
                                      .lighten(isActiveAction ? 0.3 : 0.15)
                                      .alpha(0.85)
                                      .string()
                                : color(theme.colors.backgroundSecondary)
                                      .lighten(isActiveAction ? 0.05 : 0)
                                      .alpha(isActiveAction ? 1 : 0.9)
                                      .string()
                        return (
                            <div
                                key={item.id}
                                className={styles.historyItem}
                                style={{
                                    border: `1px solid ${borderColor}`,
                                    background: backgroundColor,
                                    cursor: 'pointer',
                                }}
                                role='button'
                                tabIndex={0}
                                onClick={() => {
                                    void handleRestore(item)
                                }}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter' || event.key === ' ') {
                                        event.preventDefault()
                                        void handleRestore(item)
                                    }
                                }}
                            >
                                <div className={styles.historyMeta} style={{ color: theme.colors.contentSecondary }}>
                                    <div>
                                        {formatTimestamp(item.updatedAt)}
                                        {matchedAction ? ` · ${t(matchedAction.name)}` : ''}
                                    </div>
                                    <div className={styles.historyActions}>
                                        <Tooltip
                                            content={item.favorite ? t('Remove from favorites') : t('Add to favorites')}
                                            placement='bottom'
                                        >
                                            <Button
                                                size='mini'
                                                kind='tertiary'
                                                onClick={(event) => {
                                                    event.stopPropagation()
                                                    void onToggleFavorite(item)
                                                }}
                                                overrides={{
                                                    BaseButton: {
                                                        style: { paddingLeft: '6px', paddingRight: '6px' },
                                                    },
                                                }}
                                            >
                                                {item.favorite ? <LuStar size={16} /> : <LuStarOff size={16} />}
                                            </Button>
                                        </Tooltip>
                                        <Tooltip content={t('Restore')} placement='bottom'>
                                            <Button
                                                size='mini'
                                                kind='secondary'
                                                onClick={(event) => {
                                                    event.stopPropagation()
                                                    void handleRestore(item)
                                                }}
                                                overrides={{
                                                    BaseButton: {
                                                        style: { paddingLeft: '6px', paddingRight: '6px' },
                                                    },
                                                }}
                                            >
                                                <MdReplay size={16} />
                                            </Button>
                                        </Tooltip>
                                        <Tooltip content={t('Copy to clipboard')} placement='bottom'>
                                            <Button
                                                size='mini'
                                                kind='tertiary'
                                                onClick={async (event) => {
                                                    event.stopPropagation()
                                                    try {
                                                        if (!navigator?.clipboard?.writeText) {
                                                            throw new Error('Clipboard API unavailable')
                                                        }
                                                        await navigator.clipboard.writeText(item.translatedText)
                                                        toast(t('Copy to clipboard'), {
                                                            duration: 3000,
                                                            icon: '👏',
                                                        })
                                                    } catch (error) {
                                                        console.error(error)
                                                        toast(t('Copy failed'), {
                                                            duration: 3000,
                                                            icon: '⚠️',
                                                        })
                                                    }
                                                }}
                                                overrides={{
                                                    BaseButton: {
                                                        style: { paddingLeft: '6px', paddingRight: '6px' },
                                                    },
                                                }}
                                            >
                                                <RxCopy size={16} />
                                            </Button>
                                        </Tooltip>
                                        <Tooltip content={t('Delete')} placement='bottom'>
                                            <Button
                                                size='mini'
                                                kind='tertiary'
                                                onClick={(event) => {
                                                    event.stopPropagation()
                                                    void onDelete(item)
                                                }}
                                                overrides={{
                                                    BaseButton: {
                                                        style: { paddingLeft: '6px', paddingRight: '6px' },
                                                    },
                                                }}
                                            >
                                                <RxTrash size={16} />
                                            </Button>
                                        </Tooltip>
                                    </div>
                                </div>
                                <div className={styles.historyText}>
                                    <div
                                        className={styles.historyTextLabel}
                                        style={{ color: theme.colors.contentTertiary }}
                                    >
                                        {t('Original Text')}
                                    </div>
                                    <div
                                        className={styles.historyTextBlock}
                                        style={{ color: theme.colors.contentPrimary }}
                                    >
                                        {item.text}
                                    </div>
                                </div>
                                <div className={styles.divider} style={{ background: theme.colors.borderOpaque }} />
                                <div className={styles.historyText}>
                                    <div
                                        className={styles.historyTextLabel}
                                        style={{ color: theme.colors.contentTertiary }}
                                    >
                                        {t('Translation')}
                                    </div>
                                    <div
                                        className={styles.historyTextBlock}
                                        style={{ color: theme.colors.contentPrimary }}
                                    >
                                        {item.translatedText}
                                    </div>
                                </div>
                            </div>
                        )
                    })
                ) : isActive ? (
                    <div className={styles.empty} style={{ color: theme.colors.contentSecondary }}>
                        {t('No History Yet')}
                    </div>
                ) : null}
            </div>
            <div className={styles.historyActions} style={{ justifyContent: 'flex-start' }}>
                <Button size='compact' kind='tertiary' onClick={onClose}>
                    {t('Close')}
                </Button>
                <Button size='compact' kind='secondary' onClick={onClear} disabled={!isActive || !historyItems?.length}>
                    {t('Clear History')}
                </Button>
            </div>
        </div>
    )

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            closeable
            animate
            size='default'
            overrides={{
                Dialog: {
                    style: {
                        width: 'auto',
                    },
                },
            }}
        >
            <ModalHeader>{headerTitle}</ModalHeader>
            <ModalBody>{bodyContent}</ModalBody>
        </Modal>
    )
}
