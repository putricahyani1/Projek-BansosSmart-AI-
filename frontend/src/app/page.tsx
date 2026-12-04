"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
    } else if (user.role === "Admin") {
      router.replace("/admin/dashboard");
    } else {
      router.replace("/petugas/dashboard");
    }
  }, [user, loading, router]);

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center">
      <p className="font-body-md text-on-surface-variant">
        Mengarahkan ke portal BansosSmart AI...
      </p>
    </div>
  );
}

