import type { Metadata } from "next";
import Gate from "@/components/Gate";
import Settings from "@/components/Settings";

export const metadata: Metadata = { title: "Settings · No." };

export default function Page() {
  return (
    <Gate>
      <Settings />
    </Gate>
  );
}
