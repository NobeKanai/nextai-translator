import { describe, expect, it, vi } from 'vitest'
import type { BackgroundFetchRequestMessage } from '../../common/background/fetch'
import { attachFetchPort } from './fetch-stream'

async function waitUntil(check: () => void) {
    for (let i = 0; i < 100; i++) {
        try {
            check()
            return
        } catch {
            await new Promise((resolve) => setTimeout(resolve, 5))
        }
    }
    check()
}

function createMockPort() {
    const messageListeners: ((msg: BackgroundFetchRequestMessage) => void)[] = []
    const disconnectListeners: (() => void)[] = []
    let disconnected = false

    const port = {
        onMessage: {
            addListener: (listener: (msg: BackgroundFetchRequestMessage) => void) => {
                messageListeners.push(listener)
            },
        },
        onDisconnect: {
            addListener: (listener: () => void) => {
                disconnectListeners.push(listener)
            },
        },
        postMessage: vi.fn(() => {
            if (disconnected) {
                throw new Error('Attempting to use a disconnected port object')
            }
        }),
        disconnect: vi.fn(() => {
            disconnected = true
        }),
        emitMessage: (msg: BackgroundFetchRequestMessage) => {
            messageListeners.forEach((listener) => listener(msg))
        },
        emitDisconnect: () => {
            disconnected = true
            disconnectListeners.forEach((listener) => listener())
        },
        forceDisconnected: () => {
            disconnected = true
        },
    }

    return port
}

describe('attachFetchPort', () => {
    it('aborts the fetch and stops posting when the port disconnects mid-stream', async () => {
        const port = createMockPort()
        let capturedSignal: AbortSignal | undefined
        let enqueueChunk: ((chunk: Uint8Array) => void) | undefined
        let closeStream: (() => void) | undefined

        const body = new ReadableStream<Uint8Array>({
            start(controller) {
                enqueueChunk = (chunk) => controller.enqueue(chunk)
                closeStream = () => controller.close()
            },
        })

        const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
            capturedSignal = init?.signal ?? undefined
            return new Response(body, { status: 200 })
        })

        attachFetchPort(port as never, fetcher as typeof fetch)
        port.emitMessage({ type: 'open', details: { url: 'https://example.com/stream', options: {} } })

        await waitUntil(() => expect(fetcher).toHaveBeenCalledTimes(1))
        enqueueChunk?.(new TextEncoder().encode('chunk-1'))
        await waitUntil(() => expect(port.postMessage).toHaveBeenCalledTimes(1))

        port.emitDisconnect()
        expect(capturedSignal?.aborted).toBe(true)

        // Subsequent stream activity must not attempt to post to the disconnected port.
        enqueueChunk?.(new TextEncoder().encode('chunk-2'))
        closeStream?.()
        await new Promise((resolve) => setTimeout(resolve, 20))

        expect(port.postMessage).toHaveBeenCalledTimes(1)
    })

    it('does not re-post in catch when port.postMessage throws on a disconnected port', async () => {
        const port = createMockPort()
        let capturedSignal: AbortSignal | undefined
        let enqueueChunk: ((chunk: Uint8Array) => void) | undefined
        let closeStream: (() => void) | undefined

        const body = new ReadableStream<Uint8Array>({
            start(controller) {
                enqueueChunk = (chunk) => controller.enqueue(chunk)
                closeStream = () => controller.close()
            },
        })

        const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
            capturedSignal = init?.signal ?? undefined
            return new Response(body, { status: 200 })
        })

        attachFetchPort(port as never, fetcher as typeof fetch)
        port.emitMessage({ type: 'open', details: { url: 'https://example.com/stream', options: {} } })
        await waitUntil(() => expect(fetcher).toHaveBeenCalledTimes(1))

        // Simulate Chrome throwing from postMessage before onDisconnect runs.
        port.forceDisconnected()
        enqueueChunk?.(new TextEncoder().encode('chunk-after-disconnect'))
        closeStream?.()
        await new Promise((resolve) => setTimeout(resolve, 20))

        expect(port.postMessage).toHaveBeenCalledTimes(1)
        expect(capturedSignal?.aborted).toBe(true)
    })

    it('forwards fetch errors when the port is still connected', async () => {
        const port = createMockPort()
        const fetcher = vi.fn(async () => {
            throw new TypeError('Failed to fetch')
        })

        attachFetchPort(port as never, fetcher as typeof fetch)
        port.emitMessage({ type: 'open', details: { url: 'https://example.com/fail', options: {} } })

        await waitUntil(() =>
            expect(port.postMessage).toHaveBeenCalledWith({
                error: { message: 'Failed to fetch', name: 'TypeError' },
            })
        )
        expect(port.disconnect).toHaveBeenCalledTimes(1)
    })
})
