import { useEffect, type ComponentType, type ReactNode } from "react";
import { Layout } from "./components/Layout";
import { categoryById, categoryByPath } from "./data/categories";
import { useRoute } from "./lib/router";
import { HomePage } from "./pages/Home";
import { AIHubPage as AIHubPage } from "./pages/AIHub";
import { DealsPage as DealsPage } from "./pages/Deals";
import { OpenSourceAppsPage as OpenSourceAppsPage } from "./pages/OpenSourceApps";
import { AlternativesPage as AlternativesPage } from "./pages/Alternatives";
import { CategoryPage as CategoryPage } from "./pages/Category";
import { CollectionsPage as CollectionsPage } from "./pages/Collections";
import { ComparePage as ComparePage } from "./pages/Compare";
import { DetailPage as DetailPage } from "./pages/Detail";
import { DownloadsPage as DownloadsPage } from "./pages/Downloads";
import { ExplorePage as ExplorePage } from "./pages/Explore";
import { GamesPage as GamesPage } from "./pages/Games";
import { GitHubPage as GitHubPage } from "./pages/GitHubPage";
import { HealthPage as HealthPage } from "./pages/Health";
import { HuggingFacePage as HuggingFacePage } from "./pages/HuggingFacePage";
import { PromptsPage as PromptsPage } from "./pages/Prompts";
import { SearchPage as SearchPage } from "./pages/Search";
import { SourcesPage as SourcesPage } from "./pages/Sources";
import { StorePage as StorePage } from "./pages/Store";
import { ToolkitPage as ToolkitPage } from "./pages/Toolkit";
import { TrendingPage as TrendingPage } from "./pages/Trending";
import { VaultPage as VaultPage } from "./pages/Vault";
import { PS4Page as PS4Page } from "./pages/PlayStation";
import { PS5Page as PS5Page } from "./pages/PlayStation";
import { AboutPage as AboutPage } from "./pages/Static";
import { SubmitPage as SubmitPage } from "./pages/Static";
import { PrivacyPage as PrivacyPage } from "./pages/Static";
import { TermsPage as TermsPage } from "./pages/Static";
import { NotFoundPage as NotFoundPage } from "./pages/Static";


const STATIC_PAGES: Record<string, ComponentType> = {
  "/about": AboutPage,
  "/submit": SubmitPage,
  "/privacy": PrivacyPage,
  "/terms": TermsPage,
};

const PAGES: Record<string, ComponentType> = {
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
  "/deals": DealsPage,
  "/opensource-apps": OpenSourceAppsPage,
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

  return (
    <Layout>
      {page}
    </Layout>
  );
}
