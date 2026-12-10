import {
  EXPERIENCE_CATEGORIES,
  combineYearsMonthsToDecimal,
  designationExperienceCategory,
  experienceToday,
  formatYearsMonths,
  sumExperienceYearsMonths,
  validExperienceDate,
} from "../utils/facultyExperience";
import { phoneNumberError } from "../utils/phoneNumbers";
import CountryCodeSelect from "../common/CountryCodeSelect";
import InstitutionalHeader from "../common/InstitutionalHeader";
import Toast from "../common/Toast";
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import "./FacultySignup.css";
import ajietLogo from "../assets/ajiet-logo.png";
import Footer from "../common/Footer";
import RegistrationImageInput from "./RegistrationImageInput";
import RegistrationImagePreview from "../common/RegistrationImagePreview";
import { registerFacultyApi } from "../services/apiService";
import { DEPARTMENTS } from "../data/departments";
import {
  Briefcase,
  GraduationCap,
  ArrowLeft,
  ArrowRight,
  User,
  CheckCircle2,
  RotateCcw,
  Building,
  Printer,
  BadgeCheck,
  BookOpen,
  Award,
  Fingerprint,
  FileText,
  Landmark,
} from "lucide-react";

const DESIGNATIONS = [
  "Professor",
  "Associate Professor",
  "Assistant Professor",
  "Adjunct Professor",
  "Visiting Faculty",
  "Lecturer",
];

const PHD_STREAMS = [
  "Engineering & Technology",
  "Sciences",
  "Management",
  "Computer Applications",
  "Other",
];

const PG_STREAMS = [
  "Engineering & Technology",
  "Computer Applications",
  "Management",
  "Science",
  "Other",
];

const UG_STREAMS = [
  "Engineering & Technology",
  "Computer Applications",
  "Science",
  "Commerce",
  "Arts & Humanities",
  "Other",
];

const ACADEMIC_YEARS = Array.from(
  { length: new Date().getFullYear() - 1959 },
  (_, index) => String(new Date().getFullYear() - index),
);

const TITLES = ["Dr.", "Prof.", "Mr.", "Mrs.", "Ms."];

const CATEGORIES = [
  "General Merit (GM)",
  "Scheduled Caste (SC)",
  "Scheduled Tribe (ST)",
  "Category-I (Cat-1)",
  "Category-II(A) (2A)",
  "Category-II(B) (2B)",
  "Category-III(A) (3A)",
  "Category-III(B) (3B)",
  "Other Backward Classes (OBC)",
  "Other",
];

const RELIGIONS = [
  "Hindu",
  "Muslim",
  "Christian",
  "Jain",
  "Sikh",
  "Buddhist",
  "Parsi",
  "Other",
];


const POPULAR_BANKS = [
  "Canara Bank",
  "State Bank of India (SBI)",
  "Karnataka Bank",
  "HDFC Bank",
  "ICICI Bank",
  "Union Bank of India",
  "Bank of Baroda",
  "Punjab National Bank",
  "Axis Bank",
  "Kotak Mahindra Bank",
  "Other Bank",
];

const isValidIntRange = (val, max) => {
  if (val === "" || val === undefined) return true;
  if (!/^\d+$/.test(String(val).trim())) return false;
  const num = Number(val);
  return Number.isInteger(num) && num >= 0 && num <= max;
};

const FACULTY_EXPERIENCE_INPUTS = [
  {
    field: "teachingExpProf",
    label: "Teaching Experience as Professor",
    yearsPlaceholder: "0",
  },
  {
    field: "teachingExpAssocProf",
    label: "Teaching Experience as Associate Professor",
    yearsPlaceholder: "0",
  },
  {
    field: "teachingExpLecturerAsstProf",
    label: "Teaching Experience as Lecturer / Asst. Professor",
    yearsPlaceholder: "4",
  },
  {
    field: "industryExpYears",
    label: "Industry Experience",
    yearsPlaceholder: "2",
  },
  {
    field: "researchExpYears",
    label: "Research Experience",
    yearsPlaceholder: "3",
  },
  {
    field: "otherExpYears",
    label: "Any Other Experience",
    yearsPlaceholder: "0",
  },
];

const capitalizeWordsFirstLetter = (value) =>
  String(value || "").replace(
    /(^|\s+)([a-z])/g,
    (_, prefix, char) => `${prefix}${char.toUpperCase()}`,
  );

const FACULTY_CAPITALIZE_FIRST_LETTER_FIELDS = new Set([
  "fullName",
  "caste",
  "phdCourse",
  "phdUniversity",
  "phdSpecialization",
  "pgCourse",
  "pgUniversity",
  "ugCourse",
  "ugUniversity",
  "address",
  "bankName",
  "bankBranchName",
]);

const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const isValidNumberRange = (val, max = 50) => {
  if (val === "" || val === undefined) return true;
  const num = parseFloat(val);
  return !isNaN(num) && num >= 0 && num <= max;
};

// Zod Schema for institutional faculty onboarding
const facultySignupZodSchema = z
  .object({
    // 1. Faculty Details (Section 01)
    department: z.string().min(1, "Department name is required."),
    title: z.string().min(1, "Title is required."),
    fullName: z
      .string()
      .trim()
      .min(1, "Full Name (as per Aadhaar Card) is required.")
      .min(3, "Name must be at least 3 characters."),
    facultyId: z
      .string()
      .trim()
      .min(1, "Faculty Institution ID is required.")
      .regex(
        /^[A-Z]{2}\d{4}$/,
        "Faculty ID must contain 2 department letters followed by 4 digits (e.g. EC0001 or CS0001).",
      ),
    vtuId: z.string().trim().optional(),
    vidwanId: z.string().trim().optional(),
    aicteId: z.string().trim().optional(),
    gender: z.string().min(1, "Gender is required."),
    religion: z.string().min(1, "Religion is required."),
    caste: z
      .string()
      .trim()
      .min(1, "Caste / Sub-Caste is required."),
    category: z.string().min(1, "Category is required."),
    dob: z.string().min(1, "Date of Birth is required."),
    designation: z.string().min(1, "Designation is required."),
    doj: z.string().min(1, "Date of Joining is required."),

    // 2. Educational Details (Section 02)
    // Ph.D Details
    phdStream: z.string().optional(),
    phdCourse: z.string().optional(),
    phdUniversity: z.string().optional(),
    phdSpecialization: z.string().optional(),
    phdYearOfAward: z
      .string()
      .optional()
      .refine(
        (val) => !val || /^(19|20)\d{2}$/.test(val),
        "Enter a valid 4-digit year (e.g. 2021).",
      ),

    // PG Details
    pgStream: z.string().trim().min(1, "PG Stream is required."),
    pgCourse: z.string().trim().min(1, "PG Course is required."),
    pgUniversity: z.string().trim().min(1, "PG University is required."),
    pgYearOfPassing: z
      .string()
      .trim()
      .min(1, "PG Year of Passing is required.")
      .regex(/^(19|20)\d{2}$/, "Enter a valid 4-digit year (e.g. 2016)."),

    // UG Details
    ugStream: z.string().trim().min(1, "UG Stream is required."),
    ugCourse: z
      .string()
      .trim()
      .min(1, "UG Course / Branch / Combination is required."),
    ugUniversity: z.string().trim().min(1, "UG University is required."),
    ugYearOfPassing: z
      .string()
      .trim()
      .min(1, "UG Year of Passing is required.")
      .regex(/^(19|20)\d{2}$/, "Enter a valid 4-digit year (e.g. 2014)."),

    experienceAsOfDate: z.string().refine(validExperienceDate, "Select a valid experience date up to today."),
    experienceCategory: z.enum(EXPERIENCE_CATEGORIES.map((item) => item.value)),
    // 3. Experience Details (Section 03)
    teachingExpLecturerAsstProf: z
      .string()
      .trim()
      .optional()
      .refine(
        (v) => isValidNumberRange(v),
        "Enter valid experience (0 - 50 years).",
      ),
    industryExpYears: z
      .string()
      .trim()
      .optional()
      .refine(
        (v) => isValidNumberRange(v),
        "Enter valid industry experience (0 - 50 years).",
      ),
    teachingExpAssocProf: z
      .string()
      .optional()
      .refine(
        (v) => isValidNumberRange(v),
        "Enter valid experience (0 - 50 years).",
      ),
    teachingExpProf: z
      .string()
      .optional()
      .refine(
        (v) => isValidNumberRange(v),
        "Enter valid experience (0 - 50 years).",
      ),
    researchExpYears: z
      .string()
      .optional()
      .refine(
        (v) => isValidNumberRange(v),
        "Enter valid research experience (0 - 50 years).",
      ),
    otherExpYears: z
      .string()
      .optional()
      .refine(
        (v) => isValidNumberRange(v),
        "Enter valid experience (0 - 50 years).",
      ),
    teachingExpProfYrs: z.string().optional(),
    teachingExpProfMos: z.string().optional(),
    teachingExpAssocProfYrs: z.string().optional(),
    teachingExpAssocProfMos: z.string().optional(),
    teachingExpLecturerAsstProfYrs: z.string().optional(),
    teachingExpLecturerAsstProfMos: z.string().optional(),
    industryExpYearsYrs: z.string().optional(),
    industryExpYearsMos: z.string().optional(),
    researchExpYearsYrs: z.string().optional(),
    researchExpYearsMos: z.string().optional(),
    otherExpYearsYrs: z.string().optional(),
    otherExpYearsMos: z.string().optional(),

    // 4. Other Details (Section 04)
    mobile: z
      .string()
      .trim()
      .min(1, "Mobile number is required.")
      .regex(/^\d{6,15}$/, "Enter a phone number containing 6 to 15 digits."),
    email: z
      .string()
      .trim()
      .min(1, "E-mail is required.")
      .regex(
        EMAIL_FORMAT_REGEX,
        "Enter a valid email address (e.g. staff@ajiet.ac.in).",
      ),
    address: z.string().trim().min(1, "Address is required."),
    panNumber: z
      .string()
      .trim()
      .min(1, "PAN Number is required.")
      .regex(
        /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/,
        "PAN must follow format: 5 letters + 4 digits + 1 letter (e.g. ABCDE1234F).",
      ),
    pfNpsNumber: z.string().optional(),
    aadhaarNumber: z
      .string()
      .trim()
      .min(1, "Aadhaar number is required.")
      .regex(/^\d{12}$/, "Aadhaar number must be strictly 12 digits."),
    linkedinProfile: z.string().optional(),
    googleScholarProfile: z.string().optional(),
    researchGateProfile: z.string().optional(),
    firstYearTeacher: z.string().min(1, "First year teacher status is required."),
    biometricImpressionLht: z.string().optional(),

    // 5. Bank Details (Section 05)
    bankAccountNumber: z
      .string()
      .trim()
      .min(1, "Bank A/C number is required.")
      .regex(/^\d{9,18}$/, "Bank A/C number must be between 9 and 18 digits."),
    bankName: z.string().trim().min(1, "Bank name is required."),
    bankBranchName: z.string().trim().min(1, "Bank branch name is required."),
    ifscCode: z
      .string()
      .trim()
      .min(1, "IFSC code is required.")
      .regex(
        /^[A-Z]{4}0[A-Z0-9]{6}$/,
        "Enter a valid 11-character IFSC code (e.g. CNRB0002824 or SBIN0040523).",
      ),

    declarationAccepted: z.boolean().refine((val) => val === true, {
      message:
        "You must accept the institutional declaration to submit your registration.",
    }),
  });

export default function FacultySignup({ onBackToLogin }) {
  const navigate = useNavigate();

  const handleReturnToLogin = () => {
    if (onBackToLogin) {
      onBackToLogin();
    } else {
      navigate("/login", {
        state: {
          role: {
            category: "faculty",
            subRole: "Faculty",
            title: "Faculty Portal Login",
            identifierType: "Staff ID",
            exampleId: "EC0001",
          },
        },
      });
    }
  };


  const currentDate = new Date().toLocaleDateString("en-GB");

  // Form Initial State
  const [formData, setFormData] = useState(() => ({
    // 1. Faculty Details (Section 01)
    department: DEPARTMENTS[0],
    title: "Prof.",
    fullName: "",
    facultyId: "",
    vtuId: "",
    vidwanId: "",
    aicteId: "",
    gender: "Male",
    religion: "Hindu",
    caste: "",
    category: "General Merit (GM)",
    dob: "",
    designation: DESIGNATIONS[2], // Assistant Professor
    doj: new Date().toISOString().split("T")[0],

    // 2. Educational Details (Section 02)
    // Ph.D
    phdStream: "",
    phdCourse: "",
    phdUniversity: "",
    phdSpecialization: "",
    phdYearOfAward: "",
    // PG
    pgStream: "",
    pgCourse: "",
    pgUniversity: "",
    pgYearOfPassing: "",
    // UG
    ugStream: "",
    ugCourse: "",
    ugUniversity: "",
    ugYearOfPassing: "",

    // 3. Experience Details (Section 03)
    experienceAsOfDate: experienceToday(),
    experienceCategory: "teachingExpLecturerAsstProf",
    teachingExpLecturerAsstProf: "0",
    teachingExpLecturerAsstProfYrs: "0",
    teachingExpLecturerAsstProfMos: "0",
    industryExpYears: "0",
    industryExpYearsYrs: "0",
    industryExpYearsMos: "0",
    teachingExpAssocProf: "0",
    teachingExpAssocProfYrs: "0",
    teachingExpAssocProfMos: "0",
    teachingExpProf: "0",
    teachingExpProfYrs: "0",
    teachingExpProfMos: "0",
    researchExpYears: "0",
    researchExpYearsYrs: "0",
    researchExpYearsMos: "0",
    otherExpYears: "0",
    otherExpYearsYrs: "0",
    otherExpYearsMos: "0",

    // 4. Other Details (Section 04)
    mobileCountryCode: "+91",
    mobile: "",
    email: "",
    address: "",
    panNumber: "",
    pfNpsNumber: "",
    aadhaarNumber: "",
    linkedinProfile: "",
    googleScholarProfile: "",
    researchGateProfile: "",
    firstYearTeacher: "No",
    biometricImpressionLht: "",
    lhtName: "",

    // 5. Bank Details (Section 05)
    bankAccountNumber: "",
    bankName: "Canara Bank",
    bankBranchName: "",
    ifscCode: "",

    declarationAccepted: false,
  }));

  const [currentStep, setCurrentStep] = useState("form"); // "form" | "preview" | "success"
  const [formErrors, setFormErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [signature, setSignature] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState("");

  useEffect(() => {
    if (!profilePhoto) {
      setPhotoPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(profilePhoto);
    setPhotoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [profilePhoto]);

  const handleExperiencePartChange = (field, part, rawValue) => {
    const cleanValue = String(rawValue || "").replace(/[^\d]/g, "");
    const yrsKey = `${field}Yrs`;
    const mosKey = `${field}Mos`;

    setFormData((prev) => {
      const nextYrs = part === "Yrs" ? cleanValue : prev[yrsKey];
      const nextMos = part === "Mos" ? cleanValue : prev[mosKey];
      const combined = combineYearsMonthsToDecimal(nextYrs, nextMos);
      return {
        ...prev,
        [yrsKey]: nextYrs,
        [mosKey]: nextMos,
        [field]: String(combined),
      };
    });

    if (formErrors[field]) {
      setFormErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const handleExperienceBlur = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const yrsVal = formData[`${field}Yrs`];
    const mosVal = formData[`${field}Mos`];
    if (!isValidIntRange(yrsVal, 50)) {
      setFormErrors((prev) => ({
        ...prev,
        [field]: "Enter valid years (0 - 50).",
      }));
      return;
    }
    if (!isValidIntRange(mosVal, 11)) {
      setFormErrors((prev) => ({
        ...prev,
        [field]: "Enter valid months (0 - 11).",
      }));
      return;
    }
    if (combineYearsMonthsToDecimal(yrsVal, mosVal) > 50) {
      setFormErrors((prev) => ({
        ...prev,
        [field]: "Combined experience cannot exceed 50 years.",
      }));
      return;
    }
    handleBlur(field);
  };

  const computeErrorsForData = (dataToCheck) => {
    const result = facultySignupZodSchema.safeParse(dataToCheck);
    const errMap = {};
    if (!result.success) {
      result.error.issues.forEach((issue) => {
        const fieldName = issue.path[0];
        if (fieldName) {
          errMap[fieldName] = issue.message;
        }
      });
    }
    const phoneError = phoneNumberError(
      dataToCheck.mobile,
      dataToCheck.mobileCountryCode,
    );
    if (phoneError) errMap.mobile = phoneError;
    for (const { field } of FACULTY_EXPERIENCE_INPUTS) {
      const yrsVal = dataToCheck[`${field}Yrs`];
      const mosVal = dataToCheck[`${field}Mos`];
      if (!isValidIntRange(yrsVal, 50)) {
        errMap[field] = "Enter valid years (0 - 50).";
      } else if (!isValidIntRange(mosVal, 11)) {
        errMap[field] = "Enter valid months (0 - 11).";
      } else if (combineYearsMonthsToDecimal(yrsVal, mosVal) > 50) {
        errMap[field] = "Combined experience cannot exceed 50 years.";
      }
    }
    return errMap;
  };

  const handleFieldChange = (field, value) => {
    let nextValue = value;
    if (FACULTY_CAPITALIZE_FIRST_LETTER_FIELDS.has(field) && typeof nextValue === "string") {
      nextValue = capitalizeWordsFirstLetter(nextValue);
    } else if (field === "mobile" && typeof nextValue === "string") {
      const maxDigits = formData.mobileCountryCode === "+91" ? 10 : 15;
      nextValue = nextValue.replace(/\D/g, "").slice(0, maxDigits);
    } else if (field === "email" && typeof nextValue === "string") {
      nextValue = nextValue.trimStart();
    }

    const updatedData = {
      ...formData,
      [field]: nextValue,
      ...(field === "designation" ? {
        experienceCategory: designationExperienceCategory(nextValue) || "",
      } : {}),
    };
    if (field === "mobileCountryCode" && nextValue === "+91" && updatedData.mobile) {
      updatedData.mobile = updatedData.mobile.replace(/\D/g, "").slice(0, 10);
    }

    setFormData(updatedData);

    const shouldRevalidateMobile =
      field === "mobileCountryCode" && touched.mobile;
    if (touched[field] || shouldRevalidateMobile) {
      const errMap = computeErrorsForData(updatedData);
      setFormErrors((prev) => {
        const next = { ...prev };
        const fieldsToSync = shouldRevalidateMobile ? [field, "mobile"] : [field];
        for (const target of fieldsToSync) {
          if (errMap[target]) next[target] = errMap[target];
          else delete next[target];
        }
        return next;
      });
    } else if (formErrors[field]) {
      setFormErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const handleBlur = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const errMap = computeErrorsForData(formData);
    setFormErrors((prev) => {
      const next = { ...prev };
      if (errMap[field]) next[field] = errMap[field];
      else delete next[field];
      return next;
    });
  };

  const handleLhtUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!["image/jpeg", "image/png"].includes(file.type)) {
        alert("Please upload an image in JPEG or PNG format.");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        handleFieldChange("biometricImpressionLht", reader.result);
        handleFieldChange("lhtName", file.name);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = "";
  };

  const validateAll = () => computeErrorsForData(formData);

  const handleFormSubmit = (e) => {
    e.preventDefault();
    setSubmitError("");
    if (!profilePhoto || !signature) {
      setSubmitError("Upload both your profile photo and signature to continue.");
      document.getElementById(!profilePhoto ? "faculty-photo-upload" : "faculty-signature-upload")?.focus();
      return;
    }
    const allTouched = Object.keys(formData).reduce(
      (acc, key) => ({ ...acc, [key]: true }),
      {},
    );
    setTouched(allTouched);

    const errors = validateAll();
    setFormErrors(errors);

    if (Object.keys(errors).length === 0) {
      setCurrentStep("preview");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      window.scrollTo({ top: 180, behavior: "smooth" });
    }
  };

  const handleFinalConfirmSubmit = async () => {
    setIsSubmitting(true);
    setSubmitError("");

    const facultyPayload = {
      facultyId: formData.facultyId.toUpperCase(),
      vtuId: formData.vtuId.toUpperCase(),
      vidwanId: formData.vidwanId.trim(),
      aicteId: formData.aicteId.trim(),
      title: formData.title,
      fullName: formData.fullName,
      department: formData.department,
      designation: formData.designation,
      doj: formData.doj,
      dob: formData.dob,
      gender: formData.gender,
      religion: formData.religion,
      caste: formData.caste,
      category: formData.category,
      // Educational Details
      phdStream: formData.phdStream,
      phdCourse: formData.phdCourse,
      phdUniversity: formData.phdUniversity,
      phdSpecialization: formData.phdSpecialization,
      phdYearOfAward: formData.phdYearOfAward,
      pgStream: formData.pgStream,
      pgCourse: formData.pgCourse,
      pgUniversity: formData.pgUniversity,
      pgYearOfPassing: formData.pgYearOfPassing,
      ugStream: formData.ugStream,
      ugCourse: formData.ugCourse,
      ugUniversity: formData.ugUniversity,
      ugYearOfPassing: formData.ugYearOfPassing,
      // Experience Details
      experienceAsOfDate: formData.experienceAsOfDate,
      experienceCategory: formData.experienceCategory,
      teachingExpLecturerAsstProf: String(
        combineYearsMonthsToDecimal(
          formData.teachingExpLecturerAsstProfYrs,
          formData.teachingExpLecturerAsstProfMos,
        ),
      ),
      industryExpYears: String(
        combineYearsMonthsToDecimal(
          formData.industryExpYearsYrs,
          formData.industryExpYearsMos,
        ),
      ),
      teachingExpAssocProf: String(
        combineYearsMonthsToDecimal(
          formData.teachingExpAssocProfYrs,
          formData.teachingExpAssocProfMos,
        ),
      ),
      teachingExpProf: String(
        combineYearsMonthsToDecimal(
          formData.teachingExpProfYrs,
          formData.teachingExpProfMos,
        ),
      ),
      researchExpYears: String(
        combineYearsMonthsToDecimal(
          formData.researchExpYearsYrs,
          formData.researchExpYearsMos,
        ),
      ),
      otherExpYears: String(
        combineYearsMonthsToDecimal(
          formData.otherExpYearsYrs,
          formData.otherExpYearsMos,
        ),
      ),
      // Other Details
      mobile: `${formData.mobileCountryCode} ${formData.mobile}`,
      email: formData.email,
      address: formData.address,
      panNumber: formData.panNumber.toUpperCase(),
      pfNpsNumber: formData.pfNpsNumber,
      aadhaarNumber: formData.aadhaarNumber,
      linkedinProfile: formData.linkedinProfile,
      googleScholarProfile: formData.googleScholarProfile,
      researchGateProfile: formData.researchGateProfile,
      firstYearTeacher: formData.firstYearTeacher,
      biometricImpressionLht: formData.biometricImpressionLht,
      lhtName: formData.lhtName,
      // Bank Details
      bankAccountNumber: formData.bankAccountNumber,
      bankName: formData.bankName,
      bankBranchName: formData.bankBranchName,
      ifscCode: formData.ifscCode ? formData.ifscCode.toUpperCase() : "",
      password: formData.facultyId,
      declarationAccepted: formData.declarationAccepted,
    };

    try {
      await registerFacultyApi(facultyPayload, { profilePhoto, signature });

      const sessionFacultyProfile = {
        ...facultyPayload,
        biometricImpressionLht: "",
      };
      delete sessionFacultyProfile.password;

      try {
        sessionStorage.removeItem("ajiet_faculty_registration_session");
        sessionStorage.setItem(
          "ajiet_faculty_registration_session",
          JSON.stringify(sessionFacultyProfile),
        );
      } catch (storageError) {
        console.warn(
          "Faculty registration succeeded, but the browser session profile could not be cached.",
          storageError,
        );
      }

      setCurrentStep("success");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      console.error("Faculty registration error:", err);
      const msg =
        err.message || "Failed to submit faculty registration. Please check fields.";
      setSubmitError(msg);
      if (/mobile/i.test(msg)) {
        setFormErrors((prev) => ({ ...prev, mobile: msg }));
        setTouched((prev) => ({ ...prev, mobile: true }));
      } else if (/email/i.test(msg)) {
        setFormErrors((prev) => ({ ...prev, email: msg }));
        setTouched((prev) => ({ ...prev, email: true }));
      } else if (/faculty id/i.test(msg)) {
        setFormErrors((prev) => ({ ...prev, facultyId: msg }));
        setTouched((prev) => ({ ...prev, facultyId: true }));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForm = () => {
    if (window.confirm("Are you sure you want to reset all entered details?")) {
      setProfilePhoto(null);
      setSignature(null);
      setFormData({
        department: DEPARTMENTS[0],
        title: "Prof.",
        fullName: "",
        facultyId: "",
        vtuId: "",
        vidwanId: "",
        aicteId: "",
        gender: "Male",
        religion: "Hindu",
        caste: "",
        category: "General Merit (GM)",
        dob: "",
        designation: DESIGNATIONS[2],
        doj: new Date().toISOString().split("T")[0],
        phdStream: "",
        phdCourse: "",
        phdUniversity: "",
        phdSpecialization: "",
        phdYearOfAward: "",
        pgStream: "",
        pgCourse: "",
        pgUniversity: "",
        pgYearOfPassing: "",
        ugStream: "",
        ugCourse: "",
        ugUniversity: "",
        ugYearOfPassing: "",
        experienceAsOfDate: experienceToday(),
        experienceCategory: "teachingExpLecturerAsstProf",
        teachingExpLecturerAsstProf: "0",
        teachingExpLecturerAsstProfYrs: "0",
        teachingExpLecturerAsstProfMos: "0",
        industryExpYears: "0",
        industryExpYearsYrs: "0",
        industryExpYearsMos: "0",
        teachingExpAssocProf: "0",
        teachingExpAssocProfYrs: "0",
        teachingExpAssocProfMos: "0",
        teachingExpProf: "0",
        teachingExpProfYrs: "0",
        teachingExpProfMos: "0",
        researchExpYears: "0",
        researchExpYearsYrs: "0",
        researchExpYearsMos: "0",
        otherExpYears: "0",
        otherExpYearsYrs: "0",
        otherExpYearsMos: "0",
        mobileCountryCode: "+91",
        mobile: "",
        email: "",
        address: "",
        panNumber: "",
        pfNpsNumber: "",
        aadhaarNumber: "",
        linkedinProfile: "",
        googleScholarProfile: "",
        researchGateProfile: "",
        firstYearTeacher: "No",
        biometricImpressionLht: "",
        lhtName: "",
        bankAccountNumber: "",
        bankName: "Canara Bank",
        bankBranchName: "",
        ifscCode: "",
        declarationAccepted: false,
      });
      setFormErrors({});
      setTouched({});
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="faculty-signup-container">
      {submitError && <Toast message={submitError} type="error" onClose={() => setSubmitError("")} />}
      {/* Institutional Top Masthead Banner */}
      <InstitutionalHeader
        className="faculty-registration-masthead"
        onLogoClick={handleReturnToLogin}
      />

      {/* Main Container */}
      <main className="faculty-main-content">
        {/* STEP 1: FORM ENTRY */}
        {currentStep === "form" && (
          <div className="signup-form-wrapper">
            {/* Intro Hero Banner */}
            <div className="signup-intro-banner faculty-enrollment-intro">
              <div className="faculty-intro-titlebar">
                <Briefcase size={18} aria-hidden="true" />
                <span>FACULTY ONBOARDING &amp; ACADEMIC REGISTRATION PORTAL</span>
              </div>
              <div className="faculty-intro-body">
              <div className="signup-intro-heading-row">
                <h2 className="intro-title">New Faculty Member Registration</h2>
                <button
                  type="button"
                  className="btn-secondary signup-top-back-btn"
                  onClick={handleReturnToLogin}
                >
                  <ArrowLeft size={16} />
                  <span>Back to Login</span>
                </button>
              </div>
              <p className="intro-description">
                Welcome to A. J. Institute of Engineering & Technology. Please fill out
                your faculty details, educational background, professional experience, and profile particulars
                below to establish your official institutional profile and ERP credentials.
              </p>
              <div className="intro-instructions-box">
                <div className="instruction-item">
                  <span className="step-num">1</span>
                  <span>
                    Provide official Faculty Details including Faculty Institution ID and VTU ID.
                  </span>
                </div>
                <div className="instruction-item">
                  <span className="step-num">2</span>
                  <span>
                    Under Educational Details, enter your Ph.D, Post-Graduate (PG), and Under-Graduate (UG) credentials.
                  </span>
                </div>
                <div className="instruction-item">
                  <span className="step-num">3</span>
                  <span>
                    Under Experience & Other Details, provide professional service records, contact coordinates, Aadhaar, PAN, and attachments.
                  </span>
                </div>
                <div className="instruction-item">
                  <span className="step-num">4</span>
                  <span>
                    Under Pay & Bank Details, record compensation and bank credentials.
                  </span>
                </div>
                <div className="instruction-item">
                  <span className="step-num">5</span>
                  <span>
                    Already enrolled with active credentials?{" "}
                    <button type="button" className="text-link-inline" onClick={handleReturnToLogin}>
                      Return to Faculty Login
                    </button>
                    .
                  </span>
                </div>
              </div>
              </div>
            </div>
            <form onSubmit={handleFormSubmit} className="faculty-actual-form" noValidate>
              {/* SECTION 01: Faculty Details */}
              <section className="form-card-section">
                <div className="section-header-row">
                  <div className="section-badge-num">01</div>
                  <div className="section-header-text">
                    <h3 className="section-title">Faculty Details</h3>
                    
                  </div>
                </div>

                <div className="fields-grid-3">
                  {/* 1. Department Name */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Department Name <span className="text-danger">*</span>
                    </label>
                    <select
                      className="form-select"
                      value={formData.department}
                      onChange={(e) => handleFieldChange("department", e.target.value)}
                    >
                      {DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 2. Titles Dropdown */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Title <span className="text-danger">*</span>
                    </label>
                    <select
                      className="form-select"
                      value={formData.title}
                      onChange={(e) => handleFieldChange("title", e.target.value)}
                    >
                      {TITLES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 3. Full Name as per Aadhaar Card */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Full Name (as per Aadhaar Card) <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className={`form-input ${
                        touched.fullName && formErrors.fullName ? "error" : ""
                      }`}
                      placeholder="e.g. Ramesh Kumar"
                      value={formData.fullName}
                      onChange={(e) => handleFieldChange("fullName", e.target.value)}
                      onBlur={() => handleBlur("fullName")}
                    />
                    {touched.fullName && formErrors.fullName && (
                      <span className="field-err-msg">{formErrors.fullName}</span>
                    )}
                  </div>

                  {/* 4. Faculty Institution ID */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Faculty Institution ID <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className={`form-input ${
                        touched.facultyId && formErrors.facultyId ? "error" : ""
                      }`}
                      placeholder="e.g. EC0001 or CS0001"
                      maxLength={6}
                      value={formData.facultyId}
                      onChange={(e) =>
                        handleFieldChange("facultyId", e.target.value.toUpperCase())
                      }
                      onBlur={() => handleBlur("facultyId")}
                    />
                    <span className="field-subtext">
                      2 department letters + 4 digits (Used for Login)
                    </span>
                    {touched.facultyId && formErrors.facultyId && (
                      <span className="field-err-msg">{formErrors.facultyId}</span>
                    )}
                  </div>

                  {/* 5. VTU ID */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Faculty VTU ID (Optional)
                    </label>
                    <input
                      type="text"
                      className={`form-input ${
                        touched.vtuId && formErrors.vtuId ? "error" : ""
                      }`}
                      placeholder="e.g. 4JKFA001"
                      value={formData.vtuId}
                      onChange={(e) =>
                        handleFieldChange("vtuId", e.target.value.toUpperCase())
                      }
                      onBlur={() => handleBlur("vtuId")}
                    />
                    {touched.vtuId && formErrors.vtuId && (
                      <span className="field-err-msg">{formErrors.vtuId}</span>
                    )}
                  </div>

                  <div className="form-field-group">
                    <label className="form-label" htmlFor="faculty-vidwan-id">Vidwan ID</label>
                    <input
                      id="faculty-vidwan-id"
                      type="text"
                      className="form-input"
                      placeholder="Enter Vidwan ID"
                      value={formData.vidwanId}
                      onChange={(e) => handleFieldChange("vidwanId", e.target.value)}
                    />
                  </div>
                  <div className="form-field-group">
                    <label className="form-label" htmlFor="faculty-aicte-id">AICTE ID</label>
                    <input
                      id="faculty-aicte-id"
                      type="text"
                      className="form-input"
                      placeholder="Enter AICTE ID"
                      value={formData.aicteId}
                      onChange={(e) => handleFieldChange("aicteId", e.target.value)}
                    />
                  </div>

                  {/* 6. Gender */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Gender <span className="text-danger">*</span>
                    </label>
                    <select
                      className="form-select"
                      value={formData.gender}
                      onChange={(e) => handleFieldChange("gender", e.target.value)}
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  {/* 7. Religion */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Religion <span className="text-danger">*</span>
                    </label>
                    <select
                      className="form-select"
                      value={formData.religion}
                      onChange={(e) => handleFieldChange("religion", e.target.value)}
                    >
                      {RELIGIONS.map((rel) => (
                        <option key={rel} value={rel}>
                          {rel}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 8. Caste */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Caste / Sub-Caste <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className={`form-input ${
                        touched.caste && formErrors.caste ? "error" : ""
                      }`}
                      placeholder="e.g. Bunt, Brahmin, Billava"
                      value={formData.caste}
                      onChange={(e) => handleFieldChange("caste", e.target.value)}
                      onBlur={() => handleBlur("caste")}
                    />
                    {touched.caste && formErrors.caste && (
                      <span className="field-err-msg">{formErrors.caste}</span>
                    )}
                  </div>

                  {/* 9. Category */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Category <span className="text-danger">*</span>
                    </label>
                    <select
                      className="form-select"
                      value={formData.category}
                      onChange={(e) => handleFieldChange("category", e.target.value)}
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 10. Date of Birth */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Date of Birth <span className="text-danger">*</span>
                    </label>
                    <input
                      type="date"
                      className={`form-input ${
                        touched.dob && formErrors.dob ? "error" : ""
                      }`}
                      value={formData.dob}
                      onChange={(e) => handleFieldChange("dob", e.target.value)}
                      onBlur={() => handleBlur("dob")}
                    />
                    {touched.dob && formErrors.dob && (
                      <span className="field-err-msg">{formErrors.dob}</span>
                    )}
                  </div>

                  {/* 11. Designation */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Designation <span className="text-danger">*</span>
                    </label>
                    <select
                      className="form-select"
                      value={formData.designation}
                      onChange={(e) => handleFieldChange("designation", e.target.value)}
                    >
                      {DESIGNATIONS.map((desig) => (
                        <option key={desig} value={desig}>
                          {desig}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 12. Date of Joining */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Date of Joining <span className="text-danger">*</span>
                    </label>
                    <input
                      type="date"
                      className={`form-input ${
                        touched.doj && formErrors.doj ? "error" : ""
                      }`}
                      value={formData.doj}
                      onChange={(e) => handleFieldChange("doj", e.target.value)}
                      onBlur={() => handleBlur("doj")}
                    />
                    {touched.doj && formErrors.doj && (
                      <span className="field-err-msg">{formErrors.doj}</span>
                    )}
                  </div>
                </div>
              </section>

              {/* SECTION 02: Educational Details */}
              <section className="form-card-section">
                <div className="section-header-row">
                  <div className="section-badge-num">02</div>
                  <div className="section-header-text">
                    <h3 className="section-title">Educational Details</h3>
                    
                  </div>
                </div>

                <div className="fields-grid-3">
                  {/* Subgroup A: Ph.D Details */}
                  <div className="edu-subheading-divider">
                    <GraduationCap size={16} />
                    <span>Doctoral / Ph.D Degree Details</span>
                    <span className="sub-tag">Optional if not applicable</span>
                  </div>

                  {/* Ph.D Stream */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Ph.D Stream
                    </label>
                    <select
                      className="form-input"
                      value={formData.phdStream}
                      onChange={(e) => handleFieldChange("phdStream", e.target.value)}
                    >
                      <option value="">Select Ph.D stream (optional)</option>
                      {PHD_STREAMS.map((stream) => (
                        <option key={stream} value={stream}>{stream}</option>
                      ))}
                    </select>
                  </div>

                  {/* Ph.D Course */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Ph.D Course
                    </label>
                    <input
                      type="text"
                      placeholder="Enter Ph.D. course name (optional)"
                      className="form-input"
                      value={formData.phdCourse}
                      onChange={(e) => handleFieldChange("phdCourse", e.target.value)}
                    />
                  </div>

                  {/* Ph.D University */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Ph.D University
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Visvesvaraya Technological University (VTU)"
                      value={formData.phdUniversity}
                      onChange={(e) => handleFieldChange("phdUniversity", e.target.value)}
                    />
                  </div>

                  {/* Ph.D Specialization */}
                  <div className="form-field-group span-2">
                    <label className="form-label">
                      Ph.D Specialization
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Artificial Intelligence & Deep Learning"
                      value={formData.phdSpecialization}
                      onChange={(e) => handleFieldChange("phdSpecialization", e.target.value)}
                    />
                  </div>

                  {/* Ph.D Year of Award */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Ph.D Year of Award
                    </label>
                    <select
                      className={`form-input ${
                        touched.phdYearOfAward && formErrors.phdYearOfAward ? "error" : ""
                      }`}
                      value={formData.phdYearOfAward}
                      onChange={(e) => handleFieldChange("phdYearOfAward", e.target.value)}
                      onBlur={() => handleBlur("phdYearOfAward")}
                    >
                      <option value="">Select award year (optional)</option>
                      {ACADEMIC_YEARS.map((year) => (
                        <option key={year} value={year}>{year}</option>
                      ))}
                    </select>
                    {touched.phdYearOfAward && formErrors.phdYearOfAward && (
                      <span className="field-err-msg">{formErrors.phdYearOfAward}</span>
                    )}
                  </div>

                  {/* Subgroup B: Post Graduate (PG) Details */}
                  <div className="edu-subheading-divider">
                    <BookOpen size={16} />
                    <span>Post-Graduate (PG) Degree Details</span>
                    <span className="sub-tag req-tag">Mandatory</span>
                  </div>

                  {/* PG Stream */}
                  <div className="form-field-group">
                    <label className="form-label">
                      PG Stream <span className="text-danger">*</span>
                    </label>
                    <select
                      className={`form-input ${
                        touched.pgStream && formErrors.pgStream ? "error" : ""
                      }`}
                      value={formData.pgStream}
                      onChange={(e) => handleFieldChange("pgStream", e.target.value)}
                      onBlur={() => handleBlur("pgStream")}
                    >
                      <option value="">Select PG stream *</option>
                      {PG_STREAMS.map((stream) => (
                        <option key={stream} value={stream}>{stream}</option>
                      ))}
                    </select>
                    {touched.pgStream && formErrors.pgStream && (
                      <span className="field-err-msg">{formErrors.pgStream}</span>
                    )}
                  </div>

                  {/* PG Course */}
                  <div className="form-field-group">
                    <label className="form-label">
                      PG Course <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Enter PG course name"
                      className={`form-input ${
                        touched.pgCourse && formErrors.pgCourse ? "error" : ""
                      }`}
                      value={formData.pgCourse}
                      onChange={(e) => handleFieldChange("pgCourse", e.target.value)}
                      onBlur={() => handleBlur("pgCourse")}
                    />
                    {touched.pgCourse && formErrors.pgCourse && (
                      <span className="field-err-msg">{formErrors.pgCourse}</span>
                    )}
                  </div>

                  {/* PG University */}
                  <div className="form-field-group">
                    <label className="form-label">
                      PG University <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className={`form-input ${
                        touched.pgUniversity && formErrors.pgUniversity ? "error" : ""
                      }`}
                      placeholder="e.g. Visvesvaraya Technological University (VTU), Belagavi"
                      value={formData.pgUniversity}
                      onChange={(e) => handleFieldChange("pgUniversity", e.target.value)}
                      onBlur={() => handleBlur("pgUniversity")}
                    />
                    {touched.pgUniversity && formErrors.pgUniversity && (
                      <span className="field-err-msg">{formErrors.pgUniversity}</span>
                    )}
                  </div>

                  {/* PG Year of Passing */}
                  <div className="form-field-group">
                    <label className="form-label">
                      PG Year of Passing <span className="text-danger">*</span>
                    </label>
                    <select
                      className={`form-input ${
                        touched.pgYearOfPassing && formErrors.pgYearOfPassing ? "error" : ""
                      }`}
                      value={formData.pgYearOfPassing}
                      onChange={(e) => handleFieldChange("pgYearOfPassing", e.target.value)}
                      onBlur={() => handleBlur("pgYearOfPassing")}
                    >
                      <option value="">Select PG passing year *</option>
                      {ACADEMIC_YEARS.map((year) => (
                        <option key={year} value={year}>{year}</option>
                      ))}
                    </select>
                    {touched.pgYearOfPassing && formErrors.pgYearOfPassing && (
                      <span className="field-err-msg">{formErrors.pgYearOfPassing}</span>
                    )}
                  </div>

                  {/* Subgroup C: Under Graduate (UG) Details */}
                  <div className="edu-subheading-divider">
                    <Award size={16} />
                    <span>Under-Graduate (UG) Degree Details</span>
                    <span className="sub-tag req-tag">Mandatory</span>
                  </div>

                  {/* UG Stream */}
                  <div className="form-field-group">
                    <label className="form-label">
                      UG Stream <span className="text-danger">*</span>
                    </label>
                    <select
                      className={`form-input ${
                        touched.ugStream && formErrors.ugStream ? "error" : ""
                      }`}
                      value={formData.ugStream}
                      onChange={(e) => handleFieldChange("ugStream", e.target.value)}
                      onBlur={() => handleBlur("ugStream")}
                    >
                      <option value="">Select UG stream *</option>
                      {UG_STREAMS.map((stream) => (
                        <option key={stream} value={stream}>{stream}</option>
                      ))}
                    </select>
                    {touched.ugStream && formErrors.ugStream && (
                      <span className="field-err-msg">{formErrors.ugStream}</span>
                    )}
                  </div>

                  {/* UG Course / Branch / Combination */}
                  <div className="form-field-group">
                    <label className="form-label">
                      UG Course / Branch / Combination <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Enter UG course / branch / combination"
                      className={`form-input ${
                        touched.ugCourse && formErrors.ugCourse ? "error" : ""
                      }`}
                      value={formData.ugCourse}
                      onChange={(e) => handleFieldChange("ugCourse", e.target.value)}
                      onBlur={() => handleBlur("ugCourse")}
                    />
                    {touched.ugCourse && formErrors.ugCourse && (
                      <span className="field-err-msg">{formErrors.ugCourse}</span>
                    )}
                  </div>

                  {/* UG University */}
                  <div className="form-field-group">
                    <label className="form-label">
                      UG University <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className={`form-input ${
                        touched.ugUniversity && formErrors.ugUniversity ? "error" : ""
                      }`}
                      placeholder="e.g. Visvesvaraya Technological University (VTU), Belagavi"
                      value={formData.ugUniversity}
                      onChange={(e) => handleFieldChange("ugUniversity", e.target.value)}
                      onBlur={() => handleBlur("ugUniversity")}
                    />
                    {touched.ugUniversity && formErrors.ugUniversity && (
                      <span className="field-err-msg">{formErrors.ugUniversity}</span>
                    )}
                  </div>

                  {/* UG Year of Passing */}
                  <div className="form-field-group">
                    <label className="form-label">
                      UG Year of Passing <span className="text-danger">*</span>
                    </label>
                    <select
                      className={`form-input ${
                        touched.ugYearOfPassing && formErrors.ugYearOfPassing ? "error" : ""
                      }`}
                      value={formData.ugYearOfPassing}
                      onChange={(e) => handleFieldChange("ugYearOfPassing", e.target.value)}
                      onBlur={() => handleBlur("ugYearOfPassing")}
                    >
                      <option value="">Select UG passing year *</option>
                      {ACADEMIC_YEARS.map((year) => (
                        <option key={year} value={year}>{year}</option>
                      ))}
                    </select>
                    {touched.ugYearOfPassing && formErrors.ugYearOfPassing && (
                      <span className="field-err-msg">{formErrors.ugYearOfPassing}</span>
                    )}
                  </div>
                </div>
              </section>

              {/* SECTION 03: Experience Details */}
              <section className="form-card-section">
                <div className="section-header-row">
                  <div className="section-badge-num">03</div>
                  <div className="section-header-text">
                    <h3 className="section-title">Experience Details</h3>
                   
                  </div>
                </div>

                <div className="fields-grid-3 faculty-experience-grid">
                  <div className="form-field-group">
                    <label className="form-label" htmlFor="experience-as-of">
                      Experience as of <span className="text-danger">*</span>
                    </label>
                    <input
                      id="experience-as-of"
                      type="date"
                      className={`form-input ${touched.experienceAsOfDate && formErrors.experienceAsOfDate ? "error" : ""}`}
                      value={formData.experienceAsOfDate}
                      max={experienceToday()}
                      onChange={(e) => handleFieldChange("experienceAsOfDate", e.target.value)}
                      onBlur={() => handleBlur("experienceAsOfDate")}
                    />
                    <span className="field-subtext">Overall experience, including AJIET service, up to this date.</span>
                    {touched.experienceAsOfDate && formErrors.experienceAsOfDate && <span className="field-err-msg">{formErrors.experienceAsOfDate}</span>}
                  </div>
                  <div className="form-field-group">
                    <label className="form-label" htmlFor="experience-category">
                      Current Experience Category <span className="text-danger">*</span>
                    </label>
                    {designationExperienceCategory(formData.designation) ? (
                      <input
                        id="experience-category"
                        type="text"
                        className="form-input experience-category-locked"
                        value={EXPERIENCE_CATEGORIES.find((item) => item.value === formData.experienceCategory)?.label || ""}
                        readOnly
                        disabled
                      />
                    ) : (
                    <select
                      id="experience-category"
                      className={`form-select ${touched.experienceCategory && formErrors.experienceCategory ? "error" : ""}`}
                      value={formData.experienceCategory}
                      onChange={(e) => handleFieldChange("experienceCategory", e.target.value)}
                      onBlur={() => handleBlur("experienceCategory")}
                    >
                      <option value="">Select current experience category</option>
                      {EXPERIENCE_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                    </select>
                    )}
                    <span className="field-subtext">
                      {designationExperienceCategory(formData.designation)
                        ? "Selected automatically from your designation."
                        : "Choose the experience category for your current role."}
                      {" "}Only this category increases with service.
                    </span>
                    {touched.experienceCategory && formErrors.experienceCategory && <span className="field-err-msg">Select the current experience category.</span>}
                  </div>
                  {FACULTY_EXPERIENCE_INPUTS.map(
                    ({ field, label, yearsPlaceholder }) => (
                      <div className="form-field-group" key={field}>
                        <label className="form-label">
                          <span>
                            {label}{" "}
                            <span style={{ whiteSpace: "nowrap" }}>
                              (Years &amp; Months)
                            </span>
                          </span>
                        </label>
                        <div className="experience-ym-grid">
                          <div className="experience-ym-unit-field">
                            <input
                              type="number"
                              step="1"
                              min="0"
                              max="50"
                              aria-label={`${label} Years`}
                              className={`form-input ${
                                touched[field] && formErrors[field]
                                  ? "error"
                                  : ""
                              }`}
                              placeholder={`e.g. ${yearsPlaceholder}`}
                              value={formData[`${field}Yrs`]}
                              onChange={(e) =>
                                handleExperiencePartChange(
                                  field,
                                  "Yrs",
                                  e.target.value,
                                )
                              }
                              onBlur={() => handleExperienceBlur(field)}
                            />
                            <span className="experience-ym-unit">Yrs</span>
                          </div>
                          <div className="experience-ym-unit-field">
                            <input
                              type="number"
                              step="1"
                              min="0"
                              max="11"
                              aria-label={`${label} Months`}
                              className={`form-input ${
                                touched[field] && formErrors[field]
                                  ? "error"
                                  : ""
                              }`}
                              placeholder="0"
                              value={formData[`${field}Mos`]}
                              onChange={(e) =>
                                handleExperiencePartChange(
                                  field,
                                  "Mos",
                                  e.target.value,
                                )
                              }
                              onBlur={() => handleExperienceBlur(field)}
                            />
                            <span className="experience-ym-unit">Mos</span>
                          </div>
                        </div>
                        {touched[field] && formErrors[field] && (
                          <span className="field-err-msg">
                            {formErrors[field]}
                          </span>
                        )}
                      </div>
                    ),
                  )}
                  <div className="form-field-group">
                    <label className="form-label" htmlFor="total-professional-experience">
                      Total Professional Experience (Years &amp; Months)
                    </label>
                    <input
                      id="total-professional-experience"
                      type="text"
                      className="form-input experience-category-locked"
                      value={sumExperienceYearsMonths(formData).formatted}
                      readOnly
                      disabled
                    />
                    <span className="field-subtext">Sum of years and months across all six categories (12 months = 1 year).</span>
                  </div>
                </div>
              </section>

              {/* SECTION 04: Other Details */}
              <section className="form-card-section">
                <div className="section-header-row">
                  <div className="section-badge-num">04</div>
                  <div className="section-header-text">
                    <h3 className="section-title">Other Details</h3>
                   
                  </div>
                </div>

                <div className="fields-grid-3">
                  {/* 1. Mobile Number */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Mobile Number <span className="text-danger">*</span>
                    </label>
                    <div className="phone-input-split">
                      <CountryCodeSelect name="mobileCountryCode" value={formData.mobileCountryCode} onChange={(event) => handleFieldChange("mobileCountryCode", event.target.value)} label="Faculty mobile country calling code" />
                      <input
                        type="tel"
                        className={`form-input ${
                          touched.mobile && formErrors.mobile ? "error" : ""
                        }`}
                        placeholder="Phone number"
                        maxLength={formData.mobileCountryCode === "+91" ? 10 : 15}
                        value={formData.mobile}
                        onChange={(e) =>
                          handleFieldChange("mobile", e.target.value)
                        }
                        onBlur={() => handleBlur("mobile")}
                      />
                    </div>
                    {touched.mobile && formErrors.mobile && (
                      <span className="field-err-msg">{formErrors.mobile}</span>
                    )}
                  </div>

                  {/* 2. E-mail */}
                  <div className="form-field-group">
                    <label className="form-label">
                      E-mail Address <span className="text-danger">*</span>
                    </label>
                    <input
                      type="email"
                      className={`form-input ${
                        touched.email && formErrors.email ? "error" : ""
                      }`}
                      placeholder="e.g. staff@ajiet.edu.in"
                      value={formData.email}
                      onChange={(e) => handleFieldChange("email", e.target.value)}
                      onBlur={() => handleBlur("email")}
                    />
                    {touched.email && formErrors.email && (
                      <span className="field-err-msg">{formErrors.email}</span>
                    )}
                  </div>

                  {/* 3. Address */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Residential / Permanent Address <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className={`form-input ${
                        touched.address && formErrors.address ? "error" : ""
                      }`}
                      placeholder="Door No., Street / Locality, City, State & PIN Code"
                      value={formData.address}
                      onChange={(e) => handleFieldChange("address", e.target.value)}
                      onBlur={() => handleBlur("address")}
                    />
                    {touched.address && formErrors.address && (
                      <span className="field-err-msg">{formErrors.address}</span>
                    )}
                  </div>

                  {/* 4. PAN Number */}
                  <div className="form-field-group">
                    <label className="form-label">
                      PAN Number <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className={`form-input ${
                        touched.panNumber && formErrors.panNumber ? "error" : ""
                      }`}
                      placeholder="e.g. ABCDE1234F"
                      maxLength={10}
                      value={formData.panNumber}
                      onChange={(e) =>
                        handleFieldChange("panNumber", e.target.value.toUpperCase())
                      }
                      onBlur={() => handleBlur("panNumber")}
                    />
                    {touched.panNumber && formErrors.panNumber && (
                      <span className="field-err-msg">{formErrors.panNumber}</span>
                    )}
                  </div>

                  {/* 5. Latest PF / NPS Number */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Latest PF / NPS Number
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. KN/12345/67890"
                      value={formData.pfNpsNumber}
                      onChange={(e) =>
                        handleFieldChange("pfNpsNumber", e.target.value)
                      }
                    />
                  </div>

                  {/* 6. Aadhaar Number */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Aadhaar Number (12 Digits) <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className={`form-input ${
                        touched.aadhaarNumber && formErrors.aadhaarNumber
                          ? "error"
                          : ""
                      }`}
                      placeholder="e.g. 123456789012"
                      maxLength={12}
                      value={formData.aadhaarNumber}
                      onChange={(e) =>
                        handleFieldChange(
                          "aadhaarNumber",
                          e.target.value.replace(/\D/g, ""),
                        )
                      }
                      onBlur={() => handleBlur("aadhaarNumber")}
                    />
                    {touched.aadhaarNumber && formErrors.aadhaarNumber && (
                      <span className="field-err-msg">
                        {formErrors.aadhaarNumber}
                      </span>
                    )}
                  </div>

                  
                  {/* 8. Biometric impression of LHT (jpeg, png) attach */}
                  <div className="form-field-group">
                    <label className="form-label" htmlFor="faculty-lht-upload">
                      Biometric Impression of LHT (JPEG, PNG)
                    </label>
                    <label htmlFor="faculty-lht-upload" className="file-upload-bar">
                      <input
                        id="faculty-lht-upload"
                        type="file"
                        accept="image/jpeg,image/png"
                        style={{ display: "none" }}
                        onChange={handleLhtUpload}
                      />
                      <div className="upload-bar-left">
                        <Fingerprint size={15} style={{ color: "var(--erp-navy)", flexShrink: 0 }} />
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                          {formData.lhtName || "Attach LHT"}
                        </span>
                      </div>
                      <span className={`upload-bar-badge ${formData.biometricImpressionLht ? "attached" : ""}`}>
                        {formData.biometricImpressionLht ? "Attached ✓" : "Browse"}
                      </span>
                    </label>
                  </div>

                  {/* 9. First Year Teacher */}
                  <div className="form-field-group">
                    <label className="form-label">
                      First Year Teacher <span className="text-danger">*</span>
                    </label>
                    <select
                      className="form-select"
                      value={formData.firstYearTeacher}
                      onChange={(e) =>
                        handleFieldChange("firstYearTeacher", e.target.value)
                      }
                    >
                      <option value="No">No</option>
                      <option value="Yes">Yes</option>
                    </select>
                  </div>

                  {/* 13. LinkedIn Profile Link */}
                  <div className="form-field-group">
                    <label className="form-label">
                      LinkedIn Profile Link
                    </label>
                    <input
                      type="url"
                      className="form-input"
                      placeholder="https://www.linkedin.com/in/username"
                      value={formData.linkedinProfile}
                      onChange={(e) =>
                        handleFieldChange("linkedinProfile", e.target.value)
                      }
                    />
                  </div>

                  {/* 14. Google Scholar Profile Link */}
                  <div className="form-field-group">
                    <label className="form-label">
                      Google Scholar Profile Link
                    </label>
                    <input
                      type="url"
                      className="form-input"
                      placeholder="https://scholar.google.com/citations?user=..."
                      value={formData.googleScholarProfile}
                      onChange={(e) =>
                        handleFieldChange("googleScholarProfile", e.target.value)
                      }
                    />
                  </div>

                  {/* 15. ResearchGate Profile Link */}
                  <div className="form-field-group">
                    <label className="form-label">
                      ResearchGate Profile Link
                    </label>
                    <input
                      type="url"
                      className="form-input"
                      placeholder="https://www.researchgate.net/profile/username"
                      value={formData.researchGateProfile}
                      onChange={(e) =>
                        handleFieldChange("researchGateProfile", e.target.value)
                      }
                    />
                  </div>
                </div>
              </section>

              {/* SECTION 05: BANK DETAILS */}
              <section className="form-card-section">
                <div className="section-header-row">
                  <div className="section-badge-num">05</div>
                  <div className="section-header-text">
                    <h3 className="section-title">BANK DETAILS</h3>
                    
                  </div>
                </div>

                <div className="fields-grid-3">
                  {/* 1. Bank A/C Number */}
                  <div className="form-field-group">
                    <label className="form-label">
                      <span style={{ whiteSpace: "nowrap" }}>
                        Bank A/C Number <span className="text-danger">*</span>
                      </span>
                    </label>
                    <input
                      type="text"
                      maxLength={18}
                      className={`form-input ${
                        touched.bankAccountNumber && formErrors.bankAccountNumber
                          ? "error"
                          : ""
                      }`}
                      placeholder="e.g. 123456789012"
                      value={formData.bankAccountNumber}
                      onChange={(e) =>
                        handleFieldChange(
                          "bankAccountNumber",
                          e.target.value.replace(/\D/g, ""),
                        )
                      }
                      onBlur={() => handleBlur("bankAccountNumber")}
                    />
                    {touched.bankAccountNumber &&
                      formErrors.bankAccountNumber && (
                        <span className="field-err-msg">
                          {formErrors.bankAccountNumber}
                        </span>
                      )}
                  </div>

                  {/* 2. Bank Name */}
                  <div className="form-field-group">
                    <label className="form-label">
                      <span style={{ whiteSpace: "nowrap" }}>
                        Bank Name <span className="text-danger">*</span>
                      </span>
                    </label>
                    <input
                      type="text"
                      list="popular-banks-list"
                      className={`form-input ${
                        touched.bankName && formErrors.bankName ? "error" : ""
                      }`}
                      placeholder="e.g. Canara Bank, State Bank of India"
                      value={formData.bankName}
                      onChange={(e) =>
                        handleFieldChange("bankName", e.target.value)
                      }
                      onBlur={() => handleBlur("bankName")}
                    />
                    <datalist id="popular-banks-list">
                      {POPULAR_BANKS.map((b) => (
                        <option key={b} value={b} />
                      ))}
                    </datalist>
                    {touched.bankName && formErrors.bankName && (
                      <span className="field-err-msg">{formErrors.bankName}</span>
                    )}
                  </div>

                  {/* 3. Bank Branch Name */}
                  <div className="form-field-group">
                    <label className="form-label">
                      <span style={{ whiteSpace: "nowrap" }}>
                        Bank Branch Name <span className="text-danger">*</span>
                      </span>
                    </label>
                    <input
                      type="text"
                      className={`form-input ${
                        touched.bankBranchName && formErrors.bankBranchName
                          ? "error"
                          : ""
                      }`}
                      placeholder="e.g. Kottara Chowki / AJIET Campus Branch"
                      value={formData.bankBranchName}
                      onChange={(e) =>
                        handleFieldChange("bankBranchName", e.target.value)
                      }
                      onBlur={() => handleBlur("bankBranchName")}
                    />
                    {touched.bankBranchName && formErrors.bankBranchName && (
                      <span className="field-err-msg">
                        {formErrors.bankBranchName}
                      </span>
                    )}
                  </div>

                  {/* 4. IFSC Code */}
                  <div className="form-field-group">
                    <label className="form-label">
                      <span style={{ whiteSpace: "nowrap" }}>
                        IFSC Code <span className="text-danger">*</span>
                      </span>
                    </label>
                    <input
                      type="text"
                      maxLength={11}
                      className={`form-input ${
                        touched.ifscCode && formErrors.ifscCode ? "error" : ""
                      }`}
                      placeholder="e.g. CNRB0002824"
                      style={{ textTransform: "uppercase" }}
                      value={formData.ifscCode}
                      onChange={(e) =>
                        handleFieldChange(
                          "ifscCode",
                          e.target.value.toUpperCase(),
                        )
                      }
                      onBlur={() => handleBlur("ifscCode")}
                    />
                    {touched.ifscCode && formErrors.ifscCode && (
                      <span className="field-err-msg">
                        {formErrors.ifscCode}
                      </span>
                    )}
                  </div>
                </div>
              </section>

              {/* Institutional Undertaking & Declaration */}
              <section className="form-card-section declaration-section">
                <div className="section-header-row">
                  <div className="section-badge-num">06</div>
                  <div className="section-header-text">
                    <h3 className="section-title">Institutional Declaration &amp; Undertaking</h3>
                   
                  </div>
                </div>
                <div className={`declaration-box ${touched.declarationAccepted && formErrors.declarationAccepted ? "declaration-box-invalid" : ""}`}>
                  <div className="declaration-scroll-content">
                    <p><strong>I hereby solemnly declare that:</strong></p>
                    <ol>
                      <li>All details submitted above are true, complete, and correct to the best of my knowledge.</li>
                      <li>I comply with AICTE, VTU, and AJIET faculty employment guidelines.</li>
                      <li>I agree to uphold the professional ethics, academic integrity, and responsibilities expected of faculty at A. J. Institute of Engineering &amp; Technology.</li>
                      <li>I understand that my default initial portal password will be my Faculty Institution ID for first-time login.</li>
                    </ol>
                  </div>
                <label className={`declaration-checkbox-row ${touched.declarationAccepted && formErrors.declarationAccepted ? "checkbox-row-invalid" : ""}`}>
                  <input
                    type="checkbox"
                    name="declarationAccepted"
                    className="form-checkbox"
                    checked={formData.declarationAccepted}
                    onBlur={() => handleBlur("declarationAccepted")}
                    onChange={(e) =>
                      handleFieldChange("declarationAccepted", e.target.checked)
                    }
                  />
                  <span className="checkbox-label-text">
                    I have read, understood, and accept the institutional declaration, code of conduct, and faculty employment guidelines.{" "}
                    <span className="text-danger">*</span>
                  </span>
                </label>
                {touched.declarationAccepted && formErrors.declarationAccepted && (
                  <span className="field-err-msg" role="alert" style={{ marginTop: "8px" }}>
                    {formErrors.declarationAccepted}
                  </span>
                )}
              </div>
              </section>

              <section className="form-card-section" aria-labelledby="faculty-images-heading">
                <div className="section-header-row">
                  <div className="section-badge-num">07</div>
                  <div className="section-header-text">
                    <h3 className="section-title" id="faculty-images-heading">Photo and Signature</h3>
                  </div>
                </div>
                <div className={`faculty-registration-images-layout${profilePhoto ? " has-photo-preview" : ""}${signature ? " has-signature-preview" : ""}`}>
                  <div className="faculty-photo-upload">
                    <RegistrationImageInput
                      id="faculty-photo-upload"
                      label="Passport size profile photo"
                      file={profilePhoto}
                      onChange={setProfilePhoto}
                    />
                  </div>
                  <RegistrationImagePreview file={profilePhoto} label="Photo preview" className="faculty-photo-preview" />
                  <RegistrationImagePreview file={signature} label="Signature preview" className="faculty-signature-preview" />
                  <div className="faculty-signature-upload">
                    <RegistrationImageInput
                      id="faculty-signature-upload"
                      label="Signature"
                      file={signature}
                      onChange={setSignature}
                    />
                  </div>
                </div>
              </section>

              {/* Form Bottom Actions */}
              <div className="faculty-registration-actions">
                <div className="faculty-registration-secondary-actions">
                  <button
                    type="button"
                    className="btn-tertiary"
                    onClick={handleResetForm}
                  >
                    <RotateCcw size={15} />
                    <span>Reset Form</span>
                  </button>
                </div>
                <button type="submit" className="btn-primary-submit">
                  <BookOpen size={16} />
                  <span>Review Registration Details</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* STEP 2: REVIEW & VERIFICATION PREVIEW */}
        {currentStep === "preview" && (
          <div className="signup-form-wrapper">
            <div className="signup-intro-banner">
              <div className="intro-badge">
                <BadgeCheck size={14} />
                <span>PREVIEW VERIFICATION</span>
              </div>
              <h2 className="intro-title">Institutional Faculty Profile Verification</h2>
              <p className="intro-description">
                Please carefully examine the information summary below before submitting
                your registration. Click "Edit Details" if any correction is necessary.
              </p>
            </div>

            

            <div className="preview-sheet-card">
              {/* Sheet Header */}
              <div className="preview-sheet-top">
                <div className="sheet-logo-group">
                  <img src={ajietLogo} alt="AJIET" className="sheet-logo-img" />
                  <div>
                    <h3 className="sheet-title">A. J. INSTITUTE OF ENGINEERING & TECHNOLOGY</h3>
                    <p className="sheet-subtitle">Faculty Registration Summary Dossier</p>
                  </div>
                </div>
                <div className="sheet-meta-badge">
                  <span>DATE: {currentDate}</span>
                </div>
              </div>

              {/* Grid of Review Panels */}
              <div className="preview-sections-grid">
                {/* 1. Faculty Details */}
                <div className="preview-panel">
                  <div className="preview-panel-header">
                    <Building size={16} />
                    <h4>1. Faculty Details</h4>
                  </div>
                  <div className="preview-panel-content">
                    <div className="preview-row">
                      <span className="p-label">Faculty Institution ID:</span>
                      <strong className="p-val highlight">
                        {formData.facultyId.toUpperCase()}
                      </strong>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">VTU ID:</span>
                      <span className="p-val highlight">{formData.vtuId.toUpperCase()}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Vidwan ID:</span>
                      <span className="p-val">{formData.vidwanId || "N/A"}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">AICTE ID:</span>
                      <span className="p-val">{formData.aicteId || "N/A"}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Full Name:</span>
                      <span className="p-val">
                        {formData.title} {formData.fullName}
                      </span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Department:</span>
                      <span className="p-val">{formData.department}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Designation:</span>
                      <span className="p-val">{formData.designation}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Date of Joining:</span>
                      <span className="p-val">{formData.doj}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Date of Birth:</span>
                      <span className="p-val">{formData.dob}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Gender:</span>
                      <span className="p-val">{formData.gender}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Religion & Caste:</span>
                      <span className="p-val">
                        {formData.religion} ({formData.caste})
                      </span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Category:</span>
                      <span className="p-val">{formData.category}</span>
                    </div>
                  </div>
                </div>

                {/* 2. Educational Details */}
                <div className="preview-panel">
                  <div className="preview-panel-header">
                    <GraduationCap size={16} />
                    <h4>2. Educational Details</h4>
                  </div>
                  <div className="preview-panel-content">
                    {/* Ph.D */}
                    <div className="preview-row">
                      <span className="p-label">Ph.D Qualification:</span>
                      <span className="p-val">
                        {formData.phdCourse
                          ? `${formData.phdCourse} (${formData.phdStream || "Doctorate"})`
                          : "Not Applicable"}
                      </span>
                    </div>
                    {formData.phdCourse && (
                      <>
                        <div className="preview-row">
                          <span className="p-label">Ph.D University:</span>
                          <span className="p-val">{formData.phdUniversity || "-"}</span>
                        </div>
                        <div className="preview-row">
                          <span className="p-label">Ph.D Specialization:</span>
                          <span className="p-val">{formData.phdSpecialization || "-"}</span>
                        </div>
                        <div className="preview-row">
                          <span className="p-label">Ph.D Year of Award:</span>
                          <span className="p-val">{formData.phdYearOfAward || "-"}</span>
                        </div>
                      </>
                    )}
                    {/* PG */}
                    <div className="preview-row">
                      <span className="p-label">PG Degree / Course:</span>
                      <span className="p-val highlight">
                        {formData.pgCourse} ({formData.pgStream})
                      </span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">PG University:</span>
                      <span className="p-val">{formData.pgUniversity}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">PG Year of Passing:</span>
                      <span className="p-val">{formData.pgYearOfPassing}</span>
                    </div>
                    {/* UG */}
                    <div className="preview-row">
                      <span className="p-label">UG Degree / Branch:</span>
                      <span className="p-val highlight">
                        {formData.ugCourse} ({formData.ugStream})
                      </span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">UG University:</span>
                      <span className="p-val">{formData.ugUniversity}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">UG Year of Passing:</span>
                      <span className="p-val">{formData.ugYearOfPassing}</span>
                    </div>
                  </div>
                </div>

                {/* 3. Experience Details */}
                <div className="preview-panel">
                  <div className="preview-panel-header">
                    <Briefcase size={16} />
                    <h4>3. Experience Details</h4>
                  </div>
                  <div className="preview-panel-content">
                    <div className="preview-row">
                      <span className="p-label">Experience as of:</span>
                      <span className="p-val">{formData.experienceAsOfDate.split("-").reverse().join("-")}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Current Experience Category:</span>
                      <span className="p-val">{EXPERIENCE_CATEGORIES.find((item) => item.value === formData.experienceCategory)?.label}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Teaching (Professor):</span>
                      <span className="p-val">
                        {formatYearsMonths(formData.teachingExpProfYrs, formData.teachingExpProfMos)}
                      </span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Teaching (Assoc. Prof):</span>
                      <span className="p-val">
                        {formatYearsMonths(formData.teachingExpAssocProfYrs, formData.teachingExpAssocProfMos)}
                      </span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Teaching (Lecturer/Asst. Prof):</span>
                      <span className="p-val highlight">
                        {formatYearsMonths(formData.teachingExpLecturerAsstProfYrs, formData.teachingExpLecturerAsstProfMos)}
                      </span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Industry Experience:</span>
                      <span className="p-val highlight">
                        {formatYearsMonths(formData.industryExpYearsYrs, formData.industryExpYearsMos)}
                      </span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Research Experience:</span>
                      <span className="p-val">
                        {formatYearsMonths(formData.researchExpYearsYrs, formData.researchExpYearsMos)}
                      </span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Any Other Experience:</span>
                      <span className="p-val">
                        {formatYearsMonths(formData.otherExpYearsYrs, formData.otherExpYearsMos)}
                      </span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Total Professional Experience:</span>
                      <span className="p-val highlight">{sumExperienceYearsMonths(formData).formatted}</span>
                    </div>
                  </div>
                </div>

                {/* 4. Other Details */}
                <div className="preview-panel">
                  <div className="preview-panel-header">
                    <FileText size={16} />
                    <h4>4. Other Details</h4>
                  </div>
                  <div className="preview-panel-content">
                    <div className="preview-row">
                      <span className="p-label">Mobile Number:</span>
                      <span className="p-val highlight">
                        {formData.mobileCountryCode} {formData.mobile}
                      </span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">E-mail:</span>
                      <span className="p-val highlight">{formData.email}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Address:</span>
                      <span className="p-val">{formData.address}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">PAN Number:</span>
                      <span className="p-val">{formData.panNumber.toUpperCase()}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">PF / NPS Number:</span>
                      <span className="p-val">{formData.pfNpsNumber || "N/A"}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Aadhaar Number:</span>
                      <span className="p-val">
                        •••• •••• {formData.aadhaarNumber.slice(-4)}
                      </span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">First Year Teacher:</span>
                      <span className="p-val">{formData.firstYearTeacher}</span>
                    </div>
                    {/* Biometric attachment */}
                    <div className="preview-attachments-row">
                      {formData.biometricImpressionLht && (
                        <div className="preview-media-item">
                          <span className="media-label">LHT Biometric:</span>
                          <img
                            src={formData.biometricImpressionLht}
                            alt="LHT Thumb Impression"
                            className="media-thumb-preview"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 5. Pay & Bank Details */}
                <div className="preview-panel">
                  <div className="preview-panel-header">
                    <Landmark size={16} />
                    <h4>5. Bank Details</h4>
                  </div>
                  <div className="preview-panel-content">
                    
                    <div className="preview-row">
                      <span className="p-label">Bank Name:</span>
                      <span className="p-val">{formData.bankName || "—"}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Bank Branch Name:</span>
                      <span className="p-val">{formData.bankBranchName || "—"}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Bank A/C Number:</span>
                      <span className="p-val">{formData.bankAccountNumber || "—"}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">IFSC Code:</span>
                      <span className="p-val">
                        {formData.ifscCode ? formData.ifscCode.toUpperCase() : "—"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 6. Credentials Summary */}
                <div className="preview-panel">
                  <div className="preview-panel-header">
                    <User size={16} />
                    <h4>6. Portal Account Summary</h4>
                  </div>
                  <div className="preview-panel-content">
                    <div className="preview-row">
                      <span className="p-label">Login Identifier:</span>
                      <strong className="p-val highlight">
                        {formData.facultyId.toUpperCase()}
                      </strong>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">VTU Faculty ID:</span>
                      <span className="p-val">{formData.vtuId.toUpperCase()}</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Initial Password:</span>
                      <span className="p-val">Same as Staff ID (1st login default)</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Account Status:</span>
                      <span className="p-val" style={{ color: "green" }}>Ready for Provisioning</span>
                    </div>
                    <div className="preview-row">
                      <span className="p-label">Access Level:</span>
                      <span className="p-val">Faculty Academic Gateway</span>
                    </div>
                  </div>
                </div>
                <div className="preview-panel">
                  <div className="preview-panel-header">
                    <h4>7. Photo and Signature</h4>
                  </div>
                  <div className="preview-panel-content">
                    <div className="faculty-registration-review-images">
                      <RegistrationImagePreview file={profilePhoto} label="Photo preview" />
                      <RegistrationImagePreview file={signature} label="Signature preview" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Preview Actions */}
              <div className="preview-actions-row">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setCurrentStep("form");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  disabled={isSubmitting}
                >
                  <ArrowLeft size={16} />
                  <span>Edit Information</span>
                </button>

                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleFinalConfirmSubmit}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <span>Submitting Registration...</span>
                  ) : (
                    <>
                      <CheckCircle2 size={16} />
                      <span>Confirm & Submit Registration</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: REGISTRATION SUCCESS */}
        {currentStep === "success" && (
          <div className="signup-form-wrapper">
            <div className="success-dossier-card">
              <div className="success-icon-wrap">
                <CheckCircle2 size={64} className="success-check-icon" />
              </div>

              <h2 className="success-title">Registration Successfully Submitted!</h2>
              <p className="success-desc">
                Your faculty member profile has been registered in the AJIET ERP Central
                Database. You can now use your Faculty Institution ID as both your username and initial password to sign in to the
                Faculty Portal.
              </p>

              {/* Faculty Identifier Credential Card */}
              <div className="success-badge-card">
                <div className="badge-header">
                  <span className="badge-inst-title">AJIET FACULTY CREDENTIAL</span>
                  <span className="badge-status-pill">Active</span>
                </div>
                <div className="badge-body">
                  {photoPreviewUrl && (
                    <div style={{ textAlign: "center", marginBottom: "14px" }}>
                      <img
                        src={photoPreviewUrl}
                        alt="Faculty"
                        style={{
                          width: "80px",
                          height: "96px",
                          objectFit: "cover",
                          borderRadius: "4px",
                          border: "2px solid #042d57",
                        }}
                      />
                    </div>
                  )}
                  <div className="badge-field">
                    <span className="b-label">Faculty Institution ID (Login Username):</span>
                    <strong className="b-id">
                      {formData.facultyId.toUpperCase()}
                    </strong>
                  </div>
                  <div className="badge-field">
                    <span className="b-label">VTU Faculty ID:</span>
                    <span className="b-val">{formData.vtuId.toUpperCase()}</span>
                  </div>
                  <div className="badge-field">
                    <span className="b-label">Faculty Member:</span>
                    <span className="b-val">
                      {formData.title} {formData.fullName}
                    </span>
                  </div>
                  <div className="badge-field">
                    <span className="b-label">Designation & Department:</span>
                    <span className="b-val">
                      {formData.designation} • Dept. of {formData.department}
                    </span>
                  </div>
                  <div className="badge-field">
                    <span className="b-label">Official Registered Email:</span>
                    <span className="b-val">{formData.email}</span>
                  </div>
                  <div className="badge-field">
                    <span className="b-label">Contact Mobile:</span>
                    <span className="b-val">{formData.mobile}</span>
                  </div>
                </div>
              </div>

              <div className="success-actions-row">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => window.print()}
                >
                  <Printer size={16} />
                  <span>Print Registration Summary</span>
                </button>

                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleReturnToLogin}
                >
                  <span>Proceed to Faculty Login</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Official Footer */}
      <Footer />
    </div>
  );
}
