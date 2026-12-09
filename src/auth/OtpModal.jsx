import React, { useState, useEffect, useRef } from 'react';
import './OtpModal.css';
import {
  Mail,
  Clock,
  RefreshCw,
  X,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  Pencil,
  ArrowLeft,
} from 'lucide-react';

export default function OtpModal({
  isOpen,
  onClose,
  _identifier,
  recipientEmail,
  expectedOtp,
  onVerifyOtp,
  onVerifySuccess,
  onResendOtp,
  onUpdateEmail,
  statusMessage = '',
  onClearStatus,
  title = 'Two-Factor Authentication'
}) {
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [timer, setTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [nextEmail, setNextEmail] = useState('');
  const [isUpdatingEmail, setIsUpdatingEmail] = useState(false);
  const inputRefs = useRef([]);
  const emailInputRef = useRef(null);

  // Auto-focus first input box when modal opens
  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = setTimeout(() => {
      if (inputRefs.current[0]) {
        inputRefs.current[0].focus();
      }
    }, 100);
    return () => clearTimeout(focusTimer);
  }, [isOpen]);

  // Countdown timer for resend
  useEffect(() => {
    let interval = null;
    if (isOpen && timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isOpen, timer]);

  if (!isOpen) return null;

  const handleChange = (index, value) => {
    // Only accept numeric inputs
    const cleanVal = value.replace(/\D/g, '').slice(-1);
    const newDigits = [...otpDigits];
    newDigits[index] = cleanVal;
    setOtpDigits(newDigits);
    setErrorMsg('');

    // Advance to next input box if filled
    if (cleanVal && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    // Backspace to previous input
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pastedData) return;
    const newDigits = [...otpDigits];
    for (let i = 0; i < 6; i++) {
      newDigits[i] = pastedData[i] || '';
    }
    setOtpDigits(newDigits);
    const nextIdx = Math.min(pastedData.length, 5);
    inputRefs.current[nextIdx]?.focus();
  };

  const handleQuickFill = () => {
    if (expectedOtp && expectedOtp.length === 6) {
      setOtpDigits(expectedOtp.split(''));
      setErrorMsg('');
      inputRefs.current[5]?.focus();
    }
  };

  const handleVerify = async (e) => {
    e?.preventDefault();
    if (isVerifying || isResending) return;
    const entered = otpDigits.join('');
    if (entered.length !== 6) { setErrorMsg('Please enter all 6 digits.'); return; }
    setIsVerifying(true);
    setErrorMsg('');
    try {
      if (onVerifyOtp) await onVerifyOtp(entered);
      else if (entered !== expectedOtp) throw new Error('Invalid OTP. Please try again.');
      onVerifySuccess();
    } catch (error) { setErrorMsg(error.message || 'Unable to verify OTP.'); }
    finally { setIsVerifying(false); }
  };

  const handleResend = async () => {
    if (!canResend || isResending || isVerifying || isUpdatingEmail) return;
    setIsResending(true);
    setErrorMsg('');
    try {
      await onResendOtp();
      setOtpDigits(['', '', '', '', '', '']);
      setTimer(60);
      setCanResend(false);
      inputRefs.current[0]?.focus();
    } catch (error) { setErrorMsg(error.message || 'Unable to resend OTP.'); }
    finally { setIsResending(false); }
  };

  const openEditEmail = () => {
    setErrorMsg('');
    onClearStatus?.();
    setNextEmail('');
    setIsEditingEmail(true);
    setTimeout(() => {
      emailInputRef.current?.focus();
    }, 60);
  };

  const closeEditEmail = () => {
    if (isUpdatingEmail) return;
    setErrorMsg('');
    setNextEmail('');
    setIsEditingEmail(false);
  };

  const handleSaveNewEmail = async (e) => {
    e?.preventDefault();
    if (!onUpdateEmail || isUpdatingEmail || isVerifying || isResending) return;
    const trimmed = nextEmail.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setIsUpdatingEmail(true);
    setErrorMsg('');
    try {
      await onUpdateEmail(trimmed);
      setIsEditingEmail(false);
      setNextEmail('');
      setOtpDigits(['', '', '', '', '', '']);
      setTimer(60);
      setCanResend(false);
    } catch (error) {
      setErrorMsg(error.message || 'Unable to update email address.');
    } finally {
      setIsUpdatingEmail(false);
    }
  };

  // Mask email for realistic display
  const maskEmail = (email) => {
    if (!email) return 'registered email';
    const parts = email.split('@');
    if (parts.length < 2) return email;
    const name = parts[0];
    const domain = parts[1];
    const visible = name.slice(0, 3);
    return `${visible}***@${domain}`;
  };

  const busy = isVerifying || isResending || isUpdatingEmail;

  return (
    <div className="otp-modal-backdrop" onClick={() => { if (!busy) onClose(); }}>
      <div
        className="otp-modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <button className="otp-modal-close" onClick={onClose} disabled={busy} title="Close">
          <X size={20} />
        </button>

        <div className="otp-icon-header">
          <div className="otp-icon-badge">
            <Mail size={28} />
          </div>
          <h3 className="otp-modal-title">{title}</h3>
          <p className="otp-modal-subtitle">
            A verification code has been dispatched to your registered email:
            <br />
            <span className="otp-email-inline-row">
              <strong className="otp-email-highlight">{onVerifyOtp ? recipientEmail : maskEmail(recipientEmail)}</strong>
              {onUpdateEmail && !isEditingEmail && (
                <button
                  type="button"
                  className="otp-edit-email-trigger"
                  onClick={openEditEmail}
                  disabled={busy}
                >
                  <Pencil size={12} />
                  <span>Wrong email? Edit email</span>
                </button>
              )}
            </span>
          </p>
        </div>

        {/* Demo Helper Banner for Testing */}
        {!onVerifyOtp && !isEditingEmail && <div className="demo-otp-banner">
          <div className="demo-otp-left">
            <Sparkles size={16} className="sparkle-icon" />
            <span>Simulated OTP:</span>
            <code className="demo-otp-code">{expectedOtp}</code>
          </div>
          <button
            type="button"
            className="demo-autofill-btn"
            onClick={handleQuickFill}
            title="Auto-fill OTP for fast test"
          >
            Auto-fill
          </button>
        </div>}

        {onVerifyOtp && !isEditingEmail && <p className="otp-modal-subtitle otp-expiry-note">The code expires in 5 minutes.</p>}

        {statusMessage && !errorMsg && (
          <div className="otp-success-alert" role="status">
            <CheckCircle2 size={16} />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMsg && (
          <div className="otp-error-alert" role="alert">
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        {isEditingEmail ? (
          <form onSubmit={handleSaveNewEmail} className="otp-email-edit-panel">
            <div className="otp-email-edit-header">
              <h4>Update Registered Email</h4>
              <p>
                Entered the wrong email or cannot access it? Enter your active email address to save it and receive a new OTP.
              </p>
            </div>
            <label className="otp-email-edit-label">
              <span>New / Active Email Address</span>
              <div className="otp-email-input-wrap">
                <Mail size={16} />
                <input
                  ref={emailInputRef}
                  type="email"
                  required
                  value={nextEmail}
                  placeholder="Enter your active email address"
                  onChange={(e) => {
                    setNextEmail(e.target.value);
                    setErrorMsg('');
                  }}
                  disabled={isUpdatingEmail}
                />
              </div>
            </label>
            <div className="otp-actions-row">
              <button
                type="button"
                className="otp-btn-secondary"
                onClick={closeEditEmail}
                disabled={isUpdatingEmail}
              >
                <ArrowLeft size={16} />
                <span>Back</span>
              </button>
              <button
                type="submit"
                className="otp-btn-primary"
                disabled={isUpdatingEmail || !nextEmail.trim()}
              >
                <RefreshCw size={16} />
                <span>{isUpdatingEmail ? 'Updating & Sending...' : 'Update & Resend OTP'}</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="otp-form">
            <div className="otp-inputs-grid" onPaste={handlePaste}>
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => (inputRefs.current[idx] = el)}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  className={`otp-digit-box ${digit ? 'filled' : ''}`}
                  autoComplete="one-time-code"
                  aria-label={`Digit ${idx + 1}`}
                />
              ))}
            </div>

            <div className="otp-resend-row">
              {canResend ? (
                <button
                  type="button"
                  className="otp-resend-btn active"
                  onClick={handleResend}
                  disabled={busy}
                >
                  <RefreshCw size={15} />
                  <span>{isResending ? "Sending..." : "Resend OTP"}</span>
                </button>
              ) : (
                <div className="otp-timer-pill">
                  <Clock size={15} />
                  <span>Resend OTP in <strong>{timer}s</strong></span>
                </div>
              )}
            </div>

            <div className="otp-actions-row">
              <button
                type="button"
                className="otp-btn-secondary"
                onClick={onClose}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="otp-btn-primary"
                disabled={busy || otpDigits.join('').length < 6}
              >
                {isVerifying ? (
                  <>Verifying...</>
                ) : (
                  <>
                    <CheckCircle2 size={18} />
                    <span>Verify & Proceed</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
