import { CustomerAuth } from "@/components/customer-auth";
import { ThemeBar } from "@/components/theme-toggle";

export const metadata = { title: "Müşteri girişi" };

export default async function CustomerLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ kod?: string }>;
}) {
  const { kod } = await searchParams;
  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 py-6">
      <ThemeBar />
      <CustomerAuth mode="giris" initialCode={kod ?? ""} />
    </main>
  );
}
