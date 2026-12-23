import React from 'react'
import { act } from 'react-dom/test-utils'
import { createRoot, Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Client as Styletron } from 'styletron-engine-atomic'
import { Provider as StyletronProvider } from 'styletron-react'
import { BaseProvider, LightTheme } from 'baseui-sd'

vi.mock('../hooks/useTheme', () => ({
    useTheme: () => ({ theme: LightTheme, themeType: 'light' as const }),
}))

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}))

import { deriveSaveFeedbackState, SettingsSaveBar } from './SettingsSaveBar'

describe('SettingsSaveBar', () => {
    let container: HTMLDivElement
    let root: Root
    let engine: Styletron

    beforeEach(() => {
        container = document.createElement('div')
        document.body.appendChild(container)
        root = createRoot(container)
        engine = new Styletron()
    })

    afterEach(async () => {
        await act(async () => {
            root.unmount()
        })
        container.remove()
    })

    async function renderBar(props: Partial<React.ComponentProps<typeof SettingsSaveBar>> = {}) {
        await act(async () => {
            root.render(
                <StyletronProvider value={engine}>
                    <BaseProvider theme={LightTheme}>
                        <SettingsSaveBar
                            formId='settings-form'
                            isExtensionOptions
                            isDirty={false}
                            isSaving={false}
                            showSavedConfirm={false}
                            hasSavedOnce={false}
                            {...props}
                        />
                    </BaseProvider>
                </StyletronProvider>
            )
        })
    }

    it('derives the expected state priority', () => {
        expect(deriveSaveFeedbackState({ isDirty: true, isSaving: true, showSavedConfirm: true })).toBe('saving')
        expect(
            deriveSaveFeedbackState({ isDirty: true, isSaving: false, showSavedConfirm: true, saveError: 'boom' })
        ).toBe('error')
        expect(deriveSaveFeedbackState({ isDirty: true, isSaving: false, showSavedConfirm: true })).toBe('dirty')
        expect(deriveSaveFeedbackState({ isDirty: false, isSaving: false, showSavedConfirm: true })).toBe('saved')
        expect(deriveSaveFeedbackState({ isDirty: false, isSaving: false, showSavedConfirm: false })).toBe('idle')
    })

    it('shows unsaved changes status when dirty and keeps button labeled Save', async () => {
        await renderBar({ isDirty: true })
        const bar = container.querySelector('[data-testid="settings-save-bar"]')
        expect(bar?.getAttribute('data-save-state')).toBe('dirty')
        expect(container.querySelector('[role="status"]')?.textContent).toBe('Unsaved changes')
        expect(container.querySelector('button')?.textContent).toContain('Save')
    })

    it('morphs button into Saved and shows All changes saved during confirmation dwell', async () => {
        await renderBar({ showSavedConfirm: true, hasSavedOnce: true })
        const bar = container.querySelector('[data-testid="settings-save-bar"]')
        expect(bar?.getAttribute('data-save-state')).toBe('saved')
        expect(container.querySelector('[role="status"]')?.textContent).toBe('All changes saved')
        expect(container.querySelector('button')?.textContent).toContain('Saved')
    })

    it('retains persistent All changes saved status after button returns to resting Save state', async () => {
        await renderBar({ showSavedConfirm: false, hasSavedOnce: true })
        const bar = container.querySelector('[data-testid="settings-save-bar"]')
        expect(bar?.getAttribute('data-save-state')).toBe('idle')
        expect(container.querySelector('[role="status"]')?.textContent).toBe('All changes saved')
        expect(container.querySelector('button')?.textContent).toContain('Save')
    })

    it('shows persistent inline error alert when save fails', async () => {
        await renderBar({ isDirty: true, saveError: 'Quota exceeded' })
        const bar = container.querySelector('[data-testid="settings-save-bar"]')
        expect(bar?.getAttribute('data-save-state')).toBe('error')
        expect(container.querySelector('[role="alert"]')?.textContent).toBe('Save failed')
    })
})
