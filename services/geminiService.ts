import { GoogleGenAI, Modality, GenerateContentResponse } from "@google/genai";
import { AppSettings, Message, Role, Attachment, GeminiModel } from "../types";
import { TTS_MODEL } from "../constants";

const getAiClient = () => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
        throw new Error("API_KEY is missing from environment variables.");
    }
    return new GoogleGenAI({ apiKey });
};

export const generateTTS = async (text: string): Promise<string | null> => {
    const ai = getAiClient();
    try {
        const response = await ai.models.generateContent({
            model: TTS_MODEL,
            contents: [{ parts: [{ text }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: 'Kore' },
                    },
                },
            },
        });
        
        return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || null;
    } catch (e) {
        console.error("TTS Generation failed:", e);
        return null;
    }
};

export const sendMessageToGemini = async (
    history: Message[],
    newMessage: string,
    attachments: Attachment[],
    settings: AppSettings,
    onStreamUpdate: (text: string) => void
): Promise<string> => {
    const ai = getAiClient();
    
    // Construct config
    const config: any = {
        systemInstruction: settings.systemInstruction,
    };

    // Apply Thinking Config if using a 2.5 model and budget > 0
    if (settings.model.includes('2.5') && settings.thinkingBudget > 0) {
        config.thinkingConfig = { thinkingBudget: settings.thinkingBudget };
    }

    // We will use generateContentStream for a single turn or "stateless" chat feel 
    // to easily handle attachments + text without complex ChatSession state management for this demo.
    // We construct the history manually for the API call.
    
    const contents = history.filter(m => !m.isError).map(m => {
        const parts: any[] = [{ text: m.text }];
        if (m.attachments) {
            m.attachments.forEach(att => {
                parts.push({
                    inlineData: {
                        mimeType: att.mimeType,
                        data: att.data
                    }
                });
            });
        }
        return {
            role: m.role === Role.USER ? 'user' : 'model',
            parts: parts
        };
    });

    // Add the new message
    const newParts: any[] = [{ text: newMessage }];
    attachments.forEach(att => {
        newParts.push({
            inlineData: {
                mimeType: att.mimeType,
                data: att.data
            }
        });
    });
    
    contents.push({
        role: 'user',
        parts: newParts
    });

    try {
        const responseStream = await ai.models.generateContentStream({
            model: settings.model,
            contents: contents,
            config: config,
        });

        let fullText = '';

        for await (const chunk of responseStream) {
            const chunkText = chunk.text || '';
            fullText += chunkText;
            onStreamUpdate(fullText);
        }

        return fullText;
    } catch (error) {
        console.error("Gemini API Error:", error);
        throw error;
    }
};