// Platform selection for the Supabase client's auth storage.
// src/lib/supabase.js imports {authStorage} from "./authStoragePlatform"
// (extensionless on purpose): the web build resolves this file, Metro
// resolves authStoragePlatform.native.js in the app. This default module
// is the web variant — the browser vault exactly as before (AES-GCM key
// in IndexedDB, ciphertext in localStorage), so existing web sessions are
// untouched.
import {encryptedAuthStorage} from "./authStorage.js";
export const authStorage=encryptedAuthStorage;
