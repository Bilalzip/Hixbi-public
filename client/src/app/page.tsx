"use client"
import { Send, Bot, User, ChevronDown, MessageSquare, Plus, Menu, X, MoreVertical, Trash2, Search, Paperclip } from 'lucide-react';
import { useState, useRef, useEffect, useCallback } from "react";
import {  useSession } from "next-auth/react";
import type { Message, ChatSession } from '../types/chatPage';
import SidebarAccountCard from '@/components/SidebarAccountCard';
type UIAttachment = {
  id: string;
  title: string;
  mimeType: string;
  size: number;
  status: 'uploading' | 'done' | 'error';
};

export default function Page() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [inputMessage, setInputMessage] = useState('');
  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [deletingSession, setDeletingSession] = useState<string | null>(null);
  const [searchEnabled, setSearchEnabled] = useState(false);
  const { data: session, status } = useSession();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const streamingMessageRef = useRef("");
  const currentStreamingId = useRef<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const modelDropdownRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const dropdownRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});
  const [availableModels, setAvailableModels] = useState<{ id: string; name: string }[]>([]);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<
  {
    status: string; id: string; title: string; mimeType: string; size: number 
}[]
>([]);
const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };
  
  useEffect(() => {
    scrollToBottom();
  }, [messages]);


  // const handleAttachment = async () => {
  //   if (!session?.user?.email) return;
  
  //   // create a hidden input on first use
  //   if (!fileInputRef.current) {
  //     const input = document.createElement('input');
  //     input.type = 'file';
  //     input.multiple = true;
  //     input.accept = '.pdf,.txt,.md,.json,.csv,.log,application/pdf,text/*';
  //     input.onchange = async () => {
  //       const files = Array.from(input.files ?? []);
  //       if (!files.length) return;
  //       const form = new FormData();
  //       form.append('email', session.user.email!);
  //       if (sessionId) form.append('sessionId', sessionId);
  //       for (const f of files) form.append('files', f);
  
  //       try {
  //         const res = await fetch('/api/upload', { method: 'POST', body: form });
  //         const data = await res.json();
  //         if (!res.ok) throw new Error(data?.error || 'Upload failed');
  
  //         // If a new session was created on the server, adopt it
  //         if (data.sessionId && !sessionId) {
  //           setSessionId(data.sessionId);
  //           // optionally refresh history so the new session appears
  //           setTimeout(() => loadChatHistory(), 600);
  //         }
  
  //         if (Array.isArray(data.attachments)) {
  //           setAttachments((prev) => [
  //             ...prev,
  //             ...data.attachments.map((a: any) => ({
  //               id: a.id,
  //               title: a.title,
  //               mimeType: a.mimeType,
  //               size: a.size,
  //             })),
  //           ]);
  //         }
  //       } catch (e) {
  //         console.error(e);
  //         // TODO: toast error UI if desired
  //       } finally {
  //         // allow reselecting same file names
  //         input.value = '';
  //       }
  //     };
  //     fileInputRef.current = input;
  //   }
  
  //   fileInputRef.current.click();
  // };


  
  const handleAttachment = async () => {
    if (!session?.user?.email) return;
    const email = session?.user?.email;
    if (!email) throw new Error("No email in session");
  
    if (!fileInputRef.current) {
      const input = document.createElement('input');
      input.type = 'file';
      input.multiple = true;
      input.accept = '.pdf,.txt,.md,.json,.csv,.log,application/pdf,text/*';
  
      input.onchange = async () => {
        const files = Array.from(input.files ?? []);
        if (!files.length) return;
  
        const tempBatchId = `batch-${Date.now()}`;
        const tempItems: UIAttachment[] = files.map((f, i) => ({
          id: `${tempBatchId}-${i}`,
          title: f.name,
          mimeType: f.type || 'application/octet-stream',
          size: f.size,
          status: 'uploading',
        }));
        setAttachments(prev => [...prev, ...tempItems]);
        const form = new FormData();
        form.append('email', email);
        if (sessionId) form.append('sessionId', sessionId);
        for (const f of files) form.append('files', f);
  
        try {
          const res = await fetch('/api/upload', { method: 'POST', body: form });
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error || 'Upload failed');
  
          // If a new session was created on the server, adopt it
          if (data.sessionId && !sessionId) {
            setSessionId(data.sessionId);
            setTimeout(() => loadChatHistory(), 600);
          }
  
         
          setAttachments(prev => {
            const withoutTemp = prev.filter(a => !a.id.startsWith(tempBatchId));
            const realOnes: UIAttachment[] = (Array.isArray(data.attachments) ? data.attachments : []).map((a: { id: string; title: string; mimeType: string; size: number }) => ({
              id: a.id,
              title: a.title,
              mimeType: a.mimeType,
              size: a.size,
              status: 'done',
            }));
            return [...withoutTemp, ...realOnes];
          });
        } catch (e) {
          setAttachments(prev =>
            prev.map(a =>
              a.id.startsWith(tempBatchId) ? { ...a, status: 'error' + e } : a
            )
          );
        } finally {
          input.value = '';
        }
      };
  
      fileInputRef.current = input;
    }
  
    fileInputRef.current.click();
  };
  
  useEffect(() => {
    const fetchModels = async () => {
      try {
        const res = await fetch("https://services.chatappall.workers.dev/api/models");
        if (!res.ok) throw new Error("Failed to fetch models");
        const data = await res.json();
        if (Array.isArray(data.models)) {
          setAvailableModels(
            data.models.map((m: { id: string; name: string }) => ({ id: m.id, name: m.name }))
          );
          setSelectedModel(data.models[0]?.id || null);
        }
      } catch (err) {
        console.error("Error loading models:", err);
      }
    };
    fetchModels();
  }, []);
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modelDropdownRef.current && !modelDropdownRef.current.contains(event.target as Node)) {
        setShowModelDropdown(false);
      }
      if (sidebarRef.current && !sidebarRef.current.contains(event.target as Node) && 
          !(event.target as Element)?.closest('[data-sidebar-trigger]')) {
        setSidebarOpen(false);
      }
      if (activeDropdown) {
        const activeDropdownElement = dropdownRefs.current[activeDropdown];
        if (activeDropdownElement && !activeDropdownElement.contains(event.target as Node) &&
            !(event.target as Element)?.closest(`[data-dropdown-trigger="${activeDropdown}"]`)) {
          setActiveDropdown(null);
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [activeDropdown]);

  const loadChatHistory = useCallback(async () => {
    if (!session?.user?.email) return;
    
    setLoadingHistory(true);
    try {
      const response = await fetch("https://services.chatappall.workers.dev/api/chat/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: session.user.email }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setChatSessions(data.sessions || []);
      }
    } catch (error) {
      console.error("Failed to load chat history:", error);
    } finally {
      setLoadingHistory(false);
    }
  },[session?.user?.email]);
  
  
  
  useEffect(() => {
    if (session?.user?.email) {
      loadChatHistory();
    }
  }, [session?.user?.email,loadChatHistory]);
  
  const loadChatSession = async (chatSessionId: string) => {
    if (!session?.user?.email) return;
    
    try {
      const response = await fetch("https://services.chatappall.workers.dev/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          email: session.user.email,
          sessionId: chatSessionId 
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages || []);
        setSessionId(chatSessionId);
        setSidebarOpen(false);
        setActiveDropdown(null);
      }
    } catch (error) {
      console.error("Failed to load chat messages:", error);
    }
  };

  const deleteChatSession = async (chatSessionId: string) => {
    if (!session?.user?.email || deletingSession) return;
    
    setDeletingSession(chatSessionId);
    
    try {
      const response = await fetch("https://services.chatappall.workers.dev/api/chat/delete", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          email: session.user.email,
          sessionId: chatSessionId 
        }),
      });
      
      if (response.ok) {
        setChatSessions(prev => prev.filter(chat => chat.id !== chatSessionId));
        if (sessionId === chatSessionId) {
          setMessages([]);
          setSessionId(null);
        }
        
        setActiveDropdown(null);
      } else {
        const errorData = await response.json();
        console.error("Failed to delete chat session:", errorData.error);
        // You could show a toast notification here
      }
    } catch (error) {
      console.error("Failed to delete chat session:", error);
      // You could show a toast notification here
    } finally {
      setDeletingSession(null);
    }
  };
  const updateStreamingMessage = (text: string) => {
    streamingMessageRef.current += text;
    if (currentStreamingId.current) {
      setMessages(prev => 
        prev.map(msg => 
          msg.id === currentStreamingId.current 
            ? { ...msg, content: streamingMessageRef.current }
            : msg
        )
      );
    }
  };

  const sendMessage = async (message: string) => {
    if (!message.trim()) return;
    
    if (!session?.user?.email) {
      console.error("User not authenticated");
      return;
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      content: message,
      role: 'user',
      timestamp: new Date(),
    };

    const assistantMessageId = (Date.now() + 1).toString();
    const assistantMessage: Message = {
      id: assistantMessageId,
      content: '',
      role: 'assistant',
      timestamp: new Date(),
      model: selectedModel ?? undefined,
    };
    
    setMessages(prev => [...prev, userMessage, assistantMessage]);
    setIsStreaming(true);
    streamingMessageRef.current = "";
    currentStreamingId.current = assistantMessageId;
    setInputMessage('');
    try {
      const response = await fetch("https://services.chatappall.workers.dev/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          message: message,
          model: selectedModel,
          email: session?.user?.email,
          sessionId,
          searchEnabled
        }),
      });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    setMessages(prev =>
      prev.map(msg =>
        msg.id === assistantMessageId
          ? { ...msg, content: errorData.message || "❌ Quota exceeded. Please upgrade your plan." }
          : msg
      )
    );

    setIsStreaming(false);
    return;
  }
      
      const newSessionId = response.headers.get('X-Session-Id');
      if (newSessionId && !sessionId) {
        setSessionId(newSessionId);
        setTimeout(() => loadChatHistory(), 1000);
      }

      // const reader = response.body?.getReader();
      // const decoder = new TextDecoder("utf-8");
      // let done = false;
      
      // while (!done) {
      //   const { value, done: streamDone } = await reader?.read();
      //   done = streamDone;
      //   if (value) {
      //     const chunk = decoder.decode(value, { stream: true });
      //     updateStreamingMessage(chunk);
      //   }
      // }


      const reader = response.body?.getReader();
if (!reader) {
  const text = await response.text();
  updateStreamingMessage(text);
  return;
}

const decoder = new TextDecoder("utf-8");
while (true) {
  const { value, done: streamDone } = await reader.read(); // no "?."
  if (streamDone) break;
  if (value) updateStreamingMessage(decoder.decode(value, { stream: true }));
}

    } catch (error) {
      
      setMessages(prev => 
        prev.map(msg => 
          msg.id === assistantMessageId 
            ? { ...msg, content: "Failed to get response. Please try again." }
            : msg
        )
      );
    } finally {
      if (currentStreamingId.current && streamingMessageRef.current) {
        setMessages(prev => 
          prev.map(msg => 
            msg.id === currentStreamingId.current 
              ? { ...msg, content: streamingMessageRef.current }
              : msg
          )
        );
      }
      
      setIsStreaming(false);
      currentStreamingId.current = null;
      streamingMessageRef.current = "";
    }
  };

  const handleSubmit = () => {
    if (inputMessage.trim() && !isStreaming && session?.user?.email) {
      sendMessage(inputMessage);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const target = e.target;
    setInputMessage(target.value);
    target.style.height = 'auto';
    target.style.height = `${Math.min(target.scrollHeight, 120)}px`;
  };

  const newChat = () => {
    setMessages([]);
    setSessionId(null);
    setSidebarOpen(false);
  };

  const selectedModelInfo = availableModels.find(m => m.id === selectedModel);

 
  if (status === "loading") {
    return (
      <div className="flex items-center justify-center h-screen bg-zinc-950">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-zinc-600 border-t-zinc-300 rounded-full animate-spin"></div>
          <div className="text-zinc-400">Loading...</div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex items-center justify-center h-screen bg-zinc-950">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-white mb-4">Please sign in to continue</h2>
          <p className="text-zinc-400">You need to be authenticated to use the chat.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-zinc-950">
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/80 z-40 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <div
        ref={sidebarRef}
        className={`fixed md:relative w-64 h-full bg-zinc-900 border-r border-zinc-800 flex flex-col z-50 transform transition-transform duration-300 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Close button for mobile */}
        <div className="md:hidden flex justify-end p-3">
          <button
            onClick={() => setSidebarOpen(false)}
            className="p-2 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        
        {/* New Chat Button */}
        <div className="p-3 border-b border-zinc-800">
          <button
            onClick={newChat}
            className="w-full flex items-center gap-3 px-4 py-2.5 bg-zinc-50 hover:bg-zinc-100 text-zinc-900 rounded-lg transition-colors font-medium text-sm"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </button>
        </div>
        
        {/* Chat History */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-3">
            <h3 className="text-xs font-medium text-zinc-500 uppercase tracking-wide mb-3">Recent Chats</h3>
            {loadingHistory ? (
              <div className="flex items-center gap-2 text-zinc-400 text-sm px-3 py-2">
                <div className="w-3 h-3 border-2 border-zinc-600 border-t-zinc-400 rounded-full animate-spin"></div>
                Loading...
              </div>
            ) : chatSessions.length === 0 ? (
              <div className="text-sm text-zinc-500 text-center py-8">
                <MessageSquare className="w-6 h-6 mx-auto mb-2 opacity-50" />
                No conversations yet
              </div>
            ) : (
              <div className="space-y-1">
                {chatSessions.map((chat) => (
                  <div
                    key={chat.id}
                    className={`group relative rounded-lg transition-all duration-200 ${
                      sessionId === chat.id ? 'bg-zinc-800' : 'hover:bg-zinc-800/50'
                    }`}
                  >
                    <button
                      onClick={() => loadChatSession(chat.id)}
                      className="w-full text-left p-3 pr-10 rounded-lg"
                    >
                      <div className="text-sm font-medium text-zinc-200 truncate">
                        {chat.title}
                      </div>
                      {chat.lastMessage ? (
                        <div className="text-xs text-zinc-500 truncate mt-1">
                          {chat.lastMessage}
                        </div> ): (
                          <div className="text-xs text-zinc-500 truncate mt-1">
                            No messages yet
                          </div>
                        )
                      }
                    </button>
                    
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        data-dropdown-trigger={chat.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveDropdown(activeDropdown === chat.id ? null : chat.id);
                        }}
                        className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700 rounded-md transition-all"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                      {activeDropdown === chat.id && (
                        <div
                          ref={el => { dropdownRefs.current[chat.id] = el; }}
                          className="absolute right-0 top-full mt-1 bg-zinc-800 border border-zinc-700 rounded-lg shadow-xl z-60 min-w-32 overflow-hidden"
                        >
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteChatSession(chat.id);
                            }}
                            disabled={deletingSession === chat.id}
                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {deletingSession === chat.id ? (
                              <div className="w-4 h-4 border-2 border-red-400/30 border-t-red-400 rounded-full animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <SidebarAccountCard/>
      </div>
      <div className="flex-1 flex flex-col">
        <div className="bg-zinc-900/50 backdrop-blur-sm border-b border-zinc-800 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              data-sidebar-trigger
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="md:hidden p-2 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gradient-to-br from-zinc-600 to-zinc-700 rounded-lg flex items-center justify-center">
                <Bot className="w-4 h-4 text-zinc-200" />
              </div>
              <span className="text-zinc-200 font-medium">Hixbi</span>
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center p-6">
              <div className="w-16 h-16 bg-zinc-800 rounded-2xl flex items-center justify-center mb-6">
                <MessageSquare className="w-8 h-8 text-zinc-400" />
              </div>
              <h2 className="text-xl font-semibold text-zinc-200 mb-2">How can I help you today?</h2>
              <p className="text-zinc-500 max-w-md leading-relaxed text-sm">
                Start a conversation by typing a message below. I can help with questions, writing, coding, and more.
              </p>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto p-4 space-y-6">
              {messages.map((message) => (
                <div key={message.id} className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : ''}`}>
                  {message.role === 'assistant' && (
                    <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-zinc-800 flex items-center justify-center">
                      <Bot className="w-4 h-4 text-zinc-400" />
                    </div>
                  )}
                  
                  <div className={`flex-1 max-w-3xl ${message.role === 'user' ? 'flex justify-end' : ''}`}>
                    <div className={`rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      message.role === 'user' 
                        ? 'bg-zinc-50 text-zinc-900 max-w-md' 
                        : 'bg-zinc-800/50 text-zinc-100'
                    }`}>
                      {message.content || (isStreaming && message.id === currentStreamingId.current ? 
                        <div className="flex items-center gap-2 text-zinc-500">
                          <div className="flex gap-1">
                            <div className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                            <div className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                            <div className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                          </div>
                          <span className="text-xs">Thinking...</span>
                        </div> : ''
                      )}
                    </div>
                  </div>

                  {message.role === 'user' && (
                    <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-zinc-200 flex items-center justify-center">
                      <User className="w-4 h-4 text-zinc-700" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
        <div className="border-t border-zinc-800 p-4">
        
          <div className="max-w-5xl mx-auto">
            <div className="relative bg-zinc-900 border border-zinc-800 rounded-xl shadow-lg">
            {attachments.length > 0 && (
  <div className="flex flex-wrap gap-2 px-3 py-2 border-b border-zinc-800">
    {attachments.map(a => (
      <span
        key={a.id}
        className={`inline-flex items-center gap-2 text-xs px-2 py-1 rounded-md border
          ${a.status === 'uploading' ? 'bg-zinc-800 text-zinc-300 border-zinc-700' : ''}
          ${a.status === 'done' ? 'bg-zinc-800 text-zinc-200 border-zinc-700' : ''}
          ${a.status === 'error' ? 'bg-red-900/30 text-red-300 border-red-700/40' : ''}`}
        title={`${a.title} • ${Math.round(a.size/1024)} KB`}
      >
        <span className="truncate max-w-[12rem]">{a.title}</span>

        {a.status === 'uploading' && (
          <span className="w-3 h-3 border-2 border-zinc-500/40 border-t-zinc-200 rounded-full animate-spin" />
        )}
        {a.status === 'done' && (
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" />
        )}
        {a.status === 'error' && (
          <span className="inline-block text-[10px]">failed</span>
        )}
      </span>
    ))}
  </div>
)}

              <div className="flex items-center justify-between p-3 border-b border-zinc-800">
                
                <div className="flex items-center gap-2">
             
                  <div className="relative" ref={modelDropdownRef}>
                    <button
                      onClick={() => setShowModelDropdown(!showModelDropdown)}
                      className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition-colors text-sm border border-zinc-700"
                    >
                      <Bot className="w-3.5 h-3.5" />
                      <span>{selectedModelInfo?.name || 'Select Model'}</span>
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                    
                    {showModelDropdown && (
                      <div className="absolute bottom-full left-0 mb-2 bg-zinc-800 border border-zinc-700 rounded-lg shadow-xl z-20 min-w-48 overflow-hidden">
                        {availableModels.map((model) => (
                          <button
                            key={model.id}
                            onClick={() => {
                              setSelectedModel(model.id);
                              setShowModelDropdown(false);
                            }}
                            className={`w-full text-left px-3 py-2.5 hover:bg-zinc-700 transition-colors text-sm ${
                              selectedModel === model.id ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-300'
                            }`}
                          >
                            {model.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => setSearchEnabled(!searchEnabled)}
                   
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg transition-colors text-sm border ${
                      searchEnabled 
                        ? 'bg-blue-500/20 border-blue-500/30 text-blue-400' 
                        : 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-400'
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Search</span>
                  </button>
                </div>
                <button
                 onClick={handleAttachment}
                  className=" attachement-btn flex items-center gap-2 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 rounded-lg transition-colors text-sm border border-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Message Input */}
              <div className="p-3">
                <div className="relative">
                  <textarea
                    ref={textareaRef}
                    value={inputMessage}
                    onChange={handleInput}
                    onKeyDown={handleKeyDown}
                    placeholder="Message AI Assistant..."
                    rows={1}
                    disabled={isStreaming || !session?.user?.email}
                    className="w-full resize-none bg-transparent text-zinc-100 placeholder-zinc-500 px-4 py-3 pr-14 focus:outline-none transition-all min-h-[48px] max-h-32 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                  />
                  
                  <button
                    onClick={handleSubmit}
                    disabled={isStreaming || !inputMessage.trim() || !session?.user?.email}
                    className="absolute right-2 bottom-2 p-2 rounded-lg bg-zinc-50 text-zinc-900 hover:bg-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                  >
                    {isStreaming ? (
                      <div className="w-4 h-4 border-2 border-zinc-600 border-t-zinc-900 rounded-full animate-spin"></div>
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}