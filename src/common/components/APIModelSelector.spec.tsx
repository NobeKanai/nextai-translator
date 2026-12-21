import React from 'react'
import { act } from 'react-dom/test-utils'
import { createRoot, Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Client as Styletron } from 'styletron-engine-atomic'
import { Provider as StyletronProvider } from 'styletron-react'
import { BaseProvider, LightTheme } from 'baseui-sd'

const mockListModels = vi.fn()

vi.mock('../engines', () => ({
    getEngine: () => ({
        listModels: mockListModels,
    }),
}))

vi.mock('../hooks/useTheme', () => ({
    useTheme: () => ({ theme: LightTheme, themeType: 'light' as const }),
}))

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, params?: Record<string, string>) =>
            params ? key.replace(/\{\{(\w+)\}\}/g, (_, k) => params[k] ?? '') : key,
    }),
}))

import { APIModelSelector } from './APIModelSelector'

function setNativeInputValue(input: HTMLInputElement, nextValue: string) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, nextValue)
    input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('APIModelSelector', () => {
    let container: HTMLDivElement
    let root: Root
    let engine: Styletron

    beforeEach(() => {
        mockListModels.mockReset()
        mockListModels.mockResolvedValue([
            { id: 'gpt-5-mini', name: 'gpt-5-mini' },
            { id: 'gpt-5.4', name: 'gpt-5.4' },
            { id: 'gpt-4.1-mini', name: 'GPT-4.1 Mini' },
            { id: 'o3-mini', name: 'o3-mini' },
        ])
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

    async function renderSelector(props: Partial<React.ComponentProps<typeof APIModelSelector>> = {}) {
        const onChange = props.onChange ?? vi.fn()
        const onBlur = props.onBlur ?? vi.fn()
        await act(async () => {
            root.render(
                <StyletronProvider value={engine}>
                    <BaseProvider theme={LightTheme}>
                        <APIModelSelector
                            currentProvider='OpenAI'
                            provider='OpenAI'
                            apiKey='sk-test'
                            value='gpt-5-mini'
                            onChange={onChange}
                            onBlur={onBlur}
                            {...props}
                        />
                    </BaseProvider>
                </StyletronProvider>
            )
        })
        return { onChange, onBlur }
    }

    it('renders a normal text input that supports select-all and deleting to empty without snapping back', async () => {
        const { onChange } = await renderSelector({ value: 'gpt-5-mini' })
        const input = container.querySelector('input[role="combobox"]') as HTMLInputElement
        expect(input).toBeTruthy()
        expect(input.value).toBe('gpt-5-mini')

        // Focus and select all (like Ctrl+A)
        await act(async () => {
            input.focus()
            input.select()
        })
        expect(input.selectionStart).toBe(0)
        expect(input.selectionEnd).toBe('gpt-5-mini'.length)

        // Delete all text -> must stay empty and NOT snap back to 'gpt-5-mini'
        await act(async () => {
            setNativeInputValue(input, '')
        })
        expect(input.value).toBe('')
        expect(onChange).not.toHaveBeenCalled()

        // Dropdown remains open showing all models
        const options = Array.from(container.querySelectorAll('[role="option"]')).map((el) => el.textContent)
        expect(options).toEqual(['gpt-5.4', 'gpt-5-mini', 'GPT-4.1 Mini', 'o3-mini'])

        // Even after blurring while empty, it does not snap back to the old value
        await act(async () => {
            input.blur()
        })
        expect(input.value).toBe('')
    })

    it('searches models live as the user types and selects a clicked option', async () => {
        const onChange = vi.fn()
        await renderSelector({ value: 'gpt-5-mini', onChange })
        const input = container.querySelector('input[role="combobox"]') as HTMLInputElement

        await act(async () => {
            input.focus()
            setNativeInputValue(input, '4.1')
        })

        const options = Array.from(container.querySelectorAll('[role="option"]'))
        expect(options.map((el) => el.textContent)).toEqual(['GPT-4.1 Mini', 'Use 4.1'])

        await act(async () => {
            options[0].dispatchEvent(new MouseEvent('click', { bubbles: true }))
        })

        expect(onChange).toHaveBeenCalledWith('gpt-4.1-mini')
        expect(input.value).toBe('gpt-4.1-mini')
        expect(container.querySelector('[role="listbox"]')).toBeNull()
    })

    it('commits a custom typed model ID on Enter and supports ArrowDown selection', async () => {
        const onChange = vi.fn()
        await renderSelector({ value: 'gpt-5-mini', onChange })
        const input = container.querySelector('input[role="combobox"]') as HTMLInputElement

        await act(async () => {
            input.focus()
            setNativeInputValue(input, 'my-custom-model')
        })
        await act(async () => {
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        })
        expect(onChange).toHaveBeenCalledWith('my-custom-model')
        expect(input.value).toBe('my-custom-model')

        // Open again and select the first model with ArrowDown + Enter
        onChange.mockClear()
        await act(async () => {
            input.focus()
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        })
        await act(async () => {
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        })
        expect(onChange).toHaveBeenCalledWith('gpt-5.4')
        expect(input.value).toBe('gpt-5.4')
    })
})
