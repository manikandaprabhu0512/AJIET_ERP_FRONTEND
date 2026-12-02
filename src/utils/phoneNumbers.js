export function phoneNumberError(number, dialCode = "+91") {
  if (!number) return "";
  if (dialCode === "+91") {
    return /^\d{10}$/.test(number) ? "" : "Indian phone numbers must contain 10 digits.";
  }
  return /^\d{6,15}$/.test(number) && dialCode.replace(/\D/g, "").length + number.length <= 15
    ? "" : "Enter a valid number: at least 6 digits, up to 15 including the country code.";
}
