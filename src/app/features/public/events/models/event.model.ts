
export interface Event {
  id: number;
  name: string;
  description: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  location: string;
  imageUrl: string | null;
  status: string;
}

export interface CreateEventRequest {
  name: string;
  description: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  location: string;
  imageUrl: string | null;
}

export type UpdateEventRequest = CreateEventRequest;

export interface UploadEventImageResponse {
  fileName: string;
  imageUrl: string;
}
