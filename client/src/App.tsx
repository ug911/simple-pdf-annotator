import React, { useState, useEffect } from 'react';
import { UserRole, Submission } from './types';
import { api } from './api';
import { Workspace } from './components/Workspace';
import { Layout, FileText, Upload, User, CheckCircle } from 'lucide-react';

function App() {
    const [role, setRole] = useState<UserRole>('student');
    const [submissions, setSubmissions] = useState<Submission[]>([]);
    const [currentSubmission, setCurrentSubmission] = useState<Submission | null>(null);

    // Student State
    const [studentId] = useState('student-' + Math.floor(Math.random() * 1000));
    const [pdfUrl, setPdfUrl] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        loadSubmissions();
    }, []);

    const loadSubmissions = async () => {
        const list = await api.listSubmissions();
        setSubmissions(list);
    };

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            const { documentId } = await api.uploadPdf(file);
            // Create submission immediately for MVP flow
            const sub = await api.createSubmission(documentId, studentId);
            await loadSubmissions();
            setCurrentSubmission(sub);
        }
    };

    const handleUrlUpload = async () => {
        if (!pdfUrl) return;
        setLoading(true);
        try {
            const { documentId } = await api.registerPdfUrl(pdfUrl);
            const sub = await api.createSubmission(documentId, studentId);
            await loadSubmissions();
            setCurrentSubmission(sub);
        } catch (error) {
            console.error(error);
            alert('Failed to load PDF from URL');
        } finally {
            setLoading(false);
        }
    };

    const openSubmission = (sub: Submission) => {
        setCurrentSubmission(sub);
    };

    return (
        <div className="flex h-screen w-full flex-col bg-gray-100">
            {/* Header */}
            <header className="flex items-center justify-between bg-white px-4 py-3 shadow-sm z-50 relative">
                <div className="flex items-center gap-2">
                    <FileText className="h-6 w-6 text-blue-600" />
                    <h1 className="text-lg font-bold text-gray-800">PDF Annotator</h1>
                </div>

                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 rounded-lg bg-gray-100 p-1">
                        <button
                            onClick={() => setRole('student')}
                            className={`rounded px-3 py-1 text-sm font-medium ${role === 'student' ? 'bg-white shadow text-blue-600' : 'text-gray-500'}`}
                        >
                            Student Mode
                        </button>
                        <button
                            onClick={() => setRole('tutor')}
                            className={`rounded px-3 py-1 text-sm font-medium ${role === 'tutor' ? 'bg-white shadow text-blue-600' : 'text-gray-500'}`}
                        >
                            Tutor Mode
                        </button>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                        <User className="h-4 w-4" />
                        <span>{role === 'student' ? studentId : 'Tutor'}</span>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="flex-1 overflow-hidden relative">
                {!currentSubmission ? (
                    <div className="h-full w-full overflow-y-auto">
                        <div className="flex min-h-full flex-col items-center justify-center gap-6 p-8">
                            <div className="max-w-2xl w-full rounded-xl bg-white p-8 shadow-sm">
                                <h2 className="mb-6 text-xl font-semibold text-gray-800">
                                    {role === 'student' ? 'Start Assessment' : 'Review Submissions'}
                                </h2>

                                {role === 'student' && (
                                    <div className="mb-8 rounded-lg border-2 border-dashed border-gray-300 p-12 text-center hover:bg-gray-50 transition-colors">
                                        <label className="cursor-pointer flex flex-col items-center gap-3">
                                            <Upload className="h-10 w-10 text-gray-400" />
                                            <span className="text-gray-600 font-medium">Upload PDF Assessment</span>
                                            <input type="file" accept=".pdf" className="hidden" onChange={handleUpload} />
                                        </label>
                                    </div>
                                )}

                                {role === 'student' && (
                                    <div className="mb-8 flex gap-2">
                                        <input
                                            type="text"
                                            placeholder="Or enter PDF URL..."
                                            className="flex-1 rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none"
                                            value={pdfUrl}
                                            onChange={(e) => setPdfUrl(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && handleUrlUpload()}
                                        />
                                        <button
                                            onClick={handleUrlUpload}
                                            disabled={loading || !pdfUrl}
                                            className="rounded-lg bg-blue-600 px-6 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                                        >
                                            {loading ? 'Loading...' : 'Load URL'}
                                        </button>
                                    </div>
                                )}

                                <div className="space-y-3">
                                    <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">
                                        {role === 'student' ? 'Your Drafts' : 'All Submissions'}
                                    </h3>
                                    {submissions.length === 0 && (
                                        <div className="py-4 text-center text-gray-400 italic">No submissions found.</div>
                                    )}
                                    {submissions.map(sub => (
                                        <div
                                            key={sub.id}
                                            onClick={() => openSubmission(sub)}
                                            className="flex cursor-pointer items-center justify-between rounded-lg border border-gray-200 p-4 transition hover:border-blue-300 hover:bg-blue-50"
                                        >
                                            <div className="flex flex-col">
                                                <span className="font-medium text-gray-700">Submission {sub.id.slice(0, 8)}...</span>
                                                <span className="text-xs text-gray-500">{new Date(sub.createdAt).toLocaleString()}</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${sub.status === 'submitted' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                                                    {sub.status}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <Workspace
                        submission={currentSubmission}
                        role={role}
                        currentUserId={role === 'student' ? studentId : 'tutor'}
                        onClose={() => {
                            setCurrentSubmission(null);
                            loadSubmissions();
                        }}
                    />
                )}
            </main>
        </div>
    );
}

export default App;
