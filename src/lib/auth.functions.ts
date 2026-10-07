import { createServerFn } from "@tanstack/react-start";
import { availabilitySchema, identifierSchema, looksLikePhone, normalizePhone } from "@/lib/auth-shared";

/**
 * Sign in with a username, email address or phone number.
 * Resolution happens server-side with the admin client so member email
 * addresses are never exposed to anonymous callers.
 */
export const signInWithIdentifier = createServerFn({ method: "POST" })
  .inputValidator((data) => identifierSchema.parse(data))
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const raw = data.identifier.trim();
    let email: string | null = null;

    if (raw.includes("@")) {
      email = raw.toLowerCase();
    } else {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: profile } = looksLikePhone(raw)
        ? await supabaseAdmin.from("profiles").select("id").eq("phone", normalizePhone(raw)).maybeSingle()
        : await supabaseAdmin.from("profiles").select("id").ilike("username", raw.toLowerCase()).maybeSingle();

      if (profile) {
        const { data: found } = await supabaseAdmin.auth.admin.getUserById(profile.id);
        email = found.user?.email ?? null;
      }
    }

    if (!email) return { ok: false as const, error: "Wrong username, email, phone or password." };

    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const client = createClient(process.env["SUPABASE_URL"]!, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
            headers.delete("Authorization");
          }
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });

    const { data: signIn, error } = await client.auth.signInWithPassword({ email, password: data.password });
    if (error || !signIn.session) {
      const msg = error?.message ?? "";
      return { ok: false as const, error: /invalid login/i.test(msg) || !msg ? "Wrong username, email, phone or password." : msg };
    }

    return {
      ok: true as const,
      access_token: signIn.session.access_token,
      refresh_token: signIn.session.refresh_token,
    };
  });

/** Check whether a username or phone number is already taken. */
export const checkIdentifierAvailable = createServerFn({ method: "POST" })
  .inputValidator((data) => availabilitySchema.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = { username: true, phone: true };
    if (data.username) {
      const { data: row } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .ilike("username", data.username.toLowerCase())
        .maybeSingle();
      result.username = !row;
    }
    if (data.phone) {
      const { data: row } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .eq("phone", normalizePhone(data.phone))
        .maybeSingle();
      result.phone = !row;
    }
    return result;
  });
