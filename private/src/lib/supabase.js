import { createClient } from "@supabase/supabase-js";
import {puppyService} from './supabaseConfig.js';
// Platform-selected encrypted auth storage (extensionless import so
// Metro picks authStoragePlatform.native.js in the app): the browser
// vault on web, the AsyncStorage-backed variant of the same factory on
// React Native, where IndexedDB/localStorage do not exist.
import {authStorage} from '../account/authStoragePlatform';
// These are browser-safe *publishable* credentials, never service-role secrets.
const {url,key}=puppyService;
// Passkey sign-in/registration use the custom paw-id-passkey
// verifier (see lib/passkeys.js), shared with Kitty Tap. Supabase's
// experimental passkey API is still opted into on web only, solely
// to list/remove old Supabase-native Puppy Clicker passkeys, which
// no longer sign anyone in. This module is also bundled into the
// React Native app, where there is no window/document and the
// passkey methods are never called.
const isWeb=typeof window!=="undefined"&&typeof document!=="undefined";
export const client =
  url && key
    ? createClient(url, key, {
        auth: {
          ...(isWeb?{experimental:{passkey:true}}:{}),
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
