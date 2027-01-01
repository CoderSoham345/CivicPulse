import React, { useState, useEffect, useRef } from 'react';
import { X, MapPin, AlertTriangle, Image as ImageIcon, Sparkles, CheckCircle2 } from 'lucide-react';
import { CivicIssue, IssueCategory, IssueSeverity } from '../types/issue';
import { MUMBAI_WARDS } from '../data/seedIssues';
import { checkProximityDuplicate } from '../utils/proximity';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddIssue: (issue: Omit<CivicIssue, 'id' | 'createdAt' | 'upvotes' | 'comments'>) => void;
  existingIssues: CivicIssue[];
  isPickingLocation: boolean;
  setIsPickingLocation: (picking: boolean) => void;
  pickedLocation: { lat: number; lng: number } | null;
  setPickedLocation: (loc: { lat: number; lng: number } | null) => void;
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
  setPickedLocation
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<IssueCategory>('pothole');
  const [ward, setWard] = useState(MUMBAI_WARDS[1]);
  const [landmark, setLandmark] = useState('');
  const [lat, setLat] = useState<number>(19.1136);
  const [lng, setLng] = useState<number>(72.9062);
  const [imageUrl, setImageUrl] = useState('');
  const [reporter, setReporter] = useState('');
  const [severity, setSeverity] = useState<IssueSeverity>('high');

  const [proximityWarning, setProximityWarning] = useState<{
    hasNearby: boolean;
    nearestTitle?: string;
    distance?: number;
  } | null>(null);

  useEffect(() => {
    if (pickedLocation) {
      setLat(pickedLocation.lat);
      setLng(pickedLocation.lng);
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

    const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    const opener = document.activeElement as HTMLElement | null;
    dialog.querySelector('input')?.focus();

    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const items = dialog.querySelectorAll<HTMLElement>('button, input, select, textarea');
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
  if (!isOpen) return null;

  const handleStartPicking = () => {
    setIsPickingLocation(true);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;

    onAddIssue({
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

    setTitle('');
    setDescription('');
    setLandmark('');
    setImageUrl('');
    setReporter('');
    setPickedLocation(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div 
        ref={dialogRef}
        role="dialog"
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
            onClick={onClose}
            aria-label="Close"
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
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
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-400 hover:text-white transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-cyan-500/25 transition flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" /> Broadcast Incident
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
