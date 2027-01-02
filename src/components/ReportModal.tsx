import React, { useState, useEffect, useMemo, useRef, useId } from 'react';
import { X, MapPin, AlertTriangle, Image as ImageIcon, Sparkles, CheckCircle2, Upload, ThumbsUp } from 'lucide-react';
import { CivicIssue, IssueCategory, IssueSeverity } from '../types/issue';
import { MUMBAI_WARDS } from '../data/seedIssues';
import { findWardByCoordinates } from '../utils/geo';
import { checkProximityDuplicate, checkTitleSimilarityDuplicate } from '../utils/proximity';
import { compressPhoto, type CompressedPhoto } from '../utils/photoUpload';
import type { ReportSaveResult } from '../utils/reportStorage';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
 feat/15-photo-upload-preview
  onAddIssue: (issue: Omit<CivicIssue, 'id' | 'createdAt' | 'upvotes' | 'comments'>) => ReportSaveResult;

  onAddIssue: (issue: Omit<CivicIssue, 'id' | 'createdAt' | 'upvotes' | 'comments' | 'assignedContributor'>) => Promise<boolean>;
 main
  existingIssues: CivicIssue[];
  isPickingLocation: boolean;
  setIsPickingLocation: (picking: boolean) => void;
  pickedLocation: { lat: number; lng: number } | null;
  setPickedLocation: (loc: { lat: number; lng: number } | null) => void;
  onJumpToSimilarIssue?: (issue: CivicIssue) => void;
}

const SAMPLE_IMAGES = [
  { name: 'Pothole Close-up', url: 'https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=800&q=80' },
  { name: 'Waterlogging Street', url: 'https://images.unsplash.com/photo-1547036967-23d11aacaee0?auto=format&fit=crop&w=800&q=80' },
  { name: 'Broken Streetlight', url: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=800&q=80' },
  { name: 'Overflowing Drain', url: 'https://images.unsplash.com/photo-1584467735811-62868faa4192?auto=format&fit=crop&w=800&q=80' },
  { name: 'Garbage Dump', url: 'https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=800&q=80' }
];

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  onClose,
  onAddIssue,
  existingIssues,
  isPickingLocation,
  setIsPickingLocation,
  pickedLocation,
  setPickedLocation,
  onJumpToSimilarIssue
}) => {
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [saveError, setSaveError] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<IssueCategory>('pothole');
  const [ward, setWard] = useState(MUMBAI_WARDS[1]);
  const [landmark, setLandmark] = useState('');
  const [lat, setLat] = useState<number>(19.1136);
  const [lng, setLng] = useState<number>(72.9062);
  const [imageUrl, setImageUrl] = useState('');
  const [uploadedPhoto, setUploadedPhoto] = useState<(CompressedPhoto & { name: string }) | null>(null);
  const [photoError, setPhotoError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isCompressing, setIsCompressing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const photoRequest = useRef(0);
  const photoInputId = useId();
  const photoHelpId = useId();
  const photoUrlId = useId();
  const [reporter, setReporter] = useState('');
  const [severity, setSeverity] = useState<IssueSeverity>('high');

  const [proximityWarning, setProximityWarning] = useState<{
    hasNearby: boolean;
    nearestTitle?: string;
    distance?: number;
  } | null>(null);

  const [autoDetectedWard, setAutoDetectedWard] = useState<string | null>(null);

  useEffect(() => {
    if (pickedLocation) {
      setLat(pickedLocation.lat);
      setLng(pickedLocation.lng);
      const matched = findWardByCoordinates(pickedLocation.lat, pickedLocation.lng);
      setWard(matched.ward);
      setAutoDetectedWard(matched.ward);
    }
  }, [pickedLocation]);

  useEffect(() => {
    const result = checkProximityDuplicate(lat, lng, category, existingIssues, 150);
    if (result.hasNearby && result.nearestIssue) {
      setProximityWarning({
        hasNearby: true,
        nearestTitle: result.nearestIssue.title,
        distance: result.distanceMeters
      });
    } else {
      setProximityWarning(null);
    }
  }, [lat, lng, category, existingIssues]);

  const titleSimilarity = useMemo(
    () => checkTitleSimilarityDuplicate(title, ward, existingIssues),
    [title, ward, existingIssues]
  );
  const similarIssue = titleSimilarity.hasSimilar ? titleSimilarity.similarIssue : undefined;

  const dialogRef = useRef<HTMLDivElement>(null);
 feat/15-photo-upload-preview

  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
 main

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    const opener = document.activeElement as HTMLElement | null;
    dialog.querySelector('input')?.focus();

    const trap = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing && !e.repeat) {
        e.preventDefault();
        if (!savingRef.current) closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
 feat/15-photo-upload-preview
      const items = Array.from(dialog.querySelectorAll<HTMLElement>('button, input, select, textarea'))
        .filter(el => !el.matches(':disabled, [type=hidden], [tabindex="-1"]') && el.getClientRects().length > 0);
      if (!items.length) return;

      const items = dialog.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)');
      if (items.length === 0) {
        e.preventDefault();
        dialog.focus();
        return;
      }
 main
      const first = items[0], last = items[items.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active) || (!e.shiftKey && active === last)) {
        e.preventDefault(); first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault(); last.focus();
      }
    };
    window.addEventListener('keydown', trap);
    return () => {
      window.removeEventListener('keydown', trap);
      const target = opener && opener !== document.body && opener.isConnected
        ? opener : document.getElementById('report-incident-btn');
      target?.focus();
    };
  }, [isOpen]);
  useEffect(() => () => {
    photoRequest.current++;
  }, []);

  // Every selection has a generation; removing or replacing it invalidates
  // pending image decoding/compression, even if it finishes much later.
  const cancelPhotoRequest = () => {
    photoRequest.current++;
    setPhotoError('');
    setIsCompressing(false);
  };

  const clearUploadedPhoto = () => {
    cancelPhotoRequest();
    setUploadedPhoto(null);
  };

  const choosePhoto = async (files: FileList | File[]) => {
    if (!files.length) return;
    const request = ++photoRequest.current;
    setPhotoError('');
    setSubmitError('');
    if (files.length !== 1) {
      setIsCompressing(false);
      setPhotoError('Choose one photo at a time.');
      return;
    }
    const file = files[0];
    setIsCompressing(true);
    try {
      const compressed = await compressPhoto(file);
      if (request !== photoRequest.current) return;
      setUploadedPhoto({ ...compressed, name: file.name });
      // A generated data URL stays separate from the editable URL field.
      setImageUrl('');
    } catch (error) {
      if (request === photoRequest.current) {
        setPhotoError(error instanceof Error ? error.message : 'Photo compression failed. Try another image.');
      }
    } finally {
      if (request === photoRequest.current) setIsCompressing(false);
    }
  };

  const usePhotoUrl = (url: string) => {
    clearUploadedPhoto();
    setImageUrl(url);
    setSubmitError('');
  };

  if (!isOpen) return null;

  const handleClose = () => { if (!savingRef.current) onClose(); };

  const handleStartPicking = () => {
    if (savingRef.current) return;
    setIsPickingLocation(true);
    onClose();
  };

  const handleJumpToSimilar = (issue: CivicIssue) => {
    if (savingRef.current || !onJumpToSimilarIssue) return;
    setTitle('');
    setDescription('');
    setLandmark('');
    setImageUrl('');
    clearUploadedPhoto();
    setReporter('');
    setPickedLocation(null);
    setAutoDetectedWard(null);
    onJumpToSimilarIssue(issue);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
 feat/15-photo-upload-preview
    if (!title.trim() || !description.trim() || isCompressing) return;

    setSubmitError('');
    const result = onAddIssue({
      title,
      description,
      category,
      status: 'reported',
      ward,
      landmark: landmark.trim() || 'Mumbai Junction',
      lat,
      lng,
      imageUrl: uploadedPhoto?.dataUrl || imageUrl || 'https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=800&q=80',
      reporter: reporter.trim() || '@swoc_contributor',
      severity
    });
    if (result.ok === false) {
      setSubmitError(result.error);
      return;
    }

    if (savingRef.current || !title.trim() || !description.trim()) return;
    savingRef.current = true;
    setSaving(true);
    dialogRef.current?.focus();
    setSaveError(false);
 main

    let saved = false;
    try {
      saved = await onAddIssue({
        title,
        description,
        category,
        status: 'reported',
        ward,
        landmark: landmark.trim() || 'Mumbai Junction',
        lat,
        lng,
        imageUrl: imageUrl || 'https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=800&q=80',
        reporter: reporter.trim() || '@swoc_contributor',
        severity
      });
    } catch {
      // Preserve the current draft if the callback rejects unexpectedly.
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
    if (!saved) { setSaveError(true); return; }
    setTitle('');
    setDescription('');
    setLandmark('');
    setImageUrl('');
    clearUploadedPhoto();
    setReporter('');
    setPickedLocation(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div 
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
        aria-busy={saving}
        aria-modal="true"
        aria-labelledby="report-title"
        className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl p-6 text-slate-100">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-cyan-600/20 text-cyan-400 rounded-xl border border-cyan-500/30">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 id="report-title" className="text-base font-bold">Report New Civic Incident</h2>
              <p className="text-xs text-slate-400">Contribute to Mumbai SWoC '27 hyperlocal mapper</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            aria-label="Close"
            disabled={saving}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {saveError && <p role="alert" className="text-sm text-red-300">Report could not be saved. Check the backend and try again.</p>}
          <fieldset disabled={saving} className="space-y-4 min-w-0 disabled:opacity-70">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                Incident Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Deep Pothole near Railway Station"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm focus:outline-none focus:border-cyan-500 transition"
              />
              {similarIssue && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mt-2 p-2.5 bg-cyan-500/10 border border-cyan-500/30 rounded-xl flex items-center justify-between gap-3 text-xs text-cyan-200 animate-fadeIn"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-cyan-300 block">
                      Possible similar report in this ward
                    </span>
                    <p className="text-slate-300 truncate" title={similarIssue.title}>
                      &ldquo;{similarIssue.title}&rdquo; · ▲ {similarIssue.upvotes} upvotes
                    </p>
                  </div>
                  {onJumpToSimilarIssue && (
                    <button
                      type="button"
                      onClick={() => handleJumpToSimilar(similarIssue)}
                      disabled={saving}
                      className="shrink-0 px-2.5 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/40 rounded-lg font-semibold transition flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-cyan-300"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Upvote &amp; View</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IssueCategory)}
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs focus:outline-none focus:border-cyan-500 transition"
                >
                  <option value="pothole">Pothole</option>
                  <option value="waterlogging">Waterlogging</option>
                  <option value="streetlight">Streetlight</option>
                  <option value="drainage">Drainage</option>
                  <option value="garbage">Garbage</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Mumbai Ward *
                </label>
                <select
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs focus:outline-none focus:border-cyan-500 transition"
                >
                  {MUMBAI_WARDS.filter(w => w !== 'All Wards').map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Severity *
                </label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as IssueSeverity)}
                  className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs focus:outline-none focus:border-cyan-500 transition"
                >
                  <option value="low">Low Impact</option>
                  <option value="medium">Medium Impact</option>
                  <option value="high">High Impact</option>
                  <option value="critical">Critical Hazard</option>
                </select>
              </div>
            </div>

            <div>
feat/24-ward-geojson-choropleth
              <label className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                <span>Mumbai Ward *</span>
                {autoDetectedWard === ward && (
                  <span className="text-[10px] font-bold normal-case text-cyan-400">
                    Auto-detected
                  </span>
                )}
              </label>
              <select
                value={ward}
                onChange={(e) => {
                  setWard(e.target.value);
                  setAutoDetectedWard(null);
                }}
                className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs focus:outline-none focus:border-cyan-500 transition"
              >
                {MUMBAI_WARDS.filter(w => w !== 'All Wards').map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>

              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                Exact Landmark *
              </label>
              <input
                type="text"
                required
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="e.g. Outside Platform 2 Exit or LBS Marg Junction"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm focus:outline-none focus:border-cyan-500 transition"
              />
 main
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                Description *
              </label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the hazard, size, traffic disruption, or water stagnation level..."
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm focus:outline-none focus:border-cyan-500 transition"
              />
            </div>

            {/* Location Picker Section */}
            <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-cyan-400" /> GIS Coordinates
                </span>
                <button
                  type="button"
                  onClick={handleStartPicking}
                  className="px-3 py-1.5 bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-400 border border-cyan-500/40 rounded-lg text-xs font-medium transition flex items-center gap-1.5"
                >
                  <MapPin className="w-3.5 h-3.5" /> Pick on Map
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block mb-0.5">Latitude</span>
                  <input
                    type="number"
                    step="0.0001"
                    value={lat}
                    onChange={(e) => setLat(parseFloat(e.target.value) || 19.1136)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
                  />
                </div>
                <div>
                  <span className="text-slate-500 block mb-0.5">Longitude</span>
                  <input
                    type="number"
                    step="0.0001"
                    value={lng}
                    onChange={(e) => setLng(parseFloat(e.target.value) || 72.9062)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-200"
                  />
                </div>
              </div>

 feat/15-photo-upload-preview
          {/* Photo Evidence: direct upload or existing URL/presets */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <ImageIcon aria-hidden="true" className="w-4 h-4 text-purple-400" /> Photo Evidence (optional)
            </p>
            <div
              onDragOver={event => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={event => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
              }}
              onDrop={event => {
                event.preventDefault();
                setIsDragging(false);
                void choosePhoto(event.dataTransfer.files);
              }}
              className={`rounded-xl border border-dashed p-3 transition ${isDragging ? 'border-cyan-400 bg-cyan-500/10' : 'border-slate-700 bg-slate-950'}`}
            >
              <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                <Upload aria-hidden="true" className="w-4 h-4 text-cyan-400" />
                Drop a photo here or choose a file
              </div>
              <input
                id={photoInputId}
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                aria-label="Photo Evidence (optional)"
                aria-describedby={photoHelpId}
                onChange={event => {
                  if (event.target.files) void choosePhoto(event.target.files);
                  // Allow selecting the same file again after a failed attempt.
                  event.target.value = '';
                }}
                className="peer sr-only"
              />
              <label
                htmlFor={photoInputId}
                className="mt-2 inline-block cursor-pointer rounded-lg bg-cyan-600/20 px-3 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-600/30 peer-focus-visible:outline peer-focus-visible:outline-cyan-400"
              >
                {uploadedPhoto ? 'Replace photo' : 'Choose photo'}
              </label>
              <p id={photoHelpId} className="mt-2 text-[11px] text-slate-400">
                JPEG, PNG or WebP, up to 15 MB. Resized to at most 800 px and compressed locally.
              </p>
            </div>
            {isCompressing && (
              <div className="flex items-center justify-between gap-2">
                <p role="status" className="text-xs text-cyan-300">Compressing photo…</p>
                <button type="button" onClick={cancelPhotoRequest} className="text-xs text-slate-300 hover:text-white">
                  Cancel upload
                </button>
              </div>
            )}
            {photoError && <p role="alert" className="text-xs text-amber-300">{photoError}</p>}
            {uploadedPhoto && (
              <div className="flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-950 p-2">
                <img
                  src={uploadedPhoto.dataUrl}
                  alt="Uploaded photo preview"
                  className="h-20 w-24 shrink-0 rounded-lg object-contain bg-slate-900"
                />
                <div className="min-w-0 flex-1">
                  <p role="status" className="truncate text-xs font-semibold" title={uploadedPhoto.name}>{uploadedPhoto.name}</p>
                  <p className="text-[11px] text-slate-400">
                    {uploadedPhoto.width} × {uploadedPhoto.height} · {Math.ceil(uploadedPhoto.bytes / 1024)} KB JPEG
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearUploadedPhoto();
                    setSubmitError('');
                  }}
                  className="shrink-0 rounded-lg px-2 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/10 focus-visible:outline focus-visible:outline-rose-300"
                >
                  Remove
                </button>
              </div>
            )}
            <label htmlFor={photoUrlId} className="block text-xs font-semibold text-slate-300">
              Or use a photo URL
            </label>
            <input
              id={photoUrlId}
              type="url"
              value={imageUrl}
              onChange={(e) => usePhotoUrl(e.target.value)}
              placeholder="Paste image URL or choose preset below..."
              className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs focus:outline-none focus:border-cyan-500 transition"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              <span className="text-[11px] text-slate-500 self-center mr-1">Presets:</span>
              {SAMPLE_IMAGES.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => usePhotoUrl(img.url)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-md text-[11px] border border-slate-700 transition"
                >
                  {img.name}
                </button>
              ))}

              {/* Proximity Warning */}
              {proximityWarning && proximityWarning.hasNearby && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-start gap-2.5 text-amber-300 text-xs animate-fadeIn">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block mb-0.5">Proximity Notice (~{proximityWarning.distance}m away)</span>
                    A similar incident ("{proximityWarning.nearestTitle}") was already reported nearby. Consider upvoting it instead of creating a duplicate!
                  </div>
                </div>
              )}
 main
            </div>

            {/* Photo Evidence & Presets */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-purple-400" /> Photo Evidence URL
              </label>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Paste image URL or choose preset below..."
                className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs focus:outline-none focus:border-cyan-500 transition"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="text-[11px] text-slate-500 self-center mr-1">Presets:</span>
                {SAMPLE_IMAGES.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setImageUrl(img.url)}
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-md text-[11px] border border-slate-700 transition"
                  >
                    {img.name}
                  </button>
                ))}
              </div>
            </div>

 feat/15-photo-upload-preview
          {submitError && <p role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">{submitError}</p>}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-400 hover:text-white transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCompressing}
              className="disabled:opacity-50 disabled:cursor-not-allowed px-6 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-cyan-500/25 transition flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" /> Broadcast Incident
            </button>
          </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                Contributor Handle
              </label>
              <input
                type="text"
                value={reporter}
                onChange={(e) => setReporter(e.target.value)}
                placeholder="e.g. @swoc_dev"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm focus:outline-none focus:border-cyan-500 transition"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2.5 text-sm font-medium text-slate-400 hover:text-white transition"
              >
                Cancel
              </button>
              <button
                type="submit" disabled={saving}
                className="px-6 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-cyan-500/25 transition flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" /> {saving ? 'Saving incident…' : 'Broadcast Incident'}
              </button>
            </div>
          </fieldset>
 main
        </form>
      </div>
    </div>
  );
};
