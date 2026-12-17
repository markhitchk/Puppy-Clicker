import { createClient } from "@supabase/supabase-js";
import {puppyService} from './supabaseConfig.js';
// Platform-selected encrypted auth storage (extensionless import so
// Metro picks authStoragePlatform.native.js in the app): the browser
// vault on web, the AsyncStorage-backed variant of the same factory on
// React Native, where IndexedDB/localStorage do not exist.
import {authStorage} from '../account/authStoragePlatform';
// These are browser-safe *publishable* credentials, never service-role secrets.
const {url,key}=puppyService;
export const client =
  url && key
    ? createClient(url, key, {
        auth: {
          flowType: "pkce",
          persistSession: true,
          // Encrypt auth tokens before writing device storage. Existing
          // plaintext Supabase sessions migrate automatically on first read.
          storage: authStorage,
          autoRefreshToken: true,
          // Discord returns a provider code handled by puppyOAuth, not an Auth PKCE code.
          detectSessionInUrl: false,
        },
      })
    : null;
