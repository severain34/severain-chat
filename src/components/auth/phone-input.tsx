import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const CODES = [
  ["RW", "+250"], ["BI", "+257"], ["CD", "+243"], ["UG", "+256"], ["KE", "+254"],
  ["TZ", "+255"], ["SS", "+211"], ["FR", "+33"], ["GB", "+44"], ["US", "+1"],
  ["CA", "+1"], ["ZA", "+27"], ["NG", "+234"], ["GH", "+233"], ["ET", "+251"],
] as const;

export function PhoneInput({ code, onCode, number, onNumber, placeholder }: {
  code: string; onCode: (value: string) => void; number: string; onNumber: (value: string) => void; placeholder: string;
}) {
  return (
    <div className="grid grid-cols-[112px_minmax(0,1fr)] gap-2">
      <Select value={code} onValueChange={onCode}>
        <SelectTrigger className="h-11 rounded-lg bg-surface"><SelectValue /></SelectTrigger>
        <SelectContent>
          {CODES.map(([country, dial], index) => <SelectItem key={`${country}-${index}`} value={`${dial}:${country}`}>{country} {dial}</SelectItem>)}
        </SelectContent>
      </Select>
      <input type="tel" inputMode="tel" value={number} onChange={(event) => onNumber(event.target.value.replace(/[^0-9\s-]/g, ""))}
        maxLength={18} placeholder={placeholder} className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary" />
    </div>
  );
}