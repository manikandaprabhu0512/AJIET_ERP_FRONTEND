import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, X } from 'lucide-react';
import Toast from '../common/Toast';
import CountryCodeSelect from '../common/CountryCodeSelect';
import RegistrationImageInput from './RegistrationImageInput';
import RegistrationImagePreview from '../common/RegistrationImagePreview';
import { phoneNumberError } from '../utils/phoneNumbers';
import { completeHodProfileApi } from '../services/apiService';
import './HodProfileSetupModal.css';

export default function HodProfileSetupModal({ setup, onComplete, onCancel }) {
  const [fields, setFields] = useState({ title: setup.profile.title || '', fullName: (setup.profile.fullName || '').toUpperCase(), mobile: setup.profile.mobile || '', mobileCountryCode: setup.profile.mobileCountryCode || '+91', appointmentDate: '' });
  const [photo, setPhoto] = useState(null);
  const [signature, setSignature] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const card = useRef(null);
  const [today] = useState(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()));

  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    card.current?.querySelector('select')?.focus();
    return () => { document.body.style.overflow = overflow; previous?.focus(); };
  }, []);

  const nameError = value => value.trim().length < 3 || value.length > 150 || !/\p{L}/u.test(value) || !/^[\p{L}\p{M} .'-]+$/u.test(value) ? 'Enter 3-150 characters using letters, spaces or initials.' : '';
  const change = event => {
    const { name } = event.target;
    let { value } = event.target;
    if (name === 'fullName') value = value.toUpperCase();
    if (name === 'mobile') value = value.replace(/\D/g, '').slice(0, fields.mobileCountryCode === '+91' ? 10 : 15 - fields.mobileCountryCode.slice(1).length);
    setFields(current => ({ ...current, [name]: value }));
    setFieldErrors(current => ({ ...current, [name === 'mobileCountryCode' ? 'mobile' : name]: '' }));
  };
  const blur = name => setFieldErrors(current => ({ ...current, [name]: name === 'fullName' ? nameError(fields.fullName) : fields.mobile ? phoneNumberError(fields.mobile, fields.mobileCountryCode) : 'Mobile number is required.' }));
  const submit = async event => {
    event.preventDefault();
    if (saving) return;
    const errors = { fullName: nameError(fields.fullName), mobile: fields.mobile ? phoneNumberError(fields.mobile, fields.mobileCountryCode) : 'Mobile number is required.' };
    setFieldErrors(errors);
    if (errors.fullName || errors.mobile) { card.current?.querySelector(errors.fullName ? '#hod-full-name' : '#hod-mobile')?.focus(); return; }
    setSaving(true); setError('');
    try {
      const result = await completeHodProfileApi(setup.profileToken, fields, photo, signature);
      onComplete(result.message);
    } catch (err) { setError(err.message || 'Unable to save your profile. Please try again.'); }
    finally { setSaving(false); }
  };
  const keyDown = event => {
    if (event.key === 'Escape') { event.stopPropagation(); if (!saving) onCancel(); }
    if (event.key !== 'Tab') return;
    if (!card.current.contains(event.target) && event.target.closest('.country-code-popup')) {
      event.preventDefault();
      card.current.querySelector(event.shiftKey ? '.country-calling-code-trigger' : '#hod-mobile')?.focus({ preventScroll: true });
      return;
    }
    const nodes = [...card.current.querySelectorAll('button, input, select')].filter(node => !node.disabled && node.offsetParent !== null);
    const first = nodes[0], last = nodes.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  };

  return createPortal(
    <div className="hod-setup-overlay" onKeyDown={keyDown}>
      <section className="hod-setup-card" ref={card} role="dialog" aria-modal="true" aria-labelledby="hod-setup-title" aria-describedby="hod-setup-description">
        <header className="hod-setup-heading">
          <div><span className="hod-setup-step"><CheckCircle2 size={16} /> Password updated</span><h2 id="hod-setup-title">Complete Your HOD Profile</h2><p id="hod-setup-description">A few details to finish setting up your account.</p></div>
          <button type="button" onClick={onCancel} disabled={saving} aria-label="Close and return to login"><X size={22} /></button>
        </header>
        <form onSubmit={submit} className="hod-setup-form">
          <div className="hod-setup-account">
            <div><span>HOD Login ID</span><strong>{setup.profile.username}</strong></div>
            <div><span>Official Email</span><strong>{setup.profile.email}</strong></div>
            <div className="hod-setup-department"><span>Department</span><strong>{setup.profile.department}</strong></div>
          </div>
          <p className="hod-setup-required">Fields marked <span>*</span> are required.</p>
          <div className="hod-setup-grid">
            <label htmlFor="hod-title">Title <span>*</span><select id="hod-title" name="title" value={fields.title} onChange={change} required disabled={saving}><option value="">Select title</option>{['Dr.', 'Prof.', 'Mr.', 'Mrs.', 'Ms.'].map(title => <option key={title}>{title}</option>)}</select></label>
            <label htmlFor="hod-full-name">Full Name <span>*</span><input id="hod-full-name" name="fullName" value={fields.fullName} onChange={change} placeholder="Enter your full name" autoComplete="name" onBlur={() => blur("fullName")} aria-invalid={Boolean(fieldErrors.fullName)} aria-describedby="hod-name-hint" minLength={3} maxLength={150} required disabled={saving} /><small id="hod-name-hint" className={fieldErrors.fullName ? "hod-setup-field-error" : ""}>{fieldErrors.fullName || "Enter your name in CAPITAL letters."}</small></label>
            <div className="hod-setup-mobile-field"><label htmlFor="hod-mobile">Mobile Number <span>*</span></label><div className="hod-setup-phone-combo"><CountryCodeSelect name="mobileCountryCode" value={fields.mobileCountryCode} onChange={change} label="HOD mobile country calling code" disabled={saving} /><input id="hod-mobile" type="tel" inputMode="numeric" name="mobile" value={fields.mobile} onChange={change} onBlur={() => blur('mobile')} placeholder="Phone number" autoComplete="tel-national" maxLength={fields.mobileCountryCode === '+91' ? 10 : 15 - fields.mobileCountryCode.slice(1).length} required disabled={saving} aria-invalid={Boolean(fieldErrors.mobile)} aria-describedby="hod-mobile-hint" /></div><small id="hod-mobile-hint" className={fieldErrors.mobile ? "hod-setup-field-error" : ""}>{fieldErrors.mobile || (fields.mobileCountryCode === '+91' ? 'Digits only; exactly 10 digits for India.' : 'Digits only; up to 15 digits including country code.')}</small></div>
            <label htmlFor="hod-appointment">HOD Appointment Date <small>(Optional)</small><input id="hod-appointment" type="date" name="appointmentDate" value={fields.appointmentDate} onChange={change} max={today} disabled={saving} /></label>
          </div>
          <div className="hod-setup-images">
            <div className={`hod-setup-image-row${photo ? ' has-preview' : ''}`}>
              <RegistrationImageInput id="hod-photo" label="Passport size profile photo" file={photo} onChange={setPhoto} required={false} disabled={saving} />
              <RegistrationImagePreview file={photo} label="Photo preview" className="hod-setup-image-preview" />
            </div>
            <div className={`hod-setup-image-row${signature ? ' has-preview' : ''}`}>
              <RegistrationImageInput id="hod-signature" label="Signature" file={signature} onChange={setSignature} required={false} disabled={saving} />
              <RegistrationImagePreview file={signature} label="Signature preview" className="hod-setup-image-preview" />
            </div>
          </div>
          <div className="hod-setup-actions"><p>After saving, log in with your new password.</p><button type="submit" disabled={saving} aria-busy={saving}>{saving ? 'Saving profile...' : 'Save Profile & Return to Login'}</button></div>
        </form>
      </section>
      {error && <Toast message={error} type="error" onClose={() => setError('')} />}
    </div>, document.body,
  );
}
