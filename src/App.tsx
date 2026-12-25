import { useEffect, type ReactNode } from "react";
import { Layout } from "./components/Layout";
import { categoryById, categoryByPath } from "./data/categories";
import { useRoute } from "./lib/router";
import { AIHubPage } from "./pages/AIHub";
import { AlternativesPage } from "./pages/Alternatives";
import { CategoryPage } from "./pages/Category";
import { CollectionsPage } from "./pages/Collections";
import { ComparePage } from "./pages/Compare";
import { DetailPage } from "./pages/Detail";
import { DownloadsPage } from "./pages/Downloads";
import { ExplorePage } from "./pages/Explore";
import { GamesPage } from "./pages/Games";
import { GitHubPage } from "./pages/GitHubPage";
import { HealthPage } from "./pages/Health";
import { HomePage } from "./pages/Home";
import { HuggingFacePage } from "./pages/HuggingFacePage";
import { PS4Page, PS5Page } from "./pages/PlayStation";
import { PromptsPage } from "./pages/Prompts";
import { SearchPage } from "./pages/Search";
import { SourcesPage } from "./pages/Sources";
import { AboutPage, NotFoundPage, PrivacyPage, SubmitPage, TermsPage } from "./pages/Static";
import { StorePage } from "./pages/Store";
import { ToolkitPage } from "./pages/Toolkit";
import { TrendingPage } from "./pages/Trending";
import { VaultPage } from "./pages/Vault";

const STATIC_PAGES: Record<string, () => ReactNode> = {
  "/about": AboutPage,
  "/submit": SubmitPage,
  "/privacy": PrivacyPage,
  "/terms": TermsPage,
};

const PAGES: Record<string, () => ReactNode> = {
  "/": HomePage,
  "/explore": ExplorePage,
  "/trending": TrendingPage,
  "/ai": AIHubPage,
  "/store": StorePage,
  "/games": GamesPage,
  "/playstation": PS5Page,
  "/ps4": PS4Page,
  "/ps5": PS5Page,
  "/collections": CollectionsPage,
  "/sources": SourcesPage,
  "/prompts": PromptsPage,
  "/toolkit": ToolkitPage,
  "/downloads": DownloadsPage,
  "/compare": ComparePage,
  "/alternatives": AlternativesPage,
  "/health": HealthPage,
  "/vault": VaultPage,
  "/saved": VaultPage,
};

export function App() {
  const route = useRoute();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [route.path]);

  let page: ReactNode;

  if (PAGES[route.path]) {
    const Page = PAGES[route.path];
    page = <Page />;
  } else if (route.path === "/search") page = <SearchPage route={route} />;
  else if (route.path === "/github") page = <GitHubPage route={route} />;
  else if (route.path === "/huggingface") page = <HuggingFacePage route={route} />;
  else if (STATIC_PAGES[route.path]) {
    const StaticPage = STATIC_PAGES[route.path];
    page = <StaticPage />;
  } else if (route.segments[0] === "r" && route.segments.length >= 2) {
    page = <DetailPage source={route.segments[1]} id={route.segments.slice(2).join("/")} />;
  } else {
    const category =
      categoryByPath[route.path] ??
      (route.path === "/cybersecurity" ? categoryById.hacking : undefined);
    page =
      category && category.id !== "huggingface" ? <CategoryPage category={category} /> : <NotFoundPage />;
  }

  return <Layout>{page}</Layout>;
}
