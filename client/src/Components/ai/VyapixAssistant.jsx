import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import {
  Sparkles,
  X,
  Minus,
  Send,
  Copy,
  Check,
  RotateCcw,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';
import aiService from '../../services/aiService';
import MarkdownMessage from './MarkdownMessage';

const SUGGESTED_QUESTIONS = [
  'How can I create my first invoice?',
  'How can I manage product stock?',
  'How can I make billing faster?',
  'How do I use barcode scanning?',
  'How can I manage multiple counters?',
  'How can I understand my sales reports?',
];

export const VyapixAssistant = () => {
  const location = useLocation();

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [previousInteractionId, setPreviousInteractionId] = useState(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const isBillingRoute = location.pathname.startsWith('/billing');

  // Auto-scroll to latest message or typing state
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, isOpen]);

  // Focus input slightly after opening chat window
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleSend = async (rawText) => {
    const text = String(rawText ?? input).trim();
    if (!text || loading) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
    };

    const historySnapshot = messages.slice(-20).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    if (rawText === undefined) {
      setInput('');
    }
    setErrorMsg('');
    setLoading(true);

    try {
      const res = await aiService.sendMessage({
        message: text,
        history: historySnapshot,
        previousInteractionId,
        currentPath: location.pathname,
      });

      if (res?.success && res?.data?.reply) {
        const aiMsg = {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          content: res.data.reply,
        };
        setMessages((prev) => [...prev, aiMsg]);
        if (res.data.interactionId) {
          setPreviousInteractionId(res.data.interactionId);
        }
      } else {
        setErrorMsg(
          res?.message || 'Unable to generate a response. Please try again.'
        );
      }
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          err?.message ||
          'Something went wrong connecting to Vyapix AI.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleNewChat = () => {
    if (loading) return;
    setMessages([]);
    setPreviousInteractionId(null);
    setErrorMsg('');
    setInput('');
    inputRef.current?.focus();
  };

  const handleCopyMessage = async (msg) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <>
      {/* Floating Launcher Button */}
      {!isOpen && (
        <div
          className={`group fixed right-4 z-[150] sm:right-5 ${
            isBillingRoute ? 'bottom-24' : 'bottom-5'
          }`}
        >
          {/* Tooltip */}
          <span className="pointer-events-none absolute right-full top-1/2 mr-2.5 hidden -translate-y-1/2 whitespace-nowrap rounded-lg border border-orange-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 opacity-0 shadow-md transition-opacity group-hover:opacity-100 dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F5F5] sm:block">
            Ask Vyapix AI
          </span>

          <button
            type="button"
            onClick={() => setIsOpen(true)}
            title="Ask Vyapix AI"
            aria-label="Open Vyapix AI Assistant"
            className="relative flex h-12 w-12 items-center justify-center rounded-full bg-orange-500 text-white shadow-lg shadow-orange-500/30 transition hover:scale-105 hover:bg-orange-600 focus:outline-none focus:ring-4 focus:ring-orange-300 dark:shadow-[0_0_24px_rgba(255,140,0,0.45)]"
          >
            <Sparkles className="h-5 w-5" />
            {messages.length > 0 && (
              <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-[#121212]" />
            )}
          </button>
        </div>
      )}

      {/* ChatGPT-inspired Floating Assistant Panel */}
      {isOpen && (
        <aside
          aria-label="Vyapix AI Assistant"
          className="fixed bottom-3 right-3 z-[150] flex h-[min(600px,calc(100dvh-1.5rem))] w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-2xl border border-orange-200 bg-white shadow-2xl dark:border-[#303030] dark:bg-[#1A1A1A] dark:shadow-[0_0_32px_rgba(255,140,0,0.12)] sm:bottom-5 sm:right-5 sm:w-[400px]"
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-orange-100 bg-orange-50/70 px-4 py-3 dark:border-[#303030] dark:bg-[#222222]">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white shadow-xs dark:shadow-[0_0_16px_rgba(255,140,0,0.35)]">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-slate-900 dark:text-[#F5F5F5]">
                  Vyapix AI Assistant
                </h3>
                <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#B0B0B0]">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {loading ? 'Thinking...' : 'Online • Ready'}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleNewChat}
                  disabled={loading}
                  title="New chat"
                  aria-label="Start new chat"
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-orange-100 hover:text-orange-700 disabled:opacity-40 dark:text-[#B0B0B0] dark:hover:bg-[#2E2E2E] dark:hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Minimize"
                aria-label="Minimize chat"
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-orange-100 hover:text-slate-800 dark:text-[#B0B0B0] dark:hover:bg-[#2E2E2E] dark:hover:text-white"
              >
                <Minus className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close"
                aria-label="Close chat"
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:text-[#B0B0B0] dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Messages Area */}
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 ? (
              <div className="space-y-4 py-2">
                <div className="rounded-2xl border border-orange-100 bg-orange-50/50 p-4 dark:border-[#303030] dark:bg-[#222222]">
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500 text-white">
                    <MessageSquare className="h-4 w-4" />
                  </div>
                  <p className="text-sm font-semibold leading-relaxed text-slate-900 dark:text-[#F5F5F5]">
                    Hi! I&apos;m Vyapix AI Assistant. How can I help you manage your business faster today?
                  </p>
                </div>

                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-[#B0B0B0]">
                    Suggested Questions
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {SUGGESTED_QUESTIONS.map((question) => (
                      <button
                        key={question}
                        type="button"
                        onClick={() => handleSend(question)}
                        disabled={loading}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-orange-300 hover:bg-orange-50/70 hover:text-orange-700 disabled:opacity-50 dark:border-[#303030] dark:bg-[#242424] dark:text-[#E5E5E5] dark:hover:border-orange-500/60 dark:hover:bg-[#2C241E] dark:hover:text-orange-300"
                      >
                        {question}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                const isCopied = copiedId === msg.id;

                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs ${
                        isUser
                          ? 'rounded-br-sm bg-orange-500 text-white shadow-xs'
                          : 'rounded-bl-sm border border-slate-200 bg-slate-50 text-slate-800 dark:border-[#303030] dark:bg-[#242424] dark:text-[#F5F5F5]'
                      }`}
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap break-words leading-relaxed">
                          {msg.content}
                        </p>
                      ) : (
                        <>
                          <MarkdownMessage content={msg.content} />
                          <div className="mt-2 flex justify-end border-t border-slate-200/70 pt-1.5 dark:border-[#333333]">
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msg)}
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-800 dark:text-[#B0B0B0] dark:hover:bg-[#333333] dark:hover:text-white"
                            >
                              {isCopied ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-500" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  Copy
                                </>
                              )}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {/* Loading / Typing Bubble */}
            {loading && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500 dark:border-[#303030] dark:bg-[#242424] dark:text-[#B0B0B0]">
                  <span className="flex gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-orange-500 [animation-delay:0ms]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-orange-500 [animation-delay:150ms]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-orange-500 [animation-delay:300ms]" />
                  </span>
                  <span>Vyapix AI is typing...</span>
                </div>
              </div>
            )}

            {/* Error Banner */}
            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Fixed Bottom Input */}
          <div className="shrink-0 border-t border-slate-200 bg-white p-3 dark:border-[#303030] dark:bg-[#1E1E1E]">
            <div className="flex items-end gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1.5 focus-within:border-orange-400 focus-within:ring-2 focus-within:ring-orange-500/15 dark:border-[#383838] dark:bg-[#262626]">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask anything about Vyapix..."
                disabled={loading}
                aria-label="Message Vyapix AI Assistant"
                className="max-h-28 min-h-[36px] flex-1 resize-none !border-0 !bg-transparent px-2 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F5F5F5] dark:placeholder:text-[#8E8E8E]"
              />
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-500 text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1.5 text-center text-[10px] text-slate-400 dark:text-[#8E8E8E]">
              Enter to send • Shift + Enter for new line
            </p>
          </div>
        </aside>
      )}
    </>,
    document.body
  );
};

export default VyapixAssistant;
