import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useTheme } from '../hooks/useTheme'
import { CSSProperties, HTMLAttributeAnchorTarget } from 'react'

export interface IMarkdownProps {
    children: string
    linkTarget?: HTMLAttributeAnchorTarget
}

export function Markdown({ children, linkTarget }: IMarkdownProps) {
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

    return (
        <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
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
                    return (
                        <pre
                            style={{
                                backgroundColor: theme.colors.backgroundSecondary,
                                color: theme.colors.contentPrimary,
                                padding: '0.6rem 0.8rem',
                                borderRadius: '0.4rem',
                                overflowX: 'auto',
                                margin: '0.4rem 0',
                            }}
                        >
                            <code {...props} className={className}>
                                {children}
                            </code>
                        </pre>
                    )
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
