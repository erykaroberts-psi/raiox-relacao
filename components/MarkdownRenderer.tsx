import React from 'react';
import ReactMarkdown from 'react-markdown';

interface MarkdownRendererProps {
    content: string;
}

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content }) => {
    return (
        <div className="prose prose-invert prose-indigo max-w-none text-sm sm:text-base leading-relaxed break-words">
            <ReactMarkdown
                components={{
                    code({ className, children, ...props }) {
                        const match = /language-(\w+)/.exec(className || '');
                        const isInline = !match && !String(children).includes('\n');
                        
                        if (isInline) {
                             return (
                                <code className="bg-gray-800 text-indigo-300 px-1.5 py-0.5 rounded font-mono text-xs" {...props}>
                                    {children}
                                </code>
                            );
                        }

                        return (
                            <div className="bg-gray-900 rounded-lg p-3 my-2 overflow-x-auto border border-gray-700/50">
                                <code className="font-mono text-sm text-gray-200" {...props}>
                                    {children}
                                </code>
                            </div>
                        );
                    },
                    p({ children }) {
                        return <p className="mb-2 last:mb-0">{children}</p>
                    },
                    ul({ children }) {
                        return <ul className="list-disc ml-4 mb-2 space-y-1">{children}</ul>
                    },
                    // Global rule for Ordered Lists: Checkmark + Number
                    ol({ children }) {
                        return (
                            <ol className="list-none ml-0 mb-2 space-y-2" style={{ counterReset: 'list-counter' }}>
                                {children}
                            </ol>
                        )
                    },
                    li({ children, ...props }) {
                        return <li className="mb-1">{children}</li>
                    },
                    a({ href, children }) {
                        return <a href={href} target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:underline">{children}</a>
                    }
                }}
            >
                {content}
            </ReactMarkdown>
            
            {/* 
                Injecting specific styles for the ordered list to match the "Check + Number" requirement 
                globally for this renderer.
            */}
            <style>{`
                ol {
                    counter-reset: list-counter;
                    list-style: none;
                    padding-left: 0;
                }
                ol > li {
                    counter-increment: list-counter;
                    position: relative;
                    padding-left: 2.5rem; /* Space for icon */
                    margin-bottom: 0.75rem;
                }
                ol > li::before {
                    content: "✔️ " counter(list-counter) ".";
                    position: absolute;
                    left: 0;
                    font-weight: 700;
                    color: #6B1E24; /* Brand Red */
                    font-size: 0.9em;
                }
            `}</style>
        </div>
    );
};

export default MarkdownRenderer;