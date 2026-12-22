import '../enable-dev-hmr'
import * as utils from '@/common/utils'
import React from 'react'
import icon from '@/common/assets/images/icon.png'
import { containerID, popupCardID, popupCardOffset, popupThumbID, zIndex } from './consts'
import { Translator } from '@/common/components/Translator'
import { getContainer, queryPopupThumbElement } from './utils'
import { create } from 'jss'
import preset from 'jss-preset-default'
import { JssProvider, createGenerateId } from 'react-jss'
import { LayersManager } from 'baseui-sd/layer'
import { Client as Styletron } from 'styletron-engine-atomic'
import { Provider as StyletronProvider } from 'styletron-react'
import { createRoot, Root } from 'react-dom/client'
import hotkeys from 'hotkeys-js'
import '@/common/i18n.js'
import { PREFIX } from '@/common/constants'
import { getCaretNodeType, getClientX, getClientY, getPageX, getPageY, UserEventType } from '@/common/user-event'
import { GlobalSuspense } from '@/common/components/GlobalSuspense'
import { type ReferenceElement } from '@floating-ui/dom'
import InnerContainer from './InnerContainer'
import TitleBar from './TitleBar'
import { setExternalOriginalText } from '@/common/store'
import { trackElementLanguage } from '@/common/document-language'

interface PopupCard {
    element: HTMLDivElement
    root: Root
    pinned: boolean
    updateText: (text: string) => void
    stopTrackingLanguage: () => void
}

let activePopup: PopupCard | null = null
let popupRequest = 0
let disposed = false
let cleanupListeners: (() => void) | null = null
const generateId = createGenerateId()
const hidePopupThumbTimer: number | null = null

function disposeContentScript() {
    if (disposed) {
        return
    }
    disposed = true
    cleanupListeners?.()
    cleanupListeners = null
    hidePopupCard()
    void hidePopupThumb().catch(() => undefined)
}

function handleContentScriptError(error: unknown) {
    if (utils.isExtensionContextInvalidatedError(error)) {
        disposeContentScript()
        return
    }
    console.error(error)
}

async function popupThumbClickHandler(event: UserEventType) {
    event.stopPropagation()
    event.preventDefault()
    if (disposed || !utils.isExtensionContextValid()) {
        disposeContentScript()
        return
    }
    try {
        const $popupThumb: HTMLDivElement | null = await queryPopupThumbElement()
        if (!$popupThumb) {
            return
        }
        await showPopupCard($popupThumb, $popupThumb.dataset['text'] || '')
    } catch (error) {
        handleContentScriptError(error)
    }
}

async function hidePopupThumb() {
    const $popupThumb: HTMLDivElement | null = await queryPopupThumbElement()
    if (!$popupThumb) {
        return
    }
    $popupThumb.style.visibility = 'hidden'
}

function hidePopupCard() {
    ++popupRequest
    if (activePopup) {
        activePopup.root.unmount()
        activePopup.stopTrackingLanguage()
        activePopup = null
        document.getElementById(containerID)?.remove()
    }
}

async function createPopupCard() {
    const $popupCard = document.createElement('div')
    $popupCard.id = popupCardID
    const $container = await getContainer()
    $container.shadowRoot?.querySelector('div')?.appendChild($popupCard)
    if ($container.shadowRoot) {
        const shadowRoot = $container.shadowRoot
        if (import.meta.hot) {
            const { addViteStyleTarget } = await import('@samrum/vite-plugin-web-extension/client')
            await addViteStyleTarget(shadowRoot)
        } else {
            const browser = await utils.getBrowser()
            import.meta.PLUGIN_WEB_EXT_CHUNK_CSS_PATHS?.forEach((cssPath) => {
                const styleEl = document.createElement('link')
                styleEl.setAttribute('rel', 'stylesheet')
                styleEl.setAttribute('href', browser.runtime.getURL(cssPath))
                shadowRoot.appendChild(styleEl)
            })
        }
    }
    return $popupCard
}

async function showPopupCard(reference: ReferenceElement, text: string, autoFocus: boolean | undefined = false) {
    if (disposed || !utils.isExtensionContextValid()) {
        disposeContentScript()
        return
    }
    const request = ++popupRequest
    const $popupThumb = await queryPopupThumbElement()
    const settings = await utils.getSettings()
    if (disposed || request !== popupRequest) return
    if ($popupThumb) $popupThumb.style.visibility = 'hidden'

    if (activePopup?.pinned && activePopup.element.isConnected) {
        activePopup.updateText(text)
        return
    }
    if (activePopup) {
        activePopup.root.unmount()
        activePopup.stopTrackingLanguage()
        activePopup.element.remove()
        activePopup = null
    }

    const $popupCard = await createPopupCard()
    if (request !== popupRequest) {
        $popupCard.remove()
        return
    }

    const engine = new Styletron({
        container: $popupCard.parentElement ?? undefined,
        prefix: `${PREFIX}-styletron-`,
    })
    const jss = create().setup({
        ...preset(),
        insertionPoint: $popupCard.parentElement ?? undefined,
    })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(window as any).__IS_OT_BROWSER_EXTENSION_CONTENT_SCRIPT__ = true
    const JSS = JssProvider
    // Only this card element, never the host page's <html>.
    const stopTrackingLanguage = trackElementLanguage($popupCard)
    const popup: PopupCard = {
        element: $popupCard,
        stopTrackingLanguage,
        root: createRoot($popupCard),
        pinned: settings.pinned ?? false,
        updateText(nextText) {
            text = nextText
            setExternalOriginalText(text)
        },
    }
    activePopup = popup

    function togglePin() {
        popup.pinned = !popup.pinned
        render()
        utils.setSettings({ pinned: popup.pinned }).catch(handleContentScriptError)
    }

    function render() {
        popup.root.render(
            <React.StrictMode>
                <GlobalSuspense>
                    <JSS jss={jss} generateId={generateId} classNamePrefix='__yetone-nextai-translator-jss-'>
                        <StyletronProvider value={engine}>
                            <LayersManager>
                                <InnerContainer reference={reference}>
                                    <TitleBar
                                        pinned={popup.pinned}
                                        onTogglePin={togglePin}
                                        onClose={hidePopupCard}
                                        engine={engine}
                                    />
                                    <Translator
                                        engine={engine}
                                        autoFocus={autoFocus}
                                        showSettingsIcon
                                        defaultShowSettings={false}
                                        showLogo={false}
                                    />
                                </InnerContainer>
                            </LayersManager>
                        </StyletronProvider>
                    </JSS>
                </GlobalSuspense>
            </React.StrictMode>
        )
    }

    setExternalOriginalText(text)
    render()
}

async function showPopupThumb(text: string, x: number, y: number) {
    if (!text || disposed || !utils.isExtensionContextValid()) {
        if (!utils.isExtensionContextValid()) {
            disposeContentScript()
        }
        return
    }
    if (hidePopupThumbTimer) {
        clearTimeout(hidePopupThumbTimer)
    }
    const isDark = await utils.isDarkMode()
    if (disposed) {
        return
    }
    let $popupThumb: HTMLDivElement | null = await queryPopupThumbElement()
    if (!$popupThumb) {
        $popupThumb = document.createElement('div')
        $popupThumb.id = popupThumbID
        $popupThumb.style.position = 'absolute'
        $popupThumb.style.zIndex = zIndex
        $popupThumb.style.background = isDark ? '#1f1f1f' : '#fff'
        $popupThumb.style.padding = '2px'
        $popupThumb.style.borderRadius = '4px'
        $popupThumb.style.boxShadow = '0 0 4px rgba(0,0,0,.2)'
        $popupThumb.style.cursor = 'pointer'
        $popupThumb.style.userSelect = 'none'
        $popupThumb.style.width = '20px'
        $popupThumb.style.height = '20px'
        $popupThumb.style.overflow = 'hidden'
        $popupThumb.addEventListener('click', popupThumbClickHandler)
        $popupThumb.addEventListener('touchend', popupThumbClickHandler)
        $popupThumb.addEventListener('mousedown', (event) => {
            // Keep the page selection and keyboard focus intact when the icon
            // is pressed, so shortcuts such as Ctrl+C still act on the selection.
            event.preventDefault()
            event.stopPropagation()
        })
        $popupThumb.addEventListener('mousemove', (event) => {
            event.stopPropagation()
        })
        $popupThumb.addEventListener('touchmove', (event) => {
            event.stopPropagation()
        })
        const $img = document.createElement('img')
        $img.src = utils.getAssetUrl(icon)
        $img.style.display = 'block'
        $img.style.width = '100%'
        $img.style.height = '100%'
        $popupThumb.appendChild($img)
        const $container = await getContainer()
        $container.shadowRoot?.querySelector('div')?.appendChild($popupThumb)
    }
    $popupThumb.dataset['text'] = text
    $popupThumb.style.visibility = 'visible'
    $popupThumb.style.opacity = '100'
    $popupThumb.style.left = `${x}px`
    $popupThumb.style.top = `${y}px`
}

async function main() {
    if (!utils.isExtensionContextValid()) {
        return
    }
    try {
        const browser = await utils.getBrowser()
        if (!browser?.runtime?.onMessage || !browser?.storage?.sync) {
            return
        }
        const initialSettings = await utils.getSettings()
        if (disposed || !utils.isExtensionContextValid()) {
            return
        }

        let mousedownTarget: EventTarget | null
        let lastMouseEvent: UserEventType | undefined

        const mouseUpHandler = async (event: UserEventType) => {
            if (disposed || !utils.isExtensionContextValid()) {
                disposeContentScript()
                return
            }
            lastMouseEvent = event
            let settings: Awaited<ReturnType<typeof utils.getSettings>>
            try {
                settings = await utils.getSettings()
            } catch (error) {
                handleContentScriptError(error)
                return
            }
            if (disposed) {
                return
            }
            if (
                (mousedownTarget instanceof HTMLInputElement || mousedownTarget instanceof HTMLTextAreaElement) &&
                settings.selectInputElementsText === false
            ) {
                return
            }
            window.setTimeout(async () => {
                if (disposed || !utils.isExtensionContextValid()) {
                    disposeContentScript()
                    return
                }
                try {
                    const sel = window.getSelection()
                    let text = (sel?.toString() ?? '').trim()
                    if (!text) {
                        if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
                            const elem = event.target
                            text = elem.value.substring(elem.selectionStart ?? 0, elem.selectionEnd ?? 0).trim()
                        }
                    } else {
                        if (settings.autoTranslate === true) {
                            const x = getClientX(event)
                            const y = getClientY(event)
                            await showPopupCard(
                                { getBoundingClientRect: () => new DOMRect(x, y, popupCardOffset, popupCardOffset) },
                                text
                            )
                        } else if (settings.alwaysShowIcons === true && getCaretNodeType(event) === Node.TEXT_NODE) {
                            await showPopupThumb(
                                text,
                                getPageX(event) + popupCardOffset,
                                getPageY(event) + popupCardOffset
                            )
                        }
                    }
                } catch (error) {
                    handleContentScriptError(error)
                }
            })
        }

        const mouseDownHandler = (event: UserEventType) => {
            if (disposed || !utils.isExtensionContextValid()) {
                disposeContentScript()
                return
            }
            mousedownTarget = event.target
            void hidePopupThumb().catch(() => undefined)
            if (!activePopup?.pinned) {
                hidePopupCard()
            }
        }

        const normalizedHotkey = utils.normalizeHotkey(initialSettings.hotkey)

        cleanupListeners = () => {
            document.removeEventListener('mouseup', mouseUpHandler)
            document.removeEventListener('touchend', mouseUpHandler)
            document.removeEventListener('mousedown', mouseDownHandler)
            document.removeEventListener('touchstart', mouseDownHandler)
            if (normalizedHotkey) {
                hotkeys.unbind(normalizedHotkey)
            }
        }

        document.addEventListener('mouseup', mouseUpHandler)
        document.addEventListener('touchend', mouseUpHandler)
        document.addEventListener('mousedown', mouseDownHandler)
        document.addEventListener('touchstart', mouseDownHandler)

        browser.runtime.onMessage.addListener(function (request) {
            if (disposed || !utils.isExtensionContextValid()) {
                disposeContentScript()
                return
            }
            if (request.type === 'open-translator') {
                if (window !== window.top) return
                const text = request.info.selectionText ?? ''
                const x = lastMouseEvent ? getClientX(lastMouseEvent) : 0
                const y = lastMouseEvent ? getClientY(lastMouseEvent) : 0
                void showPopupCard(
                    { getBoundingClientRect: () => new DOMRect(x, y, popupCardOffset, popupCardOffset) },
                    text
                ).catch(handleContentScriptError)
            }
        })

        await bindHotKey(initialSettings.hotkey)
    } catch (error) {
        handleContentScriptError(error)
    }
}

export async function bindHotKey(hotkey_: string | undefined) {
    const hotkey = utils.normalizeHotkey(hotkey_)

    if (!hotkey) {
        return
    }

    hotkeys(hotkey, (event) => {
        if (disposed || !utils.isExtensionContextValid()) {
            disposeContentScript()
            return
        }
        event.preventDefault()
        const sel = window.getSelection()
        let text = (sel?.toString() ?? '').trim()
        if (!text) {
            if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
                const elem = event.target
                text = elem.value.substring(elem.selectionStart ?? 0, elem.selectionEnd ?? 0)
            }
        }
        const selRange = sel?.getRangeAt(0)
        selRange &&
            void showPopupCard({ getBoundingClientRect: () => selRange.getBoundingClientRect() }, text).catch(
                handleContentScriptError
            )
    })
}

if (utils.isFirefox()) {
    // workaround for `"then" is read-only` error caused by dexie in firefox
    const nativeP = crypto.subtle.digest('SHA-512', new Uint8Array([0]))
    Object.defineProperty(Object.getPrototypeOf(nativeP), 'then', {
        get: () => Promise.prototype.then,
        set: () => {
            // do nothing
        },
    })
}

void main()
