/** Returns up to two uppercase initials from a vendor business name. */
export function getVendorInitials(name: string | null | undefined): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return 'V';
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/** Normalizes VendorApplication status enum/string values into display labels. */
export function normalizeApplicationStatus(status: string | number | null | undefined): string {
  if (typeof status === 'number') {
    if (status === 2) {
      return 'Approved';
    }
    if (status === 3) {
      return 'Rejected';
    }
    return 'Pending';
  }

  const trimmed = (status ?? '').trim();
  if (!trimmed) {
    return 'Pending';
  }
  if (trimmed === '2') {
    return 'Approved';
  }
  if (trimmed === '3') {
    return 'Rejected';
  }
  if (trimmed === '1') {
    return 'Pending';
  }
  return trimmed;
}

/** True when a VendorApplication status is Approved (enum value 2 or "Approved"). */
export function isApplicationApproved(status: string | number | null | undefined): boolean {
  return normalizeApplicationStatus(status).toLowerCase() === 'approved';
}

/** True when a Vendor is published (1 or true). */
export function isVendorPublished(isPublished: boolean | number | null | undefined): boolean {
  return isPublished === true || isPublished === 1;
}
