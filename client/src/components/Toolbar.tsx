import React from 'react';
import { MousePointer2, Pen, Square, Highlighter, StickyNote, RotateCcw, RotateCw, Save, Send, Download, Eraser, MessageCircle } from 'lucide-react';
import { Annotation } from '../types';

export type ToolType = 'select' | 'pen' | 'rect' | 'highlight' | 'note' | 'eraser' | 'bubble';

interface ToolbarProps {
    currentTool: ToolType;
    setTool: (t: ToolType) => void;
    onUndo: () => void;
    onRedo: () => void;
    onSave: () => void;
    onSubmit: () => void;
    onExportPdf: () => void;
    canUndo: boolean;
    canRedo: boolean;
    role: 'student' | 'tutor';
    isSubmitted: boolean;
}

export function Toolbar({ currentTool, setTool, onUndo, onRedo, onSave, onSubmit, onExportPdf, canUndo, canRedo, role, isSubmitted }: ToolbarProps) {
    const tools: { id: ToolType; icon: React.ElementType; label: string }[] = [
        { id: 'select', icon: MousePointer2, label: 'Select' },
        { id: 'highlight', icon: Highlighter, label: 'Highlight' },
        { id: 'pen', icon: Pen, label: 'Pen' },
        { id: 'rect', icon: Square, label: 'Box' },
        { id: 'note', icon: StickyNote, label: 'Note' },
        { id: 'bubble', icon: MessageCircle, label: 'Bubble' },
        { id: 'eraser', icon: Eraser, label: 'Eraser' }, // For deleting specific items (click to delete)
    ];

    return (
        <div className="flex h-14 items-center justify-between border-b bg-white px-4 shadow-sm z-20">
            <div className="flex items-center gap-2">
                {tools.map((t) => (
                    <button
                        key={t.id}
                        onClick={() => !isSubmitted && setTool(t.id)}
                        disabled={isSubmitted}
                        title={t.label}
                        className={`rounded-lg p-2 transition ${currentTool === t.id
                            ? 'bg-blue-100 text-blue-700'
                            : 'text-gray-600 hover:bg-gray-100'
                            } ${isSubmitted ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                        <t.icon className="h-5 w-5" />
                    </button>
                ))}

                <div className="mx-2 h-6 w-px bg-gray-200" />

                <button onClick={onUndo} disabled={!canUndo || isSubmitted} className="p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-30 rounded-lg">
                    <RotateCcw className="h-5 w-5" />
                </button>
                <button onClick={onRedo} disabled={!canRedo || isSubmitted} className="p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-30 rounded-lg">
                    <RotateCw className="h-5 w-5" />
                </button>
            </div>

            <div className="flex items-center gap-3">
                {/* Export Actions for Tutor */}
                <button
                    onClick={onExportPdf}
                    className="flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                    <Download className="h-4 w-4" />
                    Export PDF
                </button>

                <button
                    onClick={onSave}
                    disabled={isSubmitted}
                    className="flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                    <Save className="h-4 w-4" />
                    Save Draft
                </button>

                {role === 'student' && !isSubmitted && (
                    <button
                        onClick={onSubmit}
                        className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 shadow-sm"
                    >
                        <Send className="h-4 w-4" />
                        Submit
                    </button>
                )}
                {isSubmitted && (
                    <span className="text-sm font-bold text-green-600 border border-green-200 bg-green-50 px-3 py-1 rounded">Submitted</span>
                )}
            </div>
        </div>
    );
}
