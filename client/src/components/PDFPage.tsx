import React, { useRef, useState, useEffect } from 'react';
import { Page } from 'react-pdf';
import { Annotation, UserRole } from '../types';
import { ToolType } from './Toolbar';
import { AnnotationLayer } from './AnnotationLayer';

interface PDFPageProps {
    pageNumber: number;
    scale: number;
    tool: ToolType;
    annotations: Annotation[];
    onUpdateAnnotations: (anns: Annotation[]) => void;
    currentUserId: string;
    readOnly: boolean;
}

export function PDFPage({ pageNumber, scale, tool, annotations, onUpdateAnnotations, currentUserId, readOnly }: PDFPageProps) {
    const [pageSize, setPageSize] = useState<{ width: number; height: number } | null>(null);

    const handlePageLoadSuccess = (page: any) => {
        // page.view is [x, y, w, h]
        setPageSize({ width: page.view[2], height: page.view[3] });
    };

    return (
        <div className="relative shadow-lg border border-gray-200 bg-white">
            <Page
                pageNumber={pageNumber}
                scale={scale}
                onLoadSuccess={handlePageLoadSuccess}
                renderAnnotationLayer={false} // Disable PDF.js native annotations for MVP simplicity and custom overlay focus
                renderTextLayer={false} // Disable text selection for MVP unless requested high-fidelity
            >
                {pageSize && (
                    <AnnotationLayer
                        width={pageSize.width * scale}
                        height={pageSize.height * scale}
                        pageScale={scale} // To convert screen coords back to PDF coords
                        pdfWidth={pageSize.width}
                        pdfHeight={pageSize.height}
                        tool={tool}
                        annotations={annotations}
                        onUpdateAnnotations={onUpdateAnnotations}
                        currentUserId={currentUserId}
                        readOnly={readOnly}
                        pageNumber={pageNumber}
                    />
                )}
            </Page>
        </div>
    );
}
