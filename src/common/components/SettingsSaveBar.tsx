import React from 'react'
import { Button } from 'baseui-sd/button'
import { createUseStyles } from 'react-jss'
import { useTranslation } from 'react-i18next'
import { IoIosSave } from 'react-icons/io'
import { IoAlertCircle, IoCheckmark, IoCheckmarkCircle } from 'react-icons/io5'
import { useTheme } from '../hooks/useTheme'
import { IThemedStyleProps } from '../types'

export type SaveFeedbackState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error'

export interface SettingsSaveBarProps {
    formId: string
    isExtensionOptions: boolean
    isDirty: boolean
    isSaving: boolean
    showSavedConfirm: boolean
    hasSavedOnce: boolean
    saveError?: string
}

const useStyles = createUseStyles({
    'bar': (props: IThemedStyleProps & { isExtensionOptions: boolean }) => ({
        position: props.isExtensionOptions ? 'static' : 'fixed',
        flexShrink: 0,
        bottom: props.isExtensionOptions ? undefined : '7px',
        insetInlineEnd: props.isExtensionOptions ? undefined : '16px',
        paddingTop: props.isExtensionOptions ? '10px' : undefined,
        paddingBottom: props.isExtensionOptions ? '10px' : undefined,
        paddingInline: props.isExtensionOptions ? '25px' : undefined,
        borderTop: props.isExtensionOptions ? `1px solid ${props.theme.colors.borderOpaque}` : undefined,
        backgroundColor: props.isExtensionOptions ? props.theme.colors.backgroundPrimary : undefined,
        display: 'flex',
        alignItems: 'center',
        justifyContent: props.isExtensionOptions ? 'space-between' : 'flex-end',
        flexDirection: 'row',
        zIndex: 1000,
        gap: '10px',
    }),
    'status': {
        'display': 'inline-flex',
        'alignItems': 'center',
        'gap': '6px',
        'fontSize': '12px',
        'lineHeight': '1.2',
        'whiteSpace': 'nowrap',
        'animation': '$statusFadeIn 180ms ease-out',
        '@media (prefers-reduced-motion: reduce)': {
            animation: 'none',
        },
    },
    'dirtyDot': (props: IThemedStyleProps) => ({
        width: '7px',
        height: '7px',
        borderRadius: '50%',
        flexShrink: 0,
        backgroundColor: props.themeType === 'dark' ? '#F59E0B' : '#D97706',
    }),
    'statusDirty': (props: IThemedStyleProps) => ({
        color: props.themeType === 'dark' ? '#FCD34D' : '#B45309',
        fontWeight: 500,
    }),
    'statusConfirmed': (props: IThemedStyleProps) => ({
        color: props.theme.colors.contentPrimary,
        fontWeight: 500,
    }),
    'statusMuted': (props: IThemedStyleProps) => ({
        color: props.theme.colors.contentTertiary,
    }),
    'statusError': (props: IThemedStyleProps) => ({
        color: props.themeType === 'dark' ? '#FCA5A5' : '#DC2626',
        fontWeight: 500,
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

export function deriveSaveFeedbackState({
    isDirty,
    isSaving,
    showSavedConfirm,
    saveError,
}: Pick<SettingsSaveBarProps, 'isDirty' | 'isSaving' | 'showSavedConfirm' | 'saveError'>): SaveFeedbackState {
    if (isSaving) return 'saving'
    if (saveError) return 'error'
    if (isDirty) return 'dirty'
    if (showSavedConfirm) return 'saved'
    return 'idle'
}

export function SettingsSaveBar({
    formId,
    isExtensionOptions,
    isDirty,
    isSaving,
    showSavedConfirm,
    hasSavedOnce,
    saveError,
}: SettingsSaveBarProps) {
    const { t } = useTranslation()
    const { theme, themeType } = useTheme()
    const styles = useStyles({ theme, themeType, isExtensionOptions })
    const isDark = themeType === 'dark'

    const state = deriveSaveFeedbackState({ isDirty, isSaving, showSavedConfirm, saveError })
    const isConfirmed = state === 'saved'

    const buttonStyle = (() => {
        const base = {
            minWidth: isExtensionOptions ? '96px' : '82px',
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

        // Confirmed: shifts from solid primary weight down to a crisp bordered neutral surface,
        // signaling completion cleanly within the grayscale theme.
        if (isConfirmed) {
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

        // Dirty: highest-contrast monochrome primary weight to draw attention to pending changes.
        if (isDirty) {
            return isDark
                ? {
                      ...base,
                      'backgroundColor': 'rgba(255, 255, 255, 0.22)',
                      'borderTopColor': 'rgba(255, 255, 255, 0.34)',
                      'borderRightColor': 'rgba(255, 255, 255, 0.34)',
                      'borderBottomColor': 'rgba(255, 255, 255, 0.34)',
                      'borderLeftColor': 'rgba(255, 255, 255, 0.34)',
                      'color': theme.colors.contentPrimary,
                      ':hover': { backgroundColor: 'rgba(255, 255, 255, 0.28)' },
                      ':active': { backgroundColor: 'rgba(255, 255, 255, 0.34)' },
                  }
                : {
                      ...base,
                      borderTopColor: 'transparent',
                      borderRightColor: 'transparent',
                      borderBottomColor: 'transparent',
                      borderLeftColor: 'transparent',
                  }
        }

        // Resting / clean: de-emphasized neutral fill so nothing competes for attention,
        // while staying clickable to re-confirm without disappearing on blur.
        return isDark
            ? {
                  ...base,
                  'backgroundColor': 'rgba(255, 255, 255, 0.08)',
                  'borderTopColor': 'transparent',
                  'borderRightColor': 'transparent',
                  'borderBottomColor': 'transparent',
                  'borderLeftColor': 'transparent',
                  'color': theme.colors.contentSecondary,
                  ':hover': {
                      backgroundColor: 'rgba(255, 255, 255, 0.15)',
                      color: theme.colors.contentPrimary,
                  },
                  ':active': { backgroundColor: 'rgba(255, 255, 255, 0.22)' },
              }
            : {
                  ...base,
                  'backgroundColor': theme.colors.backgroundTertiary,
                  'borderTopColor': 'transparent',
                  'borderRightColor': 'transparent',
                  'borderBottomColor': 'transparent',
                  'borderLeftColor': 'transparent',
                  'color': theme.colors.contentSecondary,
                  ':hover': {
                      backgroundColor: theme.colors.borderOpaque,
                      color: theme.colors.contentPrimary,
                  },
                  ':active': { backgroundColor: theme.colors.borderOpaque },
              }
    })()

    const renderStatus = () => {
        if (state === 'error') {
            return (
                <div key='error' role='alert' className={`${styles.status} ${styles.statusError}`}>
                    <IoAlertCircle size={15} aria-hidden='true' />
                    <span>{t('Save failed')}</span>
                </div>
            )
        }
        if (state === 'saving') {
            return (
                <div key='saving' role='status' aria-live='polite' className={`${styles.status} ${styles.statusMuted}`}>
                    <span>{t('Saving...')}</span>
                </div>
            )
        }
        if (state === 'dirty') {
            return (
                <div key='dirty' role='status' aria-live='polite' className={`${styles.status} ${styles.statusDirty}`}>
                    <span className={styles.dirtyDot} aria-hidden='true' />
                    <span>{t('Unsaved changes')}</span>
                </div>
            )
        }
        if (state === 'saved' || hasSavedOnce) {
            return (
                <div
                    key={state === 'saved' ? 'saved-fresh' : 'saved-resting'}
                    role='status'
                    aria-live='polite'
                    className={`${styles.status} ${state === 'saved' ? styles.statusConfirmed : styles.statusMuted}`}
                >
                    <IoCheckmarkCircle size={15} aria-hidden='true' />
                    <span>{t('All changes saved')}</span>
                </div>
            )
        }
        return <div role='status' aria-live='polite' />
    }

    return (
        <div className={styles.bar} data-testid='settings-save-bar' data-save-state={state}>
            {renderStatus()}
            <Button
                type='submit'
                isLoading={isSaving}
                disabled={isSaving}
                size={isExtensionOptions ? 'compact' : 'mini'}
                startEnhancer={isConfirmed ? <IoCheckmark size={14} /> : <IoIosSave size={13} />}
                overrides={{
                    BaseButton: {
                        // On the options page the button sits outside the form, so it names the form it saves (#1999).
                        props: { 'form': formId, 'aria-label': t('Save') },
                        style: buttonStyle,
                    },
                }}
            >
                {isSaving ? t('Saving...') : isConfirmed ? t('Saved') : t('Save')}
            </Button>
        </div>
    )
}
