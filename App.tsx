import React, { useState, useRef, useEffect } from 'react';
import { Send, Image as ImageIcon, Lock, ArrowRight, RefreshCcw, Check } from 'lucide-react';
import { Message, Role, AppSettings, GeminiModel, Attachment } from './types';
import { DEFAULT_SYSTEM_INSTRUCTION } from './constants';
import { sendMessageToGemini } from './services/geminiService';
import { getMessages, saveMessage, countUserMessages } from './services/supabaseClient';
import MessageBubble from './components/MessageBubble';
import { Spinner } from './components/Spinner';

// Simple UUID fallback
const generateId = () => Math.random().toString(36).substring(2, 15);

const PLACEHOLDER_PHRASES = [
    "A gente briga por qualquer coisa...",
    "Sinto que estou me doando mais do que ele...",
    "Ele mudou e não sei por quê..."
];

const App: React.FC = () => {
    // -- State --
    const [hasStarted, setHasStarted] = useState(false);
    const [interactionCount, setInteractionCount] = useState(0);
    const [showRegisterModal, setShowRegisterModal] = useState(false);
    const [sessionId, setSessionId] = useState<string>('');
    
    const [messages, setMessages] = useState<Message[]>([]);
    
    // ✔ Variável única e controlada
    const [user_text, setUser_text] = useState('');
    
    // Variável para armazenar o resultado da análise
    const [analysis_output, setAnalysis_output] = useState(''); 
    
    const [attachments, setAttachments] = useState<Attachment[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isInitializing, setIsInitializing] = useState(true);

    // -- Typewriter Effect State --
    const [placeholderText, setPlaceholderText] = useState('');
    const [phraseIndex, setPhraseIndex] = useState(0);
    const [isDeleting, setIsDeleting] = useState(false);
    
    // Settings are fixed for this user experience
    const settings: AppSettings = {
        model: GeminiModel.FLASH,
        systemInstruction: DEFAULT_SYSTEM_INSTRUCTION,
        enableTTS: true,
        thinkingBudget: 0
    };

    // -- Refs --
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const chatContainerRef = useRef<HTMLDivElement>(null);

    // -- Effects --
    
    // 0. Force Top Scroll on Mount
    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    // Ajusta a altura para acompanhar a viewport real no mobile (barra de endereço)
    useEffect(() => {
        const updateAppHeight = () => {
            document.documentElement.style.setProperty('--app-height', `${window.innerHeight}px`);
        };
        updateAppHeight();
        window.addEventListener('resize', updateAppHeight);
        return () => window.removeEventListener('resize', updateAppHeight);
    }, []);
    
    // 1. Initialize Session and Load History from Supabase
    useEffect(() => {
        const initSession = async () => {
            let currentSessionId = localStorage.getItem('raiox_session_id');
            if (!currentSessionId) {
                currentSessionId = generateId();
                localStorage.setItem('raiox_session_id', currentSessionId);
            }
            setSessionId(currentSessionId);

            try {
                const history = await getMessages(currentSessionId);
                const count = await countUserMessages(currentSessionId);
                
                if (history.length > 0) {
                    setMessages(history);
                    setHasStarted(true);
                    setInteractionCount(count);
                }
            } catch (error) {
                console.error("Failed to load history", error);
            } finally {
                setIsInitializing(false);
            }
        };
        initSession();
    }, []);

    // 2. Scroll handling - LÓGICA AJUSTADA PARA MOBILE
    useEffect(() => {
        if (!hasStarted) return;

        if (isLoading) {
            // Enquanto gera, queremos ver o spinner (fundo)
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        } else {
            // Quando termina de gerar...
            if (interactionCount === 1) {
                // SE FOR A PRIMEIRA ANÁLISE (Raio-X):
                // Força o scroll para o TOPO do container para ver o Ponto Cego.
                // Não queremos jogar o usuário para o input.
                if (chatContainerRef.current) {
                    chatContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                }
            } else {
                // Se for uma conversa contínua, scrolla para a nova mensagem (fundo)
                messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
            }
        }
    }, [messages, isLoading, hasStarted, interactionCount]);

    // 3. Check limits
    useEffect(() => {
        if (interactionCount >= 3 && !isLoading) {
            const timer = setTimeout(() => setShowRegisterModal(true), 3000);
            return () => clearTimeout(timer);
        }
    }, [interactionCount, isLoading]);

    // 4. Typewriter Effect Logic
    useEffect(() => {
        // Se o usuário começou a digitar ou o chat iniciou, paramos a animação para economizar recurso
        if (hasStarted || user_text.length > 0) return;

        const currentFullText = PLACEHOLDER_PHRASES[phraseIndex];
        
        let typingSpeed = isDeleting ? 30 : 60; // Deletar é mais rápido
        
        if (!isDeleting && placeholderText === currentFullText) {
            // Pausa ao terminar a frase antes de apagar
            typingSpeed = 2000; 
        } else if (isDeleting && placeholderText === '') {
            // Pausa ao terminar de apagar antes de começar a próxima
            typingSpeed = 500;
        }

        const timer = setTimeout(() => {
            if (!isDeleting && placeholderText === currentFullText) {
                setIsDeleting(true);
            } else if (isDeleting && placeholderText === '') {
                setIsDeleting(false);
                setPhraseIndex((prev) => (prev + 1) % PLACEHOLDER_PHRASES.length);
            } else {
                setPlaceholderText(prev => 
                    isDeleting 
                        ? prev.slice(0, -1) 
                        : currentFullText.slice(0, prev.length + 1)
                );
            }
        }, typingSpeed);

        return () => clearTimeout(timer);
    }, [placeholderText, isDeleting, phraseIndex, hasStarted, user_text]);


    // -- Handlers --

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            const reader = new FileReader();
            reader.onloadend = () => {
                const base64String = reader.result as string;
                const base64Data = base64String.split(',')[1]; 
                const mimeType = file.type;
                setAttachments(prev => [...prev, { mimeType, data: base64Data }]);
            };
            reader.readAsDataURL(file);
        }
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleNewAnalysis = () => {
        setUser_text(''); 
        setAttachments([]);
        setMessages([]); 
        setAnalysis_output('');
        setIsLoading(false);
        setHasStarted(false);
        
        const newSessionId = generateId();
        setSessionId(newSessionId);
        localStorage.setItem('raiox_session_id', newSessionId);
        setInteractionCount(0);
    };

    const handleSend = async (textOverride?: string) => {
        const textToSend = textOverride || user_text;
        
        if ((!textToSend.trim() && attachments.length === 0) || isLoading) return;
        
        if (interactionCount >= 3) {
            setShowRegisterModal(true);
            return;
        }

        if (!hasStarted) {
            setHasStarted(true);
        }

        const userMessage: Message = {
            id: generateId(),
            role: Role.USER,
            text: textToSend.trim(),
            attachments: [...attachments],
            timestamp: Date.now()
        };

        setMessages(prev => [...prev, userMessage]);
        setUser_text(''); 
        setAttachments([]);
        setIsLoading(true);
        
        const newCount = interactionCount + 1;
        setInteractionCount(newCount);
        saveMessage(sessionId, userMessage); 

        const botMessageId = generateId();
        setMessages(prev => [...prev, {
            id: botMessageId,
            role: Role.MODEL,
            text: '',
            timestamp: Date.now(),
            isThinking: true
        }]);

        try {
            const history = messages; 
            const fullResponseText = await sendMessageToGemini(
                history,
                userMessage.text,
                userMessage.attachments || [],
                settings,
                (streamText) => {
                    setMessages(prev => prev.map(msg => 
                        msg.id === botMessageId 
                        ? { ...msg, text: streamText, isThinking: false }
                        : msg
                    ));
                }
            );

            setAnalysis_output(fullResponseText);

            const botMessage: Message = {
                id: botMessageId,
                role: Role.MODEL,
                text: fullResponseText,
                timestamp: Date.now()
            };
            saveMessage(sessionId, botMessage);

        } catch (error) {
            setMessages(prev => prev.map(msg => 
                msg.id === botMessageId 
                ? { ...msg, text: "Amore, tive um pequeno problema técnico. Podemos tentar de novo?", isError: true, isThinking: false }
                : msg
            ));
        } finally {
            setIsLoading(false);
        }
    };

    if (isInitializing) {
        return (
            <div className="h-screen w-full flex items-center justify-center bg-brand-bg">
                <Spinner size="md" />
            </div>
        );
    }

    return (
        <div 
            className="flex font-sans overflow-hidden relative bg-brand-bg"
            style={{ minHeight: 'var(--app-height, 100vh)' }}
        >
            <div className="relative w-full h-full z-10 flex justify-center">
                
                {/* 
                   LÓGICA DE RENDERIZAÇÃO:
                   Removemos 'LandingView' e 'ChatView' como funções internas 
                   para evitar que o React recrie o DOM a cada tecla digitada.
                   Isso resolve o travamento do input.
                */}

                {!hasStarted ? (
                    /* --- LANDING VIEW --- */
                    <div className="flex flex-col h-full w-full overflow-y-auto bg-brand-bg">
                        <div className="flex-grow flex flex-col items-center justify-center py-8 px-6">
                            <div className="w-full max-w-[400px] animate-fade-in flex flex-col items-center">
                                
                                <div className="flex flex-col items-center text-center mb-8">
                                    <h1 className="text-[42px] leading-[1.1] text-brand-red font-serif font-bold tracking-tight mb-3">
                                        RAIO-X DA<br />RELAÇÃO
                                    </h1>
                                    <div className="text-[13px] text-brand-text font-medium tracking-wide">
                                        Assistente IA da Eryka Roberts
                                    </div>
                                    <div className="text-[13px] text-brand-text font-medium tracking-wide">
                                        Método AMAR
                                    </div>
                                </div>

                                <div className="text-[22px] leading-tight text-brand-red text-center font-bold mb-2">
                                    O que você quer entender<br />na sua relação hoje?
                                </div>
                                <div className="text-[15px] text-brand-text/90 text-center mb-6 max-w-[320px]">
                                    Descreva o que está acontecendo: eu vou te ajudar a enxergar o que você ainda não viu
                                </div>

                                <div className="w-full flex flex-col gap-4">
                                    <div className="relative">
                                        <textarea 
                                            value={user_text}
                                            onChange={(e) => setUser_text(e.target.value)}
                                            className="w-full bg-[#FFFEFC] border border-[#E6DBD0] rounded-xl px-5 py-4 text-[16px] text-brand-text placeholder-brand-text/70 min-h-[60px] resize-none focus:outline-none focus:border-brand-butterContrast focus:ring-1 focus:ring-brand-butterContrast/50 transition-colors text-center"
                                            placeholder={placeholderText}
                                            rows={1}
                                            autoComplete="off"
                                        />
                                    </div>

                                    <button 
                                        onClick={() => handleSend()}
                                        disabled={!user_text.trim()}
                                        className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-[#F4C14E] via-white to-[#F4C14E] text-[#931621] font-bold text-[15px] uppercase tracking-widest py-4 px-6 rounded-xl border border-[#931621] shadow-[0_0_50px_rgba(244,193,78,0.9)] hover:shadow-[0_0_70px_rgba(244,193,78,1)] active:scale-[0.99] transition-all disabled:opacity-70 disabled:cursor-not-allowed disabled:shadow-none"
                                    >
                                        GERAR MEU GUIA DE AÇÃO
                                        <ArrowRight size={18} strokeWidth={2.5} className="text-[#931621]" />
                                    </button>
                                </div>

                                <div className="w-full mt-8 mb-8">
                                    <p className="text-[15px] text-brand-text mb-4 text-center font-bold">
                                        O que você receberá imediatamente:
                                    </p>
                                    <div className="space-y-3 pl-2">
                                        {/* Item 1 */}
                                        <div className="flex items-start gap-2 text-[15px] text-brand-text">
                                            <div className="flex items-center gap-1 min-w-[40px]">
                                                <Check size={16} className="text-brand-red" />
                                                <span className="font-bold">1.</span>
                                            </div>
                                            <span className="font-medium">O Ponto Cego que está sabotando sua relação</span>
                                        </div>
                                        {/* Item 2 */}
                                        <div className="flex items-start gap-2 text-[15px] text-brand-text">
                                            <div className="flex items-center gap-1 min-w-[40px]">
                                                <Check size={16} className="text-brand-red" />
                                                <span className="font-bold">2.</span>
                                            </div>
                                            <span className="font-medium">O foco exato para melhorar agora</span>
                                        </div>
                                        {/* Item 3 */}
                                        <div className="flex items-start gap-2 text-[15px] text-brand-text">
                                            <div className="flex items-center gap-1 min-w-[40px]">
                                                <Check size={16} className="text-brand-red" />
                                                <span className="font-bold">3.</span>
                                            </div>
                                            <span className="font-medium">Sua primeira ação prática</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-col items-center gap-2 mt-auto">
                                    <div className="flex items-center justify-center gap-2 text-[11px] text-brand-text">
                                        <Lock size={12} className="text-brand-text" />
                                        <span>Resposta criptografada 100%. Somente você</span>
                                    </div>

                                    <div className="text-center text-[11px] text-brand-text/80">
                                        App Exclusivo, Método AMAR por Eryka Roberts
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    /* --- CHAT VIEW --- */
                    <div className="flex flex-col h-full w-full max-w-[720px] mx-auto bg-brand-bg relative animate-fade-in">
                        <div className="shrink-0 h-16 flex items-center justify-between bg-brand-bg/90 backdrop-blur-sm border-b border-brand-panelBorder z-20 px-4">
                            <div className="w-8"></div> 
                            
                            <div className="text-center">
                                <h2 className="font-serif text-lg text-brand-red font-bold tracking-tight">Raio-X da Relação</h2>
                                <p className="text-[10px] text-brand-muted uppercase tracking-widest">Assistente IA • Eryka Roberts</p>
                            </div>

                            <button 
                                onClick={handleNewAnalysis}
                                className="flex flex-col items-center justify-center text-brand-red hover:text-brand-red/80 transition-colors w-16"
                                title="Fazer Nova Análise"
                            >
                                <RefreshCcw size={18} />
                                <span className="text-[8px] font-bold uppercase mt-1">Nova</span>
                            </button>
                        </div>

                        <div 
                            className="flex-1 overflow-y-auto p-4 pb-32" 
                            ref={chatContainerRef}
                            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8rem)' }}
                        >
                            {messages.map(msg => (
                                <MessageBubble key={msg.id} message={msg} />
                            ))}
                            <div ref={messagesEndRef} />
                        </div>

                        <div 
                            className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-brand-bg via-brand-bg/95 to-transparent pt-12"
                            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1rem)' }}
                        >
                            <div className="bg-white border border-[#efdfcf] rounded-2xl p-2 flex items-end gap-2 shadow-lg">
                                
                                <input 
                                    type="file" 
                                    ref={fileInputRef}
                                    className="hidden" 
                                    accept="image/*"
                                    onChange={handleFileSelect}
                                />
                                <button 
                                    onClick={() => fileInputRef.current?.click()}
                                    className="p-3 text-brand-text/50 hover:text-brand-red hover:bg-brand-beige rounded-xl transition-colors flex-shrink-0"
                                    title="Anexar print da conversa"
                                >
                                    <ImageIcon size={20} />
                                </button>

                                {attachments.length > 0 && (
                                    <div className="absolute bottom-full mb-2 left-4 bg-white p-1 rounded shadow-lg border border-brand-panelBorder">
                                        <img src={`data:${attachments[0].mimeType};base64,${attachments[0].data}`} className="h-12 w-12 object-cover rounded" alt="anexo" />
                                        <button onClick={() => setAttachments([])} className="absolute -top-2 -right-2 bg-brand-red text-white rounded-full p-0.5 h-5 w-5 flex items-center justify-center text-xs">×</button>
                                    </div>
                                )}

                                <textarea
                                    value={user_text}
                                    onChange={(e) => setUser_text(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            handleSend();
                                        }
                                    }}
                                    placeholder="Escreva para a Assistente..."
                                    className="w-full bg-transparent border-none focus:ring-0 text-brand-text placeholder-brand-text/50 resize-none py-3 max-h-[120px] overflow-y-auto text-[15px]"
                                    rows={1}
                                    autoComplete="off"
                                />

                                <button 
                                    onClick={() => handleSend()}
                                    disabled={!user_text.trim() && attachments.length === 0} 
                                    className={`p-3 rounded-xl transition-all flex-shrink-0 ${
                                        (!user_text.trim() && attachments.length === 0)
                                        ? 'bg-brand-text/10 text-brand-text/30 cursor-not-allowed' 
                                        : 'bg-brand-red text-brand-butter hover:bg-brand-red/90 shadow-md'
                                    }`}
                                >
                                    {isLoading ? <Spinner size="sm" /> : <Send size={18} />}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Registration Limit Modal */}
            {showRegisterModal && (
                <div className="fixed inset-0 z-50 bg-brand-text/80 backdrop-blur-sm flex items-center justify-center p-6 animate-fade-in">
                    <div className="bg-white w-full max-w-sm rounded-2xl p-8 text-center shadow-2xl relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-2 bg-brand-butter"></div>
                        <div className="w-12 h-12 bg-brand-red/5 rounded-full flex items-center justify-center mx-auto mb-4 text-brand-red">
                            <Lock size={24} />
                        </div>
                        <h3 className="text-xl text-brand-red font-bold mb-2">
                            Continue sua análise
                        </h3>
                        <p className="text-brand-text/70 mb-6 text-sm leading-relaxed">
                            Você atingiu o limite de mensagens gratuitas. Para aprofundar seu Raio-X e ter acesso completo à Assistente, faça seu cadastro gratuito.
                        </p>
                        <button className="w-full bg-brand-red text-brand-butter font-bold py-3 rounded-xl hover:bg-brand-red/90 transition-colors mb-3 uppercase tracking-wide text-sm shadow-lg">
                            Criar conta agora
                        </button>
                        <button 
                            className="text-xs text-brand-text/50 hover:text-brand-red"
                            onClick={() => setShowRegisterModal(false)}
                        >
                            (Modo Demo: Fechar)
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default App;
