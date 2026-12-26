// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";

export type LocaleCode = "en" | "en-IN" | "hi" | "de" | "es" | "fr" | "ja";

export interface LocaleOption {
  code: LocaleCode;
  shortLabel: string;
  label: string;
  htmlLang: string;
}

export const SUPPORTED_LOCALES: LocaleOption[] = [
  { code: "en", shortLabel: "EN", label: "English (United States)", htmlLang: "en-US" },
  { code: "en-IN", shortLabel: "EN-IN", label: "English (India)", htmlLang: "en-IN" },
  { code: "hi", shortLabel: "HI", label: "हिन्दी (भारत)", htmlLang: "hi-IN" },
  { code: "de", shortLabel: "DE", label: "Deutsch (Deutschland)", htmlLang: "de-DE" },
  { code: "es", shortLabel: "ES", label: "Español (España)", htmlLang: "es-ES" },
  { code: "fr", shortLabel: "FR", label: "Français (France)", htmlLang: "fr-FR" },
  { code: "ja", shortLabel: "JA", label: "日本語 (日本)", htmlLang: "ja-JP" },
];

export interface PublicCopyStrings {
  nav: {
    solutions: string;
    industries: string;
    platform: string;
    company: string;
    signIn: string;
    bookDemo: string;
    seeOverview: string;
    dashboard: string;
    appearance: string;
    language: string;
  };
  hero: {
    title: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    bannerText: string;
    bannerAction: string;
    statement: string;
  };
  sections: {
    workbenchTitle: string;
    workbenchSubtitle: string;
    solutionsTitle: string;
    solutionsSubtitle: string;
    allSolutions: string;
    dualLeftTag: string;
    dualLeftTitle: string;
    dualLeftCta: string;
    dualRightTag: string;
    dualRightTitle: string;
    dualRightCta: string;
    industriesTitle: string;
    allIndustries: string;
    architectureTitle: string;
    proofTitle: string;
    engagementTitle: string;
    faqTitle: string;
    closingTitle: string;
    closingSubtitle: string;
    closingPrimaryCta: string;
    closingSecondaryCta: string;
  };
}

const EN_COPY: PublicCopyStrings = {
  nav: {
    solutions: "Solutions",
    industries: "Industries",
    platform: "Platform",
    company: "Company",
    signIn: "Sign In",
    bookDemo: "Book a Demo",
    seeOverview: "See overview",
    dashboard: "Dashboard",
    appearance: "Theme",
    language: "Language",
  },
  hero: {
    title: "Governed AI Agents for Enterprise Operations.",
    subtitle:
      "RATVIC helps enterprises automate complex business workflows across finance, procurement, manufacturing, logistics and supply chains with intelligent AI agents, deterministic execution and human oversight.",
    primaryCta: "Explore the Platform",
    secondaryCta: "Book a Demo",
    bannerText: "Featured Use Case: Three-way invoice & PO reconciliation verified in Rust",
    bannerAction: "Inspect Invoice & PO Engine",
    statement:
      "RATVIC AgentOS is one governed AI platform—combining reusable agents, workflow orchestration, and document intelligence with deterministic validation and full auditability.",
  },
  sections: {
    workbenchTitle: "Featured Use Case: Invoice & PO Reconciliation",
    workbenchSubtitle:
      "RATVIC AgentOS extracts supplier PDFs into typed schemas while exact Rust decimal validation catches price, quantity, and tax variances before human sign-off.",
    solutionsTitle: "Operational safeguards built around strict controls",
    solutionsSubtitle:
      "Auditable controls across AI agents, document pipelines, procurement rules, and approval gates.",
    allSolutions: "All Solutions",
    dualLeftTag: "Finance & Procurement",
    dualLeftTitle: "Deterministic matching for reconciliation teams",
    dualLeftCta: "Inspect Reconciliation",
    dualRightTag: "Enterprise Operations",
    dualRightTitle: "RATVIC AgentOS across your ERP stack",
    dualRightCta: "Book a Demo",
    industriesTitle: "One governed AI platform across six core industries",
    allIndustries: "View industries",
    architectureTitle: "RATVIC AgentOS architecture",
    proofTitle: "Demonstrations and reference blueprints",
    engagementTitle: "How an engagement works",
    faqTitle: "Architecture & security FAQ",
    closingTitle: "Bring governed AI to critical operations",
    closingSubtitle:
      "Scope an AgentOS workflow pilot or evaluate invoice and PO reconciliation rules against sample packets.",
    closingPrimaryCta: "Book a Demo",
    closingSecondaryCta: "Contact RATVIC",
  },
};

const TRANSLATIONS: Record<LocaleCode, PublicCopyStrings> = {
  en: EN_COPY,
  "en-IN": {
    ...EN_COPY,
    hero: {
      ...EN_COPY.hero,
      bannerText: "Match purchase orders, GRNs, and GST invoices automatically with exact math and human approval",
    },
  },
  hi: {
    nav: {
      solutions: "समाधान",
      industries: "उद्योग",
      platform: "प्लेटफ़ॉर्म",
      company: "कंपनी",
      signIn: "साइन इन",
      bookDemo: "डेमो बुक करें",
      seeOverview: "अवलोकन देखें",
      dashboard: "डैशबोर्ड",
      appearance: "थीम",
      language: "भाषा",
    },
    hero: {
      title: "एंटरप्राइज संचालन को सत्यापन योग्य बनाएं",
      subtitle:
        "खरीद, वित्त, विनिर्माण और सप्लाई चेन के लिए AI एजेंट और नियतात्मक (Deterministic) वर्कफ़्लो सिस्टम।",
      primaryCta: "टेक्निकल डेमो बुक करें",
      secondaryCta: "समाधान देखें",
      bannerText: "Rust और PostgreSQL RLS द्वारा सत्यापित 3-वे PO और चालान मिलान",
      bannerAction: "जांचें",
      statement:
        "RATVIC हमारा नियंत्रित संचालन प्लेटफ़ॉर्म है, जो एंटरप्राइज वर्कफ़्लो को सटीक और ऑडिट करने योग्य बनाता है।",
    },
    sections: {
      workbenchTitle: "चालान और PO वर्कबेंच",
      workbenchSubtitle:
        "AI अनस्ट्रक्चर्ड PDF को JSON स्कीमा में बदलता है। Rust इंजन मानव अनुमोदन से पहले हर SKU, टैक्स और टॉलरेंस की सटीक गणना करता है।",
      solutionsTitle: "सख्त नियंत्रणों पर आधारित परिचालन सुरक्षा",
      solutionsSubtitle:
        "दस्तावेज़ पाइपलाइन, खरीद नियम और अनुमोदन कतारों को ऑडिट-तैयार सिस्टम में जोड़ें।",
      allSolutions: "सभी समाधान",
      dualLeftTag: "वित्त और संचालन के लिए",
      dualLeftTitle: "रीकंसिलिएशन टीमों के लिए सटीक मिलान",
      dualLeftCta: "समाधान देखें",
      dualRightTag: "इंजीनियरिंग टीमों के लिए",
      dualRightTitle: "आपके ERP पर पूर्ण-स्टैक नियंत्रण",
      dualRightCta: "टेक्निकल डेमो बुक करें",
      industriesTitle: "भौतिक सप्लाई चेन और वित्तीय नियंत्रण के लिए निर्मित",
      allIndustries: "उद्योग देखें",
      architectureTitle: "प्रोडक्शन कोड में लागू इंजीनियरिंग आर्किटेक्चर",
      proofTitle: "उत्पाद डेमो, संदर्भ आर्किटेक्चर और सुरक्षा नोट्स",
      engagementTitle: "प्रारंभिक तकनीकी जुड़ाव कैसे काम करता है",
      faqTitle: "आर्किटेक्चर, सुरक्षा और पायलट FAQ",
      closingTitle: "अपने सबसे महत्वपूर्ण वर्कफ़्लो को नियंत्रण में लाएं",
      closingSubtitle:
        "अपने व्यवसाय के लिए आवश्यक वर्कफ़्लो, एकीकरण और नियंत्रणों पर तकनीकी बातचीत से शुरुआत करें।",
      closingPrimaryCta: "टेक्निकल डेमो बुक करें",
      closingSecondaryCta: "RATVIC से संपर्क करें",
    },
  },
  de: {
    nav: {
      solutions: "Lösungen",
      industries: "Branchen",
      platform: "Plattform",
      company: "Unternehmen",
      signIn: "Anmelden",
      bookDemo: "Demo buchen",
      seeOverview: "Übersicht ansehen",
      dashboard: "Dashboard",
      appearance: "Design",
      language: "Sprache",
    },
    hero: {
      title: "Unternehmensabläufe überprüfbar machen",
      subtitle:
        "KI-Agenten und deterministische Workflow-Systeme für Einkauf, Finanzen, Fertigung und Lieferketten.",
      primaryCta: "Technische Demo buchen",
      secondaryCta: "Lösungen entdecken",
      bannerText: "Festkomma-Rechnungs- & Bestellabgleich mit Rust & PostgreSQL RLS",
      bannerAction: "Prüfen",
      statement:
        "RATVIC ist unsere kontrollierte Betriebsplattform für automatisierte Prozesse mit nachvollziehbarer Prüfung.",
    },
    sections: {
      workbenchTitle: "Rechnungs- & Bestell-Workbench",
      workbenchSubtitle:
        "Dokumentenextraktion überführt PDFs in typisierte Schemata. Rust-Festkommaarithmetik prüft jede Position vor der menschlichen Freigabe.",
      solutionsTitle: "Betriebliche Kontrollen ohne Kompromisse",
      solutionsSubtitle:
        "Verbinden Sie Dokumentenpipelines, Prüfregeln und Freigabewarteschlangen mit lückenlosen Audit-Logs.",
      allSolutions: "Alle Lösungen",
      dualLeftTag: "Für Finanz- & Betriebsteams",
      dualLeftTitle: "Deterministischer Abgleich für Einkauf & AP",
      dualLeftCta: "Lösungen entdecken",
      dualRightTag: "Für Engineering-Teams",
      dualRightTitle: "Volle Architekturkontrolle über Ihr ERP",
      dualRightCta: "Technische Demo buchen",
      industriesTitle: "Entwickelt für Lieferketten und Finanzkontrolle",
      allIndustries: "Branchen ansehen",
      architectureTitle: "Produktionsreife Systemarchitektur & Sicherheit",
      proofTitle: "Live-Demos, Referenzarchitekturen & Sicherheitsnotizen",
      engagementTitle: "Ablauf einer ersten technischen Einführung",
      faqTitle: "Architektur-, Sicherheits- & Pilot-FAQ",
      closingTitle: "Bringen Sie Kontrolle in Ihre wichtigsten Workflows",
      closingSubtitle:
        "Beginnen Sie mit einem technischen Gespräch über die Integrationen und Kontrollen Ihres Unternehmens.",
      closingPrimaryCta: "Technische Demo buchen",
      closingSecondaryCta: "RATVIC kontaktieren",
    },
  },
  es: {
    nav: {
      solutions: "Soluciones",
      industries: "Industrias",
      platform: "Plataforma",
      company: "Empresa",
      signIn: "Iniciar sesión",
      bookDemo: "Reservar demo",
      seeOverview: "Ver resumen",
      dashboard: "Panel",
      appearance: "Tema",
      language: "Idioma",
    },
    hero: {
      title: "Haz verificables las operaciones empresariales",
      subtitle:
        "Agentes de IA y flujos deterministas para compras, finanzas, manufactura y cadenas de suministro.",
      primaryCta: "Reservar demo técnica",
      secondaryCta: "Explorar soluciones",
      bannerText: "Conciliación de facturas y órdenes de compra verificada en Rust y PostgreSQL RLS",
      bannerAction: "Inspeccionar",
      statement:
        "RATVIC es nuestra plataforma operativa gobernada para automatizar flujos críticos con verificación determinista.",
    },
    sections: {
      workbenchTitle: "Mesa de Conciliación de Facturas y OC",
      workbenchSubtitle:
        "La extracción convierte PDFs en esquemas tipados. La aritmética fija en Rust verifica cada SKU antes de la aprobación humana.",
      solutionsTitle: "Controles operativos con reglas deterministas",
      solutionsSubtitle:
        "Conecta extracción documental, tolerancias de compra y colas de aprobación con auditoría completa.",
      allSolutions: "Todas las soluciones",
      dualLeftTag: "Para Finanzas y Operaciones",
      dualLeftTitle: "Conciliación determinista para equipos de AP",
      dualLeftCta: "Explorar soluciones",
      dualRightTag: "Para Equipos de Ingeniería",
      dualRightTitle: "Control integral sobre tu ERP",
      dualRightCta: "Reservar demo técnica",
      industriesTitle: "Diseñado para cadenas de suministro y control financiero",
      allIndustries: "Ver industrias",
      architectureTitle: "Arquitectura de ingeniería en código de producción",
      proofTitle: "Demostraciones, arquitecturas de referencia y seguridad",
      engagementTitle: "Cómo funciona una evaluación técnica inicial",
      faqTitle: "Preguntas frecuentes de arquitectura y piloto",
      closingTitle: "Lleva el control a tus flujos más críticos",
      closingSubtitle:
        "Inicia una conversación técnica sobre las integraciones y controles que necesita tu operación.",
      closingPrimaryCta: "Reservar demo técnica",
      closingSecondaryCta: "Contactar a RATVIC",
    },
  },
  fr: {
    nav: {
      solutions: "Solutions",
      industries: "Secteurs",
      platform: "Plateforme",
      company: "Entreprise",
      signIn: "Connexion",
      bookDemo: "Demander une démo",
      seeOverview: "Voir l’aperçu",
      dashboard: "Tableau de bord",
      appearance: "Thème",
      language: "Langue",
    },
    hero: {
      title: "Rendez vos opérations d’entreprise vérifiables",
      subtitle:
        "Agents d’IA et systèmes de workflow déterministes pour achats, finance, industrie et supply chain.",
      primaryCta: "Réserver une démo technique",
      secondaryCta: "Explorer les solutions",
      bannerText: "Rapprochement factures et commandes vérifié par Rust et PostgreSQL RLS",
      bannerAction: "Inspecter",
      statement:
        "RATVIC est notre plateforme d’opérations gouvernée permettant d’automatiser avec une vérification déterministe.",
    },
    sections: {
      workbenchTitle: "Atelier de Rapprochement Factures & Commandes",
      workbenchSubtitle:
        "L’extraction structure les PDF fournisseurs en JSON typé. Le calcul décimal fixe en Rust valide chaque ligne avant approbation humaine.",
      solutionsTitle: "Des garde-fous construits autour de contrôles stricts",
      solutionsSubtitle:
        "Reliez pipelines documentaires, règles d’achats et files de validation avec une traçabilité SHA-256.",
      allSolutions: "Toutes les solutions",
      dualLeftTag: "Pour la Finance & Opérations",
      dualLeftTitle: "Rapprochement déterministe pour équipes comptables",
      dualLeftCta: "Explorer les solutions",
      dualRightTag: "Pour les Équipes d’Ingénierie",
      dualRightTitle: "Contrôle complet connecté à votre ERP",
      dualRightCta: "Réserver une démo technique",
      industriesTitle: "Conçu pour la supply chain et le contrôle financier",
      allIndustries: "Voir les secteurs",
      architectureTitle: "Architecture et sécurité implémentées en production",
      proofTitle: "Démonstrations, architectures de référence et notes techniques",
      engagementTitle: "Déroulement d’un premier engagement technique",
      faqTitle: "FAQ architecture, sécurité et pilote",
      closingTitle: "Reprenez le contrôle de vos workflows critiques",
      closingSubtitle:
        "Échangez avec nos ingénieurs sur les workflows, intégrations et contrôles requis pour votre activité.",
      closingPrimaryCta: "Réserver une démo technique",
      closingSecondaryCta: "Contacter RATVIC",
    },
  },
  ja: {
    nav: {
      solutions: "ソリューション",
      industries: "業界",
      platform: "プラットフォーム",
      company: "企業情報",
      signIn: "サインイン",
      bookDemo: "デモを予約",
      seeOverview: "概要を見る",
      dashboard: "ダッシュボード",
      appearance: "テーマ",
      language: "言語",
    },
    hero: {
      title: "企業の業務プロセスを検証可能に",
      subtitle:
        "調達・財務・製造・サプライチェーン向けのAIエージェントおよび決定的ワークフローシステム。",
      primaryCta: "技術デモを予約",
      secondaryCta: "ソリューションを見る",
      bannerText: "Rust固定小数点演算とPostgreSQL RLSによる3点照合（PO・検収・請求書）",
      bannerAction: "確認",
      statement:
        "RATVICは、決定的な検証と人間の承認ゲートで重要業務を自動化するガバナンス基盤です。",
    },
    sections: {
      workbenchTitle: "請求書・発注書 照合ワークベンチ",
      workbenchSubtitle:
        "構造化抽出でPDFを型付きJSONに変換し、Rustの固定小数点演算ですべての明細と税額を人の承認前に検証します。",
      solutionsTitle: "厳格な統制に基づく業務セーフガード",
      solutionsSubtitle:
        "ドキュメント処理、購買ルール、承認キューを完全な監査ログ付きで統合します。",
      allSolutions: "すべてのソリューション",
      dualLeftTag: "財務・運用チーム向け",
      dualLeftTitle: "経理・購買のための決定的マッチング",
      dualLeftCta: "ソリューションを見る",
      dualRightTag: "エンジニアリング向け",
      dualRightTitle: "ERP全体にわたるフルスタック統制",
      dualRightCta: "技術デモを予約",
      industriesTitle: "サプライチェーンと財務統制のための設計",
      allIndustries: "業界別を見る",
      architectureTitle: "本番コードに実装された技術アーキテクチャ",
      proofTitle: "製品デモ・リファレンス構成・セキュリティ資料",
      engagementTitle: "初期技術導入のプロセス",
      faqTitle: "アーキテクチャ・セキュリティ・パイロットFAQ",
      closingTitle: "最重要ワークフローに確かな統制を",
      closingSubtitle:
        "業務に必要なワークフロー、ERP連携、承認統制についてエンジニアと技術相談を始めましょう。",
      closingPrimaryCta: "技術デモを予約",
      closingSecondaryCta: "お問い合わせ",
    },
  },
};

const LOCALE_COOKIE = "ratvic_locale";
const LOCALE_EVENT = "ratvic-locale-change";

export function readLocalePreference(): LocaleCode {
  if (typeof document === "undefined") return "en";
  const match = document.cookie.match(/(?:^|;\s*)ratvic_locale=([^;]+)/);
  const raw = match?.[1] ? decodeURIComponent(match[1]) : "";
  if (SUPPORTED_LOCALES.some((l) => l.code === raw)) {
    return raw as LocaleCode;
  }
  return "en";
}

export function writeLocalePreference(code: LocaleCode): void {
  const opt = SUPPORTED_LOCALES.find((l) => l.code === code) || SUPPORTED_LOCALES[0];
  if (typeof document !== "undefined") {
    document.documentElement.lang = opt.htmlLang;
    const isProdDomain =
      typeof window !== "undefined" &&
      (window.location.hostname === "ratvic.in" || window.location.hostname.endsWith(".ratvic.in"));
    const domainAttr = isProdDomain ? "; Domain=.ratvic.in; Secure" : "";
    document.cookie = `${LOCALE_COOKIE}=${encodeURIComponent(opt.code)}; Path=/; Max-Age=31536000; SameSite=Lax${domainAttr}`;
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(LOCALE_EVENT, { detail: opt.code }));
  }
}

export function usePublicLocale(): {
  locale: LocaleCode;
  localeOption: LocaleOption;
  copy: PublicCopyStrings;
  setLocale: (next: LocaleCode) => void;
} {
  const [locale, setLocaleState] = useState<LocaleCode>(() => readLocalePreference());

  useEffect(() => {
    const sync = () => {
      const current = readLocalePreference();
      setLocaleState(current);
      const opt = SUPPORTED_LOCALES.find((l) => l.code === current);
      if (opt && typeof document !== "undefined") {
        document.documentElement.lang = opt.htmlLang;
      }
    };
    sync();
    window.addEventListener(LOCALE_EVENT, sync);
    return () => window.removeEventListener(LOCALE_EVENT, sync);
  }, []);

  const setLocale = (next: LocaleCode) => {
    setLocaleState(next);
    writeLocalePreference(next);
  };

  const localeOption = SUPPORTED_LOCALES.find((l) => l.code === locale) || SUPPORTED_LOCALES[0];
  const copy = TRANSLATIONS[locale] || TRANSLATIONS.en;

  return { locale, localeOption, copy, setLocale };
}
