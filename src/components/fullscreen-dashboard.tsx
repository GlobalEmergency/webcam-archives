'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { X, RefreshCw } from 'lucide-react';

interface FullscreenDashboardProps {
    webcams: Array<{
        id: string;
        webcam: {
            id: string;
            name: string;
            snapshots: Array<{
                s3Url: string;
                capturedAt: string;
            }>;
        };
    }>;
    onClose: () => void;
}

export function FullscreenDashboard({ webcams, onClose }: FullscreenDashboardProps) {
    const router = useRouter();
    const [columns, setColumns] = useState(3);
    const [rows, setRows] = useState(3);
    // Separate state for time display to avoid hydration mismatch if possible, 
    // though Date() in useState is usually fine if client-only rendered or if consistent.
    const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());
    const [isUiVisible, setIsUiVisible] = useState(true);

    // Initial UI visibility timer (show controls/branding for 5 seconds)
    useEffect(() => {
        const timer = setTimeout(() => {
            setIsUiVisible(false);
        }, 5000);
        return () => clearTimeout(timer);
    }, []);

    // Determine optimal grid size based on webcam count
    useEffect(() => {
        const count = webcams.length;
        if (count <= 1) {
            setColumns(1);
            setRows(1);
        } else if (count <= 2) {
            setColumns(2);
            setRows(1);
        } else if (count <= 4) {
            setColumns(2);
            setRows(2);
        } else if (count <= 6) {
            setColumns(3);
            setRows(2);
        } else if (count <= 9) {
            setColumns(3);
            setRows(3);
        } else if (count <= 12) {
            setColumns(4);
            setRows(3);
        } else if (count <= 16) {
            setColumns(4);
            setRows(4);
        } else {
            setColumns(5);
            setRows(Math.ceil(count / 5));
        }
    }, [webcams.length]);

    // Auto-refresh every 30 seconds
    useEffect(() => {
        // Initial timestamp check
        setLastRefreshed(new Date());

        const interval = setInterval(() => {
            router.refresh(); // Refresh Server Components data
            setLastRefreshed(new Date());
        }, 30000);

        return () => clearInterval(interval);
    }, [router]);

    // Handle escape key to exit
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
            {/* Header / Controls */}
            <div
                onMouseEnter={() => setIsUiVisible(true)}
                onMouseLeave={() => setIsUiVisible(false)}
                className={`flex items-center justify-between bg-black/50 px-4 py-2 backdrop-blur-sm absolute top-0 left-0 right-0 z-30 transition-opacity duration-300 ${isUiVisible ? 'opacity-100' : 'opacity-0'}`}
            >
                <div className="flex items-center gap-4">
                    <h1 className="text-lg font-bold">Monitor en Tiempo Real</h1>
                    <span className="text-xs text-slate-400">
                        {webcams.length} Cámaras • Auto-refresh active ({lastRefreshed.toLocaleTimeString()})
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => {
                            router.refresh();
                            setLastRefreshed(new Date());
                        }}
                        className="rounded-full p-2 hover:bg-white/10"
                        title="Refrescar ahora"
                    >
                        <RefreshCw className="h-5 w-5" />
                    </button>
                    <button
                        onClick={onClose}
                        className="rounded-full p-2 hover:bg-white/10"
                        title="Salir de pantalla completa"
                    >
                        <X className="h-6 w-6" />
                    </button>
                </div>
            </div>

            {/* Grid */}
            <div
                className="grid flex-1 overflow-hidden h-screen w-screen"
                style={{
                    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
                    gap: '1px',
                    padding: '0',
                    backgroundColor: '#000'
                }}
            >
                {webcams.map((item) => {
                    const snapshot = item.webcam.snapshots[0];
                    return (
                        <div key={item.id} className="relative h-full w-full overflow-hidden bg-gray-900 group">
                            {snapshot ? (
                                <Image
                                    src={snapshot.s3Url}
                                    alt={item.webcam.name}
                                    fill
                                    className="object-cover"
                                    unoptimized // S3 urls check
                                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                />
                            ) : (
                                <div className="flex h-full w-full items-center justify-center text-gray-500">
                                    <span className="text-sm">Sin señal</span>
                                </div>
                            )}

                            {/* Overlay Label - always visible or hover? User said "monitor de fondo", usually text is subtle or always there. I'll make it always visible but small. */}
                            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-2">
                                <div className="flex justify-between items-end">
                                    <p className="truncate text-sm font-semibold text-white drop-shadow-md">
                                        {item.webcam.name}
                                    </p>
                                    {snapshot && (
                                        <p className="text-[10px] text-gray-300 font-mono">
                                            {new Date(snapshot.capturedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
            {/* Branding Footer */}
            <div
                onMouseEnter={() => setIsUiVisible(true)}
                onMouseLeave={() => setIsUiVisible(false)}
                className={`absolute bottom-0 left-0 right-0 p-4 transition-transform duration-300 transform z-30 ${isUiVisible ? 'translate-y-0' : 'translate-y-[calc(100%-20px)]'}`}
            >
                <div className="flex items-center justify-center gap-3 rounded-t-xl bg-black/60 backdrop-blur-md px-6 py-3 border-t border-white/10 w-fit mx-auto shadow-2xl">
                    <div className="relative h-8 w-8 overflow-hidden rounded-full border border-white/20">
                        <Image
                            src="/logo.jpg"
                            alt="Global Emergency Logo"
                            fill
                            className="object-cover"
                        />
                    </div>
                    <span className="text-lg font-bold tracking-wide text-white drop-shadow-lg font-mono">
                        GlobalEmergency.online
                    </span>
                </div>
            </div>
        </div>
    );
}
