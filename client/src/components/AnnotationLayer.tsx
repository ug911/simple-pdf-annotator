import React, { useRef, useState, MouseEvent } from 'react';
import { Annotation } from '../types';
import { ToolType } from './Toolbar';
import { v4 as uuidv4 } from 'uuid';

interface AnnotationLayerProps {
    width: number;
    height: number;
    pageScale: number; // render scale (e.g. 1.5)
    pdfWidth: number; // original PDF point width
    pdfHeight: number;
    tool: ToolType;
    annotations: Annotation[];
    onUpdateAnnotations: (anns: Annotation[]) => void;
    currentUserId: string;
    readOnly: boolean;
    pageNumber: number;
}

export function AnnotationLayer({
    width, height, pageScale, pdfWidth, pdfHeight,
    tool, annotations, onUpdateAnnotations, currentUserId, readOnly, pageNumber
}: AnnotationLayerProps) {

    const svgRef = useRef<SVGSVGElement>(null);
    const [currentDraft, setCurrentDraft] = useState<Annotation | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [draggingBubbleId, setDraggingBubbleId] = useState<string | null>(null);
    const dragOffsetRef = useRef<{ x: number, y: number } | null>(null);

    // Helpers to convert Screen <-> PDF Coords
    // Screen: pixels relative to SVG top-left
    // PDF: points relative to PDF Page top-left (we standardized on Top-Left for storage in types.ts comment, but server converts to Bottom-Left for PDF export)
    // Storage is unscaled (points).

    const toPdf = (val: number) => val / pageScale;
    const toScreen = (val: number) => val * pageScale;

    const getPoint = (e: MouseEvent) => {
        if (!svgRef.current) return { x: 0, y: 0 };
        const rect = svgRef.current.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    };

    const handleMouseDown = (e: MouseEvent) => {
        if (tool === 'select') {
            // Handled by onClick on elements?
            const { x, y } = getPoint(e);
            // Simple hit detection if needed, or rely on element clicks
            setSelectedId(null);
            return;
        }
        if (readOnly || tool === 'eraser') return;

        const { x, y } = getPoint(e);
        const startX = toPdf(x);
        const startY = toPdf(y);
        const id = uuidv4();

        if (tool === 'pen') {
            setCurrentDraft({
                id, type: 'pen_path', authorId: currentUserId, page: pageNumber,
                points: [{ x: startX, y: startY }],
                strokeWidth: 2, color: 'red'
            });
        } else if (tool === 'rect' || tool === 'highlight') {
            setCurrentDraft({
                id, type: tool === 'highlight' ? 'highlight_rect' : 'rect', authorId: currentUserId, page: pageNumber,
                x: startX, y: startY, w: 0, h: 0,
                color: tool === 'highlight' ? 'yellow' : 'red',
                strokeWidth: 2
            });
        } else if (tool === 'note') {
            const noteText = prompt('Enter note text:');
            if (noteText) {
                const newNote: Annotation = {
                    id, type: 'note', authorId: currentUserId, page: pageNumber,
                    x: startX, y: startY, text: noteText
                };
                onUpdateAnnotations([...annotations, newNote]);
            }
        } else if (tool === 'bubble') {
            const text = prompt('Enter text for bubble:');
            if (text) {
                const bubble: Annotation = {
                    id, type: 'bubble', authorId: currentUserId, page: pageNumber,
                    x: startX, y: startY, text: text,
                    // Bubbles don't need w/h for creation effectively but we used 200/150 in render constantly?
                    // Actually render uses hardcoded width/height in foreignObject.
                    // Let's store them just in case or use them.
                    w: 200, h: 150
                };
                onUpdateAnnotations([...annotations, bubble]);
            }
        }
    };

    const handleMouseMove = (e: MouseEvent) => {
        if (!currentDraft) return;
        const { x, y } = getPoint(e);
        const curX = toPdf(x);
        const curY = toPdf(y);

        if (currentDraft.type === 'pen_path') {
            setCurrentDraft({
                ...currentDraft,
                points: [...(currentDraft.points || []), { x: curX, y: curY }]
            });
        } else if (currentDraft.type === 'rect' || currentDraft.type === 'highlight_rect') {
            // dragging logic from start point
            // we stored start x/y in the draft
            // Wait, we need original start point. 
            // Simplified: assume start is currentDraft.x/y if w/h is 0? Use refs for interactions normally.
            // For MVP, simple rect drawing from top-left drag:
            // We need to know origin. Store it in state?
            // Dirty hack: Use the first point.
            // Better: just rewrite x/y/w/h based on start vs current.
            // Because I didn't store "startOrigin" separately, this is glitched if I move mouse negative (left/up).
            // Let's assume user drags down-right for MVP simplicity or use a ref for dragStart.

            // Re-implementing with Ref for drag start
        }
    };

    // Real implementation of drag state
    const dragStartRef = useRef<{ x: number, y: number } | null>(null);

    const onMouseDown = (e: MouseEvent) => {
        const { x, y } = getPoint(e);
        dragStartRef.current = { x: toPdf(x), y: toPdf(y) };
        handleMouseDown(e);
    };

    const onMouseMove = (e: MouseEvent) => {
        if (!currentDraft || !dragStartRef.current) return;

        const { x, y } = getPoint(e);
        const curX = toPdf(x);
        const curY = toPdf(y);

        if (currentDraft.type === 'pen_path') {
            setCurrentDraft({
                ...currentDraft,
                points: [...(currentDraft.points || []), { x: curX, y: curY }]
            });
        } else if (currentDraft.type === 'rect' || currentDraft.type === 'highlight_rect') {
            const startX = dragStartRef.current.x;
            const startY = dragStartRef.current.y;
            const w = curX - startX;
            const h = curY - startY;

            setCurrentDraft({
                ...currentDraft,
                x: w > 0 ? startX : curX,
                y: h > 0 ? startY : curY,
                w: Math.abs(w),
                h: Math.abs(h),
            });
        }
    };

    const handleBubbleMouseDown = (e: MouseEvent, ann: Annotation) => {
        if (tool !== 'select' && tool !== 'bubble') return;
        e.stopPropagation();

        const { x, y } = getPoint(e);
        const mousePdfX = toPdf(x);
        const mousePdfY = toPdf(y);

        setDraggingBubbleId(ann.id);
        dragOffsetRef.current = {
            x: mousePdfX - (ann.x || 0),
            y: mousePdfY - (ann.y || 0)
        };
    };

    const handleBubbleDoubleClick = (e: MouseEvent, ann: Annotation) => {
        e.stopPropagation();
        if (readOnly) return;

        const newText = prompt('Edit bubble text:', ann.text || '');
        if (newText !== null && newText !== ann.text) {
            const updated = annotations.map(a => a.id === ann.id ? { ...a, text: newText } : a);
            onUpdateAnnotations(updated);
        }
    };

    const handleGlobalMouseMove = (e: MouseEvent) => {
        if (draggingBubbleId && dragOffsetRef.current) {
            const { x, y } = getPoint(e);
            const mousePdfX = toPdf(x);
            const mousePdfY = toPdf(y);

            const newX = mousePdfX - dragOffsetRef.current.x;
            const newY = mousePdfY - dragOffsetRef.current.y;

            const updated = annotations.map(a =>
                a.id === draggingBubbleId ? { ...a, x: newX, y: newY } : a
            );
            onUpdateAnnotations(updated);
            return;
        }
        onMouseMove(e);
    };

    const handleGlobalMouseUp = () => {
        if (draggingBubbleId) {
            setDraggingBubbleId(null);
            dragOffsetRef.current = null;
            return;
        }
        onMouseUp();
    };

    const onMouseUp = () => {
        if (currentDraft) {
            // Filter out tiny modifications
            if (currentDraft.type === 'pen_path' && (currentDraft.points?.length || 0) < 2) {
                setCurrentDraft(null); return;
            }
            if ((currentDraft.type === 'rect' || currentDraft.type === 'highlight_rect') && ((currentDraft.w || 0) < 2 || (currentDraft.h || 0) < 2)) {
                setCurrentDraft(null); return;
            }

            onUpdateAnnotations([...annotations, currentDraft]);
            setCurrentDraft(null);
        }
        dragStartRef.current = null;
    };

    const handleAnnotationClick = (e: MouseEvent, ann: Annotation) => {
        e.stopPropagation();
        if (tool === 'select') {
            setSelectedId(ann.id);
        } else if (tool === 'eraser') {
            if (!readOnly) {
                onUpdateAnnotations(annotations.filter(a => a.id !== ann.id));
            }
        }
    };

    return (
        <svg
            ref={svgRef}
            className={`absolute top-0 left-0 z-10 ${tool !== 'select' ? 'cursor-crosshair' : 'cursor-default'}`}
            width={width}
            height={height}
            onMouseDown={onMouseDown}
            onMouseMove={handleGlobalMouseMove}
            onMouseUp={handleGlobalMouseUp}
            onMouseLeave={handleGlobalMouseUp}
        >
            {/* Existing Annotations */}
            {annotations.map(ann => {
                const isSelected = selectedId === ann.id;
                const isMyAnn = ann.authorId === currentUserId; // Can only edit my own? Requirement says "Tutor can switch annotation layer... student annotations are read-only".
                // Actually requirement says "Tutor opens submission... tutor can switch... student read-only".
                // We can just render all.

                // Render highlight
                if (ann.type === 'highlight_rect') {
                    return (
                        <rect
                            key={ann.id}
                            x={toScreen(ann.x || 0)} y={toScreen(ann.y || 0)}
                            width={toScreen(ann.w || 0)} height={toScreen(ann.h || 0)}
                            fill={ann.color} opacity={0.3}
                            onClick={(e) => handleAnnotationClick(e, ann)}
                            stroke={isSelected ? 'blue' : 'none'}
                        />
                    );
                }
                if (ann.type === 'rect') {
                    return (
                        <rect
                            key={ann.id}
                            x={toScreen(ann.x || 0)} y={toScreen(ann.y || 0)}
                            width={toScreen(ann.w || 0)} height={toScreen(ann.h || 0)}
                            fill="none" stroke={ann.color || 'red'} strokeWidth={ann.strokeWidth || 2}
                            onClick={(e) => handleAnnotationClick(e, ann)}
                            className={isSelected ? 'outline outline-2 outline-blue-500' : ''}
                        // SVG rect doesn't have outline class easily, logic above is sufficient
                        />
                    );
                }
                if (ann.type === 'pen_path' && ann.points) {
                    const d = `M ${ann.points.map(p => `${toScreen(p.x)} ${toScreen(p.y)}`).join(' L ')}`;
                    return (
                        <path
                            key={ann.id}
                            d={d}
                            stroke={ann.color || 'red'} strokeWidth={ann.strokeWidth || 2} fill="none"
                            onClick={(e) => handleAnnotationClick(e, ann)}
                            strokeOpacity={isSelected ? 0.5 : 1} // Visual feedback
                        />
                    );
                }
                if (ann.type === 'note') {
                    return (
                        <g key={ann.id} onClick={(e) => handleAnnotationClick(e, ann)} style={{ cursor: 'pointer' }}>
                            <rect x={toScreen(ann.x || 0)} y={toScreen(ann.y || 0)} width="20" height="20" fill="yellow" stroke="black" />
                            <text x={toScreen(ann.x || 0) + 10} y={toScreen(ann.y || 0) + 15} textAnchor="middle" fontSize="12">!</text>
                            {/* Show tooltip or side panel? For MVP just hover title */}
                            <title>{ann.text}</title>
                        </g>
                    );

                }
                if (ann.type === 'bubble') {
                    return (
                        <g
                            key={ann.id}
                            onClick={(e) => handleAnnotationClick(e, ann)}
                            onMouseDown={(e) => handleBubbleMouseDown(e, ann)}
                            onDoubleClick={(e) => handleBubbleDoubleClick(e, ann)}
                            style={{ cursor: tool === 'select' || tool === 'bubble' ? 'move' : 'default' }}
                        >
                            <foreignObject x={toScreen(ann.x || 0)} y={toScreen(ann.y || 0)} width={toScreen(ann.w || 200)} height={toScreen(ann.h || 150)}>
                                <div style={{
                                    backgroundColor: 'white',
                                    border: '2px solid black',
                                    borderRadius: '20px',
                                    padding: '10px',
                                    borderBottomLeftRadius: '0px',
                                    fontFamily: 'Comic Sans MS, cursive, sans-serif',
                                    fontSize: '14px',
                                    boxShadow: '2px 2px 5px rgba(0,0,0,0.2)',
                                    maxWidth: '100%',
                                    wordWrap: 'break-word'
                                }}>
                                    {ann.text}
                                </div>
                            </foreignObject>
                        </g>
                    );
                }
                return null;
            })}

            {/* Current Draft */}
            {currentDraft && (
                <>
                    {currentDraft.type === 'highlight_rect' && (
                        <rect
                            x={toScreen(currentDraft.x || 0)} y={toScreen(currentDraft.y || 0)}
                            width={toScreen(currentDraft.w || 0)} height={toScreen(currentDraft.h || 0)}
                            fill={currentDraft.color} opacity={0.3}
                        />
                    )}
                    {currentDraft.type === 'rect' && (
                        <rect
                            x={toScreen(currentDraft.x || 0)} y={toScreen(currentDraft.y || 0)}
                            width={toScreen(currentDraft.w || 0)} height={toScreen(currentDraft.h || 0)}
                            fill="none" stroke={currentDraft.color || 'red'} strokeWidth={2}
                        />
                    )}
                    {currentDraft.type === 'pen_path' && currentDraft.points && (
                        <path
                            d={`M ${currentDraft.points.map(p => `${toScreen(p.x)} ${toScreen(p.y)}`).join(' L ')}`}
                            stroke={currentDraft.color || 'red'} strokeWidth={2} fill="none"
                        />
                    )}
                </>
            )}
        </svg>
    );
}
