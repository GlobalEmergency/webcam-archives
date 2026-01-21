'use client';

import Link from 'next/link';
import { Github, Heart, Star, Globe } from 'lucide-react';

export function Footer() {
    const trackEvent = (eventName: string, eventParams?: Record<string, any>) => {
        if (typeof window !== 'undefined' && window.gtag) {
            window.gtag('event', eventName, eventParams);
        }
    };

    const handleLinkClick = (linkName: string, url: string) => {
        trackEvent('footer_link_click', {
            link_name: linkName,
            link_url: url,
        });
    };

    return (
        <footer className="mt-auto border-t border-white/10 bg-black/30 backdrop-blur-xl">
            <div className="container mx-auto px-4 py-8 sm:py-12">
                <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                    {/* Project Info */}
                    <div>
                        <h3 className="mb-4 text-lg font-bold text-white">Webcam Archives</h3>
                        <p className="mb-4 text-sm text-gray-300">
                            Una herramienta de monitoreo y archivo de webcams en tiempo real para protección civil
                            y gestión de emergencias.
                        </p>
                        <div className="flex items-center gap-2 text-sm text-gray-400">
                            <Globe className="h-4 w-4" />
                            <span>Proyecto de</span>
                            <a
                                href="https://www.globalemergency.online/"
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() =>
                                    handleLinkClick('GlobalEmergency Website', 'https://www.globalemergency.online/')
                                }
                                className="font-medium text-purple-400 transition-colors hover:text-purple-300 hover:underline"
                            >
                                GlobalEmergency.online
                            </a>
                        </div>
                    </div>

                    {/* GitHub & Source Code */}
                    <div>
                        <h3 className="mb-4 text-lg font-bold text-white">Código Abierto</h3>
                        <div className="space-y-3">
                            <a
                                href="https://github.com/global-emergency/webcam-archives"
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() =>
                                    handleLinkClick(
                                        'GitHub Repository',
                                        'https://github.com/global-emergency/webcam-archives'
                                    )
                                }
                                className="flex items-center gap-2 text-sm text-gray-300 transition-colors hover:text-white"
                            >
                                <Github className="h-5 w-5" />
                                <span>Ver en GitHub</span>
                            </a>

                            <a
                                href="https://github.com/global-emergency/webcam-archives/stargazers"
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() =>
                                    handleLinkClick(
                                        'GitHub Stars',
                                        'https://github.com/global-emergency/webcam-archives/stargazers'
                                    )
                                }
                                className="flex items-center gap-2 text-sm text-gray-300 transition-colors hover:text-yellow-400"
                            >
                                <Star className="h-5 w-5" />
                                <span>Dale una estrella en GitHub</span>
                            </a>
                        </div>
                    </div>

                    {/* Support */}
                    <div className="sm:col-span-2 lg:col-span-1">
                        <h3 className="mb-4 text-lg font-bold text-white">Apoya el Proyecto</h3>
                        <div className="space-y-3">
                            <p className="text-sm text-gray-300">
                                Este proyecto es de código abierto y gratuito. Tu apoyo nos ayuda a mantenerlo y
                                mejorarlo.
                            </p>
                            <a
                                href="https://github.com/sponsors/global-emergency"
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() =>
                                    handleLinkClick(
                                        'GitHub Sponsors',
                                        'https://github.com/sponsors/global-emergency'
                                    )
                                }
                                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 px-4 py-2 text-sm font-medium text-white transition-all hover:from-pink-700 hover:to-purple-700 hover:shadow-lg hover:shadow-purple-500/50"
                            >
                                <Heart className="h-4 w-4" />
                                <span>Donar en GitHub Sponsors</span>
                            </a>
                        </div>
                    </div>
                </div>

                {/* Bottom Bar */}
                <div className="mt-8 border-t border-white/10 pt-8 text-center">
                    <p className="text-sm text-gray-400">
                        © {new Date().getFullYear()}{' '}
                        <a
                            href="https://www.globalemergency.online/"
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                                handleLinkClick('GlobalEmergency Website', 'https://www.globalemergency.online/')
                            }
                            className="text-purple-400 transition-colors hover:text-purple-300 hover:underline"
                        >
                            GlobalEmergency
                        </a>
                        . Todos los derechos reservados.
                    </p>
                </div>
            </div>
        </footer>
    );
}
