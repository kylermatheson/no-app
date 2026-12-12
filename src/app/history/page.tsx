import type { Metadata } from "next";
import Gate from "@/components/Gate";
import History from "@/components/History";

export const metadata: Metadata = { title: "History · No." };

export default function Page() {
  return (
    <Gate>
      <History />
    </Gate>
  );
}
