import { registerPlugin } from '@capacitor/core';

export interface MicrosoftLoginResult {
  success?: boolean;
  cancelled?: boolean;
  redirectUrl?: string;
  cookie?: string;
  userAgent?: string;
}

export interface KmaAuthPlugin {
  startMicrosoftLogin(options?: {
    authUrl?: string;
    initialCookie?: string;
  }): Promise<MicrosoftLoginResult>;
}

export const KmaAuth = registerPlugin<KmaAuthPlugin>('KmaAuth');
