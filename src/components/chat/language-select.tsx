import { Languages } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useI18n, type Language } from "@/lib/i18n";

export function LanguageSelect({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage } = useI18n();
  return (
    <Select value={language} onValueChange={(value) => setLanguage(value as Language)}>
      <SelectTrigger aria-label="Language" className={compact ? "h-9 w-14 border-0 bg-transparent px-2 shadow-none" : "h-10 rounded-lg bg-background"}>
        {compact && <Languages className="h-4 w-4" />}<SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="en">English</SelectItem><SelectItem value="fr">Français</SelectItem><SelectItem value="rw">Kinyarwanda</SelectItem>
      </SelectContent>
    </Select>
  );
}