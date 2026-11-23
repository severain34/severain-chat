import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check, Download, Monitor, Globe } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { useInstall } from "@/lib/install";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/install")({
  head: () => ({ meta: [
    { title: "Install Vuga Rwanda — Computer app" },
    { name: "description", content: "Install Vuga Rwanda on your computer with your browser and keep chats and calls close." },
    { property: "og:title", content: "Install Vuga Rwanda — Computer app" },
    { property: "og:description", content: "Open Vuga Rwanda from your computer's app menu. An internet connection is required." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: InstallPage,
});

function InstallPage() {
  const { t, language } = useI18n();
  const { available, installed, install } = useInstall();
  const instructions = language === "rw" ? [
    ["Windows · Chrome cyangwa Edge", "Fungura ganira.lovable.app. Kanda ikimenyetso cyo gushyiramo porogaramu mu murongo w’aderesi, cyangwa muri menu hitamo Apps → Install this site as an app."],
    ["Mac · Safari", "Fungura ganira.lovable.app muri Safari. Hitamo File → Add to Dock, hanyuma Add."],
    ["Nyuma yo kuyishyiramo", "Fungura Vuga Rwanda muri Start menu cyangwa Dock, winjire muri konti yawe, wemerere kamera na mikoro igihe uhamagara."],
  ] : language === "fr" ? [
    ["Windows · Chrome ou Edge", "Ouvrez ganira.lovable.app. Cliquez sur l’icône d’installation dans la barre d’adresse, ou dans le menu choisissez Applications → Installer ce site en tant qu’application."],
    ["Mac · Safari", "Ouvrez ganira.lovable.app dans Safari. Choisissez Fichier → Ajouter au Dock, puis Ajouter."],
    ["Après l’installation", "Ouvrez Vuga Rwanda depuis le menu Démarrer ou le Dock, connectez-vous et autorisez la caméra et le microphone pour appeler."],
  ] : [
    ["Windows · Chrome or Edge", "Open ganira.lovable.app. Click the install icon in the address bar, or choose Apps → Install this site as an app from the browser menu."],
    ["Mac · Safari", "Open ganira.lovable.app in Safari. Choose File → Add to Dock, then Add."],
    ["After installation", "Open Vuga Rwanda from your Start menu or Dock, sign in, and allow camera and microphone access when calling."],
  ];
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="flex items-center justify-between border-b border-border px-5 py-4">
        <BrandLogo compact />
        <Button asChild variant="ghost"><Link to="/chat"><ArrowLeft />{t("chats")}</Link></Button>
      </header>
      <div className="mx-auto max-w-2xl px-6 py-12">
        <Monitor className="mb-6 h-10 w-10 text-primary" />
        <h1 className="font-display text-4xl font-semibold">Vuga Rwanda</h1>
        <h2 className="mt-3 text-xl">{t("installComputer")}</h2>
        <div className="mt-7 flex flex-wrap gap-3">
          {available && !installed ? <Button onClick={() => void install()}><Download />{t("installApp")}</Button> : null}
          <Button asChild variant={available ? "outline" : "default"}><a href="https://ganira.lovable.app/install">{installed ? <Check /> : <Globe />}{installed ? t("installedApp") : t("openPublished")}</a></Button>
        </div>
        <ol className="mt-10 divide-y divide-border border-y border-border">
          {instructions.map(([title, body], index) => <li key={title} className="flex gap-4 py-6">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">{index + 1}</span>
            <div className="min-w-0"><h3 className="font-semibold">{title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p></div>
          </li>)}
        </ol>
        <p className="mt-5 text-sm text-muted-foreground">{t("installOnline")}</p>
      </div>
    </main>
  );
}