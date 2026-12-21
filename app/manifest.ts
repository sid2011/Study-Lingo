import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Study Lingo",
    short_name: "Study Lingo",
    description: "Standard 9 science lessons as a game",
    start_url: "/learn",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#22c55e",
    icons: [{ src: "/mascot.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
