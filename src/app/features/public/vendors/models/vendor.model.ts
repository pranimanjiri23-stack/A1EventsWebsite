export interface Category {
  id: number;
  name: string;
  description?: string | null;
  isActive: boolean;
}

export interface CreateCategoryRequest {
  name: string;
  description: string | null;
  isActive: boolean;
}

export type UpdateCategoryRequest = CreateCategoryRequest;

export interface Vendor {
  id: number;
  businessName: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  description: string | null;
  logoUrl: string | null;
  websiteUrl: string | null;
  instagramUrl: string | null;
  categoryId: number;
  isPublished?: boolean | number;
}

export interface VendorApplicationItem {
  id: number;
  vendorId: number;
  eventId: number;
  status?: string | number;
  adminRemarks?: string | null;
  appliedAt?: string;
  vendor?: Vendor;
}

export interface ReviewVendorApplicationRequest {
  adminRemarks: string | null;
}

export interface ParticipatingVendor extends Vendor {
  categoryName: string;
  applicationStatus?: string;
}

export interface CreateVendorRequest {
  businessName: string;
  contactPerson: string;
  phone: string;
  email: string;
  description: string | null;
  logoUrl: string | null;
  websiteUrl: string | null;
  instagramUrl: string | null;
  categoryId: number;
}

export type UpdateVendorRequest = CreateVendorRequest;

export interface VendorResponse {
  id?: number;
  vendorId?: number;
  businessName?: string;
  data?: {
    id?: number;
    vendorId?: number;
  };
}

export interface CreateVendorApplicationRequest {
  vendorId: number;
  eventId: number;
}

export interface VendorApplicationResponse {
  id?: number;
  vendorId?: number;
  eventId?: number;
  status?: string;
  message?: string;
}
