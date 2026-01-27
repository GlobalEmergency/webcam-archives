'use client';

import Image from 'next/image';
import { useState } from 'react';
import type { WebcamWithLatestSnapshot } from '@/lib/types/webcam';
import { useAuth } from '@/contexts/auth-context';
import {
  trackWebcamCardClick,
  trackWebcamCapture,
  trackWebcamDelete,
  trackSponsorClick,
} from '@/lib/analytics';

interface WebcamCardProps {
  webcam: WebcamWithLatestSnapshot;
  onUpdate?: () => void;
  onEdit?: (webcam: WebcamWithLatestSnapshot) => void;
  onImageClick?: () => void;
  showAdminButtons?: boolean;
  // Selection mode props
  selectionMode?: boolean;
  isSelected?: boolean;
  onSelect?: () => void;
}

export function WebcamCard({
  webcam,
  onUpdate,
  onEdit,
  onImageClick,
  showAdminButtons = true,
  selectionMode = false,
  isSelected = false,
  onSelect,
}: WebcamCardProps) {
  const { token, isAdmin } = useAuth();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const latestSnapshot = webcam.snapshots?.[0];
  const imageUrl = latestSnapshot?.s3Url || '/placeholder.png';

  // Format detected datetime to user's locale
  const detectedTime = latestSnapshot?.detectedDatetime
    ? new Date(latestSnapshot.detectedDatetime).toLocaleString(undefined, {
        dateStyle: 'short',
        timeStyle: 'short',
      })
    : latestSnapshot?.capturedAt
      ? new Date(latestSnapshot.capturedAt).toLocaleString(undefined, {
          dateStyle: 'short',
          timeStyle: 'short',
        })
      : 'Sin datos';

  // Check if webcam is active based on last snapshot time
  const isActive = (() => {
    if (!webcam.active) return false;
    if (!latestSnapshot) return false;
    const lastCaptureTime = new Date(latestSnapshot.capturedAt).getTime();
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    return lastCaptureTime > oneHourAgo;
  })();

  const handleCapture = async () => {
    if (!isAdmin) {
      alert('Only admins can capture snapshots');
      return;
    }

    trackWebcamCapture({
      webcam_id: webcam.id,
      webcam_name: webcam.name,
    });

    try {
      const response = await fetch(`/api/webcams/${webcam.id}/capture`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (response.ok) {
        onUpdate?.();
      }
    } catch (error) {
      console.error('Failed to capture:', error);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    trackWebcamDelete({
      webcam_id: webcam.id,
      webcam_name: webcam.name,
    });
    try {
      const response = await fetch(`/api/webcams/${webcam.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        onUpdate?.();
      }
    } catch (error) {
      console.error('Failed to delete:', error);
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const handleCardClick = () => {
    if (selectionMode && onSelect) {
      onSelect();
    } else {
      trackWebcamCardClick({
        webcam_id: webcam.id,
        webcam_name: webcam.name,
        source: 'grid',
      });
      onImageClick?.();
    }
  };

  return (
    <div
      className={`glass relative overflow-hidden rounded-lg transition-transform hover:scale-105 ${selectionMode ? 'cursor-pointer' : ''} ${isSelected ? 'ring-2 ring-purple-500 ring-offset-2 ring-offset-black' : ''}`}
    >
      {selectionMode && (
        <div
          className="absolute right-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-black/50"
          onClick={(e) => {
            e.stopPropagation();
            onSelect?.();
          }}
        >
          {isSelected && (
            <svg className="h-4 w-4 text-purple-400" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
          )}
        </div>
      )}
      <div
        className="relative h-48 cursor-pointer bg-gray-800"
        onClick={handleCardClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            handleCardClick();
          }
        }}
      >
        {latestSnapshot && (
          <Image src={imageUrl} alt={webcam.name} fill className="object-cover" unoptimized />
        )}
        <div className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all hover:bg-black/30 hover:opacity-100">
          <svg
            className="h-12 w-12 text-white"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7"
            />
          </svg>
        </div>
      </div>

      <div className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white">{webcam.name}</h3>
          <span
            className={`rounded-full px-2 py-1 text-xs ${
              isActive ? 'bg-green-500/20 text-green-400' : 'bg-gray-500/20 text-gray-400'
            }`}
          >
            {isActive ? 'Active' : 'Inactive'}
          </span>
        </div>

        <div className="mb-4 text-sm text-gray-300">📅 {detectedTime}</div>

        {/* Sponsor Attribution */}
        {(webcam.sponsorName || webcam.sponsorUrl) && (
          <div className="mb-4 rounded-md border border-purple-500/30 bg-purple-500/10 px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-purple-300">Patrocinado por:</span>
              {webcam.sponsorUrl ? (
                <a
                  href={webcam.sponsorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.stopPropagation();
                    trackSponsorClick({
                      webcam_id: webcam.id,
                      webcam_name: webcam.name,
                      sponsor_name: webcam.sponsorName || 'Unknown',
                      sponsor_url: webcam.sponsorUrl || '',
                    });
                  }}
                  className="text-sm font-medium text-purple-200 hover:text-purple-100 hover:underline"
                >
                  {webcam.sponsorName || webcam.sponsorUrl}
                </a>
              ) : (
                <span className="text-sm font-medium text-purple-200">{webcam.sponsorName}</span>
              )}
            </div>
          </div>
        )}

        {showAdminButtons && isAdmin && (
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <button
                onClick={handleCapture}
                className="flex-1 rounded-lg bg-blue-600/20 px-3 py-2 text-sm font-medium text-blue-400 transition-colors hover:bg-blue-600/30"
              >
                Capture
              </button>
              {onEdit && (
                <button
                  onClick={() => onEdit(webcam)}
                  className="flex-1 rounded-lg bg-purple-600/20 px-3 py-2 text-sm font-medium text-purple-400 transition-colors hover:bg-purple-600/30"
                >
                  Edit
                </button>
              )}
            </div>
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="w-full rounded-lg bg-red-600/20 px-4 py-2 text-sm font-medium text-red-400 transition-colors hover:bg-red-600/30"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center">
          <div className="glass w-full max-w-sm rounded-t-2xl p-6 sm:rounded-2xl">
            <h3 className="mb-2 text-xl font-bold text-white">Delete Webcam?</h3>
            <p className="mb-6 text-sm text-gray-300">
              Are you sure you want to delete &quot;{webcam.name}&quot;? This action cannot be
              undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                disabled={isDeleting}
                className="flex-1 rounded-lg bg-white/10 px-4 py-3 font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex-1 rounded-lg bg-red-600 px-4 py-3 font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
