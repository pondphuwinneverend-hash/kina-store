import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type AddressInput = {
  recipient: string;
  phone: string;
  province: string;
  city: string;
  district: string;
  postal_code: string;
  detail: string;
};

export const EMPTY_ADDRESS: AddressInput = { recipient: "", phone: "", province: "", city: "", district: "", postal_code: "", detail: "" };

const FIELDS: { key: keyof AddressInput; label: string; autoComplete: string; min: number; max: number; inputMode?: "tel" | "numeric" }[] = [
  { key: "recipient", label: "Nama penerima", autoComplete: "name", min: 2, max: 100 },
  { key: "phone", label: "No. HP", autoComplete: "tel", min: 8, max: 20, inputMode: "tel" },
  { key: "province", label: "Provinsi", autoComplete: "address-level1", min: 2, max: 60 },
  { key: "city", label: "Kota / Kabupaten", autoComplete: "address-level2", min: 2, max: 60 },
  { key: "district", label: "Kecamatan", autoComplete: "address-level3", min: 2, max: 60 },
  { key: "postal_code", label: "Kode pos", autoComplete: "postal-code", min: 4, max: 10, inputMode: "numeric" },
];

export function AddressFields({ value, onChange, idPrefix }: { value: AddressInput; onChange: (v: AddressInput) => void; idPrefix: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {FIELDS.map((f) => (
        <div key={f.key}>
          <Label htmlFor={`${idPrefix}-${f.key}`}>{f.label}</Label>
          <Input
            id={`${idPrefix}-${f.key}`}
            required
            minLength={f.min}
            maxLength={f.max}
            autoComplete={f.autoComplete}
            {...(f.inputMode ? { inputMode: f.inputMode } : {})}
            value={value[f.key]}
            onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}
            className="bg-background"
          />
        </div>
      ))}
      <div className="sm:col-span-2">
        <Label htmlFor={`${idPrefix}-detail`}>Alamat detail</Label>
        <Textarea
          id={`${idPrefix}-detail`}
          required
          minLength={5}
          maxLength={300}
          autoComplete="street-address"
          placeholder="Nama jalan, nomor rumah, RT/RW, patokan"
          value={value.detail}
          onChange={(e) => onChange({ ...value, detail: e.target.value })}
          className="bg-background"
        />
      </div>
    </div>
  );
}
