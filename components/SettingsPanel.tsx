import React from 'react';
import { AppSettings, GeminiModel } from '../types';
import { MODEL_LABELS } from '../constants';
import { Settings, X, Cpu, MessageSquare, Zap } from 'lucide-react';

interface SettingsPanelProps {
    isOpen: boolean;
    onClose: () => void;
    settings: AppSettings;
    onUpdateSettings: (newSettings: AppSettings) => void;
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({ isOpen, onClose, settings, onUpdateSettings }) => {
    if (!isOpen) return null;

    return (
        <div className="absolute inset-0 z-50 bg-gray-950/80 backdrop-blur-sm flex justify-end transition-all duration-300">
            <div className="w-80 h-full bg-gray-900 border-l border-gray-800 shadow-2xl p-6 overflow-y-auto">
                <div className="flex items-center justify-between mb-8">
                    <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                        <Settings size={20} className="text-indigo-400" />
                        Configuration
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-white">
                        <X size={20} />
                    </button>
                </div>

                <div className="space-y-8">
                    {/* Model Selection */}
                    <div className="space-y-3">
                        <label className="text-xs font-medium text-gray-400 uppercase tracking-wider flex items-center gap-2">
                            <Cpu size={14} /> Model Selection
                        </label>
                        <div className="space-y-2">
                            {Object.entries(MODEL_LABELS).map(([id, label]) => (
                                <button
                                    key={id}
                                    onClick={() => onUpdateSettings({ ...settings, model: id as GeminiModel })}
                                    className={`w-full text-left px-4 py-3 rounded-lg text-sm border transition-all ${
                                        settings.model === id 
                                        ? 'bg-indigo-600/10 border-indigo-500 text-indigo-300' 
                                        : 'bg-gray-800 border-transparent text-gray-300 hover:bg-gray-750'
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Thinking Config (Only if 2.5 Flash is selected for this demo logic, or generally available) */}
                    <div className="space-y-3">
                        <label className="text-xs font-medium text-gray-400 uppercase tracking-wider flex items-center gap-2">
                            <Zap size={14} /> Thinking Budget
                        </label>
                         <p className="text-xs text-gray-500">
                            Allocate tokens for reasoning (Gemini 2.5+).
                        </p>
                        <div className="flex items-center gap-4">
                            <input 
                                type="range" 
                                min="0" 
                                max="8192" 
                                step="1024" 
                                value={settings.thinkingBudget}
                                onChange={(e) => onUpdateSettings({...settings, thinkingBudget: Number(e.target.value)})}
                                className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                            />
                            <span className="text-sm font-mono text-indigo-400 w-12 text-right">
                                {settings.thinkingBudget > 0 ? `${settings.thinkingBudget/1000}k` : 'Off'}
                            </span>
                        </div>
                    </div>

                    {/* System Instructions */}
                    <div className="space-y-3">
                        <label className="text-xs font-medium text-gray-400 uppercase tracking-wider flex items-center gap-2">
                            <MessageSquare size={14} /> System Persona
                        </label>
                        <textarea 
                            value={settings.systemInstruction}
                            onChange={(e) => onUpdateSettings({ ...settings, systemInstruction: e.target.value })}
                            className="w-full h-32 bg-gray-800 border border-gray-700 rounded-lg p-3 text-sm text-gray-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none"
                            placeholder="Define how the AI should behave..."
                        />
                    </div>
                </div>
                
                <div className="mt-8 pt-6 border-t border-gray-800 text-xs text-center text-gray-600">
                    Nebula AI Workspace v1.0
                </div>
            </div>
        </div>
    );
};

export default SettingsPanel;