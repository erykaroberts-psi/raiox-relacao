export enum Role {
    USER = 'user',
    MODEL = 'model'
}

export interface Attachment {
    mimeType: string;
    data: string; // base64
}

export interface Message {
    id: string;
    role: Role;
    text: string;
    timestamp: number;
    attachments?: Attachment[];
    isError?: boolean;
    isThinking?: boolean; // UI state for when model is generating
}

export enum GeminiModel {
    FLASH = 'gemini-2.5-flash',
    PRO = 'gemini-3-pro-preview',
}

export interface AppSettings {
    model: GeminiModel;
    systemInstruction: string;
    enableTTS: boolean;
    thinkingBudget: number; // 0 to disable
}

export interface ChatSessionState {
    messages: Message[];
    isLoading: boolean;
}