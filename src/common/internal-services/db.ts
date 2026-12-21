import Dexie, { Table } from 'dexie'
import { TranslateMode } from '../translate'
import { LangCode } from '../lang'
import type { WebDAVSyncState } from '../webdav-schedule'

export interface HistoryItem {
    id?: number
    text: string
    translatedText: string
    sourceLang: LangCode
    targetLang: LangCode
    actionId?: number
    actionName?: string
    actionMode?: TranslateMode
    provider?: string
    engineModel?: string
    favorite: boolean
    wordMode?: boolean
    createdAt: number
    updatedAt: number
}

export class LocalDB extends Dexie {
    history!: Table<HistoryItem>
    webdav!: Table<WebDAVSyncState, string>

    constructor() {
        super('openai-translator')
        this.version(4).stores({
            vocabulary: 'word, reviewCount, description, updatedAt, createdAt',
            action: '++id, idx, mode, name, icon, rolePrompt, commandPrompt, outputRenderingFormat, updatedAt, createdAt',
        })
        this.version(5).stores({
            vocabulary: 'word, reviewCount, description, updatedAt, createdAt',
            action: '++id, idx, mode, name, icon, rolePrompt, commandPrompt, outputRenderingFormat, updatedAt, createdAt',
            history:
                '++id, createdAt, updatedAt, text, translatedText, sourceLang, targetLang, actionId, actionMode, favorite',
        })
        this.version(6).stores({ webdav: '' })
        this.version(7).stores({
            vocabulary: null,
            action: null,
        })
    }
}

let localDB: LocalDB

export const getLocalDB = () => {
    if (!localDB) {
        localDB = new LocalDB()
    }
    return localDB
}
