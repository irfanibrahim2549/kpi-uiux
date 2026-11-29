import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { AccountRole } from "@/types/kpi";

async function authorizeAdminOrLead() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: "Supabase belum dikonfigurasi pada server.", status: 503 as const };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "Unauthorized — sesi login tidak valid.", status: 401 as const };
  }

  const { data: profile, error: profError } = await supabase
    .from("profiles")
    .select("id, account_role, is_active")
    .eq("id", user.id)
    .single();

  if (
    profError ||
    !profile ||
    !profile.is_active ||
    !["admin", "lead"].includes(profile.account_role)
  ) {
    return {
      error: "Forbidden — hanya Admin atau Lead yang dapat mengakses manajemen user.",
      status: 403 as const,
    };
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return {
      error: "SUPABASE_SERVICE_ROLE_KEY belum diatur di Cloudflare Worker Secret / .env.local.",
      status: 503 as const,
    };
  }

  return { user, profile, admin };
}

export async function GET() {
  const auth = await authorizeAdminOrLead();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const [{ data: profiles, error: pErr }, { data: authUsers, error: uErr }] =
    await Promise.all([
      auth.admin
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false }),
      auth.admin.auth.admin.listUsers({ perPage: 200 }),
    ]);

  if (pErr || uErr) {
    return NextResponse.json(
      { error: pErr?.message || uErr?.message || "Gagal mengambil daftar user." },
      { status: 500 }
    );
  }

  const authById = new Map(authUsers.users.map((u) => [u.id, u]));
  const enriched = (profiles ?? []).map((p) => {
    const au = authById.get(p.id);
    const isPending = Boolean(au && !au.last_sign_in_at && !au.email_confirmed_at);
    return {
      ...p,
      status: !p.is_active ? "inactive" : isPending ? "pending" : "active",
    };
  });

  return NextResponse.json({ users: enriched });
}

export async function POST(request: NextRequest) {
  const auth = await authorizeAdminOrLead();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json()) as {
    mode: "invite" | "create";
    email: string;
    full_name: string;
    job_title: string;
    account_role: AccountRole;
    password?: string;
  };

  const email = body.email?.trim().toLowerCase();
  const fullName = body.full_name?.trim();
  const jobTitle = body.job_title?.trim() || "UI/UX Designer";
  const accountRole: AccountRole =
    body.account_role === "admin" || body.account_role === "lead"
      ? body.account_role
      : "member";

  if (!email || !fullName) {
    return NextResponse.json(
      { error: "Nama lengkap dan email kerja wajib diisi." },
      { status: 400 }
    );
  }

  // Only Admin can assign Admin role
  if (accountRole === "admin" && auth.profile.account_role !== "admin") {
    return NextResponse.json(
      { error: "Hanya Admin yang dapat menetapkan role Admin." },
      { status: 403 }
    );
  }

  const origin = request.nextUrl.origin;

  if (body.mode === "create") {
    if (!body.password || body.password.length < 8) {
      return NextResponse.json(
        { error: "Password awal minimal 8 karakter untuk mode Buat Akun Langsung." },
        { status: 400 }
      );
    }

    const { data, error } = await auth.admin.auth.admin.createUser({
      email,
      password: body.password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        job_title: jobTitle,
        account_role: accountRole,
        invited_by: auth.user.id,
      },
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ user: data.user, mode: "create" }, { status: 201 });
  }

  // Mode A (Recommended): Invite via Email (PKCE -> /auth/callback -> /auth/set-password)
  const { data, error } = await auth.admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${origin}/auth/callback?type=invite`,
    data: {
      full_name: fullName,
      job_title: jobTitle,
      account_role: accountRole,
      invited_by: auth.user.id,
    },
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ user: data.user, mode: "invite" }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await authorizeAdminOrLead();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json()) as {
    userId: string;
    action?: "update" | "resend_invite";
    email?: string;
    job_title?: string;
    account_role?: AccountRole;
    is_active?: boolean;
  };

  if (!body.userId) {
    return NextResponse.json({ error: "userId wajib disertakan." }, { status: 400 });
  }

  if (body.action === "resend_invite" && body.email) {
    const origin = request.nextUrl.origin;
    const { error } = await auth.admin.auth.admin.inviteUserByEmail(body.email, {
      redirectTo: `${origin}/auth/callback?type=invite`,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  if (auth.profile.account_role !== "admin") {
    return NextResponse.json(
      { error: "Hanya Admin yang dapat mengubah role atau status aktif akun." },
      { status: 403 }
    );
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.job_title === "string") updates.job_title = body.job_title.trim();
  if (body.account_role && ["admin", "lead", "member"].includes(body.account_role)) {
    updates.account_role = body.account_role;
  }
  if (typeof body.is_active === "boolean") {
    updates.is_active = body.is_active;
  }

  const { data, error } = await auth.admin
    .from("profiles")
    .update(updates)
    .eq("id", body.userId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ profile: data });
}
