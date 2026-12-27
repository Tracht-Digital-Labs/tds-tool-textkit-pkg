import { defineToolPack, defineTool } from "@tracht-digital-labs/tds-tools-contract";

/** Text & link utilities: password generator, UTM link builder, text comparison. */
export default defineToolPack({
  id: "text",
  name: "Text & Links",
  version: "0.1.0",
  tools: [
    defineTool({
      id: "password-generator",
      slug: "passwort-generator",
      name: "Passwort-Generator",
      category: "security",
      description:
        "Sichere, zufällige Passwörter mit einstellbarer Länge und Zeichenauswahl, lokal im Browser, nichts verlässt das Gerät.",
      icon: "key",
      keywords: ["passwort", "password", "generator", "sicherheit", "zufällig"],
      component: "@tracht-digital-labs/tds-tool-textkit/tools/PasswordGenerator.astro",
      seo: {
        title: "Passwort-Generator, sichere Passwörter erstellen",
        description:
          "Kostenloser Passwort-Generator: sichere Zufallspasswörter mit einstellbarer Länge und Zeichenauswahl. Läuft komplett lokal im Browser.",
      },
    }),
    defineTool({
      id: "utm-builder",
      slug: "utm-link-generator",
      name: "UTM-Generator",
      category: "marketing",
      description:
        "UTM-Links für Kampagnen erstellen: utm_source, utm_medium und utm_campaign für Google Analytics & Co. setzen, mit Slug-Vorschau und Kopierfunktion.",
      icon: "link",
      keywords: ["utm generator", "utm builder", "utm link erstellen", "tracking link erstellen", "utm parameter", "kampagne", "tracking", "analytics"],
      component: "@tracht-digital-labs/tds-tool-textkit/tools/UtmBuilder.astro",
      seo: {
        title: "UTM-Generator: Tracking-Links kostenlos erstellen",
        description:
          "UTM-Generator für Tracking-Links: utm_source, utm_medium und utm_campaign setzen und den fertigen UTM-Link kopieren, für Google Analytics. Kostenlos im Browser.",
      },
    }),
    defineTool({
      id: "text-compare",
      slug: "texte-vergleichen",
      name: "Texte vergleichen",
      category: "content",
      description:
        "Zwei Fassungen eines Textes, Codes oder PDFs vergleichen: Unterschiede werden Wort für Wort markiert, nebeneinander oder untereinander, ohne Upload.",
      icon: "file-diff",
      keywords: ["texte vergleichen", "textvergleich", "unterschiede finden", "pdf vergleichen", "diff", "diff checker", "verträge vergleichen", "code vergleichen", "dateien vergleichen"],
      component: "@tracht-digital-labs/tds-tool-textkit/tools/TextCompare.astro",
      layout: "wide",
      seo: {
        title: "Texte vergleichen: Unterschiede online finden, auch PDF",
        description:
          "Texte vergleichen und Unterschiede finden: zwei Fassungen als Text, Code oder PDF einfügen, Änderungen Wort für Wort sehen. Kostenlos und ohne Upload.",
      },
    }),
  ],
  i18n: {
    de: { "text.password": "Passwort-Generator", "text.utm": "UTM-Generator", "text.compare": "Texte vergleichen" },
    en: { "text.password": "Password Generator", "text.utm": "UTM Link Builder", "text.compare": "Compare Texts" },
  },
});
