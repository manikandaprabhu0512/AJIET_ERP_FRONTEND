import Toast from "../common/Toast";
import React, { useState, useEffect, useRef, useCallback } from "react";
import "./LoginPortal.css";
import ajietLogo from "../assets/ajiet-logo.png";
import {
  GraduationCap,
  Briefcase,
  Building2,
  Landmark,
  Eye,
  EyeOff,
  RotateCw,
  Lock,
  User,
  Copyright,
  ArrowRight,
  ArrowLeft,
  Info,
} from "lucide-react";
import OtpModal from "./OtpModal";
import ChangePasswordModal from "./ChangePasswordModal";
import ForgotPasswordModal from "./ForgotPasswordModal";
import HodProfileSetupModal from "./HodProfileSetupModal";
import {
  initMockStore,
  attemptLogin,
  generateRandomOtp,
  updatePassword,
} from "../services/authService";
import {
  loginUserApi,
  updatePasswordApi,
  resendFirstLoginOtpApi,
  updateFirstLoginEmailApi,
  verifyFirstLoginOtpApi,
  completeFirstLoginApi,
} from "../services/apiService";
import { saveSession } from "../utils/sessionManager";

// Vite enables CAPTCHA only for production builds.
const CAPTCHA_ENABLED = import.meta.env.PROD;

const createRandomCaptchaCode = () => {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghkmnpqrstuvwxyz";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

export default function LoginPortal({
  selectedRole = {
    category: "student",
    subRole: "Student",
    title: "Student Portal",
    identifierType: "USN",
    exampleId: "4JK26AB123",
  },
  onBackToGateway,
  onLoginSuccess,
  onStudentSignup,
  onFacultySignup,
}) {
  const isStudent = selectedRole.category === "student";
  const isFaculty = selectedRole.category === "faculty";

  // Input states
  const [username, setUsername] = useState("");
  const [facultyIdError, setFacultyIdError] = useState("");
  const [staffCategory, setStaffCategory] = useState("Teaching Staff");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [captchaCode, setCaptchaCode] = useState(createRandomCaptchaCode);
  const [userCaptcha, setUserCaptcha] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  // Flow Modals State
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [changePassModalOpen, setChangePassModalOpen] = useState(false);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);

  // Active transaction context
  const [pendingUser, setPendingUser] = useState(null);
  const [currentOtp, setCurrentOtp] = useState("");
  const [firstLoginChallenge, setFirstLoginChallenge] = useState(null);
  const [otpStatusMessage, setOtpStatusMessage] = useState("");
  const [passwordToken, setPasswordToken] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isForgotRecovery, setIsForgotRecovery] = useState(false);
  const [selectedDeptRole, setSelectedDeptRole] = useState("HOD");
  const [selectedInstRole, setSelectedInstRole] = useState("Principal");
  const [hodSetup, setHodSetup] = useState(null);
  const isHod = selectedRole.category === "department" && selectedDeptRole === "HOD";
  const usesRealAuth = isStudent || isFaculty || isHod || username.toUpperCase().startsWith("HOD");

  const canvasRef = useRef(null);

  // Render captcha onto canvas whenever captchaCode changes
  const renderCaptchaCanvas = useCallback((code) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 45; i++) {
      ctx.fillStyle = ["#dbeafe", "#e2e8f0", "#cbd5e1"][i % 3];
      ctx.beginPath();
      ctx.arc(Math.random() * width, Math.random() * height, 1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.font = "bold 26px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    code.split("").forEach((character, index) => {
      ctx.save();
      ctx.translate((width / (code.length + 1)) * (index + 1), height / 2);
      ctx.rotate((Math.random() - 0.5) * 0.3);
      ctx.fillStyle = index % 2 ? "#0d4b8a" : "#042d57";
      ctx.fillText(character, 0, 0);
      ctx.restore();
    });
  }, []);

  const refreshCaptcha = useCallback(() => {
    const newCode = createRandomCaptchaCode();
    setCaptchaCode(newCode);
    setUserCaptcha("");
    renderCaptchaCanvas(newCode);
  }, [renderCaptchaCanvas]);

  // Initial draw & mock store init
  useEffect(() => {
    initMockStore();
    renderCaptchaCanvas(captchaCode);
  }, [captchaCode, renderCaptchaCanvas]);

  // Quick autofill helper for the current role
  const handleFillDemo = () => {
    const example =
      selectedRole.exampleId || (isStudent ? "4JK26AB123" : isFaculty ? "EC0001" : "ABCDE12345");
    setUsername(example);
    setPassword(example);
    setErrorMessage("");
    setInfoMessage(
      `Loaded default credentials for ${selectedRole.subRole} (${example}).`,
    );
  };

  // Login form submission
  const handleSubmit = (e) => {
    e.preventDefault();
    if (isLoggingIn) return;
    setErrorMessage("");
    setInfoMessage("");

    const cleanUsername = username.trim().toUpperCase();
    const cleanPassword = password;

    if (!cleanUsername) {
      setErrorMessage(
        isStudent
          ? "Please enter your USN."
          : `Please enter your Staff ID for ${selectedRole.subRole}.`,
      );
      return;
    }

    if (!cleanPassword) {
      setErrorMessage("Please enter your password.");
      return;
    }

    if (isFaculty && !/^[A-Z]{2}\d{4}$/.test(cleanUsername)) {
      setErrorMessage("Faculty ID must be exactly 2 department letters followed by 4 digits (e.g. EC0001).");
      return;
    }

    // Verify Captcha
    if (CAPTCHA_ENABLED && userCaptcha.trim().toLowerCase() !== captchaCode.toLowerCase()) {
      setErrorMessage("Invalid captcha code. Please try again.");
      refreshCaptcha();
      return;
    }

    setIsLoggingIn(true);
    setFirstLoginChallenge(null);
    setOtpStatusMessage("");
    setPasswordToken("");
    // Try backend MySQL API authentication first
    loginUserApi(cleanUsername, cleanPassword)
      .then((data) => {
        if (data.requiresProfileCompletion) {
          setHodSetup(data);
          setPassword("");
          return;
        }
        if (data.challengeToken) {
          setFirstLoginChallenge(data);
          setPendingUser({ username: cleanUsername, role: data.role || selectedRole.category });
          setCurrentOtp("");
          setIsForgotRecovery(false);
          setOtpModalOpen(true);
          return;
        }
        if (data.requiresFirstTimeFlow && usesRealAuth) {
          throw new Error("The server needs the email verification update. Please contact the administrator.");
        }
        // Save only fully authenticated sessions.
        if (data.token) {
          saveSession(data.user, data.token);
        }

        const authUser = { ...data.user, token: data.token };
        setPendingUser(authUser);

        // Check if user requires first-time password change
        if (data.requiresFirstTimeFlow) {
          const generatedOtp = generateRandomOtp();
          setCurrentOtp(generatedOtp);
          setIsForgotRecovery(false);
          setOtpModalOpen(true);
        } else {
          if (onLoginSuccess) {
            onLoginSuccess(authUser);
          }
        }
      })
      .catch((backendErr) => {
        if (usesRealAuth) {
          setErrorMessage(backendErr.message || "Login failed. Please try again.");
          refreshCaptcha();
          return;
        }
        console.warn(
          "Backend login error, attempting fallback mock auth:",
          backendErr.message,
        );

        // Fallback to local service (for mock faculty, admin, or offline accounts)
        const subRole =
          selectedRole.category === "department"
            ? selectedDeptRole
            : selectedRole.category === "institution"
              ? selectedInstRole
              : selectedRole.subRole;
        const result = attemptLogin(
          cleanUsername,
          cleanPassword,
          selectedRole.category,
          subRole,
        );

        if (!result.success) {
          setErrorMessage(backendErr.message || result.error);
          refreshCaptcha();
          return;
        }

        const authUser = result.user;
        setPendingUser(authUser);

        // If first-time login: password matches identifier or isFirstLogin flag
        if (result.requiresFirstTimeFlow) {
          const generatedOtp = generateRandomOtp();
          setCurrentOtp(generatedOtp);
          setIsForgotRecovery(false);
          setOtpModalOpen(true);
        } else {
          // Regular login successful
          if (onLoginSuccess) {
            onLoginSuccess(authUser);
          }
        }
      }).finally(() => setIsLoggingIn(false));
  };

  // OTP Verified handler
  const handleOtpVerified = () => {
    setOtpModalOpen(false);
    // Open Change Password modal
    setChangePassModalOpen(true);
  };

  // Resend OTP handler
  const handleResendOtp = async () => {
    if (firstLoginChallenge && !isForgotRecovery) {
      const data = await resendFirstLoginOtpApi(firstLoginChallenge.challengeToken);
      setFirstLoginChallenge(data);
      setOtpStatusMessage("A new verification code has been sent to your registered email.");
      return;
    }
    const newOtp = generateRandomOtp();
    setCurrentOtp(newOtp);
    setOtpStatusMessage("A new verification code has been generated.");
  };

  // Update registered email & resend OTP handler (Student first-time login)
  const handleUpdateFirstLoginEmail = async (newEmail) => {
    const cleanEmail = String(newEmail || "").trim().toLowerCase();
    if (firstLoginChallenge && !isForgotRecovery) {
      const data = await updateFirstLoginEmailApi(firstLoginChallenge.challengeToken, cleanEmail);
      setFirstLoginChallenge(data);
      setOtpStatusMessage(
        data.message || "Email updated successfully. A new OTP has been sent to your email.",
      );
      return;
    }
    setPendingUser((prev) => (prev ? { ...prev, email: cleanEmail } : prev));
    setCurrentOtp(generateRandomOtp());
    setOtpStatusMessage("Email updated successfully. A new OTP has been generated.");
  };

  const handleVerifyEmailOtp = async (otp) => {
    const result = await verifyFirstLoginOtpApi(firstLoginChallenge.challengeToken, otp);
    setOtpStatusMessage("");
    setPasswordToken(result.passwordToken);
  };

  // Password successfully updated
  const handlePasswordUpdated = async (newPassword) => {
    if (pendingUser) {
      if (firstLoginChallenge && !isForgotRecovery) {
        const data = await completeFirstLoginApi(firstLoginChallenge.challengeToken, passwordToken, newPassword);
        if (data.requiresProfileCompletion) {
          setChangePassModalOpen(false);
          setFirstLoginChallenge(null);
          setPasswordToken("");
          setPassword("");
          setHodSetup(data);
          return;
        }
        saveSession(data.user, data.token);
        setChangePassModalOpen(false);
        setFirstLoginChallenge(null);
        setPasswordToken("");
        onLoginSuccess?.({ ...data.user, token: data.token });
        return;
      }
      if (usesRealAuth) throw new Error("Password recovery is not yet available. Please contact the administrator.");
      // 1. Try updating in backend MySQL database
      try {
        await updatePasswordApi(pendingUser.username, newPassword);
      } catch (err) {
        console.warn(
          "Backend updatePassword notice, fallback to local store:",
          err.message,
        );
      }

      // 2. Also keep local store in sync
      const updated = updatePassword(pendingUser.username, newPassword);
      setChangePassModalOpen(false);

      if (isForgotRecovery) {
        // Back to login with populated credentials
        setPassword(newPassword);
        setInfoMessage(
          "Password reset successfully! You can now log in with your new password.",
        );
        refreshCaptcha();
        setIsForgotRecovery(false);
      } else {
        // First login finished: enter dashboard
        const finalUser = {
          ...(updated.user || pendingUser),
          token: pendingUser?.token || localStorage.getItem("ajiet_auth_token"),
          isFirstLogin: false,
        };
        if (onLoginSuccess) {
          onLoginSuccess(finalUser);
        }
      }
    }
  };

  const finishHodSetup = (message) => {
    setHodSetup(null);
    setPendingUser(null);
    setPassword("");
    refreshCaptcha();
    setInfoMessage(message || "Profile completed. Please log in with your new password.");
  };

  // Forgot password initiated
  const handleForgotOtpRequested = ({ identifier, email, otp }) => {
    setForgotModalOpen(false);
    setFirstLoginChallenge(null);
    const subRoleForgot =
      selectedRole.category === "department"
        ? selectedDeptRole
        : selectedRole.category === "institution"
          ? selectedInstRole
          : selectedRole.subRole;
    setPendingUser({
      username: identifier,
      email: email,
      role:
        subRoleForgot?.toLowerCase().replace(/\s+/g, "_") ||
        selectedRole.category,
    });
    setCurrentOtp(otp);
    setIsForgotRecovery(true);
    setOtpModalOpen(true);
  };

  // Pick portal icon
  const getPortalIcon = () => {
    switch (selectedRole.category) {
      case "student":
        return <GraduationCap size={18} />;
      case "faculty":
        return <Briefcase size={18} />;
      case "department":
        return <Building2 size={18} />;
      case "institution":
      default:
        return <Landmark size={18} />;
    }
  };

  return (
    <div className="portal-container">
      {/* Background Decorative Blobs */}
      <div className="bg-glow-orb orb-1" />
      <div className="bg-glow-orb orb-2" />

      {/* Main Dual-Portal Shell */}
      <div className="portal-card-shell">
        {/* Left Branding Panel */}
        <div className="portal-brand-panel">
          <div className="brand-logo-container">
            <img src={ajietLogo} alt="AJIET Emblem" className="brand-logo" />
          </div>

          <div className="brand-text-block">
            <h1 className="brand-college-name">
              A.J. INSTITUTE OF ENGINEERING &amp; TECHNOLOGY
            </h1>
            <span className="brand-location">MANGALURU • ESTD 2006</span>
          </div>

          <button
            type="button"
            className="brand-change-role-btn"
            onClick={onBackToGateway}
            title="Return to Role Selection Gateway"
          >
            <ArrowLeft size={16} />
            <span>Change Role</span>
          </button>
          <div className="portal-brand-footer">
            {/* <Copyright size={15} aria-hidden="true" /> */}
            <span>© A J Institute of Engineering &amp; Technology</span>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="portal-form-panel">
          {/* Form Header */}
          <div className="form-header-area">
            <h2 className="form-title">
              {selectedRole.title || `${selectedRole.subRole} Sign In`}
            </h2>
            {/* <p className="form-subtitle">
              {isStudent
                ? "Enter your 10-character USN and password to access your account"
                : `Sign in with your 10-character Staff ID as ${selectedRole.subRole}`}
            </p> */}
          </div>

          {/* Alerts */}
          {errorMessage && (
            <Toast message={errorMessage} type="error" onClose={() => setErrorMessage("")} />
          )}

          {infoMessage && (
            <Toast message={infoMessage} onClose={() => setInfoMessage("")} />
          )}

          {/* The Login Form */}
          <form onSubmit={handleSubmit} className="portal-login-form">
            {isFaculty && (
              <div className="field-group">
                <label className="field-label" htmlFor="faculty-staff-category">
                  Staff Category
                </label>
                <select
                  id="faculty-staff-category"
                  name="staffCategory"
                  className="portal-select"
                  value={staffCategory}
                  onChange={(e) => setStaffCategory(e.target.value)}
                  required
                >
                  <option value="Teaching Staff">Teaching Staff</option>
                  <option value="Non-Teaching Staff">Non-Teaching Staff</option>
                </select>
              </div>
            )}
            {/* Username / Identifier */}
            <div className="field-group">
              <label className="field-label">
                {isStudent ? "Student USN" : isHod ? "HOD Login ID" : `${selectedRole.subRole} Staff ID`}
              </label>
              <div className="input-box">
                <span className="input-icon">
                  {isStudent ? <GraduationCap size={18} /> : <User size={18} />}
                </span>
                <input
                  type="text"
                  className={`portal-input${isFaculty && facultyIdError ? " portal-input-invalid" : ""}`}
                  placeholder={
                    isStudent
                      ? "e.g. 4JK26AB123"
                      : `e.g. ${isHod ? "HODCSE" : selectedRole.exampleId || (isFaculty ? "EC0001" : "ABCDE12345")}`
                  }
                  maxLength={isFaculty ? 6 : 10}
                  minLength={isFaculty ? 6 : undefined}
                  pattern={isFaculty ? "[A-Z]{2}[0-9]{4}" : undefined}
                  title={isFaculty ? "Enter 2 department letters and 4 digits, e.g. EC0001" : undefined}
                  value={username}
                  onChange={(e) => {
                    const value = e.target.value.toUpperCase();
                    if (isFaculty && !/^(?:[A-Z]{0,2}|[A-Z]{2}\d{0,4})$/.test(value)) {
                      setFacultyIdError("Enter 2 department letters first, then 4 digits (e.g. EC0001).");
                      return;
                    }
                    setUsername(value);
                    setFacultyIdError("");
                  }}
                  onBlur={() => {
                    if (isFaculty && !/^[A-Z]{2}\d{4}$/.test(username)) {
                      setFacultyIdError("Faculty ID requires 2 department letters and 4 digits (e.g. EC0001).");
                    }
                  }}
                  aria-invalid={isFaculty && Boolean(facultyIdError)}
                  aria-describedby="login-identifier-hint"
                  autoComplete="username"
                  required
                />
              </div>
              <span id="login-identifier-hint" className={`field-hint${isFaculty && facultyIdError ? " field-hint-error" : ""}`} aria-live="polite">
                {isFaculty && facultyIdError ? facultyIdError : isStudent
                  ? "Strictly 10-characters (4JK + Year + Branch + Roll)"
                  : isFaculty
                    ? "Exactly 6 characters: 2 department letters + 4 digits (e.g. EC0001)"
                    : "10-character institutional Staff Identifier"}
              </span>
            </div>

            {/* Password */}
            <div className="field-group">
              <div className="label-with-action">
                <label className="field-label">Password</label>
                <button
                  type="button"
                  className="forgot-link-btn"
                  onClick={() => {
                    if (usesRealAuth) setInfoMessage("Password recovery will be available soon. Please contact the administrator for assistance.");
                    else setForgotModalOpen(true);
                  }}
                >
                  Forgot Password?
                </button>
              </div>
              <div className="input-box">
                <span className="input-icon">
                  <Lock size={18} />
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  className="portal-input password"
                  placeholder={
                    isStudent
                      ? "Enter Password (USN for 1st login)"
                      : "Enter Password (ID for 1st login)"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="visibility-toggle"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Role selection for Department and Institution */}
            {(selectedRole.category === "department" ||
              selectedRole.category === "institution") && (
              <div className="field-group">
                <label className="field-label">
                  {selectedRole.category === "department"
                    ? "Select Department Role"
                    : "Select Administrative Role"}
                </label>
                <select
                  className="portal-select"
                  value={
                    selectedRole.category === "department"
                      ? selectedDeptRole
                      : selectedInstRole
                  }
                  onChange={(e) => {
                    if (selectedRole.category === "department")
                      setSelectedDeptRole(e.target.value);
                    else setSelectedInstRole(e.target.value);
                  }}
                >
                  {selectedRole.category === "department" ? (
                    <>
                      <option value="HOD">Head of Department (HOD)</option>
                      <option value="Class Advisor">Class Advisor</option>
                      <option value="Mentor">Mentor</option>
                    </>
                  ) : (
                    <>
                      <option value="Principal">Principal</option>
                      <option value="Dean R&D">Dean R&D</option>
                      <option value="Dean Academics">Dean Academics</option>
                      <option value="Dean (SW)">Dean (SW)</option>
                      <option value="Dean (IQAC)">Dean (IQAC)</option>
                      <option value="Dean Admission">Dean Admission</option>
                      <option value="Dean Placements">Dean Placements</option>
                      <option value="OS">OS (Office Superintendent)</option>
                      <option value="Administration Officer">
                        Administration Officer
                      </option>
                      <option value="Accountant">Accountant</option>
                    </>
                  )}
                </select>
              </div>
            )}

            {/* Captcha is shown and validated only in production. */}
            {CAPTCHA_ENABLED && <div className="field-group">
              <label className="field-label" htmlFor="login-captcha-input">
                Security Verification
              </label>
              <div className="captcha-container-row">
                <div className="captcha-canvas-wrap">
                  <canvas
                    ref={canvasRef}
                    width={140}
                    height={48}
                    className="captcha-render"
                    role="img"
                    aria-label="Security verification code"
                  />
                </div>
                <button
                  type="button"
                  className="captcha-refresh"
                  onClick={refreshCaptcha}
                  title="Generate new Captcha"
                  aria-label="Refresh Captcha"
                >
                  <RotateCw size={18} />
                </button>
                <div className="input-box captcha-entry">
                  <input
                    id="login-captcha-input"
                    type="text"
                    className="portal-input"
                    placeholder="Enter code"
                    maxLength={4}
                    value={userCaptcha}
                    onChange={(e) => setUserCaptcha(e.target.value)}
                    autoComplete="off"
                    required
                  />
                </div>
              </div>
            </div>}

            {/* Submit Action */}
            <button type="submit" className="portal-submit-btn" disabled={isLoggingIn} aria-busy={isLoggingIn}>
              <span>{isLoggingIn ? "Signing in..." : `Sign In as ${selectedRole.subRole}`}</span>
              <ArrowRight size={18} />
            </button>

            {/* Student Sign-up link — shown only on the Student portal */}
            {isStudent && onStudentSignup && (
              <p className="portal-signup-hint">
                New student?{" "}
                <button
                  type="button"
                  className="portal-signup-link"
                  onClick={onStudentSignup}
                >
                  Register your account
                </button>
              </p>
            )}

            {/* Faculty Sign-up link — shown on the Faculty portal */}
            {isFaculty && (
              <p className="portal-signup-hint">
                New faculty?{" "}
                <button
                  type="button"
                  className="portal-signup-link"
                  onClick={onFacultySignup}
                >
                  Register your account
                </button>
              </p>
            )}
          </form>
        </div>
      </div>

      {/* 1. OTP Verification Modal */}
      <OtpModal
        key={firstLoginChallenge?.challengeToken || `demo-${otpModalOpen}`}
        isOpen={otpModalOpen}
        onClose={() => {
          setOtpModalOpen(false);
          setOtpStatusMessage("");
        }}
        _identifier={pendingUser?.username}
        recipientEmail={firstLoginChallenge?.maskedEmail || pendingUser?.email}
        onVerifyOtp={firstLoginChallenge && !isForgotRecovery ? handleVerifyEmailOtp : undefined}
        expectedOtp={currentOtp}
        onVerifySuccess={handleOtpVerified}
        onResendOtp={handleResendOtp}
        onUpdateEmail={
          !isForgotRecovery && (firstLoginChallenge?.role === "student" || pendingUser?.role === "student")
            ? handleUpdateFirstLoginEmail
            : undefined
        }
        statusMessage={otpStatusMessage}
        onClearStatus={() => setOtpStatusMessage("")}
        title={
          isForgotRecovery
            ? "Verify Recovery Code"
            : "First-Time Login Verification"
        }
      />

      {/* 2. Mandatory / Reset Change Password Modal */}
      <ChangePasswordModal
        key={`${pendingUser?.username}-${firstLoginChallenge?.challengeToken || "legacy"}`}
        submitLabel={pendingUser?.role === "hod" || isHod ? "Update Password & Complete Profile" : undefined}
        isOpen={changePassModalOpen}
        identifier={pendingUser?.username}
        _role={pendingUser?.role}
        onPasswordChangeSuccess={handlePasswordUpdated}
        isMandatoryFirstTime={!isForgotRecovery}
      />

      {hodSetup && <HodProfileSetupModal setup={hodSetup} onComplete={finishHodSetup} onCancel={() => finishHodSetup("Your password is changed. Log in with your new password to finish your HOD profile.")} />}

      {/* 3. Forgot Password Modal */}
      <ForgotPasswordModal
        isOpen={forgotModalOpen}
        onClose={() => setForgotModalOpen(false)}
        portalType={selectedRole.category}
        onRequestOtp={handleForgotOtpRequested}
      />
    </div>
  );
}
