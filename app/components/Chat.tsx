'use client';

import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';

export default function Chat() {
    const [messages, setMessages] = useState<{ role: string, content: string }[]>([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const sendMessage = async () => {
        if (!input.trim()) return;

        const userMessage = { role: 'user', content: input };
        setMessages((prev) => [...prev, userMessage]);
        setInput('');
        setLoading(true);

        try {
            const res = await fetch('/api/ai', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: input,
                    history: messages // Send previous messages as history
                })
            });

            const data = await res.json();

            if (data.error) throw new Error(data.error);

            const assistantMessage = { role: 'assistant', content: data.content };
            setMessages((prev) => [...prev, assistantMessage]);

        } catch (error) {
            console.error("Fetch error:", error);
            const errorMessage = error instanceof Error ? error.message : 'Something went wrong.';
            setMessages((prev) => [
                ...prev,
                { role: 'assistant', content: `Error: ${errorMessage}` }
            ]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex flex-col h-full w-full text-[var(--foreground)] bg-[var(--background)]">
            {/* Sidebar / Topbar placeholder - For now just a clean header */}
            {/* <div className="p-4 border-b border-[var(--border-color)] bg-[var(--sidebar)] text-center font-bold">
                Bike Expert 
            </div> */}

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto scroll-smooth">
                {messages.length === 0 && (
                    <div className="flex flex-col items-center justify-center h-full text-center p-8 opacity-80">
                        <div className="bg-[var(--sidebar)] p-4 rounded-full mb-4">
                            <span className="text-4xl">🏍️</span>
                        </div>
                        <h2 className="text-2xl font-semibold mb-2">Bike Expert AI</h2>
                        <p className="max-w-md text-sm opacity-60">Ask for recommendations, troubleshooting help, or comparisons.</p>
                    </div>
                )}

                {messages.map((msg, index) => (
                    <div
                        key={index}
                        className={`w-full border-b border-black/10 dark:border-gray-900/50 ${msg.role === 'assistant' ? 'bg-[var(--ai-msg)]' : 'bg-[var(--user-msg)]'
                            }`}
                    >
                        <div className="max-w-3xl mx-auto flex gap-6 p-6">
                            {/* Avatar */}
                            <div className={`w-8 h-8 rounded-sm flex items-center justify-center shrink-0 ${msg.role === 'assistant' ? 'bg-green-500' : 'bg-indigo-600'
                                }`}>
                                {msg.role === 'assistant' ? 'AI' : 'U'}
                            </div>

                            {/* Content */}
                            <div className="prose prose-invert min-w-0 flex-1 overflow-hidden">
                                {msg.role === 'assistant' ? (
                                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                                ) : (
                                    <p className="whitespace-pre-wrap text-base">{msg.content}</p>
                                )}
                            </div>
                        </div>
                    </div>
                ))}

                {loading && (
                    <div className="w-full bg-[var(--ai-msg)] border-b border-black/10 dark:border-gray-900/50">
                        <div className="max-w-3xl mx-auto flex gap-6 p-6">
                            <div className="w-8 h-8 rounded-sm bg-green-500 flex items-center justify-center shrink-0">AI</div>
                            <div className="flex items-center">
                                <span className="animate-pulse">Thinking...</span>
                            </div>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="w-full p-4 border-t border-[var(--border-color)] bg-[var(--background)]">
                <div className="max-w-3xl mx-auto relative">
                    <input
                        type="text"
                        className="w-full bg-[var(--input-bg)] text-white rounded-md pl-4 pr-12 py-3 shadow-[0_0_15px_rgba(0,0,0,0.1)] focus:outline-none focus:ring-1 focus:ring-gray-400 placeholder-gray-400"
                        placeholder="Send a message..."
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                        autoFocus
                    />
                    <button
                        onClick={sendMessage}
                        disabled={loading || !input.trim()}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-md text-gray-400 hover:bg-gray-900 hover:text-gray-200 disabled:opacity-40 transition-all"
                    >
                        <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                    </button>
                    <div className="text-center text-xs text-gray-500 mt-2">
                        Bike Expert AI may produce inaccurate information about bike specs.
                    </div>
                </div>
            </div>
        </div>
    );
}
