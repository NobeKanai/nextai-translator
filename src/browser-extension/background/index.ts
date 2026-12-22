import './webdav'
/* eslint-disable no-case-declarations */
import browser from 'webextension-polyfill'
import { BackgroundEventNames } from '../../common/background/eventnames'
import { historyInternalService } from '../../common/internal-services/history'
import { attachFetchPort } from './fetch-stream'

browser.contextMenus?.create(
    {
        id: 'open-translator',
        type: 'normal',
        title: 'NextAI Translator',
        contexts: ['page', 'selection'],
    },
    () => {
        browser.runtime.lastError
    }
)

browser.contextMenus?.onClicked.addListener(async function (info) {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
    if (tab?.id) {
        await browser.tabs
            .sendMessage(tab.id, {
                type: 'open-translator',
                info,
            })
            .catch(() => undefined)
    }
})

browser.runtime.onConnect.addListener(function (port) {
    switch (port.name) {
        case BackgroundEventNames.fetch:
            attachFetchPort(port)
            return
    }
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function callMethod(request: any, service: any): Promise<any> {
    const { method, args } = request
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = (service as any)[method](...args)
    if (result instanceof Promise) {
        const v = await result
        return { result: v }
    }
    return { result }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
browser.runtime.onMessage.addListener(async (request) => {
    switch (request.type) {
        case BackgroundEventNames.historyService:
            return await callMethod(request, historyInternalService)
        case 'openOptionsPage':
            browser.runtime.openOptionsPage()
            return
    }
})

browser.commands.onCommand.addListener(async (command) => {
    switch (command) {
        case 'open-popup': {
            await browser.windows.create({
                type: 'popup',
                url: '/src/browser-extension/popup/index.html',
            })
        }
    }
})
