import { TranslateMode } from './translate'

export const CUSTOM_MODEL_ID = '__custom__'
export const PREFIX = '__yetone-nextai-translator'
export const providers = ['OpenAI', 'Claude', 'Gemini'] as const

export const builtinActionModes: { name: string; mode: TranslateMode }[] = [
    {
        name: 'Translate',
        mode: 'translate',
    },
    {
        name: 'Polishing',
        mode: 'polishing',
    },
    {
        name: 'Summarize',
        mode: 'summarize',
    },
]
