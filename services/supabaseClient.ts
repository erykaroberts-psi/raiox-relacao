import { createClient } from '@supabase/supabase-js';
import { Message, Role } from '../types';

// IMPORTANTE: Certifique-se de que estas variáveis de ambiente estejam configuradas
const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_KEY || '';

// Inicializa o cliente apenas se as chaves existirem
export const supabase = (supabaseUrl && supabaseKey) 
    ? createClient(supabaseUrl, supabaseKey) 
    : null;

export const getMessages = async (sessionId: string): Promise<Message[]> => {
    if (!supabase) return [];

    const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true });
        
    if (error) {
        console.error('Erro ao buscar mensagens:', error);
        return [];
    }

    return data.map((msg: any) => ({
        id: msg.id,
        role: msg.role as Role,
        text: msg.content,
        timestamp: new Date(msg.created_at).getTime(),
        attachments: [], // Anexos não persistidos no banco simplificado
        isThinking: false
    }));
};

export const saveMessage = async (sessionId: string, message: Message) => {
    if (!supabase) return;

    // Salva apenas o texto, ignorando anexos base64 grandes por enquanto
    const { error } = await supabase
        .from('messages')
        .insert({
            id: message.id,
            session_id: sessionId,
            role: message.role,
            content: message.text,
            created_at: new Date(message.timestamp).toISOString()
        });

    if (error) {
        console.error('Erro ao salvar mensagem:', error);
    }
};

export const countUserMessages = async (sessionId: string): Promise<number> => {
    if (!supabase) return 0;
    
    const { count, error } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .eq('session_id', sessionId)
        .eq('role', 'user');

    if (error) return 0;
    return count || 0;
};
