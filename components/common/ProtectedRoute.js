"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../hooks/useAuth";
import PageSkeleton from "./PageSkeleton";
export default function ProtectedRoute({ children, variant = "card" }) {
const { user, loading } = useAuth();
const router = useRouter();
useEffect(() => {
if (!loading && !user) router.replace("/login");
}, [loading, user, router]);
if (loading) {
return <PageSkeleton variant={variant} />;
}
if (!user) return null;
return children;
}
