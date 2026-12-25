import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Lang = "en" | "fr" | "ar";

const en = {
  "nav.home": "Home",
  "nav.explore": "Explore",
  "nav.search": "Search",
  "nav.trending": "Trending",
  "nav.ai": "AI Discovery",
  "nav.store": "App Store",
  "nav.prompts": "Prompts",
  "nav.vault": "Vault",
  "nav.toolkit": "Toolkit",
  "nav.downloads": "Downloads",
  "nav.compare": "Compare",
  "nav.alternatives": "Alternatives",
  "nav.categories": "Categories",
  "nav.github": "GitHub",
  "nav.huggingface": "Hugging Face",
  "nav.more": "More",
  "nav.about": "About",
  "nav.submit": "Submit",
  "nav.privacy": "Privacy",
  "nav.terms": "Terms",
  "nav.health": "Health",
  "nav.apps": "Apps",
  "nav.games": "Games",
  "nav.ps4": "PS4 Homebrew",
  "nav.library": "Library",
  "nav.collections": "Collections",
  "nav.sources": "Sources",
  "nav.recent": "Recently viewed",
  "snow.ground": "Accumulated snow",
  "snow.hint": "Snow is piling up below — drag it to shape drifts, tap it to build a snowman.",
  "snow.build": "Build snowman",
  "snow.melt": "Melt",
  "snow.done": "Snowman done",
  "snow.need": "Not enough snow yet — let it pile up a little more.",

  "action.search": "Search",
  "action.viewAll": "View all",
  "action.save": "Save",
  "action.saved": "Saved",
  "action.copy": "Copy",
  "action.copied": "Copied",
  "action.close": "Close",
  "action.retry": "Try again",
  "action.clear": "Clear",
  "action.filters": "Filters",
  "action.all": "All",
  "action.menu": "Menu",
  "action.theme": "Toggle theme",
  "action.language": "Language",
  "action.install": "Install app",
  "action.reload": "Reload",
  "action.compare": "Compare",
  "action.open": "Open",
  "action.cancel": "Cancel",
  "action.delete": "Delete",
  "action.create": "Create",
  "action.rename": "Rename",
  "action.copyLink": "Copy link",
  "action.copyCode": "Copy command",

  "state.loading": "Loading",
  "state.nothing": "Nothing here yet",
  "state.noResults": "No results",
  "state.noResultsBody": "Try a broader term, or clear a filter.",
  "state.offline": "You are offline. Cached pages and saved items still work.",
  "state.online": "Back online.",
  "state.error": "Something went wrong",
  "state.update": "A new version is available.",
  "state.updateAction": "Reload to update",

  "home.eyebrow": "OpenVault V3 · Discover. Explore. Build.",
  "home.title": "Everything you need to build something extraordinary.",
  "home.subtitle":
    "Discover open-source projects, AI models, developer tools, prompts, applications, and resources in one place.",
  "home.searchPlaceholder": "Search projects, models, apps, prompts…",
  "home.popular": "Popular right now",
  "home.trending": "Trending today",
  "home.trendingNote": "Ranked by stars, downloads and likes reported at the last snapshot.",
  "home.models": "Popular AI models",
  "home.modelsNote": "Most downloaded models on the Hugging Face Hub.",
  "home.openSource": "Featured open source",
  "home.openSourceNote": "Widely used repositories worth knowing.",
  "home.essentials": "Developer essentials",
  "home.essentialsNote": "Tools, references and things that save an afternoon.",
  "home.agents": "Agent skills",
  "home.agentsNote": "Agent frameworks, MCP servers and reusable skills.",
  "home.hub": "Hugging Face discoveries",
  "home.hubNote": "Datasets and Spaces from the public Hub.",
  "home.updated": "Recently updated",
  "home.updatedNote": "Fresh upstream changes across the index.",
  "home.apps": "Featured applications",
  "home.appsNote": "Open-source desktop and mobile apps, linked to their official source.",
  "home.collections": "Featured collections",
  "home.collectionsNote": "Small, hand-picked starting points.",
  "home.statsResources": "Indexed resources",
  "home.statsRepos": "GitHub repositories",
  "home.statsHub": "Hub entries",
  "home.statsCategories": "Curated categories",

  "shell.skip": "Skip to content",
  "shell.search": "Search everything",
  "shell.footerNote":
    "OpenVault is a static, community-driven index. Metadata belongs to the original authors and projects.",
  "shell.snapshot": "Data snapshot",
  "shell.noSnapshot": "Data snapshot pending",
  "shell.offline": "Offline",
  "shell.beta": "V3",

  "labels.resources": "resources",
  "labels.results": "results",
  "labels.source": "Source",
  "labels.license": "License",
  "labels.stars": "Stars",
  "labels.downloads": "Downloads",
  "labels.updated": "Updated",
  "labels.category": "Category",
  "labels.platforms": "Platforms",
  "labels.version": "Latest version",
  "labels.copyPrompt": "Copy prompt",
  "labels.playground": "Playground",
} as const;

export type TranslationKey = keyof typeof en;

const fr: Record<TranslationKey, string> = {
  "nav.home": "Accueil",
  "nav.explore": "Explorer",
  "nav.search": "Recherche",
  "nav.trending": "Tendances",
  "nav.ai": "Découverte IA",
  "nav.store": "App Store",
  "nav.prompts": "Prompts",
  "nav.vault": "Coffre",
  "nav.toolkit": "Outils",
  "nav.downloads": "Téléchargements",
  "nav.compare": "Comparer",
  "nav.alternatives": "Alternatives",
  "nav.categories": "Catégories",
  "nav.github": "GitHub",
  "nav.huggingface": "Hugging Face",
  "nav.more": "Plus",
  "nav.about": "À propos",
  "nav.submit": "Proposer",
  "nav.privacy": "Confidentialité",
  "nav.terms": "Conditions",
  "nav.health": "Santé",
  "nav.apps": "Applications",
  "nav.games": "Jeux",
  "nav.ps4": "PS4 Homebrew",
  "nav.library": "Bibliothèque",
  "nav.collections": "Collections",
  "nav.sources": "Sources",
  "nav.recent": "Vus récemment",
  "snow.ground": "Neige accumulée",
  "snow.hint": "La neige s'accumule en bas — glissez pour former des congères, touchez pour construire un bonhomme de neige.",
  "snow.build": "Bonhomme de neige",
  "snow.melt": "Fondre",
  "snow.done": "Terminé",
  "snow.need": "Pas encore assez de neige — laissez-la s'accumuler un peu plus.",

  "action.search": "Rechercher",
  "action.viewAll": "Tout voir",
  "action.save": "Enregistrer",
  "action.saved": "Enregistré",
  "action.copy": "Copier",
  "action.copied": "Copié",
  "action.close": "Fermer",
  "action.retry": "Réessayer",
  "action.clear": "Effacer",
  "action.filters": "Filtres",
  "action.all": "Tout",
  "action.menu": "Menu",
  "action.theme": "Changer de thème",
  "action.language": "Langue",
  "action.install": "Installer l’application",
  "action.reload": "Recharger",
  "action.compare": "Comparer",
  "action.open": "Ouvrir",
  "action.cancel": "Annuler",
  "action.delete": "Supprimer",
  "action.create": "Créer",
  "action.rename": "Renommer",
  "action.copyLink": "Copier le lien",
  "action.copyCode": "Copier la commande",

  "state.loading": "Chargement",
  "state.nothing": "Rien pour le moment",
  "state.noResults": "Aucun résultat",
  "state.noResultsBody": "Essayez un terme plus large ou retirez un filtre.",
  "state.offline": "Vous êtes hors ligne. Les pages en cache et les favoris restent disponibles.",
  "state.online": "Connexion rétablie.",
  "state.error": "Une erreur est survenue",
  "state.update": "Une nouvelle version est disponible.",
  "state.updateAction": "Recharger pour mettre à jour",

  "home.eyebrow": "OpenVault V3 · Découvrir. Explorer. Créer.",
  "home.title": "Tout ce qu’il faut pour construire quelque chose d’extraordinaire.",
  "home.subtitle":
    "Découvrez des projets open source, des modèles IA, des outils pour développeurs, des prompts, des applications et des ressources au même endroit.",
  "home.searchPlaceholder": "Rechercher projets, modèles, applications, prompts…",
  "home.popular": "Populaire en ce moment",
  "home.trending": "Tendances du jour",
  "home.trendingNote": "Classé par étoiles, téléchargements et mentions du dernier instantané.",
  "home.models": "Modèles IA populaires",
  "home.modelsNote": "Les modèles les plus téléchargés du Hugging Face Hub.",
  "home.openSource": "Open source à la une",
  "home.openSourceNote": "Des dépôts très utilisés qui valent la peine.",
  "home.essentials": "Essentiels du développeur",
  "home.essentialsNote": "Outils, références et raccourcis qui font gagner du temps.",
  "home.agents": "Compétences d’agents",
  "home.agentsNote": "Frameworks d’agents, serveurs MCP et compétences réutilisables.",
  "home.hub": "Découvertes Hugging Face",
  "home.hubNote": "Jeux de données et Spaces du Hub public.",
  "home.updated": "Récemment mis à jour",
  "home.updatedNote": "Les dernières modifications de l’index.",
  "home.apps": "Applications à la une",
  "home.appsNote": "Applications open source, liées à leur source officielle.",
  "home.collections": "Collections à la une",
  "home.collectionsNote": "De petits points de départ choisis à la main.",
  "home.statsResources": "Ressources indexées",
  "home.statsRepos": "Dépôts GitHub",
  "home.statsHub": "Entrées du Hub",
  "home.statsCategories": "Catégories",

  "shell.skip": "Aller au contenu",
  "shell.search": "Tout rechercher",
  "shell.footerNote":
    "OpenVault est un index statique communautaire. Les métadonnées appartiennent à leurs auteurs et projets.",
  "shell.snapshot": "Instantané des données",
  "shell.noSnapshot": "Instantané en attente",
  "shell.offline": "Hors ligne",
  "shell.beta": "V3",

  "labels.resources": "ressources",
  "labels.results": "résultats",
  "labels.source": "Source",
  "labels.license": "Licence",
  "labels.stars": "Étoiles",
  "labels.downloads": "Téléchargements",
  "labels.updated": "Mis à jour",
  "labels.category": "Catégorie",
  "labels.platforms": "Plateformes",
  "labels.version": "Dernière version",
  "labels.copyPrompt": "Copier le prompt",
  "labels.playground": "Bac à sable",
};

const ar: Record<TranslationKey, string> = {
  "nav.home": "الرئيسية",
  "nav.explore": "استكشف",
  "nav.search": "البحث",
  "nav.trending": "الرائج",
  "nav.ai": "اكتشاف الذكاء الاصطناعي",
  "nav.store": "متجر التطبيقات",
  "nav.prompts": "الأوامر",
  "nav.vault": "الخزنة",
  "nav.toolkit": "الأدوات",
  "nav.downloads": "التنزيلات",
  "nav.compare": "قارن",
  "nav.alternatives": "البدائل",
  "nav.categories": "الفئات",
  "nav.github": "GitHub",
  "nav.huggingface": "Hugging Face",
  "nav.more": "المزيد",
  "nav.about": "حول",
  "nav.submit": "أضف موردًا",
  "nav.privacy": "الخصوصية",
  "nav.terms": "الشروط",
  "nav.health": "الحالة",
  "nav.apps": "التطبيقات",
  "nav.games": "الألعاب",
  "nav.ps4": "PS4 Homebrew",
  "nav.library": "المكتبة",
  "nav.collections": "المجموعات",
  "nav.sources": "المصادر",
  "nav.recent": "شوهد مؤخرًا",
  "snow.ground": "الثلج المتراكم",
  "snow.hint": "الثلج يتجمع في الأسفل — اسحبه لتشكيل أكوام، واضغط عليه لبناء رجل ثلج.",
  "snow.build": "ابنِ رجل ثلج",
  "snow.melt": "ذوّب",
  "snow.done": "اكتمل",
  "snow.need": "ما زال الثلج قليلًا — دعه يتراكم أكثر بقليل.",

  "action.search": "بحث",
  "action.viewAll": "عرض الكل",
  "action.save": "حفظ",
  "action.saved": "محفوظ",
  "action.copy": "نسخ",
  "action.copied": "تم النسخ",
  "action.close": "إغلاق",
  "action.retry": "أعد المحاولة",
  "action.clear": "مسح",
  "action.filters": "عوامل التصفية",
  "action.all": "الكل",
  "action.menu": "القائمة",
  "action.theme": "تبديل السمة",
  "action.language": "اللغة",
  "action.install": "تثبيت التطبيق",
  "action.reload": "إعادة التحميل",
  "action.compare": "قارن",
  "action.open": "فتح",
  "action.cancel": "إلغاء",
  "action.delete": "حذف",
  "action.create": "إنشاء",
  "action.rename": "إعادة تسمية",
  "action.copyLink": "نسخ الرابط",
  "action.copyCode": "نسخ الأمر",

  "state.loading": "جارٍ التحميل",
  "state.nothing": "لا يوجد شيء بعد",
  "state.noResults": "لا توجد نتائج",
  "state.noResultsBody": "جرّب مصطلحًا أوسع أو أزل أحد عوامل التصفية.",
  "state.offline": "أنت غير متصل. الصفحات المخزنة والمحفوظات ما زالت تعمل.",
  "state.online": "عاد الاتصال.",
  "state.error": "حدث خطأ ما",
  "state.update": "يتوفر إصدار جديد.",
  "state.updateAction": "أعد التحميل للتحديث",

  "home.eyebrow": "OpenVault V3 · اكتشف. استكشف. ابنِ.",
  "home.title": "كل ما تحتاجه لبناء شيء استثنائي.",
  "home.subtitle":
    "اكتشف المشاريع مفتوحة المصدر ونماذج الذكاء الاصطناعي وأدوات المطورين والأوامر والتطبيقات والموارد في مكان واحد.",
  "home.searchPlaceholder": "ابحث عن مشاريع أو نماذج أو تطبيقات أو أوامر…",
  "home.popular": "الرائج الآن",
  "home.trending": "الرائج اليوم",
  "home.trendingNote": "مرتّب حسب النجوم والتنزيلات والإعجابات في آخر لقطة.",
  "home.models": "نماذج ذكاء اصطناعي شائعة",
  "home.modelsNote": "النماذج الأكثر تنزيلًا على Hugging Face Hub.",
  "home.openSource": "مفتوح المصدر مميّز",
  "home.openSourceNote": "مستودعات واسعة الاستخدام تستحق المعرفة.",
  "home.essentials": "أساسيات المطوّر",
  "home.essentialsNote": "أدوات ومراجع توفّر عليك وقتًا.",
  "home.agents": "مهارات الوكلاء",
  "home.agentsNote": "أطر الوكلاء وخوادم MCP والمهارات القابلة لإعادة الاستخدام.",
  "home.hub": "اكتشافات Hugging Face",
  "home.hubNote": "مجموعات بيانات ومساحات من Hub العام.",
  "home.updated": "حُدِّث حديثًا",
  "home.updatedNote": "أحدث التغييرات في الفهرس.",
  "home.apps": "تطبيقات مميّزة",
  "home.appsNote": "تطبيقات مفتوحة المصدر مرتبطة بمصدرها الرسمي.",
  "home.collections": "مجموعات مميّزة",
  "home.collectionsNote": "نقاط بداية صغيرة مختارة يدويًا.",
  "home.statsResources": "موارد مفهرسة",
  "home.statsRepos": "مستودعات GitHub",
  "home.statsHub": "مدخلات Hub",
  "home.statsCategories": "فئات",

  "shell.skip": "تخطَّ إلى المحتوى",
  "shell.search": "ابحث في كل شيء",
  "shell.footerNote": "OpenVault فهرس ثابت مجتمعي. البيانات الوصفية ملك لأصحابها.",
  "shell.snapshot": "لقطة البيانات",
  "shell.noSnapshot": "اللقطة قيد الانتظار",
  "shell.offline": "غير متصل",
  "shell.beta": "V3",

  "labels.resources": "موارد",
  "labels.results": "نتائج",
  "labels.source": "المصدر",
  "labels.license": "الترخيص",
  "labels.stars": "النجوم",
  "labels.downloads": "التنزيلات",
  "labels.updated": "آخر تحديث",
  "labels.category": "الفئة",
  "labels.platforms": "المنصات",
  "labels.version": "أحدث إصدار",
  "labels.copyPrompt": "نسخ الأمر",
  "labels.playground": "مساحة التجربة",
};

const DICTS: Record<Lang, Record<TranslationKey, string>> = { en, fr, ar };
export const LANGS: { id: Lang; label: string; native: string }[] = [
  { id: "en", label: "English", native: "English" },
  { id: "fr", label: "French", native: "Français" },
  { id: "ar", label: "Arabic", native: "العربية" },
];

const KEY = "openvault:lang";

function readLang(): Lang {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === "fr" || raw === "ar" || raw === "en") return raw;
  } catch {
    /* storage disabled */
  }
  return "en";
}

interface I18nValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  dir: "ltr" | "rtl";
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readLang);
  const dir: "ltr" | "rtl" = lang === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      /* ignore */
    }
  }, [lang, dir]);

  const setLang = useCallback((next: Lang) => setLangState(next), []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      let value = DICTS[lang][key] ?? en[key] ?? key;
      if (vars) {
        for (const [name, replacement] of Object.entries(vars)) {
          value = value.replaceAll(`{${name}}`, String(replacement));
        }
      }
      return value;
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t, dir }), [lang, setLang, t, dir]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}

/** Locale-aware short date. Falls back gracefully when the string is missing. */
export function formatDate(iso: string | undefined, lang: Lang): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(lang === "ar" ? "ar" : lang === "fr" ? "fr-FR" : "en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
