import { isEqual } from 'underscore'
import { isSettingValue, settingKeys } from './settings-schema'
import type { ISettings } from './types'

// Add new settings here only after checking that they can safely be applied on another device.
export const webdavSettingKeys = [
    'apiKeys',
    'apiURL',
    'apiURLPath',
    'apiModel',
    'customModelName',
    'provider',
    'geminiAPIURL',
    'geminiAPIKey',
    'geminiAPIModel',
    'claudeAPIURL',
    'claudeAPIURLPath',
    'claudeAPIModel',
    'claudeAPIKey',
    'claudeCustomModelName',
    'claudeThinking',
    'claudeThinkingLevel',
    'thinkingEnabled',
    'noModelsAPISupport',
    'autoTranslate',
    'defaultTranslateMode',
    'defaultTargetLanguage',
    'writingTargetLanguage',
    'preferredLanguages',
    'themeType',
    'i18n',
    'selectInputElementsText',
    'fontSize',
    'uiFontSize',
] as const satisfies readonly (keyof ISettings)[]

const portableKeys = new Set<string>(webdavSettingKeys)
const deviceKeys = settingKeys.filter((key) => !portableKeys.has(key))

export type SettingsSnapshot = Record<string, unknown>
export type SettingsChanges = SettingsSnapshot

export type ConflictPreference = 'local' | 'remote'
export type Fingerprint = (value: unknown) => Promise<string>

export interface SyncBaseline {
    fingerprints: Record<string, string>
}

export interface ConflictItem {
    key: string
}

interface MergeOptions {
    local: SettingsSnapshot
    remote: SettingsSnapshot
    fingerprint: Fingerprint
    baseline?: SyncBaseline
    preference?: ConflictPreference
}

export async function mergeSettings({ local, remote, fingerprint, baseline, preference }: MergeOptions) {
    const merged = { ...remote }
    // Older builds could have uploaded device-local values. Remove those on the next write.
    for (const key of deviceKeys) {
        delete merged[key]
    }
    const changes: SettingsChanges = {}
    const conflicts: ConflictItem[] = []
    const fingerprints: Record<string, string> = {}

    async function choose<T>(item: ConflictItem, left: T, right: T, initial: T): Promise<T> {
        const base = baseline?.fingerprints[item.key] ?? (await fingerprint(initial))
        if (isEqual(left, right) || (await fingerprint(left)) === base) {
            return right
        }
        if ((await fingerprint(right)) === base) {
            return left
        }
        conflicts.push(item)
        return preference === 'local' ? left : right
    }

    for (const key of webdavSettingKeys) {
        const left = local[key] ?? null
        const right = remote[key]
        // Preserve unknown remote values for clients that can use them.
        if (!isSettingValue(key, left) || (right !== undefined && !isSettingValue(key, right))) {
            // Retain the last known baseline for a temporarily unsupported value.
            const previous = baseline?.fingerprints[key]
            if (previous) fingerprints[key] = previous
            continue
        }
        const value = right === undefined ? left : await choose({ key }, left, right, null)
        if (value !== null || right !== undefined) merged[key] = value
        if (!isEqual(left, value)) changes[key] = value
        fingerprints[key] = await fingerprint(value)
    }

    return { merged, changes, conflicts, fingerprints }
}
