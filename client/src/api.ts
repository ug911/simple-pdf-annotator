import { AnnotationStore, Submission } from './types';

const API_BASE = '/api';

export const api = {
    uploadPdf: async (file: File): Promise<{ documentId: string }> => {
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch(`${API_BASE}/pdfs/upload`, {
            method: 'POST',
            body: formData,
        });
        return res.json();
    },

    registerPdfUrl: async (url: string): Promise<{ documentId: string }> => {
        const res = await fetch(`${API_BASE}/pdfs/url`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url }),
        });
        return res.json();
    },

    createSubmission: async (documentId: string, studentId: string): Promise<Submission> => {
        const res = await fetch(`${API_BASE}/submissions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ documentId, studentId }),
        });
        return res.json();
    },

    listSubmissions: async (): Promise<Submission[]> => {
        const res = await fetch(`${API_BASE}/submissions`);
        return res.json();
    },

    getAnnotations: async (submissionId: string): Promise<AnnotationStore> => {
        const res = await fetch(`${API_BASE}/submissions/${submissionId}/annotations`);
        return res.json();
    },

    saveAnnotations: async (submissionId: string, data: AnnotationStore): Promise<void> => {
        await fetch(`${API_BASE}/submissions/${submissionId}/annotations`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
    },

    submitErrors: async (submissionId: string): Promise<void> => {
        await fetch(`${API_BASE}/submissions/${submissionId}/submit`, {
            method: 'POST',
        });
    },

    getPdfUrl: (documentId: string) => `${API_BASE}/pdfs/${documentId}`,

    getExportPdfUrl: (submissionId: string) => `${API_BASE}/submissions/${submissionId}/export/pdf`,

    getExportJsonUrl: (submissionId: string) => `${API_BASE}/submissions/${submissionId}/export/json`,

    logProctoringEvent: async (submissionId: string, event: { type: string, metadata?: any, severity?: string }) => {
        await fetch(`${API_BASE}/submissions/${submissionId}/proctoring/events`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(event),
        });
    },

    uploadProctoringEvidence: async (submissionId: string, file: Blob, type: string, startTime?: number, endTime?: number) => {
        const formData = new FormData();
        formData.append('file', file, type === 'video' ? 'clip.webm' : 'snapshot.jpg');
        formData.append('type', type);
        if (startTime !== undefined) formData.append('startTime', startTime.toString());
        if (endTime !== undefined) formData.append('endTime', endTime.toString());

        const res = await fetch(`${API_BASE}/submissions/${submissionId}/proctoring/evidence`, {
            method: 'POST',
            body: formData,
        });
        return res.json();
    },

    getProctoringTimeline: async (submissionId: string) => {
        const res = await fetch(`${API_BASE}/submissions/${submissionId}/proctoring/timeline`);
        return res.json();
    },
};
