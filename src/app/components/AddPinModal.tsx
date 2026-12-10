import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { MAP_CATEGORIES, ServiceCategoryKey } from '../types/map';
import { geocodeGermanLocation } from '../utils/mapHelpers';
import { supabase } from '../../lib/supabaseClient';

type PinMode = 'here_i_am' | 'service';

interface AddPinModalProps {
  isOpen: boolean;
  defaultMode: PinMode;
  onClose: () => void;
  onSaved: () => void;
}

export function AddPinModal({ isOpen, defaultMode, onClose, onSaved }: AddPinModalProps) {
  const [mode, setMode] = useState<PinMode>(defaultMode);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Exclude<ServiceCategoryKey, 'all'>>('other');
  const [plz, setPlz] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMode(defaultMode);
    setError(null);
  }, [isOpen, defaultMode]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!plz.trim() || !city.trim()) {
      setError('PLZ და ქალაქი სავალდებულოა.');
      return;
    }
    if (mode === 'service' && !title.trim()) {
      setError('სერვისის სახელი სავალდებულოა.');
      return;
    }

    setSaving(true);
    try {
      const geo = await geocodeGermanLocation(plz.trim(), city.trim(), true);
      if (!geo) {
        setError('მდებარეობა ვერ მოიძებნა. შეამოწმე PLZ/ქალაქი.');
        return;
      }

      const { data: authData } = await supabase.auth.getUser();
      const userId = authData.user?.id;
      if (!userId) {
        setError('გთხოვთ შეხვიდეთ ანგარიშში.');
        return;
      }

      if (mode === 'here_i_am') {
        const { error: updateError } = await supabase
          .from('users')
          .update({
            show_on_map: true,
            plz: plz.trim(),
            city: city.trim(),
            map_lat: geo.lat,
            map_lng: geo.lng,
          })
          .eq('id', userId);

        if (updateError) {
          setError(updateError.message);
          return;
        }
      } else {
        const { error: insertError } = await supabase.from('map_services').insert({
          user_id: userId,
          title: title.trim(),
          category,
          description: description.trim() || null,
          phone: phone.trim() || null,
          whatsapp: whatsapp.trim() || null,
          plz: plz.trim(),
          city: city.trim(),
          address: address.trim() || null,
          lat: geo.lat,
          lng: geo.lng,
          status: 'approved',
          is_verified: false,
        });

        if (insertError) {
          setError(insertError.message);
          return;
        }
      }

      onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const serviceCategories = MAP_CATEGORIES.filter((c) => c.key !== 'all' && c.key !== 'here_i_am');

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm">
      <div className="fixed inset-0" onClick={onClose} />
      <form
        onSubmit={handleSave}
        className="relative z-10 w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 text-white"
        style={{ backgroundColor: '#121b24', border: '1px solid rgba(255,255,255,0.08)' }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="m-0 text-lg font-bold">რუკაზე დამატება</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-4">
          <button
            type="button"
            onClick={() => setMode('here_i_am')}
            className="rounded-xl py-2.5 text-xs font-semibold"
            style={{
              backgroundColor: mode === 'here_i_am' ? '#38BDF8' : '#1E334D',
              color: mode === 'here_i_am' ? '#0D1B2A' : 'white',
            }}
          >
            აქ ვარ მე
          </button>
          <button
            type="button"
            onClick={() => setMode('service')}
            className="rounded-xl py-2.5 text-xs font-semibold"
            style={{
              backgroundColor: mode === 'service' ? '#DC143C' : '#1E334D',
            }}
          >
            სერვისი
          </button>
        </div>

        {mode === 'service' && (
          <>
            <label className="block text-[11px] text-white/60 mb-1">სახელი</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full mb-3 rounded-xl bg-[#16263B] border border-white/10 px-3 py-2.5 text-sm"
              placeholder="მაგ. ქართული სერვისი"
            />
            <label className="block text-[11px] text-white/60 mb-1">კატეგორია</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as Exclude<ServiceCategoryKey, 'all'>)}
              className="w-full mb-3 rounded-xl bg-[#16263B] border border-white/10 px-3 py-2.5 text-sm"
            >
              {serviceCategories.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.labelGe}
                </option>
              ))}
            </select>
          </>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] text-white/60 mb-1">PLZ</label>
            <input
              value={plz}
              onChange={(e) => setPlz(e.target.value)}
              className="w-full mb-3 rounded-xl bg-[#16263B] border border-white/10 px-3 py-2.5 text-sm"
              placeholder="87700"
            />
          </div>
          <div>
            <label className="block text-[11px] text-white/60 mb-1">ქალაქი</label>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full mb-3 rounded-xl bg-[#16263B] border border-white/10 px-3 py-2.5 text-sm"
              placeholder="Memmingen"
            />
          </div>
        </div>

        {mode === 'service' && (
          <>
            <label className="block text-[11px] text-white/60 mb-1">მისამართი</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full mb-3 rounded-xl bg-[#16263B] border border-white/10 px-3 py-2.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-white/60 mb-1">ტელეფონი</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full mb-3 rounded-xl bg-[#16263B] border border-white/10 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] text-white/60 mb-1">WhatsApp</label>
                <input
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full mb-3 rounded-xl bg-[#16263B] border border-white/10 px-3 py-2.5 text-sm"
                />
              </div>
            </div>
            <label className="block text-[11px] text-white/60 mb-1">აღწერა</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full mb-3 rounded-xl bg-[#16263B] border border-white/10 px-3 py-2.5 text-sm min-h-[72px]"
            />
          </>
        )}

        {error && <p className="text-xs text-red-400 mb-3">{error}</p>}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-xl py-3 text-sm font-bold text-white"
          style={{ backgroundColor: '#DC143C', opacity: saving ? 0.6 : 1 }}
        >
          {saving ? 'შენახვა...' : 'შენახვა'}
        </button>
      </form>
    </div>,
    document.body
  );
}

export default AddPinModal;
