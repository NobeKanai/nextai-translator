/* eslint-disable camelcase */
import { v4 as uuidv4 } from 'uuid'
import { getLangConfig, getLangName, LangCode } from '../common/lang'
import { codeBlock, oneLine, oneLineTrim } from 'common-tags'
import { getEngine } from './engines'
import { getSettings } from './utils'
import { throwIfAborted } from './abort'

export type TranslateMode = 'translate' | 'polishing' | 'summarize'
export type APIModel =
    | 'gpt-3.5-turbo-1106'
    | 'gpt-3.5-turbo'
    | 'gpt-3.5-turbo-0301'
    | 'gpt-3.5-turbo-0613'
    | 'gpt-3.5-turbo-16k'
    | 'gpt-3.5-turbo-16k-0613'
    | 'gpt-4'
    | 'gpt-4-0314'
    | 'gpt-4-0613'
    | 'gpt-4-32k'
    | 'gpt-4-32k-0314'
    | 'gpt-4-32k-0613'
    | string

export interface TranslateQuery {
    text: string
    writing?: boolean
    detectFrom: LangCode
    detectTo: LangCode
    mode: TranslateMode
    onMessage: (message: { content: string; role: string; isWordMode: boolean; isFullText?: boolean }) => Promise<void>
    onError: (error: string) => void
    onFinish: (reason: string) => void
    onStatusCode?: (statusCode: number) => void
    signal: AbortSignal
}

export interface TranslateResult {
    text?: string
    from?: string
    to?: string
    error?: string
}

export const isAWord = (langCode: string, text: string) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { Segmenter } = Intl as any
    if (!Segmenter) {
        return false
    }
    const segmenter = new Segmenter(langCode, { granularity: 'word' })
    const iterator = segmenter.segment(text)[Symbol.iterator]()
    return iterator.next().value?.segment === text
}

function getThinkingBudget(level: string): number {
    switch (level) {
        case 'low':
            return 5000
        case 'high':
            return 20000
        case 'medium':
        default:
            return 10000
    }
}

export class QuoteProcessor {
    private quote: string
    public quoteStart: string
    public quoteEnd: string
    private prevQuoteStartBuffer: string
    private prevQuoteEndBuffer: string

    constructor() {
        this.quote = uuidv4().replace(/-/g, '').slice(0, 4)
        this.quoteStart = `<${this.quote}>`
        this.quoteEnd = `</${this.quote}>`
        this.prevQuoteStartBuffer = ''
        this.prevQuoteEndBuffer = ''
    }

    public processText(text: string): string {
        const deltas = text.split('')
        const targetPieces = deltas.map((delta) => this.processTextDelta(delta))
        return targetPieces.join('')
    }

    private processTextDelta(textDelta: string): string {
        if (textDelta === '') {
            return ''
        }
        if (textDelta.trim() === this.quoteEnd) {
            return ''
        }
        let result = textDelta
        let quoteStartBuffer = this.prevQuoteStartBuffer
        let startIdx = 0
        for (let i = 0; i < textDelta.length; i++) {
            const char = textDelta[i]
            if (char === this.quoteStart[quoteStartBuffer.length]) {
                if (this.prevQuoteStartBuffer.length > 0) {
                    if (i === startIdx) {
                        quoteStartBuffer += char
                        result = textDelta.slice(i + 1)
                        startIdx += 1
                    } else {
                        result = this.prevQuoteStartBuffer + textDelta
                        quoteStartBuffer = ''
                        break
                    }
                } else {
                    quoteStartBuffer += char
                    result = textDelta.slice(i + 1)
                }
            } else {
                if (quoteStartBuffer.length === this.quoteStart.length) {
                    quoteStartBuffer = ''
                    break
                }
                if (quoteStartBuffer.length > 0) {
                    result = this.prevQuoteStartBuffer + textDelta
                    quoteStartBuffer = ''
                    break
                }
            }
        }
        this.prevQuoteStartBuffer = quoteStartBuffer
        textDelta = result
        let quoteEndBuffer = this.prevQuoteEndBuffer
        let endIdx = 0
        for (let i = 0; i < textDelta.length; i++) {
            const char = textDelta[i]
            if (char === this.quoteEnd[quoteEndBuffer.length]) {
                if (this.prevQuoteEndBuffer.length > 0) {
                    if (i === endIdx) {
                        quoteEndBuffer += char
                        result = textDelta.slice(i + 1)
                        endIdx += 1
                    } else {
                        result = this.prevQuoteEndBuffer + textDelta
                        quoteEndBuffer = ''
                        break
                    }
                } else {
                    quoteEndBuffer += char
                    result = textDelta.slice(0, textDelta.length - quoteEndBuffer.length)
                }
            } else {
                if (quoteEndBuffer.length === this.quoteEnd.length) {
                    quoteEndBuffer = ''
                    break
                }
                if (quoteEndBuffer.length > 0) {
                    result = this.prevQuoteEndBuffer + textDelta
                    quoteEndBuffer = ''
                    break
                }
            }
        }
        this.prevQuoteEndBuffer = quoteEndBuffer
        return result
    }
}

const chineseLangCodes = ['zh-Hans', 'zh-Hant', 'lzh', 'yue', 'jdbhw', 'xdbhw']

export async function translate(query: TranslateQuery) {
    throwIfAborted(query.signal)
    let rolePrompt = ''
    let commandPrompt = ''
    let contentPrompt = query.text
    let isWordMode = false

    const sourceLangCode = query.detectFrom
    const targetLangCode = query.detectTo
    const sourceLangName = getLangName(sourceLangCode)
    const targetLangName = getLangName(targetLangCode)
    console.debug('sourceLang', sourceLangName)
    console.debug('targetLang', targetLangName)
    const toChinese = chineseLangCodes.indexOf(targetLangCode) >= 0
    const targetLangConfig = getLangConfig(targetLangCode)
    const sourceLangConfig = getLangConfig(sourceLangCode)
    console.debug('Source language is', sourceLangConfig)
    rolePrompt = targetLangConfig.rolePrompt

    switch (query.mode) {
        case 'translate':
            commandPrompt = targetLangConfig.genCommandPrompt(sourceLangConfig)
            contentPrompt = query.text
            if (!query.writing && query.text.length < 5 && toChinese) {
                rolePrompt = codeBlock`
                    ${oneLineTrim`
                    你是一个翻译引擎，
                    请将给到的文本翻译成${targetLangName}。
                    请列出3种（如果有）最常用翻译结果：单词或短语，
                    并列出对应的适用语境（用中文阐述）、音标或转写、词性、双语示例。
                    按照下面格式用中文阐述：`}
                        ${oneLineTrim`
                        <序号><单词或短语> · /<${targetLangConfig.phoneticNotation}>/
                        `}
                        [<词性缩写>] <适用语境（用中文阐述）>
                        例句：<例句>(例句翻译)
                    `
                commandPrompt = ''
            }
            if (!query.writing && isAWord(sourceLangCode, query.text.trim())) {
                isWordMode = true
                if (toChinese) {
                    rolePrompt = codeBlock`
                        ${oneLineTrim`
                        你是一个翻译引擎，请翻译给出的文本，只需要翻译不需要解释。
                        当且仅当文本只有一个单词时，
                        请给出单词原始形态（如果有）、
                        单词的语种、
                        ${targetLangConfig.phoneticNotation && '对应的音标或转写、'}
                        所有含义（含词性）、
                        双语示例，至少三条例句。
                        如果你认为单词拼写错误，请提示我最可能的正确拼写，
                        否则请严格按照下面格式给到翻译结果：
                        `}
                            <单词>
                            [<语种>]· / ${targetLangConfig.phoneticNotation && `<${targetLangConfig.phoneticNotation}>`}
                            [<词性缩写>] <中文含义>]
                            例句：
                            <序号><例句>(例句翻译)
                            词源：
                            <词源>
                        `
                    commandPrompt = '好的，我明白了，请给我这个单词。'
                    contentPrompt = `单词是：${query.text}`
                } else {
                    const isSameLanguage = sourceLangCode === targetLangCode
                    rolePrompt = codeBlock`${oneLine`
                            You are a professional translation engine.
                            Please translate the text into ${targetLangName} without explanation.
                            When the text has only one word,
                            please act as a professional
                            ${sourceLangName}-${targetLangName} dictionary,
                            and list the original form of the word (if any),
                            the language of the word,
                            ${
                                targetLangConfig.phoneticNotation &&
                                'the corresponding phonetic notation or transcription, '
                            }
                            all senses with parts of speech,
                            ${isSameLanguage ? '' : 'bilingual '}
                            sentence examples (at least 3) and etymology.
                            If you think there is a spelling mistake,
                            please tell me the most possible correct word
                            otherwise reply in the following format:
                            `}
<word> (<original form>)
${oneLine`
[<language>]· /
${targetLangConfig.phoneticNotation && `<${targetLangConfig.phoneticNotation}>`}
`}
${oneLine`
[<part of speech>]
${isSameLanguage ? '' : '<translated meaning> / '}
<meaning in source language>
`}
Examples:
<index>. <sentence>(<sentence translation>)
Etymology:
<etymology>`
                    commandPrompt = 'I understand. Please give me the word.'
                    contentPrompt = `The word is: ${query.text}`
                }
            }
            break
        case 'polishing':
            rolePrompt = 'You are an expert translator, translate directly without explanation.'
            commandPrompt = `Please edit the following sentences in ${sourceLangName} to improve clarity, conciseness, and coherence, making them match the expression of native speakers.`
            contentPrompt = query.text
            break
        case 'summarize':
            rolePrompt = "You are a professional text summarizer, you can only summarize the text, don't interpret it."
            commandPrompt = oneLine`
                Please summarize this text in the most concise language
                and must use ${targetLangName} language!`
            contentPrompt = query.text
            break
    }

    if (contentPrompt) {
        commandPrompt = `Only reply the result and nothing else. ${commandPrompt}:\n\n${contentPrompt.trimEnd()}`
    }

    const settings = await getSettings()
    throwIfAborted(query.signal)

    const effectiveProvider = settings.provider

    // Resolve Claude thinking settings
    let thinkingBudget: number | undefined
    if (effectiveProvider === 'Claude' && settings.claudeThinking) {
        thinkingBudget = getThinkingBudget(settings.claudeThinkingLevel ?? 'medium')
    }

    const engine = getEngine(effectiveProvider)
    await engine.sendMessage({
        signal: query.signal,
        rolePrompt,
        commandPrompt,
        thinkingBudget,
        onMessage: async (message) => {
            await query.onMessage({ ...message, isWordMode })
        },
        onFinished: (reason) => {
            query.onFinish(reason)
        },
        onError: (error) => {
            query.onError(error)
        },
        onStatusCode: (statusCode) => {
            query.onStatusCode?.(statusCode)
        },
    })
}
