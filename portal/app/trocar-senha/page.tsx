import { Brand, brandStyle } from "@/components/Brand";
import { currentClient } from "@/lib/brand";
import { ChangePasswordForm } from "@/components/Forms";
import { requireSession } from "@/lib/session";

export const metadata = { title: "Criar senha" };

export default async function TrocarSenhaPage() {
  await requireSession({ allowMustChange: true });
  const client = await currentClient();
  return (
    <main className="flex min-h-dvh flex-col bg-paper px-6 pt-12 pb-10" style={brandStyle(client?.brand_color)}>
      <div className="mx-auto w-full max-w-sm">
        <Brand name={client?.name ?? null} logoUrl={client?.logo_url} tone="dark" />
        <h1 className="mt-8 text-2xl font-bold text-ink">Crie sua senha</h1>
        <p className="mt-1 mb-6 text-sm text-ink-2">A senha que você recebeu era provisória. Escolha uma só sua (mínimo 6 caracteres).</p>
        <ChangePasswordForm />
      </div>
    </main>
  );
}
