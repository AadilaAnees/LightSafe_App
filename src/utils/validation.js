/**
 * Registration & Auth validation helpers for LightSafe.
 */

export function validateEmail(email = '') {
  const trimmed = email.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter your email address.' };
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmed)) {
    return { valid: false, error: 'Please enter a valid email address (e.g. name@gmail.com).' };
  }
  return { valid: true, normalized: trimmed.toLowerCase() };
}

export function validatePhone(phone = '') {
  const cleaned = phone.replace(/[\s-]/g, '').trim();
  if (!cleaned) {
    return { valid: false, error: 'Please enter your phone number.' };
  }
  // Accepts 10 digits (e.g. 0771234567) OR +94 followed by 9 digits (e.g. +94771234567)
  const phoneRegex = /^(\d{10}|\+94\d{9})$/;
  if (!phoneRegex.test(cleaned)) {
    return {
      valid: false,
      error: 'Enter 10 digits (e.g. 0771234567) or +94 followed by 9 digits (e.g. +94 771234567).',
    };
  }
  return { valid: true, normalized: cleaned };
}

export function validateOTP(code = '') {
  const cleaned = code.replace(/\s/g, '');
  if (!/^\d{6}$/.test(cleaned)) {
    return { valid: false, error: 'Please enter the 6-digit verification code.' };
  }
  return { valid: true, normalized: cleaned };
}

export function validateNIC(nic = '') {
  const cleaned = nic.trim();
  if (!cleaned) {
    return { valid: false, error: 'Please enter your NIC number.' };
  }
  // Accepts 12 digits (e.g. 199812345678) OR 9 digits + V/v/N/n (e.g. 981234567V)
  const nicRegex = /^(\d{12}|\d{9}[vVnN])$/;
  if (!nicRegex.test(cleaned)) {
    return {
      valid: false,
      error: 'NIC must be 12 digits or 9 digits followed by V or N (e.g. 981234567V).',
    };
  }
  return { valid: true, normalized: cleaned.toUpperCase() };
}
