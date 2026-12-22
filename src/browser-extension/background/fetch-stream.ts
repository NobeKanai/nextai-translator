import type browser from 'webextension-polyfill'
import type { BackgroundFetchRequestMessage, BackgroundFetchResponseMessage } from '../../common/background/fetch'

export function attachFetchPort(
    port: Pick<browser.Runtime.Port, 'onMessage' | 'onDisconnect' | 'postMessage' | 'disconnect'>,
    fetcher: typeof fetch = fetch
) {
    const controller = new AbortController()
    const { signal } = controller
    let disconnected = false

    const safePostMessage = (
        payload: BackgroundFetchResponseMessage | { error: { message: string; name: string } }
    ): boolean => {
        if (disconnected) {
            return false
        }
        try {
            port.postMessage(payload)
            return true
        } catch {
            disconnected = true
            controller.abort()
            return false
        }
    }

    const safeDisconnect = () => {
        if (disconnected) {
            return
        }
        disconnected = true
        try {
            port.disconnect()
        } catch {
            // Port is already disconnected.
        }
    }

    port.onDisconnect.addListener(() => {
        disconnected = true
        controller.abort()
    })

    async function fetchWithStream(message: BackgroundFetchRequestMessage) {
        if (disconnected || signal.aborted) {
            return
        }
        if (!message.details) {
            safePostMessage({
                error: { message: 'No fetch details', name: 'Error' },
            })
            safeDisconnect()
            return
        }

        const { url, options } = message.details
        let response: Response | null = null

        try {
            response = await fetcher(url, { ...options, signal })
        } catch (error) {
            if (!disconnected && !signal.aborted && error instanceof Error) {
                const { message, name } = error
                safePostMessage({
                    error: { message, name },
                })
            }
            safeDisconnect()
            return
        }

        if (disconnected || signal.aborted) {
            await response.body?.cancel().catch(() => undefined)
            safeDisconnect()
            return
        }

        const responseSend: BackgroundFetchResponseMessage = {
            ok: response.ok,
            status: response.status,
            statusText: response.statusText,
            redirected: response.redirected,
            type: response.type,
            url: response.url,
        }

        const reader = response?.body?.getReader()
        if (!reader) {
            safePostMessage(responseSend)
            // A body-less response is still a completed request: leaving the port
            // open would keep the content script's stream and promise alive.
            safeDisconnect()
            return
        }

        // One decoder for the whole body, with `{ stream: true }` on every chunk:
        // a chunk can end in the middle of a multi-byte character, and decoding
        // each chunk in isolation turned those halves into replacement characters
        // (every CJK translation hits this).
        const decoder = new TextDecoder()
        try {
            // eslint-disable-next-line no-constant-condition
            while (true) {
                if (disconnected || signal.aborted) {
                    await reader.cancel().catch(() => undefined)
                    break
                }
                const { done, value } = await reader.read()
                if (done) {
                    break
                }
                const str = decoder.decode(value, { stream: true })
                if (
                    !safePostMessage({
                        ...responseSend,
                        data: str,
                    })
                ) {
                    await reader.cancel().catch(() => undefined)
                    break
                }
            }
            if (!disconnected && !signal.aborted) {
                const rest = decoder.decode()
                if (rest) {
                    safePostMessage({
                        ...responseSend,
                        data: rest,
                    })
                }
            }
        } catch (error) {
            if (!disconnected && !signal.aborted && error instanceof Error) {
                const { message, name } = error
                safePostMessage({
                    error: { message, name },
                })
            }
        } finally {
            reader.releaseLock()
            safeDisconnect()
        }
    }

    port.onMessage.addListener((message: BackgroundFetchRequestMessage) => {
        switch (message.type) {
            case 'abort':
                controller.abort()
                break
            case 'open':
                void fetchWithStream(message).catch(() => {
                    safeDisconnect()
                })
                break
        }
    })
}
