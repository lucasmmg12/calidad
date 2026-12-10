import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
    X,
    ZoomIn,
    ZoomOut,
    Download,
    RotateCw,
    Maximize2,
    ChevronLeft,
    ChevronRight,
    Loader2,
    Image as ImageIcon
} from 'lucide-react';

interface ViewerState {
    isOpen: boolean;
    images: string[];
    currentIndex: number;
    title?: string;
}

interface ImageViewerContextType {
    openViewer: (images: string[], initialIndex?: number, title?: string) => void;
    closeViewer: () => void;
}

const ImageViewerContext = createContext<ImageViewerContextType>({
    openViewer: () => {},
    closeViewer: () => {}
});

export const useImageViewer = () => useContext(ImageViewerContext);

function extractFileName(url: string, index: number): string {
    try {
        const cleanUrl = url.split('?')[0];
        const parts = cleanUrl.split('/');
        const last = decodeURIComponent(parts[parts.length - 1] || '');
        if (last && /\.(jpe?g|png|webp|gif|bmp|heic|avif)$/i.test(last)) {
            return last;
        }
    } catch {
        // fallback below
    }
    return `evidencia-calidad-${index + 1}.jpg`;
}

export const ImageViewerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [viewer, setViewer] = useState<ViewerState>({
        isOpen: false,
        images: [],
        currentIndex: 0,
        title: undefined
    });

    const [zoom, setZoom] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [position, setPosition] = useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    const [imageLoading, setImageLoading] = useState(true);

    const dragStartRef = useRef({ x: 0, y: 0, posX: 0, posY: 0 });

    const resetTransform = useCallback(() => {
        setZoom(1);
        setRotation(0);
        setPosition({ x: 0, y: 0 });
    }, []);

    const openViewer = useCallback((images: string[], initialIndex = 0, title?: string) => {
        const validImages = (images || []).filter(Boolean);
        if (validImages.length === 0) return;
        const safeIndex = Math.max(0, Math.min(initialIndex, validImages.length - 1));
        resetTransform();
        setImageLoading(true);
        setViewer({
            isOpen: true,
            images: validImages,
            currentIndex: safeIndex,
            title
        });
    }, [resetTransform]);

    const closeViewer = useCallback(() => {
        setViewer(prev => ({ ...prev, isOpen: false }));
        resetTransform();
    }, [resetTransform]);

    const goPrev = useCallback(() => {
        setViewer(prev => {
            if (prev.images.length <= 1) return prev;
            const nextIdx = (prev.currentIndex - 1 + prev.images.length) % prev.images.length;
            return { ...prev, currentIndex: nextIdx };
        });
        resetTransform();
        setImageLoading(true);
    }, [resetTransform]);

    const goNext = useCallback(() => {
        setViewer(prev => {
            if (prev.images.length <= 1) return prev;
            const nextIdx = (prev.currentIndex + 1) % prev.images.length;
            return { ...prev, currentIndex: nextIdx };
        });
        resetTransform();
        setImageLoading(true);
    }, [resetTransform]);

    const handleZoomIn = useCallback(() => {
        setZoom(z => Math.min(5, Number((z + 0.35).toFixed(2))));
    }, []);

    const handleZoomOut = useCallback(() => {
        setZoom(z => {
            const next = Math.max(0.5, Number((z - 0.35).toFixed(2)));
            if (next <= 1) setPosition({ x: 0, y: 0 });
            return next;
        });
    }, []);

    const handleRotate = useCallback(() => {
        setRotation(r => (r + 90) % 360);
    }, []);

    const currentUrl = viewer.images[viewer.currentIndex] || '';

    const handleDownload = useCallback(async () => {
        if (!currentUrl || isDownloading) return;
        setIsDownloading(true);
        const filename = extractFileName(currentUrl, viewer.currentIndex);
        try {
            const response = await fetch(currentUrl, { mode: 'cors' });
            if (!response.ok) throw new Error('Fetch failed');
            const blob = await response.blob();
            const blobUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
        } catch {
            // Fallback directo si el servidor remoto bloquea CORS
            const link = document.createElement('a');
            link.href = currentUrl;
            link.download = filename;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } finally {
            setIsDownloading(false);
        }
    }, [currentUrl, viewer.currentIndex, isDownloading]);

    // Bloquear scroll del body y escuchar atajos de teclado mientras el visor está abierto
    useEffect(() => {
        if (!viewer.isOpen) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                closeViewer();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                goPrev();
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                goNext();
            } else if (e.key === '+' || e.key === '=') {
                e.preventDefault();
                handleZoomIn();
            } else if (e.key === '-') {
                e.preventDefault();
                handleZoomOut();
            } else if (e.key === '0') {
                e.preventDefault();
                resetTransform();
            } else if (e.key.toLowerCase() === 'r') {
                e.preventDefault();
                handleRotate();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [viewer.isOpen, closeViewer, goPrev, goNext, handleZoomIn, handleZoomOut, resetTransform, handleRotate]);

    const handleWheel = (e: React.WheelEvent) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.2 : -0.2;
        setZoom(z => {
            const next = Math.max(0.5, Math.min(5, Number((z + delta).toFixed(2))));
            if (next <= 1) setPosition({ x: 0, y: 0 });
            return next;
        });
    };

    const handlePointerDown = (e: React.PointerEvent) => {
        if (zoom <= 1) return;
        e.preventDefault();
        setIsDragging(true);
        dragStartRef.current = {
            x: e.clientX,
            y: e.clientY,
            posX: position.x,
            posY: position.y
        };
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent) => {
        if (!isDragging) return;
        const dx = e.clientX - dragStartRef.current.x;
        const dy = e.clientY - dragStartRef.current.y;
        setPosition({
            x: dragStartRef.current.posX + dx,
            y: dragStartRef.current.posY + dy
        });
    };

    const handlePointerUp = () => {
        setIsDragging(false);
    };

    const handleDoubleClick = () => {
        if (zoom > 1.1) {
            resetTransform();
        } else {
            setZoom(2.25);
        }
    };

    const hasMultiple = viewer.images.length > 1;

    return (
        <ImageViewerContext.Provider value={{ openViewer, closeViewer }}>
            {children}

            {viewer.isOpen && createPortal(
                <div
                    className="fixed inset-0 z-[99999] bg-slate-950/92 backdrop-blur-md flex flex-col select-none animate-in fade-in duration-150"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Visor de imagen"
                >
                    {/* Top Toolbar */}
                    <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-slate-900/80 border-b border-white/10 text-white shrink-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-sanatorio-primary/80 border border-white/15 flex items-center justify-center shrink-0">
                                <ImageIcon className="w-4 h-4 text-white" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs sm:text-sm font-bold text-white truncate">
                                    {viewer.title || 'Evidencia Fotográfica'}
                                </p>
                                <p className="text-[11px] text-slate-400 font-medium">
                                    {hasMultiple ? `Foto ${viewer.currentIndex + 1} de ${viewer.images.length}` : 'Visor interno'}
                                    {' · '}Rueda o doble clic para zoom
                                </p>
                            </div>
                        </div>

                        {/* Controls */}
                        <div className="flex items-center gap-1.5 sm:gap-2">
                            <div className="flex items-center bg-white/10 rounded-lg p-0.5 border border-white/10">
                                <button
                                    type="button"
                                    onClick={handleZoomOut}
                                    disabled={zoom <= 0.5}
                                    title="Alejar (-)"
                                    className="p-1.5 sm:p-2 rounded-md text-white hover:bg-white/15 disabled:opacity-35 transition-colors cursor-pointer"
                                >
                                    <ZoomOut className="w-4 h-4" />
                                </button>
                                <span className="px-2 text-xs font-bold tabular-nums min-w-[46px] text-center text-slate-100">
                                    {Math.round(zoom * 100)}%
                                </span>
                                <button
                                    type="button"
                                    onClick={handleZoomIn}
                                    disabled={zoom >= 5}
                                    title="Acercar (+)"
                                    className="p-1.5 sm:p-2 rounded-md text-white hover:bg-white/15 disabled:opacity-35 transition-colors cursor-pointer"
                                >
                                    <ZoomIn className="w-4 h-4" />
                                </button>
                            </div>

                            <button
                                type="button"
                                onClick={handleRotate}
                                title="Rotar 90° (R)"
                                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/10 text-white transition-colors cursor-pointer"
                            >
                                <RotateCw className="w-4 h-4" />
                            </button>

                            <button
                                type="button"
                                onClick={resetTransform}
                                title="Restablecer vista (0)"
                                className="hidden sm:flex items-center gap-1 px-2.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/10 text-xs font-semibold text-white transition-colors cursor-pointer"
                            >
                                <Maximize2 className="w-3.5 h-3.5" />
                                <span>Ajustar</span>
                            </button>

                            <button
                                type="button"
                                onClick={handleDownload}
                                disabled={isDownloading}
                                title="Descargar imagen"
                                className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg bg-[#00548B] hover:bg-[#0069ad] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                            >
                                {isDownloading ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Download className="w-4 h-4" />
                                )}
                                <span className="hidden sm:inline">{isDownloading ? 'Descargando...' : 'Descargar'}</span>
                            </button>

                            <button
                                type="button"
                                onClick={closeViewer}
                                title="Cerrar (Esc)"
                                className="p-2 rounded-lg bg-white/10 hover:bg-red-500/80 border border-white/10 text-white transition-colors cursor-pointer ml-1"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Main Canvas Area */}
                    <div
                        className="relative flex-1 overflow-hidden flex items-center justify-center p-4 sm:p-8"
                        onWheel={handleWheel}
                        onClick={(e) => {
                            if (e.target === e.currentTarget) closeViewer();
                        }}
                    >
                        {/* Prev / Next Arrows */}
                        {hasMultiple && (
                            <>
                                <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); goPrev(); }}
                                    title="Anterior (←)"
                                    className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 p-2.5 sm:p-3 rounded-full bg-slate-900/75 hover:bg-slate-800 border border-white/15 text-white shadow-lg transition-all cursor-pointer"
                                >
                                    <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
                                </button>
                                <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); goNext(); }}
                                    title="Siguiente (→)"
                                    className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 p-2.5 sm:p-3 rounded-full bg-slate-900/75 hover:bg-slate-800 border border-white/15 text-white shadow-lg transition-all cursor-pointer"
                                >
                                    <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
                                </button>
                            </>
                        )}

                        {/* Loading indicator */}
                        {imageLoading && (
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                                <Loader2 className="w-8 h-8 text-white/70 animate-spin" />
                            </div>
                        )}

                        {/* Interactive Image */}
                        <div
                            onPointerDown={handlePointerDown}
                            onPointerMove={handlePointerMove}
                            onPointerUp={handlePointerUp}
                            onPointerCancel={handlePointerUp}
                            onDoubleClick={handleDoubleClick}
                            style={{
                                transform: `translate3d(${position.x}px, ${position.y}px, 0) scale(${zoom}) rotate(${rotation}deg)`,
                                transition: isDragging ? 'none' : 'transform 160ms cubic-bezier(0.2, 0.8, 0.2, 1)',
                                touchAction: 'none'
                            }}
                            className={`max-w-full max-h-full flex items-center justify-center ${
                                zoom > 1
                                    ? (isDragging ? 'cursor-grabbing' : 'cursor-grab')
                                    : 'cursor-zoom-in'
                            }`}
                        >
                            <img
                                src={currentUrl}
                                alt={`${viewer.title || 'Evidencia'} ${viewer.currentIndex + 1}`}
                                draggable={false}
                                onLoad={() => setImageLoading(false)}
                                onError={() => setImageLoading(false)}
                                className="max-w-[90vw] max-h-[76vh] object-contain rounded-lg shadow-2xl border border-white/10 bg-slate-900/40"
                            />
                        </div>
                    </div>

                    {/* Bottom Thumbnails Strip (if multiple images) */}
                    {hasMultiple && (
                        <div className="px-4 py-3 bg-slate-900/80 border-t border-white/10 flex items-center justify-center gap-2 overflow-x-auto shrink-0">
                            {viewer.images.map((imgUrl, idx) => (
                                <button
                                    key={`${imgUrl}-${idx}`}
                                    type="button"
                                    onClick={() => {
                                        resetTransform();
                                        setImageLoading(true);
                                        setViewer(prev => ({ ...prev, currentIndex: idx }));
                                    }}
                                    className={`w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                                        idx === viewer.currentIndex
                                            ? 'border-sky-400 ring-2 ring-sky-400/40 scale-105 opacity-100'
                                            : 'border-white/15 opacity-55 hover:opacity-90'
                                    }`}
                                >
                                    <img
                                        src={imgUrl}
                                        alt={`Miniatura ${idx + 1}`}
                                        className="w-full h-full object-cover"
                                    />
                                </button>
                            ))}
                        </div>
                    )}
                </div>,
                document.body
            )}
        </ImageViewerContext.Provider>
    );
};
