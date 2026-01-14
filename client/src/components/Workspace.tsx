import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { Submission, Annotation, AnnotationStore, UserRole } from '../types';
import { api } from '../api';
import { Toolbar, ToolType } from './Toolbar';
import { PDFPage } from './PDFPage';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

interface WorkspaceProps {
    submission: Submission;
    role: UserRole;
    currentUserId: string; // "student:123" or "tutor"
    onClose: () => void;
}

export function Workspace({ submission, role, currentUserId, onClose }: WorkspaceProps) {
    const [numPages, setNumPages] = useState<number>(0);
    const [currentTool, setCurrentTool] = useState<ToolType>('select');
    const [scale, setScale] = useState(1.0);
    const [annotations, setAnnotations] = useState<AnnotationStore | null>(null);

    // History for Undo/Redo (simplified: store full state snapshots for now, optimization later)
    const [history, setHistory] = useState<AnnotationStore[]>([]);
    const [historyIndex, setHistoryIndex] = useState(-1);

    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        loadAnnotations();
    }, [submission.id]);

    const loadAnnotations = async () => {
        const data = await api.getAnnotations(submission.id);
        setAnnotations(data);
        // Initialize history
        setHistory([JSON.parse(JSON.stringify(data))]);
        setHistoryIndex(0);
    };

    const pushHistory = (newState: AnnotationStore) => {
        const newHistory = history.slice(0, historyIndex + 1);
        newHistory.push(JSON.parse(JSON.stringify(newState)));
        if (newHistory.length > 20) newHistory.shift(); // Limit to 20
        setHistory(newHistory);
        setHistoryIndex(newHistory.length - 1);
        setAnnotations(newState);
    };

    const updateAnnotations = (page: number, newPageAnns: Annotation[]) => {
        if (!annotations) return;
        const newState = {
            ...annotations,
            pages: {
                ...annotations.pages,
                [page]: newPageAnns
            },
            updatedAt: new Date().toISOString()
        };
        pushHistory(newState);
    };

    const handleDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
        setNumPages(numPages);
    };

    const handleUndo = () => {
        if (historyIndex > 0) {
            setHistoryIndex(historyIndex - 1);
            setAnnotations(history[historyIndex - 1]);
        }
    };

    const handleRedo = () => {
        if (historyIndex < history.length - 1) {
            setHistoryIndex(historyIndex + 1);
            setAnnotations(history[historyIndex + 1]);
        }
    };

    const handleSave = async () => {
        if (annotations) {
            await api.saveAnnotations(submission.id, annotations);
            alert('Saved!');
        }
    };

    const handleSubmit = async () => {
        if (confirm('Are you sure you want to submit? You will not be able to edit after this.')) {
            await handleSave();
            await api.submitErrors(submission.id);
            onClose(); // Go back to dashboard to refresh status
        }
    };

    const handleExportPdf = () => {
        const url = api.getExportPdfUrl(submission.id);
        window.open(url, '_blank');
    };

    if (!annotations) return <div>Loading annotations...</div>;

    const isLocked = submission.status === 'submitted' && role === 'student';

    return (
        <div className="flex h-full flex-col bg-gray-100">
            <Toolbar
                currentTool={currentTool}
                setTool={setCurrentTool}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onSave={handleSave}
                onSubmit={handleSubmit}
                onExportPdf={handleExportPdf}
                canUndo={historyIndex > 0}
                canRedo={historyIndex < history.length - 1}
                role={role}
                isSubmitted={isLocked}
            />

            <div className="flex-1 overflow-auto p-8 flex justify-center" ref={containerRef}>
                <Document
                    file={api.getPdfUrl(submission.documentId)}
                    onLoadSuccess={handleDocumentLoadSuccess}
                    onLoadError={(error) => console.error('Error loading PDF:', error)}
                    className="flex flex-col gap-8"
                >
                    {Array.from(new Array(numPages), (el, index) => (
                        <PDFPage
                            key={`page_${index + 1}`}
                            pageNumber={index + 1}
                            scale={scale}
                            tool={currentTool}
                            annotations={annotations.pages[index + 1] || []}
                            onUpdateAnnotations={(anns) => updateAnnotations(index + 1, anns)}
                            currentUserId={currentUserId}
                            readOnly={isLocked}
                        />
                    ))}
                </Document>
            </div>
        </div>
    );
}
