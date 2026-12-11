import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../../../environments/environment';
import {
  Category,
  CreateVendorApplicationRequest,
  CreateVendorRequest,
  ReviewVendorApplicationRequest,
  Vendor,
  VendorApplicationItem,
  VendorApplicationResponse,
  VendorResponse
} from '../models/vendor.model';

@Injectable({
  providedIn: 'root'
})
export class VendorService {
  private http = inject(HttpClient);

  getActiveCategories(): Observable<Category[]> {
    return this.http.get<Category[]>(`${environment.apiUrl}/Categories/active`);
  }

  getVendors(): Observable<Vendor[]> {
    return this.http.get<Vendor[]>(`${environment.apiUrl}/Vendor`);
  }

  getVendorById(id: number): Observable<Vendor> {
    return this.http.get<Vendor>(`${environment.apiUrl}/Vendor/${id}`);
  }

  getPublishedVendors(): Observable<Vendor[]> {
    return this.http.get<Vendor[]>(`${environment.apiUrl}/Vendor/published`);
  }

  publishVendor(vendorId: number): Observable<void> {
    return this.http.put<void>(`${environment.apiUrl}/Vendor/${vendorId}/publish`, {});
  }

  getVendorApplicationsByEvent(eventId: number): Observable<VendorApplicationItem[]> {
    return this.http.get<VendorApplicationItem[]>(
      `${environment.apiUrl}/VendorApplications/event/${eventId}`
    );
  }

  getAllVendorApplications(): Observable<VendorApplicationItem[]> {
    return this.http.get<VendorApplicationItem[]>(
      `${environment.apiUrl}/VendorApplications`
    );
  }

  approveVendorApplication(
    applicationId: number,
    adminRemarks: string | null = null
  ): Observable<VendorApplicationResponse> {
    const body: ReviewVendorApplicationRequest = { adminRemarks };
    return this.http.put<VendorApplicationResponse>(
      `${environment.apiUrl}/VendorApplications/${applicationId}/approve`,
      body
    );
  }

  rejectVendorApplication(
    applicationId: number,
    adminRemarks: string | null = null
  ): Observable<VendorApplicationResponse> {
    const body: ReviewVendorApplicationRequest = { adminRemarks };
    return this.http.put<VendorApplicationResponse>(
      `${environment.apiUrl}/VendorApplications/${applicationId}/reject`,
      body
    );
  }

  createVendor(payload: CreateVendorRequest): Observable<VendorResponse> {
    return this.http.post<VendorResponse>(`${environment.apiUrl}/Vendor`, payload);
  }

  createVendorApplication(
    payload: CreateVendorApplicationRequest
  ): Observable<VendorApplicationResponse> {
    return this.http.post<VendorApplicationResponse>(
      `${environment.apiUrl}/VendorApplications`,
      payload
    );
  }
}
