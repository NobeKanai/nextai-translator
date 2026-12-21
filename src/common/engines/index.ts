import { RiOpenaiFill } from 'react-icons/ri'
import { FaGoogle } from 'react-icons/fa'
import { IconType } from 'react-icons'
import { ClaudeIcon } from '@/common/components/icons/ClaudeIcon'
import { OpenAI } from './openai'
import { Claude } from './claude'
import { Gemini } from './gemini'
import { IEngine } from './interfaces'
import type { providers } from '../constants'

export type Provider = (typeof providers)[number]

export const engineIcons: Record<Provider, IconType> = {
    OpenAI: RiOpenaiFill,
    Claude: ClaudeIcon,
    Gemini: FaGoogle,
}

export const providerToEngine: Record<Provider, { new (): IEngine }> = {
    OpenAI: OpenAI,
    Claude: Claude,
    Gemini: Gemini,
}

export function getEngine(provider: Provider): IEngine {
    const cls = providerToEngine[provider] ?? OpenAI
    return new cls()
}
