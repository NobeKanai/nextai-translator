import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from 'baseui-sd/button'
import { FormControl } from 'baseui-sd/form-control'
import { Input } from 'baseui-sd/input'
import { Select } from 'baseui-sd/select'
import { createUseStyles } from 'react-jss'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { IoAlertCircle, IoCheckmark, IoCheckmarkCircle, IoSyncOutline } from 'react-icons/io5'
import { useTheme } from '../hooks/useTheme'
import { IThemedStyleProps } from '../types'
import { getBrowser } from '../utils'
import {
    type ConflictPreference,
    type SettingsChanges,
    type WebDAVConnection,
    SyncConflict,
    SyncError,
    validateWebDAVConnection,
} from '../webdav-sync'
import {
    type WebDAVInterval,
    getWebDAVState,
    nextWebDAVRun,
    readLegacyWebDAVState,
    saveWebDAVState,
    syncWebDAV,
    webdavOrigin,
    WEBDAV_ALARM,
    WEBDAV_INTERVALS,
    withWebDAVLock,
} from '../webdav-schedule'

const emptyConnection: WebDAVConnection = { url: '', username: '', password: '' }

interface Props {
    disabled: boolean
    applySettings: (settings: SettingsChanges) => Promise<void>
}

const useStyles = createUseStyles({
    'actionRow': {
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '10px',
        marginTop: '14px',
    },
    'statusGroup': {
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        minWidth: 0,
        flex: '1 1 200px',
    },
    'statusLine': {
        'margin': 0,
        'display': 'inline-flex',
        'alignItems': 'center',
        'gap': '6px',
        'fontSize': '12px',
        'lineHeight': '1.4',
        'animation': '$statusFadeIn 180ms ease-out',
        '@media (prefers-reduced-motion: reduce)': {
            animation: 'none',
        },
    },
    'statusConfirmed': (props: IThemedStyleProps) => ({
        color: props.theme.colors.contentPrimary,
        fontWeight: 500,
    }),
    'statusMuted': (props: IThemedStyleProps) => ({
        color: props.theme.colors.contentTertiary,
    }),
    'statusWarning': (props: IThemedStyleProps) => ({
        color: props.themeType === 'dark' ? '#FCD34D' : '#B45309',
        fontWeight: 500,
    }),
    'statusError': (props: IThemedStyleProps) => ({
        color: props.themeType === 'dark' ? '#FCA5A5' : '#DC2626',
        fontWeight: 500,
    }),
    'warningDot': (props: IThemedStyleProps) => ({
        width: '7px',
        height: '7px',
        borderRadius: '50%',
        flexShrink: 0,
        backgroundColor: props.themeType === 'dark' ? '#F59E0B' : '#D97706',
    }),
    'timestamp': (props: IThemedStyleProps) => ({
        margin: 0,
        fontSize: '12px',
        color: props.theme.colors.contentTertiary,
    }),
    'conflictBox': (props: IThemedStyleProps) => ({
        marginTop: '12px',
        padding: '10px 12px',
        borderRadius: '4px',
        border: `1px solid ${props.theme.colors.borderOpaque}`,
        backgroundColor: props.theme.colors.backgroundSecondary,
    }),
    'conflictList': (props: IThemedStyleProps) => ({
        margin: '0 0 10px 0',
        paddingInlineStart: '18px',
        fontSize: '12px',
        color: props.theme.colors.contentSecondary,
    }),
    '@keyframes statusFadeIn': {
        from: {
            opacity: 0,
            transform: 'translateY(2px)',
        },
        to: {
            opacity: 1,
            transform: 'translateY(0)',
        },
    },
})

export function WebDAVSettings({ disabled, applySettings }: Props) {
    const { t } = useTranslation()
    const { theme, themeType } = useTheme()
    const styles = useStyles({ theme, themeType })
    const isDark = themeType === 'dark'

    const saved = useLiveQuery(async () => (await getWebDAVState()) ?? readLegacyWebDAVState() ?? null)
    const [draft, setDraft] = useState<Partial<WebDAVConnection>>({})
    const [loading, setLoading] = useState(false)
    const [showSyncedConfirm, setShowSyncedConfirm] = useState(false)
    const [enableInterval, setEnableInterval] = useState<WebDAVInterval>()
    const [message, setMessage] = useState<SyncError | SyncConflict | 'synced'>()
    const [permissions, setPermissions] = useState<typeof import('webextension-polyfill')['permissions']>()
    const running = useRef(false)
    const syncedTimerRef = useRef<number | null>(null)
    const schedule = saved?.schedule

    const clearSyncedTimer = useCallback(() => {
        if (syncedTimerRef.current !== null) {
            window.clearTimeout(syncedTimerRef.current)
            syncedTimerRef.current = null
        }
    }, [])

    useEffect(() => {
        return () => clearSyncedTimer()
    }, [clearSyncedTimer])

    const triggerSyncedConfirm = useCallback(() => {
        clearSyncedTimer()
        setShowSyncedConfirm(true)
        syncedTimerRef.current = window.setTimeout(() => {
            setShowSyncedConfirm(false)
            syncedTimerRef.current = null
        }, 2500)
    }, [clearSyncedTimer])

    const intervalOptions = [
        { id: undefined, label: t('Off') },
        ...WEBDAV_INTERVALS.map((minutes) => ({
            id: minutes,
            label: minutes === 60 ? t('1 hour') : t('{{minutes}} min', { minutes }),
        })),
    ]
    const connection = {
        ...emptyConnection,
        url: saved?.url ?? '',
        username: saved?.username ?? '',
        ...(schedule ? { password: schedule.password } : draft),
    }

    useEffect(() => {
        // Resolve the module before the click so the permission prompt can use the browser's user gesture.
        import('webextension-polyfill').then(({ default: browser }) => setPermissions(() => browser.permissions))
    }, [])

    const run = async (operation: () => Promise<void>) => {
        if (running.current) return
        running.current = true
        clearSyncedTimer()
        setShowSyncedConfirm(false)
        setLoading(true)
        setMessage(undefined)
        try {
            await operation()
        } catch (error) {
            setMessage(error instanceof SyncError || error instanceof SyncConflict ? error : new SyncError('storage'))
        } finally {
            running.current = false
            setLoading(false)
        }
    }

    const updateAlarm = async (minutes?: WebDAVInterval) => {
        const { default: browser } = await import('webextension-polyfill')
        if (minutes) {
            browser.alarms.create(WEBDAV_ALARM, { periodInMinutes: minutes })
        } else {
            await browser.alarms.clear(WEBDAV_ALARM)
        }
    }

    const sync = (preference?: ConflictPreference, minutes?: WebDAVInterval) =>
        run(async () => {
            setEnableInterval(minutes)
            const url = validateWebDAVConnection(connection)
            const origins = [webdavOrigin(url)]
            if (!(await permissions?.request({ origins }).catch(() => false))) {
                throw new SyncError('permission')
            }
            const resolution =
                preference && message instanceof SyncConflict ? { preference, snapshot: message.snapshot } : undefined
            await withWebDAVLock(async () => {
                const current = (await getWebDAVState()) ?? readLegacyWebDAVState()
                const active = current?.schedule
                if (
                    active &&
                    (current.url !== url.href ||
                        current.username !== connection.username ||
                        active.password !== connection.password)
                ) {
                    throw new SyncError('local-changed')
                }
                const platform = { storage: (await getBrowser()).storage.sync, fetch: window.fetch.bind(window) }
                const baseline = await syncWebDAV(platform, connection, current, resolution, applySettings)
                const nextSchedule = minutes
                    ? {
                          interval: minutes,
                          password: connection.password,
                          nextRunAt: nextWebDAVRun(minutes),
                      }
                    : active
                if (minutes) await updateAlarm(minutes)
                await saveWebDAVState({
                    url: url.href,
                    username: connection.username,
                    baseline,
                    schedule: nextSchedule,
                    lastSuccess: Date.now(),
                })
                setDraft(minutes || active ? {} : { password: connection.password })
                setMessage('synced')
                triggerSyncedConfirm()
            })
        })

    const changeSchedule = (minutes?: WebDAVInterval) =>
        run(() =>
            withWebDAVLock(async () => {
                const current = await getWebDAVState()
                if (!current?.schedule) return
                const nextSchedule = minutes
                    ? { ...current.schedule, interval: minutes, nextRunAt: nextWebDAVRun(minutes) }
                    : undefined
                if (minutes) await updateAlarm(minutes)
                await saveWebDAVState({
                    ...current,
                    schedule: nextSchedule,
                    failure: minutes ? current.failure : undefined,
                })
                if (!minutes) await updateAlarm()
                setDraft({})
            })
        )

    const edit = (field: keyof WebDAVConnection, value: string) => {
        clearSyncedTimer()
        setShowSyncedConfirm(false)
        setMessage(undefined)
        setDraft((previous) => ({ ...previous, [field]: value }))
    }

    const failure = message instanceof SyncError ? message : saved?.failure
    const inputsDisabled = loading || saved === undefined || Boolean(schedule)
    const syncDisabled = disabled || saved === undefined || !permissions

    const messages: Record<string, string> = {
        'url': t('Enter an HTTPS WebDAV directory URL.'),
        'credentials': t('Enter valid WebDAV credentials.'),
        'permission': t('Allow access to this WebDAV host to sync settings.'),
        'conflict': t(
            'Some settings changed on both devices. Choose which values to keep for the conflicting settings.'
        ),
        'conflict-changed': t('Settings changed after the conflict was shown. Sync again to review the new conflicts.'),
        'unauthorized': t('WebDAV rejected the credentials. Check the username and app password.'),
        'missing-folder': t('Use a WebDAV directory that exists and allows writing, then sync again.'),
        'create-folder': t('Could not create the app folder on WebDAV (HTTP {{status}}).', {
            status: failure?.status,
        }),
        'etag': t('This WebDAV server must return a strong ETag to update an existing settings file.'),
        'file': t('Unable to read the settings file. Verify the file format.'),
        'http': t('WebDAV returned HTTP {{status}}.', {
            status: failure?.status,
        }),
        'network': t('Unable to reach the WebDAV file. Check the URL and connection.'),
        'timeout': t('The WebDAV request timed out.'),
        'remote-changed': t('The WebDAV file changed during sync. Sync again to load the latest version.'),
        'local-changed': t('Local settings changed during sync. Sync again to include the latest changes.'),
        'size': t('The WebDAV settings file exceeds the size limit.'),
        'storage': t('Unable to save synced settings on this device.'),
    }
    const conflict = message instanceof SyncConflict ? message : undefined
    const intervalSelectOptions = intervalOptions.map((option) => ({
        id: option.id === undefined ? 'off' : String(option.id),
        label: option.label,
    }))
    const selectedIntervalId = schedule?.interval === undefined ? 'off' : String(schedule.interval)
    const fieldLabel = (text: string) => (
        <div style={{ flexShrink: 0, padding: '0.25em 0', fontSize: '1.2em', fontWeight: 600 }}>{text}</div>
    )

    const statusText = conflict
        ? messages.conflict
        : failure?.code === 'conflict'
        ? t('Automatic sync found a conflict. Select Sync now to review it.')
        : failure
        ? messages[failure.code]
        : message === 'synced'
        ? t('Settings synced.')
        : ''

    const statusKind: 'conflict' | 'error' | 'synced' | 'syncing' | 'none' = loading
        ? 'syncing'
        : conflict || failure?.code === 'conflict'
        ? 'conflict'
        : failure
        ? 'error'
        : message === 'synced'
        ? 'synced'
        : 'none'

    const syncButtonStyle = (() => {
        const base = {
            minWidth: '108px',
            borderTopWidth: '1px',
            borderRightWidth: '1px',
            borderBottomWidth: '1px',
            borderLeftWidth: '1px',
            borderTopStyle: 'solid',
            borderRightStyle: 'solid',
            borderBottomStyle: 'solid',
            borderLeftStyle: 'solid',
            transitionProperty: 'background-color, color, border-color',
            transitionDuration: '180ms',
            transitionTimingFunction: 'ease',
        } as const

        if (showSyncedConfirm) {
            return isDark
                ? {
                      ...base,
                      'backgroundColor': 'rgba(255, 255, 255, 0.08)',
                      'borderTopColor': 'rgba(255, 255, 255, 0.26)',
                      'borderRightColor': 'rgba(255, 255, 255, 0.26)',
                      'borderBottomColor': 'rgba(255, 255, 255, 0.26)',
                      'borderLeftColor': 'rgba(255, 255, 255, 0.26)',
                      'color': theme.colors.contentPrimary,
                      ':hover': { backgroundColor: 'rgba(255, 255, 255, 0.14)' },
                      ':active': { backgroundColor: 'rgba(255, 255, 255, 0.18)' },
                  }
                : {
                      ...base,
                      'backgroundColor': theme.colors.backgroundSecondary,
                      'borderTopColor': '#C8C8C8',
                      'borderRightColor': '#C8C8C8',
                      'borderBottomColor': '#C8C8C8',
                      'borderLeftColor': '#C8C8C8',
                      'color': theme.colors.contentPrimary,
                      ':hover': { backgroundColor: theme.colors.backgroundTertiary },
                      ':active': { backgroundColor: theme.colors.borderOpaque },
                  }
        }

        return isDark
            ? {
                  ...base,
                  'backgroundColor': 'rgba(255, 255, 255, 0.2)',
                  'borderTopColor': 'rgba(255, 255, 255, 0.3)',
                  'borderRightColor': 'rgba(255, 255, 255, 0.3)',
                  'borderBottomColor': 'rgba(255, 255, 255, 0.3)',
                  'borderLeftColor': 'rgba(255, 255, 255, 0.3)',
                  'color': theme.colors.contentPrimary,
                  ':hover': { backgroundColor: 'rgba(255, 255, 255, 0.26)' },
                  ':active': { backgroundColor: 'rgba(255, 255, 255, 0.32)' },
              }
            : {
                  ...base,
                  borderTopColor: 'transparent',
                  borderRightColor: 'transparent',
                  borderBottomColor: 'transparent',
                  borderLeftColor: 'transparent',
              }
    })()

    return (
        <section aria-label={t('WebDAV Sync')}>
            <FormControl label={fieldLabel(t('WebDAV URL'))}>
                <Input
                    id='webdav-url'
                    size='compact'
                    type='url'
                    value={connection.url}
                    placeholder='https://dav.jianguoyun.com/dav/'
                    onChange={(event) => edit('url', event.currentTarget.value)}
                    disabled={inputsDisabled}
                />
            </FormControl>
            <FormControl label={fieldLabel(t('Username'))}>
                <Input
                    id='webdav-username'
                    size='compact'
                    value={connection.username}
                    onChange={(event) => edit('username', event.currentTarget.value)}
                    disabled={inputsDisabled}
                />
            </FormControl>
            <FormControl label={fieldLabel(t('Password'))}>
                <Input
                    id='webdav-password'
                    size='compact'
                    type='password'
                    value={connection.password}
                    onChange={(event) => edit('password', event.currentTarget.value)}
                    disabled={inputsDisabled}
                />
            </FormControl>
            {navigator.locks && (
                <FormControl
                    label={fieldLabel(t('Automatic sync interval'))}
                    caption={t('Automatic sync stores your WebDAV password in this device’s browser profile.')}
                >
                    <Select
                        size='compact'
                        searchable={false}
                        clearable={false}
                        options={intervalSelectOptions}
                        value={[{ id: selectedIntervalId }]}
                        disabled={loading || saved === undefined || (!schedule && syncDisabled)}
                        onChange={({ value }) => {
                            const id = value[0]?.id
                            const minutes = id && id !== 'off' ? (Number(id) as WebDAVInterval) : undefined
                            void (schedule ? changeSchedule(minutes) : sync(undefined, minutes))
                        }}
                    />
                </FormControl>
            )}
            <div className={styles.actionRow} data-sync-state={showSyncedConfirm ? 'synced' : statusKind}>
                <div className={styles.statusGroup}>
                    {disabled ? (
                        <p className={`${styles.statusLine} ${styles.statusWarning}`}>
                            <span className={styles.warningDot} aria-hidden='true' />
                            <span>{t('Save your settings before syncing.')}</span>
                        </p>
                    ) : null}
                    <p
                        role='status'
                        aria-live='polite'
                        className={
                            statusKind === 'error'
                                ? `${styles.statusLine} ${styles.statusError}`
                                : statusKind === 'conflict'
                                ? `${styles.statusLine} ${styles.statusWarning}`
                                : statusKind === 'synced'
                                ? `${styles.statusLine} ${
                                      showSyncedConfirm ? styles.statusConfirmed : styles.statusMuted
                                  }`
                                : `${styles.statusLine} ${styles.statusMuted}`
                        }
                    >
                        {statusKind === 'error' && <IoAlertCircle size={15} aria-hidden='true' />}
                        {statusKind === 'conflict' && <span className={styles.warningDot} aria-hidden='true' />}
                        {statusKind === 'synced' && <IoCheckmarkCircle size={15} aria-hidden='true' />}
                        {statusKind === 'syncing' ? t('Syncing...') : statusText}
                    </p>
                    {saved?.lastSuccess ? (
                        <p className={styles.timestamp}>
                            {t('Last successful sync: {{time}}', {
                                time: new Date(saved.lastSuccess).toLocaleString(),
                            })}
                        </p>
                    ) : null}
                </div>
                <Button
                    type='button'
                    size='compact'
                    isLoading={loading}
                    disabled={syncDisabled || loading}
                    startEnhancer={showSyncedConfirm ? <IoCheckmark size={14} /> : <IoSyncOutline size={14} />}
                    overrides={{
                        BaseButton: {
                            props: { 'aria-label': t('Sync now') },
                            style: syncButtonStyle,
                        },
                    }}
                    onClick={() => void sync()}
                >
                    {loading ? t('Syncing...') : showSyncedConfirm ? t('Synced') : t('Sync now')}
                </Button>
            </div>
            {conflict && (
                <div className={styles.conflictBox}>
                    <ul className={styles.conflictList}>
                        {conflict.items.map(({ key }) => (
                            <li key={key}>{key}</li>
                        ))}
                    </ul>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <Button
                            type='button'
                            size='compact'
                            kind='secondary'
                            disabled={disabled || loading}
                            onClick={() => void sync('local', enableInterval)}
                        >
                            {t('Keep local changes')}
                        </Button>
                        <Button
                            type='button'
                            size='compact'
                            kind='secondary'
                            disabled={disabled || loading}
                            onClick={() => void sync('remote', enableInterval)}
                        >
                            {t('Keep WebDAV changes')}
                        </Button>
                    </div>
                </div>
            )}
        </section>
    )
}
