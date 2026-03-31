import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import {
  ArrowRightIcon,
  CompassIcon,
  ShieldIcon,
  SparkIcon,
  UsersIcon,
} from "./icons";
import { authTokenStorageKey, parseApiError } from "../lib/auth";
import type { AuthUser, UserRole } from "../lib/auth";
import { getTourImageUrl } from "../lib/tourImages";

type OverviewResponse = {
  currentUser: AuthUser;
  summary: {
    tours: number;
    destinations: number;
    users: number;
  };
  latestTours: Array<{
    id: string;
    slug: string;
    title: string;
    destination: string;
    country: string;
    tier: "economy" | "standard" | "premium";
    image_url: string | null;
    updated_at: string;
  }>;
  latestDestinations: Array<{
    id: string;
    slug: string;
    name: string;
    country: string;
    best_season: string | null;
    created_at: string;
  }>;
  users: Array<{
    id: string;
    email: string;
    role: UserRole;
    display_name: string;
    created_at: string;
  }>;
};

type StatusState = {
  tone: "idle" | "success" | "error";
  message: string;
};

const createEmptyStatus = (): StatusState => ({
  tone: "idle",
  message: "",
});

const splitCommaSeparated = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const formatShortDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
};

const initialTourForm = {
  slug: "",
  title: "",
  subtitle: "",
  imageUrl: "",
  country: "",
  destination: "",
  region: "",
  durationDays: "5",
  priceMnt: "3000000",
  popularityScore: "0.82",
  bookingCount: "0",
  searchCount: "0",
  trendScore: "0.82",
  tier: "standard" as const,
  interests: "beach, food",
  availableFrom: "2026-04-01",
  availableTo: "2026-10-30",
  nextAvailable: "2026-04-12",
};

const initialDestinationForm = {
  slug: "",
  name: "",
  country: "",
  region: "",
  summary: "",
  bestSeason: "",
  highlights: "beaches, food, shopping",
  averageBudgetMnt: "3200000",
};

const initialUserForm = {
  displayName: "",
  email: "",
  password: "",
  role: "user" as UserRole,
};

export const AdminDashboard = () => {
  const [token, setToken] = useState<string | null>(() => {
    if (typeof window === "undefined") {
      return null;
    }

    return window.localStorage.getItem(authTokenStorageKey);
  });
  const [sessionUser, setSessionUser] = useState<AuthUser | null>(null);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [isBooting, setIsBooting] = useState(Boolean(token));
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [status, setStatus] = useState<StatusState>(createEmptyStatus);
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [tourForm, setTourForm] = useState(initialTourForm);
  const [destinationForm, setDestinationForm] = useState(
    initialDestinationForm,
  );
  const [userForm, setUserForm] = useState(initialUserForm);
  const [importText, setImportText] = useState("");
  const [importFileName, setImportFileName] = useState("");

  const clearSession = () => {
    window.localStorage.removeItem(authTokenStorageKey);
    setToken(null);
    setSessionUser(null);
    setOverview(null);
  };

  const apiRequest = async <T,>(
    path: string,
    init: RequestInit = {},
    authToken?: string | null,
  ) => {
    const headers = new Headers(init.headers);

    if (
      init.body &&
      !(init.body instanceof FormData) &&
      !headers.has("Content-Type")
    ) {
      headers.set("Content-Type", "application/json");
    }

    if (authToken) {
      headers.set("Authorization", `Bearer ${authToken}`);
    }

    const response = await fetch(path, {
      ...init,
      headers,
    });

    if (!response.ok) {
      throw new Error(await parseApiError(response));
    }

    return (await response.json()) as T;
  };

  const refreshOverview = async (authToken: string) => {
    const payload = await apiRequest<OverviewResponse>(
      "/api/admin/overview",
      {},
      authToken,
    );
    setOverview(payload);
    setSessionUser(payload.currentUser);
  };

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) {
        return;
      }

      if (event.key !== null && event.key !== authTokenStorageKey) {
        return;
      }

      setToken((current) =>
        current === event.newValue ? current : event.newValue,
      );

      if (!event.newValue) {
        setSessionUser(null);
        setOverview(null);
      }
    };

    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const syncSession = async () => {
      if (!token) {
        setIsBooting(false);
        return;
      }

      setIsBooting(true);

      try {
        const payload = await apiRequest<{ user: AuthUser }>(
          "/api/auth/session",
          {},
          token,
        );

        if (cancelled) {
          return;
        }

        setSessionUser(payload.user);

        if (payload.user.role === "admin") {
          const nextOverview = await apiRequest<OverviewResponse>(
            "/api/admin/overview",
            {},
            token,
          );

          if (cancelled) {
            return;
          }

          setOverview(nextOverview);
        } else {
          setOverview(null);
        }
      } catch (error) {
        if (cancelled) {
          return;
        }

        clearSession();
        setStatus({
          tone: "error",
          message:
            error instanceof Error
              ? error.message
              : "Your admin session expired. Please sign in again.",
        });
      } finally {
        if (!cancelled) {
          setIsBooting(false);
        }
      }
    };

    void syncSession();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setStatus(createEmptyStatus());

    try {
      const payload = await apiRequest<{
        token: string;
        user: AuthUser;
      }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(loginForm),
      });

      window.localStorage.setItem(authTokenStorageKey, payload.token);
      setToken(payload.token);
      setSessionUser(payload.user);
      setStatus({
        tone: "success",
        message: `Signed in as ${payload.user.displayName}.`,
      });
    } catch (error) {
      setStatus({
        tone: "error",
        message:
          error instanceof Error
            ? error.message
            : "Could not sign in right now.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleUserSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) {
      return;
    }

    setIsSaving(true);
    setStatus(createEmptyStatus());

    try {
      const payload = await apiRequest<{ message: string }>(
        "/api/admin/users",
        {
          method: "POST",
          body: JSON.stringify(userForm),
        },
        token,
      );

      setUserForm(initialUserForm);
      setStatus({ tone: "success", message: payload.message });
      await refreshOverview(token);
    } catch (error) {
      setStatus({
        tone: "error",
        message:
          error instanceof Error
            ? error.message
            : "Could not save that account.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDestinationSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) {
      return;
    }

    setIsSaving(true);
    setStatus(createEmptyStatus());

    try {
      const payload = await apiRequest<{ message: string }>(
        "/api/admin/destinations",
        {
          method: "POST",
          body: JSON.stringify({
            ...destinationForm,
            highlights: splitCommaSeparated(destinationForm.highlights),
          }),
        },
        token,
      );

      setDestinationForm(initialDestinationForm);
      setStatus({ tone: "success", message: payload.message });
      await refreshOverview(token);
    } catch (error) {
      setStatus({
        tone: "error",
        message:
          error instanceof Error
            ? error.message
            : "Could not save that destination yet.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTourSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) {
      return;
    }

    setIsSaving(true);
    setStatus(createEmptyStatus());

    try {
      const payload = await apiRequest<{ message: string }>(
        "/api/admin/tours",
        {
          method: "POST",
          body: JSON.stringify({
            ...tourForm,
            imageUrl: tourForm.imageUrl.trim() || undefined,
            interests: splitCommaSeparated(tourForm.interests),
          }),
        },
        token,
      );

      setTourForm(initialTourForm);
      setStatus({ tone: "success", message: payload.message });
      await refreshOverview(token);
    } catch (error) {
      setStatus({
        tone: "error",
        message:
          error instanceof Error
            ? error.message
            : "Could not save that tour yet.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTourImageUpload = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (!token) {
      setStatus({
        tone: "error",
        message: "Your admin session expired. Please sign in again.",
      });
      event.target.value = "";
      return;
    }

    setIsUploadingImage(true);
    setStatus(createEmptyStatus());

    try {
      const formData = new FormData();
      formData.append("file", file);

      const payload = await apiRequest<{ message: string; imageUrl: string }>(
        "/api/admin/uploads/tour-image",
        {
          method: "POST",
          body: formData,
        },
        token,
      );

      setTourForm((current) => ({
        ...current,
        imageUrl: payload.imageUrl,
      }));
      setStatus({
        tone: "success",
        message: `Uploaded image: ${file.name}`,
      });
    } catch (error) {
      setStatus({
        tone: "error",
        message:
          error instanceof Error
            ? error.message
            : "Could not upload this image.",
      });
    } finally {
      setIsUploadingImage(false);
      event.target.value = "";
    }
  };

  const handleImportSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || !importText.trim()) {
      return;
    }

    setIsSaving(true);
    setStatus(createEmptyStatus());

    try {
      const payload = JSON.parse(importText) as object;
      const response = await apiRequest<{
        imported: { users: number; destinations: number; tours: number };
      }>(
        "/api/admin/import",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        token,
      );

      setStatus({
        tone: "success",
        message: `Imported ${response.imported.users} users, ${response.imported.destinations} destinations, and ${response.imported.tours} tours.`,
      });
      await refreshOverview(token);
    } catch (error) {
      setStatus({
        tone: "error",
        message:
          error instanceof Error
            ? error.message
            : "Could not import that JSON.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    const contents = await file.text();
    setImportFileName(file.name);
    setImportText(contents);
  };

  if (isBooting) {
    return (
      <div className="min-h-screen bg-[linear-gradient(180deg,rgb(var(--ink-900)),rgb(12_34_49))] px-6 py-16 text-white">
        <div className="mx-auto max-w-4xl rounded-[32px] border border-white/10 bg-white/10 p-8 shadow-soft backdrop-blur">
          <p className="text-sm uppercase tracking-[0.3em] text-white/60">
            TripCon Admin
          </p>
          <h1 className="mt-3 text-4xl font-semibold">
            Loading your console...
          </h1>
        </div>
      </div>
    );
  }

  if (!sessionUser) {
    return (
      <div className="min-h-screen bg-[linear-gradient(135deg,rgb(var(--ink-900)),rgb(12_34_49)_45%,rgb(var(--brand-600)))] px-6 py-10 text-white">
        <div className="mx-auto max-w-6xl">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/12">
                <ShieldIcon size={20} />
              </div>
              <div>
                <p className="text-sm uppercase tracking-[0.28em] text-white/65">
                  Hidden route
                </p>
                <h1 className="text-3xl font-semibold">
                  TripCon Admin Console
                </h1>
              </div>
            </div>
            <a
              href="/"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white/80 transition hover:border-white/40 hover:text-white"
            >
              Back to public site
              <ArrowRightIcon size={16} />
            </a>
          </header>

          <div className="mt-10 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="rounded-[32px] border border-white/10 bg-white/8 p-8 shadow-soft backdrop-blur">
              <p className="text-sm uppercase tracking-[0.3em] text-white/60">
                Why this exists
              </p>
              <h2 className="mt-3 text-4xl font-semibold">
                Keep your data tools private and your public landing page clean.
              </h2>
              <p className="mt-4 max-w-xl text-base text-white/72">
                This route is not linked from the main TripCon page. Only
                signed-in admins can manage tours, destinations, and internal
                user roles.
              </p>

              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                {[
                  {
                    label: "Role split",
                    value: "User + Admin",
                    icon: UsersIcon,
                  },
                  {
                    label: "Data control",
                    value: "Tours + Destinations",
                    icon: CompassIcon,
                  },
                  {
                    label: "Import mode",
                    value: "JSON Upload",
                    icon: SparkIcon,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="rounded-3xl border border-white/10 bg-black/18 p-5"
                    >
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10">
                        <Icon size={18} />
                      </div>
                      <p className="mt-4 text-xs uppercase tracking-[0.2em] text-white/55">
                        {item.label}
                      </p>
                      <p className="mt-2 text-lg font-semibold">{item.value}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={handleLogin}
              className="rounded-[32px] border border-white/15 bg-white p-8 text-slate-900 shadow-soft"
            >
              <p className="text-sm uppercase tracking-[0.28em] text-slate-400">
                Sign in
              </p>
              <h2 className="mt-3 text-3xl font-semibold">
                Unlock the admin collector
              </h2>
              <p className="mt-3 text-sm text-slate-500">
                Use an account with the `admin` role to upload or update travel
                knowledge for the chatbot.
              </p>

              <div className="mt-6 grid gap-4">
                <label className="text-sm font-medium text-slate-700">
                  Email
                  <input
                    type="email"
                    value={loginForm.email}
                    onChange={(event) =>
                      setLoginForm((current) => ({
                        ...current,
                        email: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                    placeholder="admin@tripcon.local"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Password
                  <input
                    type="password"
                    value={loginForm.password}
                    onChange={(event) =>
                      setLoginForm((current) => ({
                        ...current,
                        password: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                    placeholder="Your admin password"
                  />
                </label>
              </div>

              {status.message ? (
                <div
                  className={`mt-5 rounded-2xl px-4 py-3 text-sm ${
                    status.tone === "error"
                      ? "bg-rose-50 text-rose-700"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {status.message}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={isSaving}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[rgb(var(--ink-900))] px-5 py-3 text-sm font-semibold text-white transition hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Enter admin console
                <ArrowRightIcon size={16} />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (sessionUser.role !== "admin") {
    return (
      <div className="min-h-screen bg-[rgb(var(--sand-50))] px-6 py-16">
        <div className="mx-auto max-w-3xl rounded-4xl border border-slate-200 bg-white p-8 shadow-soft">
          <p className="text-sm uppercase tracking-[0.28em] text-slate-400">
            Access blocked
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-slate-900">
            This account is a user, not an admin.
          </h1>
          <p className="mt-4 text-slate-600">
            The role system is active, but this dashboard stays locked unless
            the signed-in account has the `admin` role.
          </p>
          <button
            type="button"
            onClick={clearSession}
            className="mt-6 rounded-full bg-[rgb(var(--ink-900))] px-5 py-3 text-sm font-semibold text-white"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgb(var(--sun-500)/0.18),transparent_28%),radial-gradient(circle_at_top_right,rgb(var(--brand-500)/0.18),transparent_34%),linear-gradient(180deg,rgb(var(--sand-50)),white)]">
      <header className="border-b border-slate-200/80 bg-white/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[rgb(var(--ink-900))] text-white">
              <ShieldIcon size={20} />
            </div>
            <div>
              <p className="text-sm uppercase tracking-[0.28em] text-slate-400">
                TripCon Admin
              </p>
              <h1 className="text-2xl font-semibold text-slate-900">
                Knowledge Collector Dashboard
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600">
              Signed in as{" "}
              <span className="font-semibold text-slate-900">
                {sessionUser.displayName}
              </span>
            </div>
            <a
              href="/"
              className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Public site
            </a>
            <button
              type="button"
              onClick={clearSession}
              className="rounded-full bg-[rgb(var(--ink-900))] px-4 py-2 text-sm font-semibold text-white"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {status.message ? (
          <div
            className={`mb-6 rounded-3xl px-5 py-4 text-sm ${
              status.tone === "error"
                ? "bg-rose-50 text-rose-700"
                : "bg-emerald-50 text-emerald-700"
            }`}
          >
            {status.message}
          </div>
        ) : null}

        <section className="grid gap-4 md:grid-cols-3">
          {[
            {
              label: "Tours in database",
              value: overview?.summary.tours ?? 0,
              icon: CompassIcon,
            },
            {
              label: "Destinations managed",
              value: overview?.summary.destinations ?? 0,
              icon: SparkIcon,
            },
            {
              label: "Accounts with roles",
              value: overview?.summary.users ?? 0,
              icon: UsersIcon,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.label}
                className="rounded-[28px] border border-white/80 bg-white/85 p-6 shadow-soft backdrop-blur"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[rgb(var(--brand-500)/0.14)] text-[rgb(var(--brand-600))]">
                  <Icon size={18} />
                </div>
                <p className="mt-5 text-sm uppercase tracking-[0.22em] text-slate-400">
                  {item.label}
                </p>
                <p className="mt-2 text-4xl font-semibold text-slate-900">
                  {item.value}
                </p>
              </article>
            );
          })}
        </section>

        <section className="mt-8 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-6">
            <form
              onSubmit={handleTourSave}
              className="rounded-[32px] border border-white/80 bg-white/90 p-6 shadow-soft"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm uppercase tracking-[0.25em] text-slate-400">
                    Tours
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                    Add or update a tour
                  </h2>
                </div>
                <span className="rounded-full bg-[rgb(var(--brand-500)/0.14)] px-3 py-1 text-xs font-semibold text-[rgb(var(--brand-600))]">
                  Admin only
                </span>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {[
                  ["slug", "Slug"],
                  ["title", "Title"],
                  ["subtitle", "Subtitle"],
                  ["imageUrl", "Image URL"],
                  ["country", "Country"],
                  ["destination", "Destination"],
                  ["region", "Region"],
                  ["durationDays", "Duration days"],
                  ["priceMnt", "Price (MNT)"],
                  ["popularityScore", "Popularity score"],
                  ["trendScore", "Trend score"],
                  ["bookingCount", "Booking count"],
                  ["searchCount", "Search count"],
                  ["availableFrom", "Available from"],
                  ["availableTo", "Available to"],
                  ["nextAvailable", "Next available"],
                ].map(([key, label]) => (
                  <label
                    key={key}
                    className="text-sm font-medium text-slate-700"
                  >
                    {label}
                    <input
                      type={key.includes("available") ? "date" : "text"}
                      value={tourForm[key as keyof typeof tourForm]}
                      onChange={(event) =>
                        setTourForm((current) => ({
                          ...current,
                          [key]: event.target.value,
                        }))
                      }
                      className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                    />
                  </label>
                ))}

                <label className="text-sm font-medium text-slate-700">
                  Tier
                  <select
                    value={tourForm.tier}
                    onChange={(event) =>
                      setTourForm((current) => ({
                        ...current,
                        tier: event.target.value as typeof current.tier,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                  >
                    <option value="economy">Economy</option>
                    <option value="standard">Standard</option>
                    <option value="premium">Premium</option>
                  </select>
                </label>

                <label className="md:col-span-2 text-sm font-medium text-slate-700">
                  Interests
                  <input
                    value={tourForm.interests}
                    onChange={(event) =>
                      setTourForm((current) => ({
                        ...current,
                        interests: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                    placeholder="beach, food, family"
                  />
                </label>

                <div className="md:col-span-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
                  <p className="text-sm font-medium text-slate-700">
                    Upload image file (Cloudinary)
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Upload from your computer. The URL will auto-fill in the
                    field above.
                  </p>
                  <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/avif,image/gif,image/svg+xml"
                      onChange={handleTourImageUpload}
                      className="hidden"
                    />
                    {isUploadingImage ? "Uploading image..." : "Choose image"}
                  </label>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSaving || isUploadingImage}
                className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-[rgb(var(--ink-900))] px-5 py-3 text-sm font-semibold text-white transition hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Save tour
                <ArrowRightIcon size={16} />
              </button>
            </form>

            <form
              onSubmit={handleDestinationSave}
              className="rounded-[32px] border border-white/80 bg-white/90 p-6 shadow-soft"
            >
              <p className="text-sm uppercase tracking-[0.25em] text-slate-400">
                Destinations
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                Add or update a destination
              </h2>

              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {[
                  ["slug", "Slug"],
                  ["name", "Name"],
                  ["country", "Country"],
                  ["region", "Region"],
                  ["bestSeason", "Best season"],
                  ["averageBudgetMnt", "Average budget (MNT)"],
                ].map(([key, label]) => (
                  <label
                    key={key}
                    className="text-sm font-medium text-slate-700"
                  >
                    {label}
                    <input
                      value={
                        destinationForm[key as keyof typeof destinationForm]
                      }
                      onChange={(event) =>
                        setDestinationForm((current) => ({
                          ...current,
                          [key]: event.target.value,
                        }))
                      }
                      className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                    />
                  </label>
                ))}

                <label className="md:col-span-2 text-sm font-medium text-slate-700">
                  Summary
                  <textarea
                    value={destinationForm.summary}
                    onChange={(event) =>
                      setDestinationForm((current) => ({
                        ...current,
                        summary: event.target.value,
                      }))
                    }
                    rows={4}
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                  />
                </label>

                <label className="md:col-span-2 text-sm font-medium text-slate-700">
                  Highlights
                  <input
                    value={destinationForm.highlights}
                    onChange={(event) =>
                      setDestinationForm((current) => ({
                        ...current,
                        highlights: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                    placeholder="shopping, beaches, nightlife"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-[rgb(var(--brand-500))] px-5 py-3 text-sm font-semibold text-white transition hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Save destination
                <ArrowRightIcon size={16} />
              </button>
            </form>
          </div>

          <div className="space-y-6">
            <form
              onSubmit={handleUserSave}
              className="rounded-[32px] border border-white/80 bg-white/90 p-6 shadow-soft"
            >
              <p className="text-sm uppercase tracking-[0.25em] text-slate-400">
                Roles
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                Add a user or admin account
              </h2>

              <div className="mt-6 grid gap-4">
                <label className="text-sm font-medium text-slate-700">
                  Display name
                  <input
                    value={userForm.displayName}
                    onChange={(event) =>
                      setUserForm((current) => ({
                        ...current,
                        displayName: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Email
                  <input
                    type="email"
                    value={userForm.email}
                    onChange={(event) =>
                      setUserForm((current) => ({
                        ...current,
                        email: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Password
                  <input
                    type="password"
                    value={userForm.password}
                    onChange={(event) =>
                      setUserForm((current) => ({
                        ...current,
                        password: event.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Role
                  <select
                    value={userForm.role}
                    onChange={(event) =>
                      setUserForm((current) => ({
                        ...current,
                        role: event.target.value as UserRole,
                      }))
                    }
                    className="mt-2 w-full rounded-2xl border border-slate-200 px-4 py-3 outline-none transition focus:border-[rgb(var(--brand-500))]"
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </label>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-[rgb(var(--ink-900))] px-5 py-3 text-sm font-semibold text-white transition hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Save account
                <ArrowRightIcon size={16} />
              </button>
            </form>

            <form
              onSubmit={handleImportSubmit}
              className="rounded-[32px] border border-white/80 bg-white/90 p-6 shadow-soft"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm uppercase tracking-[0.25em] text-slate-400">
                    Bulk import
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                    Upload JSON in one hit
                  </h2>
                </div>
                <label className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  Pick JSON file
                </label>
              </div>

              <p className="mt-3 text-sm text-slate-500">
                Paste JSON or upload a file with `users`, `destinations`, and
                `tours` arrays. Empty sections can be omitted.
              </p>

              {importFileName ? (
                <p className="mt-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                  Loaded file: {importFileName}
                </p>
              ) : null}

              <textarea
                value={importText}
                onChange={(event) => setImportText(event.target.value)}
                rows={14}
                className="mt-4 w-full rounded-3xl border border-slate-200 px-4 py-4 font-mono text-sm outline-none transition focus:border-[rgb(var(--brand-500))]"
                placeholder={`{
  "destinations": [
    {
      "slug": "hainan",
      "name": "Hainan",
      "country": "China",
      "region": "East Asia",
      "summary": "Warm beaches and direct package tours from Ulaanbaatar.",
      "bestSeason": "Mar to Oct",
      "highlights": ["beaches", "seafood", "resorts"],
      "averageBudgetMnt": 3200000
    }
  ],
  "tours": [
    {
      "slug": "hainan-island-escape",
      "title": "Hainan Island Tour",
      "subtitle": "Beach days, seafood nights, and family-friendly resorts.",
      "imageUrl": "https://picsum.photos/seed/hainan-island-escape/1600/1000",
      "country": "China",
      "destination": "Hainan",
      "region": "East Asia",
      "durationDays": 5,
      "priceMnt": 3200000,
      "tier": "standard",
      "interests": ["beach", "food"],
      "availableFrom": "2026-03-01",
      "availableTo": "2026-11-30",
      "nextAvailable": "2026-04-10"
    }
  ]
}`}
              />

              <button
                type="submit"
                disabled={isSaving || !importText.trim()}
                className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-[rgb(var(--brand-500))] px-5 py-3 text-sm font-semibold text-white transition hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Import JSON
                <ArrowRightIcon size={16} />
              </button>
            </form>

            <section className="rounded-[32px] border border-white/80 bg-white/90 p-6 shadow-soft">
              <p className="text-sm uppercase tracking-[0.25em] text-slate-400">
                Live snapshot
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                Recent data in the system
              </h2>

              <div className="mt-6 space-y-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                    Latest tours
                  </p>
                  <div className="mt-3 grid gap-3">
                    {overview?.latestTours.map((tour) => {
                      const previewImage = getTourImageUrl({
                        slug: tour.slug,
                        title: tour.title,
                        destination: tour.destination,
                        country: tour.country,
                        imageUrl: tour.image_url,
                      });

                      return (
                        <article
                          key={tour.id}
                          className="rounded-2xl border border-slate-200 bg-white px-4 py-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                              <img
                                src={previewImage}
                                alt={tour.title}
                                className="h-12 w-12 rounded-xl object-cover"
                                loading="lazy"
                              />
                              <div>
                                <p className="text-sm font-semibold text-slate-900">
                                  {tour.title}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {tour.destination}, {tour.country} ·{" "}
                                  {tour.tier}
                                </p>
                              </div>
                            </div>
                            <span className="text-xs text-slate-400">
                              {formatShortDate(tour.updated_at)}
                            </span>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                    Latest destinations
                  </p>
                  <div className="mt-3 grid gap-3">
                    {overview?.latestDestinations.map((destination) => (
                      <article
                        key={destination.id}
                        className="rounded-2xl border border-slate-200 bg-white px-4 py-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {destination.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {destination.country}
                              {destination.best_season
                                ? ` · ${destination.best_season}`
                                : ""}
                            </p>
                          </div>
                          <span className="text-xs text-slate-400">
                            {formatShortDate(destination.created_at)}
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                    Role accounts
                  </p>
                  <div className="mt-3 grid gap-3">
                    {overview?.users.map((account) => (
                      <article
                        key={account.id}
                        className="rounded-2xl border border-slate-200 bg-white px-4 py-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {account.display_name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {account.email}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${
                              account.role === "admin"
                                ? "bg-[rgb(var(--ink-900))] text-white"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {account.role}
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </div>
        </section>
      </main>
    </div>
  );
};
