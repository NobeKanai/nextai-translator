import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { CodeBlock } from './CodeBlock'
import { useTheme } from '../hooks/useTheme'
import { Children, CSSProperties, HTMLAttributeAnchorTarget, ReactNode } from 'react'
import { LangCode } from '../lang'
import { TTSProvider } from '../tts/types'
import { PhoneticText } from './PhoneticText'

export interface IMarkdownProps {
    children: string
    linkTarget?: HTMLAttributeAnchorTarget
    speechLang?: LangCode
    speechText?: string
    ttsProvider?: TTSProvider
    ttsVoice?: string
    ttsRate?: number
    ttsVolume?: number
}

export function Markdown({
    children,
    linkTarget,
    speechLang,
    speechText,
    ttsProvider,
    ttsVoice,
    ttsRate,
    ttsVolume,
}: IMarkdownProps) {
    const { theme, themeType } = useTheme()

    const isDarkTheme = themeType === 'dark'
    const tableCellStyle: CSSProperties = {
        border: `1px solid ${isDarkTheme ? 'rgba(255, 255, 255, 0.28)' : 'rgba(0, 0, 0, 0.25)'}`,
        padding: '0.4rem 0.75rem',
        textAlign: 'center',
        verticalAlign: 'middle',
        wordBreak: 'break-word',
        overflowWrap: 'break-word',
    }

    const renderPhonetics = (content: ReactNode) => {
        if (!speechLang) {
            return content
        }
        return Children.map(content, (child) =>
            typeof child === 'string' ? (
                <PhoneticText
                    text={child}
                    fallbackText={speechText}
                    lang={speechLang}
                    provider={ttsProvider}
                    voice={ttsVoice}
                    rate={ttsRate}
                    volume={ttsVolume}
                />
            ) : (
                child
            )
        )
    }

    return (
        <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                p({ node, children, ...props }) {
                    return <p {...props}>{renderPhonetics(children)}</p>
                },
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                li({ node, children, ...props }) {
                    return <li {...props}>{renderPhonetics(children)}</li>
                },
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                a({ node, className, children, ...props }) {
                    const newProps = {
                        target: linkTarget,
                        ...props,
                    }
                    return <a {...newProps}>{children}</a>
                },
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                code({ node, inline, className, children, ...props }) {
                    if (inline) {
                        return (
                            <code
                                {...props}
                                className={className}
                                style={{
                                    backgroundColor: theme.colors.backgroundSecondary,
                                    color: theme.colors.contentSecondary,
                                    padding: '0.2rem',
                                    borderRadius: '0.2rem',
                                }}
                            >
                                {children}
                            </code>
                        )
                    }
                    const match = /language-(\w+)/.exec(className || '')
                    let language = 'text'
                    if (match) {
                        language = match[1]
                    }
                    const code = (children as string[])[0]
                    return <CodeBlock code={code} language={language} />
                },
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                table({ node, children, ...props }) {
                    return (
                        <table
                            {...props}
                            style={{
                                borderCollapse: 'collapse',
                                margin: '0.6rem auto',
                                maxWidth: '100%',
                            }}
                        >
                            {children}
                        </table>
                    )
                },
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                th({ node, isHeader, children, ...props }) {
                    return (
                        <th
                            {...props}
                            style={{
                                ...tableCellStyle,
                                fontWeight: 600,
                                backgroundColor: isDarkTheme ? 'rgba(0, 0, 0, 0.45)' : '#374151',
                                color: isDarkTheme ? theme.colors.contentPrimary : '#ffffff',
                            }}
                        >
                            {children}
                        </th>
                    )
                },
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                td({ node, isHeader, children, ...props }) {
                    return (
                        <td {...props} style={tableCellStyle}>
                            {children}
                        </td>
                    )
                },
            }}
        >
            {children}
        </ReactMarkdown>
    )
}
