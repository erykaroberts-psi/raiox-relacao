import React, { useState, memo, useMemo } from 'react';
import { Message, Role } from '../types';
import { generateTTS } from '../services/geminiService';
import { playPCMAudio } from '../services/audioUtils';
import MarkdownRenderer from './MarkdownRenderer';
import { Volume2, Loader2, AlertCircle, ScanEye, Target, Zap, MessageCircleHeart } from 'lucide-react';

interface MessageBubbleProps {
    message: Message;
}

interface RaioXData {
    analysis: string;
    focus: string;
    action: string;
    reflection?: string;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
    const isUser = message.role === Role.USER;
    const [isPlayingAudio, setIsPlayingAudio] = useState(false);
    const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);

    // Tenta fazer o parse do JSON se for mensagem do modelo
    const structuredData: RaioXData | null = useMemo(() => {
        if (isUser || message.isThinking || message.isError) return null;
        try {
            // Limpa possíveis blocos de markdown que o modelo possa enviar
            const cleanText = message.text.replace(/```json\n?|\n?```/g, '').trim();
            // Tenta encontrar o início e fim do JSON caso haja texto extra
            const firstBrace = cleanText.indexOf('{');
            const lastBrace = cleanText.lastIndexOf('}');
            
            if (firstBrace !== -1 && lastBrace !== -1) {
                const jsonString = cleanText.substring(firstBrace, lastBrace + 1);
                return JSON.parse(jsonString);
            }
            return null;
        } catch (e) {
            return null;
        }
    }, [message.text, isUser, message.isThinking, message.isError]);

    const handlePlayTTS = async () => {
        if (isGeneratingAudio || isPlayingAudio) return;
        
        // Se for dados estruturados, lemos um resumo. Se for texto, lemos tudo.
        const textToRead = structuredData 
            ? `Análise: ${structuredData.analysis}. Foco sugerido: ${structuredData.focus}. Ação: ${structuredData.action}. ${structuredData.reflection || ''}`
            : message.text;

        setIsGeneratingAudio(true);
        try {
            const pcmData = await generateTTS(textToRead);
            if (pcmData) {
                setIsPlayingAudio(true);
                setIsGeneratingAudio(false);
                await playPCMAudio(pcmData);
                setIsPlayingAudio(false);
            } else {
                setIsGeneratingAudio(false);
            }
        } catch (e) {
            console.error("Audio error", e);
            setIsGeneratingAudio(false);
            setIsPlayingAudio(false);
        }
    };

    return (
        <div className={`flex w-full mb-6 animate-fade-in ${isUser ? 'justify-end' : 'justify-start'}`}>
            <div className={`flex max-w-[95%] md:max-w-[85%] ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
                
                {/* Content Bubble */}
                <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start w-full'}`}>
                    
                    {/* Container Principal */}
                    <div className={`relative shadow-sm text-base leading-relaxed overflow-hidden ${
                        isUser 
                            ? 'bg-brand-butterContrast text-brand-text rounded-2xl rounded-tr-sm px-5 py-4 font-medium' 
                            : 'bg-white border border-brand-panelBorder rounded-2xl rounded-tl-sm w-full'
                    }`}>
                        
                        {/* Attachments Preview (User only typically) */}
                        {message.attachments && message.attachments.length > 0 && (
                            <div className="mb-3 flex flex-wrap gap-2">
                                {message.attachments.map((att, idx) => (
                                    att.mimeType.startsWith('image/') ? (
                                        <img 
                                            key={idx} 
                                            src={`data:${att.mimeType};base64,${att.data}`} 
                                            alt="attachment" 
                                            className="h-32 w-auto rounded border border-brand-red/20 object-cover"
                                        />
                                    ) : null
                                ))}
                            </div>
                        )}

                        {/* -- LOADING STATE -- */}
                        {message.isThinking && (
                            <div className="flex items-center space-x-3 text-brand-red/70 px-5 py-4">
                                <Loader2 size={18} className="animate-spin" />
                                <span className="font-serif italic">Assistente IA da Eryka Roberts tá gerando seu GUIA agora!</span>
                            </div>
                        )}

                        {/* -- STRUCTURED RAIO-X DISPLAY (MODEL) -- */}
                        {!isUser && !message.isThinking && structuredData && (
                            <div className="flex flex-col divide-y divide-brand-panelBorder/60">
                                {/* Header */}
                                <div className="bg-brand-bg px-5 py-3 border-b border-brand-panelBorder flex items-center gap-2">
                                    <div className="bg-brand-red text-brand-butter p-1 rounded">
                                        <ScanEye size={16} />
                                    </div>
                                    <span className="text-xs font-bold text-brand-red uppercase tracking-wider">Raio-X da Relação</span>
                                </div>

                                {/* 1. Análise */}
                                <div className="p-5 bg-white">
                                    <h3 className="text-sm font-bold text-brand-muted uppercase mb-2 flex items-center gap-2">
                                        O Ponto Cego
                                    </h3>
                                    <div className="text-brand-text leading-relaxed">
                                        {structuredData.analysis}
                                    </div>
                                </div>

                                {/* 2. Foco */}
                                <div className="p-5 bg-brand-bg/30">
                                    <div className="flex items-start gap-3">
                                        <div className="mt-1 text-brand-butterContrast">
                                            <Target size={20} />
                                        </div>
                                        <div>
                                            <h3 className="text-xs font-bold text-brand-muted uppercase mb-1">Foco de Melhoria</h3>
                                            <div className="font-serif text-lg font-bold text-brand-red">
                                                {structuredData.focus}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* 3. Ação */}
                                <div className="p-5 bg-brand-butter/10">
                                    <div className="flex gap-3">
                                        <div className="mt-1 text-brand-red">
                                            <Zap size={20} fill="currentColor" className="text-brand-red/20" />
                                        </div>
                                        <div>
                                            <h3 className="text-xs font-bold text-brand-red/60 uppercase mb-1">Sua Ação Hoje</h3>
                                            <div className="text-brand-text font-medium">
                                                {structuredData.action}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* 4. Reflexão (Footer) */}
                                {(structuredData.reflection) && (
                                    <div className="p-4 bg-brand-red text-white/90 text-sm italic text-center">
                                        "{structuredData.reflection}"
                                    </div>
                                )}
                            </div>
                        )}

                        {/* -- FALLBACK MARKDOWN DISPLAY -- */}
                        {(!structuredData && !message.isThinking) && (
                            <div className={isUser ? '' : 'font-serif px-5 py-4'}>
                                <MarkdownRenderer content={message.text} />
                            </div>
                        )}
                        
                        {/* -- ERROR STATE -- */}
                        {message.isError && (
                            <div className="mt-2 flex items-center text-red-600 text-xs px-5 pb-4">
                                <AlertCircle size={12} className="mr-1" />
                                <span>Não foi possível processar a resposta.</span>
                            </div>
                        )}
                    </div>

                    {/* Bot Actions (Audio) */}
                    {!isUser && !message.isThinking && !message.isError && (
                        <div className="mt-2 flex items-center gap-2 pl-2">
                            <button 
                                onClick={handlePlayTTS}
                                disabled={isGeneratingAudio || isPlayingAudio}
                                className="flex items-center gap-1.5 text-brand-muted/60 hover:text-brand-red text-xs transition-colors py-1 px-2 rounded hover:bg-brand-red/5"
                            >
                                {isGeneratingAudio ? (
                                    <Loader2 size={12} className="animate-spin" />
                                ) : (
                                    <Volume2 size={14} />
                                )}
                                <span className="font-medium">Ouvir Assistente</span>
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default memo(MessageBubble);