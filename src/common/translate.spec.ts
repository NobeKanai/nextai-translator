import { beforeEach, describe, expect, it, vi } from 'vitest'
import { translate, TranslateMode, TranslateQuery } from './translate'
import { getEngine } from './engines'
import { getSettings } from './utils'
import type { ISettings } from './types'

vi.mock('./engines', () => ({
    getEngine: vi.fn(),
}))

vi.mock('./utils', () => ({
    getSettings: vi.fn().mockResolvedValue({ provider: 'OpenAI' }),
}))

const sendMessage = vi.fn().mockResolvedValue(undefined)

function createQuery(
    text: string,
    mode: TranslateMode = 'translate',
    signal = new AbortController().signal
): TranslateQuery {
    return {
        text,
        detectFrom: 'en',
        detectTo: 'fr',
        mode,
        onMessage: vi.fn(),
        onError: vi.fn(),
        onFinish: vi.fn(),
        signal,
    }
}

describe('translate built-in modes', () => {
    beforeEach(() => {
        sendMessage.mockClear()
        vi.mocked(getEngine).mockReturnValue({ sendMessage } as unknown as ReturnType<typeof getEngine>)
    })

    it('builds prompts for translate, polishing, and summarize modes', async () => {
        for (const mode of ['translate', 'polishing', 'summarize'] as const) {
            sendMessage.mockClear()
            await translate(createQuery('Hello world, this is a test sentence.', mode))
            expect(sendMessage).toHaveBeenCalledTimes(1)
            const req = sendMessage.mock.calls[0][0]
            expect(req.rolePrompt).toBeTruthy()
            expect(req.commandPrompt).toContain('Hello world, this is a test sentence.')
        }
    })
})

describe('translate abort', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.mocked(getEngine).mockReturnValue({ sendMessage } as unknown as ReturnType<typeof getEngine>)
    })

    it('rejects with an AbortError before doing anything when the signal is already aborted', async () => {
        const controller = new AbortController()
        controller.abort()

        await expect(translate(createQuery('hello', 'translate', controller.signal))).rejects.toMatchObject({
            name: 'AbortError',
        })
        expect(getSettings).not.toHaveBeenCalled()
        expect(sendMessage).not.toHaveBeenCalled()
    })

    it('does not reach the engine when aborted while the settings load', async () => {
        const controller = new AbortController()
        vi.mocked(getSettings).mockImplementationOnce(async () => {
            controller.abort('stop')
            return { provider: 'OpenAI' } as ISettings
        })

        await expect(translate(createQuery('hello', 'translate', controller.signal))).rejects.toMatchObject({
            name: 'AbortError',
        })
        expect(getEngine).not.toHaveBeenCalled()
        expect(sendMessage).not.toHaveBeenCalled()
    })
})
