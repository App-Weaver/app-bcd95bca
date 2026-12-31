import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { isNeonAuthConfigured } from "@/lib/auth/server";

function safeRedirect(value: string | string[] | undefined) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/";
}

export default async function AuthPage({ searchParams }: PageProps<"/auth">) {
  const params = await searchParams;
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-5 bg-[#1F352B] p-6 text-[#F4EFE1]">
      <div className="flex items-center gap-2.5">
        <span className="wpa-display flex h-9 w-9 items-center justify-center rounded-[5px] border-2 border-[#2B2A24] bg-[#C9683A] text-lg font-bold text-[#F4EFE1] shadow-[2px_2px_0_#2B2A24]">
          D
        </span>
        <span
          className="wpa-display text-2xl font-bold text-[#F4EFE1]"
          style={{ textShadow: "2px 2px 0 #2B2A24" }}
        >
          Discards
        </span>
      </div>
      <AuthForm
        configured={isNeonAuthConfigured()}
        initialMode={params.mode === "sign-up" ? "sign-up" : "sign-in"}
        redirectTo={safeRedirect(params.redirect)}
      />
      <Link
        href="/"
        className="wpa-tag wpa-display px-4 py-2 text-xs font-bold transition hover:bg-[#E6DEC8]"
      >
        Back to Discards
      </Link>
    </main>
  );
}
