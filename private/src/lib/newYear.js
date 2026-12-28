// Re-export so web code imports the shared rolling-window logic
// without a supabase path (demo isolation tests forbid it there).
export * from "../../supabase/functions/_shared/new-year.js";
