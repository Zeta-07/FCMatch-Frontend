import { InjectionToken } from '@angular/core';

export const API_BASE_URL = new InjectionToken<string>('FCMatch API URL');
export const WEB_CLIENT_URL = new InjectionToken<string>('FCMatch Web URL', {
  factory: () => location.origin,
});
