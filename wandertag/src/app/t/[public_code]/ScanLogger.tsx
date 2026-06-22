"use client";

import { useEffect } from "react";

export default function ScanLogger({ publicCode }: { publicCode: string }) {
  useEffect(() => {
    const logScan = async () => {
      try {
        let latitude: number | undefined;
        let longitude: number | undefined;
        let accuracy: number | undefined;

        if (navigator.geolocation) {
          const position = await new Promise<GeolocationPosition>((resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 })
          ).catch(() => null);

          if (position) {
            latitude = position.coords.latitude;
            longitude = position.coords.longitude;
            accuracy = position.coords.accuracy;
          }
        }

        await fetch(
          `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/log-scan`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
              Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!}`,
            },
            body: JSON.stringify({ public_code: publicCode, latitude, longitude, accuracy_meters: accuracy }),
          }
        );
      } catch {
        // Scan logging is best-effort — don't block the UI
      }
    };

    logScan();
  }, [publicCode]);

  return null;
}
