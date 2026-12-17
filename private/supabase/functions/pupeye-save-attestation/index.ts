Deno.serve(() => new Response(
  JSON.stringify({
    code: "PORTABLE_SAVES_REMOVED",
    message: "Portable save files and file-based device transfer have been removed. Puppy Clicker progression is stored in the Supabase database."
  }),
  {
    status: 410,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  }
));
