export type UserRole = 'student' | 'tutor';

export interface Author {
    id: string;
    name: string;
}

export interface Annotation {
    id: string;
    type: 'highlight_rect' | 'pen_path' | 'rect' | 'note' | 'bubble';
    authorId: string;
    page: number; // 1-based index
    createdAt?: string;
    // Specific props
    x?: number; // PDF-page coordinates (bottom-left origin usually, but we might store top-left if easier, let's standarize on Top-Left for storage, convert to PDF utils later)
    y?: number;
    w?: number;
    h?: number;
    color?: string;
    text?: string;
    points?: { x: number, y: number }[];
    strokeWidth?: number;
    opacity?: number;
}

export interface Submission {
    id: string;
    documentId: string;
    studentId: string;
    status: 'draft' | 'submitted';
    createdAt: string;
    submittedAt?: string;
}

export interface AnnotationStore {
    documentId: string;
    submissionId: string;
    version: number;
    updatedAt: string;
    authors: Author[];
    pages: Record<string, Annotation[]>; // key is page number string "1"
}
