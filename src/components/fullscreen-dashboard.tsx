'use client';

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { X, RefreshCw, Play, Pause, SkipBack, SkipForward, Loader2, FastForward, Rewind, ChevronLeft, ChevronRight } from 'lucide-react';

interface FullscreenDashboardProps {
    webcams: Array<{
        id: string; // DashboardWebcam ID
        webcam: {
            id: string; // Real Webcam ID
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
    const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());
    const [isUiVisible, setIsUiVisible] = useState(true);

    // Time Travel State
    const [isLive, setIsLive] = useState(true);
    const [targetTime, setTargetTime] = useState<Date>(new Date());
    const [historicalSnapshots, setHistoricalSnapshots] = useState<Record<string, { s3Url: string, capturedAt: string }>>({});
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [playbackSpeed, setPlaybackSpeed] = useState(1); // 1x, 2x, 4x

    // Initial UI visibility timer (show controls/branding for 5 seconds)
    useEffect(() => {
        const timer = setTimeout(() => {
            // Only hide automaticall if in Live mode to avoid interrupting interaction
            if (isLive) setIsUiVisible(false);
        }, 5000);
        return () => clearTimeout(timer);
    }, [isLive]);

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

    // Auto-refresh every 30 seconds (ONLY IF LIVE)
    useEffect(() => {
        if (!isLive) return;

        setLastRefreshed(new Date());

        const interval = setInterval(() => {
            router.refresh();
            setLastRefreshed(new Date());
        }, 30000);

        return () => clearInterval(interval);
    }, [router, isLive]);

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

    // Fetch Historical Data when targetTime changes
    useEffect(() => {
        if (isLive) return;

        const fetchHistory = async () => {
            setIsLoadingHistory(true);
            try {
                const webcamIds = webcams.map(w => w.webcam.id).join(',');
                // Strip milliseconds for better caching (1s resolution)
                const cleanTimestamp = targetTime.toISOString().split('.')[0] + '.000Z';
                const queryParams = new URLSearchParams({
                    webcamIds,
                    timestamp: cleanTimestamp
                });

                const response = await fetch(`/api/webcams/history?${queryParams}`, {
                    method: 'GET',
                    headers: { 'Content-Type': 'application/json' },
                });

                if (response.ok) {
                    const data = await response.json();
                    setHistoricalSnapshots(data.snapshots);
                }
            } catch (error) {
                console.error("Failed to fetch history", error);
            } finally {
                setIsLoadingHistory(false);
            }
        };

        // Debounce slightly to avoid too many requests while dragging slider (if we added drag listener)
        // But for buttons/click it's fine.
        fetchHistory();
    }, [targetTime, isLive, webcams]);

    // Playback Loop
    useEffect(() => {
        if (!isPlaying || isLive) return;

        const interval = setInterval(() => {
            setTargetTime(prev => {
                const next = new Date(prev.getTime() + 5 * 60000); // Advance 5 mins
                if (next > new Date()) {
                    setIsPlaying(false);
                    setIsLive(true);
                    return new Date();
                }
                return next;
            });
        }, 2000 / playbackSpeed);

        return () => clearInterval(interval);
    }, [isPlaying, isLive, playbackSpeed]);


    // Handlers
    const handleGoLive = () => {
        setIsLive(true);
        setIsPlaying(false);
        setTargetTime(new Date());
        setHistoricalSnapshots({});
        router.refresh();
    };

    const handleJumpTime = (minutes: number) => {
        setIsLive(false);
        setIsPlaying(false); // Pause if jumping manually

        const intervalMs = Math.abs(minutes) * 60 * 1000;
        const currentMs = targetTime.getTime();
        const remainder = currentMs % intervalMs;

        let newTimeMs: number;

        if (minutes < 0) {
            // Backward: Align to previous grid point or subtract interval if already aligned
            if (remainder === 0) {
                newTimeMs = currentMs - intervalMs;
            } else {
                newTimeMs = currentMs - remainder;
            }
        } else {
            // Forward: Align to next grid point or add interval if already aligned
            if (remainder === 0) {
                newTimeMs = currentMs + intervalMs;
            } else {
                newTimeMs = currentMs + (intervalMs - remainder);
            }
        }

        const newTime = new Date(newTimeMs);

        // Don't go to future
        if (newTime > new Date()) {
            handleGoLive();
        } else {
            setTargetTime(newTime);
        }
    };

    const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setIsLive(false);
        setIsPlaying(false); // Pause if dragging
        // Slider value is minutes from now (negative)
        // e.g. -1440 (24h ago) to 0 (now)
        const minutesFromNow = parseInt(e.target.value);
        if (minutesFromNow === 0) {
            handleGoLive();
        } else {
            const now = new Date();
            const newTime = new Date(now.getTime() + minutesFromNow * 60000);
            newTime.setSeconds(0, 0);
            setTargetTime(newTime);
        }
    };

    // Calculate slider value
    const sliderValue = isLive ? 0 : Math.max(-1440, Math.floor((targetTime.getTime() - new Date().getTime()) / 60000));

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
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                        {webcams.length} Cámaras •
                        {isLive ? (
                            <span className="text-green-400 font-bold flex items-center gap-1">
                                ● LIVE ({lastRefreshed.toLocaleTimeString()})
                            </span>
                        ) : (
                            <span className="text-orange-400 font-bold flex items-center gap-1">
                                ● HISTORY ({targetTime.toLocaleString()})
                            </span>
                        )}
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => {
                            if (isLive) {
                                router.refresh();
                                setLastRefreshed(new Date());
                            } else {
                                // If history, maybe refresh current view?
                            }
                        }}
                        className="rounded-full p-2 hover:bg-white/10"
                        title="Refrescar"
                    >
                        <RefreshCw className={`h-5 w-5 ${isLoadingHistory ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                        onClick={onClose}
                        className="rounded-full p-2 hover:bg-white/10"
                        title="Salir"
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
                    // Decide which snapshot to show
                    let snapshot = null;
                    if (isLive) {
                        snapshot = item.webcam.snapshots[0];
                    } else {
                        // History mode
                        // If loading, maybe show previous? or spinner?
                        // We use historicalSnapshots map
                        const hist = historicalSnapshots[item.webcam.id];
                        if (hist) {
                            snapshot = hist;
                        }
                    }

                    return (
                        <div key={item.id} className="relative h-full w-full overflow-hidden bg-gray-900 group">
                            {isLoadingHistory && !isLive && (
                                <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                                    <Loader2 className="h-8 w-8 animate-spin text-white" />
                                </div>
                            )}

                            {snapshot ? (
                                <Image
                                    src={snapshot.s3Url}
                                    alt={item.webcam.name}
                                    fill
                                    className="object-cover"
                                    unoptimized
                                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                />
                            ) : (
                                <div className="flex h-full w-full items-center justify-center text-gray-500 bg-gray-900">
                                    <span className="text-sm">
                                        {isLoadingHistory ? 'Cargando...' : 'Sin señal'}
                                    </span>
                                </div>
                            )}

                            {/* Overlay Label */}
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

            {/* Branding & Controls Footer */}
            <div
                onMouseEnter={() => setIsUiVisible(true)}
                onMouseLeave={() => setIsUiVisible(false)}
                className={`absolute bottom-0 left-0 right-0 p-4 transition-transform duration-300 transform z-30 ${isUiVisible ? 'translate-y-0' : 'translate-y-[calc(100%-20px)]'}`}
            >
                {/* Main Container */}
                <div className="bg-black/80 backdrop-blur-md rounded-t-xl border-t border-white/10 w-full max-w-4xl mx-auto shadow-2xl flex flex-col">

                    {/* Top Row: Branding (Collapsed View) + Time Info */}
                    <div className="flex items-center justify-between px-6 py-3 border-b border-white/10">
                        <div className="flex items-center gap-3">
                            <div className="relative h-6 w-6 overflow-hidden rounded-full border border-white/20">
                                <Image
                                    src="/logo.jpg"
                                    alt="Logo"
                                    fill
                                    className="object-cover"
                                />
                            </div>
                            <span className="text-sm font-bold tracking-wide text-white font-mono hidden sm:block">
                                GlobalEmergency.online
                            </span>
                        </div>

                        {/* Time Display */}
                        <div className="text-sm font-mono text-blue-200">
                            {isLive ? 'AHORA' : targetTime.toLocaleString()}
                        </div>
                    </div>

                    {/* Bottom Row: Controls */}
                    <div className="px-6 py-4 flex flex-col gap-4">

                        {/* Timeline Slider */}
                        <div className="flex items-center gap-4">
                            <span className="text-xs text-gray-400 w-12 text-right">-24h</span>
                            <input
                                type="range"
                                min="-1440" // 24 hours ago
                                max="0"     // Now
                                step="5"    // 5 minutes steps
                                value={sliderValue}
                                onChange={handleSliderChange}
                                className="flex-1 h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-500 hover:accent-blue-400"
                            />
                            <span className="text-xs text-green-400 font-bold w-12 text-left">LIVE</span>
                        </div>

                        {/* Buttons Controls */}
                        <div className="flex items-center justify-center gap-4">
                            <button
                                onClick={handleGoLive}
                                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold transition-all ${isLive
                                    ? 'bg-red-600 text-white shadow-[0_0_15px_rgba(220,38,38,0.5)]'
                                    : 'bg-white/10 text-gray-300 hover:bg-white/20'
                                    }`}
                            >
                                <div className={`h-2 w-2 rounded-full ${isLive ? 'bg-white animate-pulse' : 'bg-gray-500'}`} />
                                LIVE
                            </button>

                            <div className="h-6 w-px bg-white/20 mx-2" />

                            <button
                                onClick={() => handleJumpTime(-30)}
                                className="p-2 rounded-full hover:bg-white/10 text-white/80 transition-colors"
                                title="-30 minutos"
                            >
                                <Rewind className="w-5 h-5" />
                            </button>
                            <button
                                onClick={() => handleJumpTime(-5)}
                                className="p-2 rounded-full hover:bg-white/10 text-white/80 transition-colors"
                                title="-5 minutos"
                            >
                                <SkipBack className="w-5 h-5" />
                            </button>

                            <button
                                onClick={() => handleJumpTime(-1)}
                                className="p-2 rounded-full hover:bg-white/10 text-white/80 transition-colors"
                                title="-1 minuto"
                            >
                                <ChevronLeft className="w-5 h-5" />
                            </button>

                            <button
                                onClick={() => {
                                    if (isLive) {
                                        setIsLive(false);
                                        // Start playing from last known time or just toggle?
                                        // User wants to play history. If live, maybe go back a bit or start from current?
                                        // Usually play implies reviewing history. Let's just toggle playing mode on current targetTime
                                        // If we are Live, targetTime is effectively Now. 
                                        // Playing from Now implies waiting for future.. useless.
                                        // So if Live, we should probably start from some point back? Or just switch to history mode paused?
                                        // For now, let's assume Play is only enabled if NOT live, OR if live it switches to paused history mode.
                                        // Actually, let's make it toggle Play on the current targetTime.
                                        // If Live, targetTime is updated to Now. 
                                        setIsPlaying(false);
                                    } else {
                                        setIsPlaying(!isPlaying);
                                    }
                                }}
                                className={`flex items-center justify-center h-10 w-10 rounded-full transition-all ${isPlaying
                                    ? 'bg-blue-600 text-white shadow-[0_0_10px_rgba(37,99,235,0.5)]'
                                    : 'bg-white/10 text-white hover:bg-white/20'
                                    }`}
                                title={isPlaying ? "Pausar" : "Reproducir (+5m/2s)"}
                                disabled={isLive}
                            >
                                {isPlaying ? <Pause className="fill-current w-4 h-4" /> : <Play className="fill-current w-4 h-4 ml-0.5" />}
                            </button>

                            <button
                                onClick={() => handleJumpTime(1)}
                                className="p-2 rounded-full hover:bg-white/10 text-white/80 transition-colors"
                                title="+1 minuto"
                                disabled={isLive}
                            >
                                <ChevronRight className="w-5 h-5" />
                            </button>

                            <button
                                onClick={() => handleJumpTime(5)}
                                className="p-2 rounded-full hover:bg-white/10 text-white/80 transition-colors"
                                title="+5 minutos"
                                disabled={isLive}
                            >
                                <SkipForward className="w-5 h-5" />
                            </button>
                            <button
                                onClick={() => handleJumpTime(30)}
                                className="p-2 rounded-full hover:bg-white/10 text-white/80 transition-colors"
                                title="+30 minutos"
                                disabled={isLive}
                            >
                                <FastForward className="w-5 h-5" />
                            </button>

                            {/* Speed Toggle */}
                            <div className="h-6 w-px bg-white/20 mx-2" />
                            <button
                                onClick={() => {
                                    setPlaybackSpeed(prev => prev === 1 ? 2 : prev === 2 ? 4 : 1);
                                }}
                                className="font-mono text-xs font-bold text-blue-300 hover:text-blue-100 min-w-[30px]"
                                title="Velocidad de reproducción"
                                disabled={isLive}
                            >
                                {playbackSpeed}x
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
