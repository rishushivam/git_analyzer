const unknownLicenseIds = new Set(["NOASSERTION", "OTHER"]);

export function requiresRecognizedLicense(hardLimits: string): boolean {
  const text = hardLimits.toLowerCase();
  const clearBeforeSubject = /\b(clear|known|recognized|permissive)\b.{0,40}\b(licen[cs]es?|reuse rights?)\b/;
  const subjectBeforeClear = /\b(licen[cs]es?|reuse rights?)\b.{0,40}\b(clear|known|recognized|permissive)\b/;
  const rejectsUnknown = /\b(no|avoid)\b.{0,30}\b(unknown|unclear|missing)\b.{0,20}\blicen[cs]es?\b/;
  return clearBeforeSubject.test(text) || subjectBeforeClear.test(text) || rejectsUnknown.test(text);
}

export function hasRecognizedLicense(spdxId: string | null | undefined): boolean {
  return Boolean(spdxId && !unknownLicenseIds.has(spdxId.toUpperCase()));
}
