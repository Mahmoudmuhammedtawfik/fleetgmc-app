import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Fleet GMC | إدارة حركة وأسطول المقاولات" },
      {
        name: "description",
        content: "نظام Fleet GMC لإدارة حركة وأسطول المقاولات: المأموريات، الصيانة، التراخيص، المخالفات، التأمين والتقارير.",
      },
      {
        name: "keywords",
        content: "إدارة الأسطول, حركة السيارات, صيانة السيارات, تقارير الأسطول, Fleet GMC",
      },
      { property: "og:title", content: "Fleet GMC | إدارة حركة وأسطول المقاولات" },
      {
        property: "og:description",
        content: "نظام متكامل لمتابعة أسطول المقاولات: مأموريات، صيانة، تراخيص، مخالفات وتقارير.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomeRedirect,
});

function HomeRedirect() {
  useEffect(() => {
    window.location.replace("/fleet.html");
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-foreground">نظام Fleet GMC لإدارة حركة وأسطول المقاولات</h1>
        <p className="mt-2 text-sm text-muted-foreground">جاري فتح نظام Fleet GMC…</p>
      </div>
    </main>
  );
}
