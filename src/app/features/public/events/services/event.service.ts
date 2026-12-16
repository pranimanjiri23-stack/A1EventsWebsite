import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../../../environments/environment';
import {
  CreateEventRequest,
  Event,
  UpdateEventRequest,
  UploadEventImageResponse
} from '../models/event.model';

@Injectable({
  providedIn: 'root'
})
export class EventService {
  private http = inject(HttpClient);

  private apiUrl = `${environment.apiUrl}/Events`;

  getEvents(): Observable<Event[]> {
    return this.http.get<Event[]>(this.apiUrl);
  }

  getUpcomingEvents(): Observable<Event[]> {
    return this.http.get<Event[]>(`${this.apiUrl}/upcoming`);
  }

  getEventById(id: number): Observable<Event> {
    return this.http.get<Event>(`${this.apiUrl}/${id}`);
  }

  createEvent(payload: CreateEventRequest): Observable<Event> {
    return this.http.post<Event>(this.apiUrl, payload);
  }

  updateEvent(id: number, payload: UpdateEventRequest): Observable<Event> {
    return this.http.put<Event>(`${this.apiUrl}/${id}`, payload);
  }

  deleteEvent(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  publishEvent(id: number): Observable<Event | void> {
    return this.http.put<Event | void>(`${this.apiUrl}/${id}/publish`, {});
  }

  cancelEvent(id: number): Observable<Event | void> {
    return this.http.put<Event | void>(`${this.apiUrl}/${id}/cancel`, {});
  }

  uploadEventImage(file: File): Observable<UploadEventImageResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<UploadEventImageResponse>(
      `${this.apiUrl}/upload-image`,
      formData
    );
  }
}
