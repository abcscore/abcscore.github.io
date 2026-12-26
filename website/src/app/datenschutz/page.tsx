/**
 * What happens to the data of the visitors, at /datenschutz - in German and
 * English only, a machine should not translate such a text.
 *
 * @module
 */
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactElement, ReactNode } from "react";
import {
  APP_ISSUES_URL,
  APP_NAME,
  APP_PUBLISHER,
  GITHUB_PRIVACY_URL,
} from "@/lib/app-info";

export const metadata: Metadata = {
  title: `Datenschutz - ${APP_NAME}`,
  // Nobody searches for it, it only has to be found from the program.
  robots: { index: false },
};

/** The day the text was changed last. */
const UPDATED = { de: "26.12.2026", en: "26 December 2026" };

export default function PrivacyPage(): ReactElement {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-10 px-4 py-8 leading-relaxed sm:px-6">
      <nav className="flex justify-between gap-4 text-sm">
        <Link href="/" className="text-accent hover:underline">
          Zum Noteneditor / To the editor
        </Link>
        <a href="#english" className="text-accent hover:underline">
          English
        </a>
      </nav>
      <German />
      <English />
    </main>
  );
}

function German(): ReactElement {
  return (
    <article className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold">Datenschutz</h1>
      <p>
        Kurz gesagt: {APP_NAME} hat keine Anmeldung, keine Werbung, keine
        Cookies und keine Besucherzählung. Deine Noten bleiben auf deinem Gerät.
      </p>
      <Section title="Verantwortlich">
        <p>
          {APP_PUBLISHER}, erreichbar über die{" "}
          <Outside href={APP_ISSUES_URL}>Issues auf GitHub</Outside>. Was du
          dort schreibst, ist öffentlich - bitte keine privaten Angaben machen.
        </p>
      </Section>
      <Section title="Aufruf der Webseite">
        <p>
          Die Webseite liegt bei GitHub Pages, einem Dienst der GitHub, Inc.
          (USA). Beim Aufruf erhält GitHub technisch bedingt deine IP-Adresse
          und übliche Angaben wie Browser und Uhrzeit. GitHub speichert die
          IP-Adresse aus Sicherheitsgründen. Ich habe auf diese Daten keinen
          Zugriff. Mehr dazu steht in der{" "}
          <Outside href={GITHUB_PRIVACY_URL}>
            Datenschutzerklärung von GitHub
          </Outside>{" "}
          (englisch).
        </p>
        <p>
          Rechtsgrundlage ist das berechtigte Interesse, die Webseite sicher und
          zuverlässig anzubieten (Art. 6 Abs. 1 Buchst. f DSGVO).
        </p>
      </Section>
      <Section title="Klänge">
        <p>
          Die üblichen Instrumente bringt {APP_NAME} selbst mit. Wählst du ein
          anderes, lädt dein Browser dessen Klänge beim ersten Abspielen von
          paulrosen.github.io oder ersatzweise von gleitz.github.io. Auch diese
          Seiten liegen bei GitHub Pages, es gilt also dasselbe wie oben.
        </p>
      </Section>
      <Section title="Was auf deinem Gerät gespeichert wird">
        <p>
          Dein Browser merkt sich Einstellungen, offene und nicht gespeicherte
          Stücke, frühere Stände, geöffnete Ordner, Übe-Ergebnisse, den
          Spielstand des Weihnachtsbläser-Simulators sowie geladene Klänge und
          Programmdateien. Das ist nötig, damit das Programm so funktioniert,
          wie du es benutzt (§ 25 Abs. 2 Nr. 2 TDDDG). Nichts davon wird
          verschickt. Löschen kannst du es in deinem Browser, indem du die
          Websitedaten entfernst.
        </p>
      </Section>
      <Section title="Mikrofon, MIDI-Keyboard und Dateien">
        <p>
          Stimmgerät und &quot;Mitspielen prüfen&quot; hören erst zu, wenn du
          sie einschaltest und dein Browser die Erlaubnis hat. Der Ton wird nur
          auf deinem Gerät ausgewertet, weder aufgenommen noch verschickt. Auch
          ein MIDI-Keyboard und die Ordner und Dateien, die du öffnest,
          verarbeitet nur dein Gerät.
        </p>
      </Section>
      <Section title="Link zum Teilen">
        <p>
          Der Link enthält das ganze Stück. Es steht hinter dem Zeichen # und
          wird deshalb nicht an den Server übertragen. Wer den Link bekommt,
          kann das Stück aber lesen.
        </p>
      </Section>
      <Section title="Windows-Programm">
        <p>
          Es fragt bei jedem Start bei GitHub (api.github.com) nach, ob es eine
          neue Version gibt. Dabei erhält GitHub deine IP-Adresse. Fehlt auf dem
          Computer die Komponente WebView2, lädt das Setup sie von Microsoft.
        </p>
      </Section>
      <Section title="Deine Rechte">
        <p>
          Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung
          der Verarbeitung, Datenübertragbarkeit und Widerspruch. Außerdem
          kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren. Ich
          selbst speichere keine Daten über dich.
        </p>
      </Section>
      <p className="text-ink-soft text-sm">Stand: {UPDATED.de}</p>
    </article>
  );
}

function English(): ReactElement {
  return (
    <article
      id="english"
      lang="en"
      className="border-line flex flex-col gap-6 border-t pt-10"
    >
      <h1 className="text-3xl font-semibold">Privacy</h1>
      <p>
        In short: {APP_NAME} has no accounts, no ads, no cookies and does not
        count its visitors. Your music stays on your device.
      </p>
      <Section title="Responsible">
        <p>
          {APP_PUBLISHER}, to be reached through the{" "}
          <Outside href={APP_ISSUES_URL}>issues on GitHub</Outside>. What you
          write there is public - please leave out anything private.
        </p>
      </Section>
      <Section title="Visiting the website">
        <p>
          The website is hosted on GitHub Pages, a service of GitHub, Inc.
          (USA). For technical reasons GitHub receives your IP address and the
          usual details such as browser and time. GitHub stores the IP address
          for security purposes. I have no access to this data. See the{" "}
          <Outside href={GITHUB_PRIVACY_URL}>GitHub Privacy Statement</Outside>.
        </p>
        <p>
          The legal basis is the legitimate interest in offering the website
          safely and reliably (Art. 6(1)(f) GDPR).
        </p>
      </Section>
      <Section title="Sounds">
        <p>
          {APP_NAME} comes with the usual instruments. If you choose another
          one, your browser loads its sounds from paulrosen.github.io, or else
          from gleitz.github.io, when it is first played. These sites are hosted
          on GitHub Pages as well, so the same applies as above.
        </p>
      </Section>
      <Section title="What is stored on your device">
        <p>
          Your browser remembers settings, open and unsaved tunes, earlier
          versions, opened folders, practice results, your progress in the
          Christmas brass simulator, and the sounds and program files it has
          loaded. The program needs this to work the way you use it (Section
          25(2) no. 2 of the German TDDDG). None of it is sent anywhere. You can
          delete it by removing the site data in your browser.
        </p>
      </Section>
      <Section title="Microphone, MIDI keyboard and files">
        <p>
          The tuner and the check of your playing only listen once you switch
          them on and your browser has the permission. The sound is analysed on
          your device only, neither recorded nor sent. A MIDI keyboard and the
          folders and files you open are processed on your device only, too.
        </p>
      </Section>
      <Section title="Link for sharing">
        <p>
          The link contains the whole tune. It comes after the # sign and is
          therefore not transmitted to the server. Whoever gets the link can
          read the tune, though.
        </p>
      </Section>
      <Section title="Windows program">
        <p>
          At every start it asks GitHub (api.github.com) for a newer version.
          GitHub receives your IP address when it does. If the component
          WebView2 is missing on the computer, the setup downloads it from
          Microsoft.
        </p>
      </Section>
      <Section title="Your rights">
        <p>
          You have the right of access, rectification, erasure, restriction of
          processing, data portability and objection. You can also complain to a
          data protection authority. I do not store any data about you myself.
        </p>
      </Section>
      <p className="text-ink-soft text-sm">Last changed: {UPDATED.en}</p>
    </article>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}): ReactElement {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Outside({
  href,
  children,
}: {
  href: string;
  children: string;
}): ReactElement {
  return (
    <a href={href} rel="noreferrer" className="text-accent underline">
      {children}
    </a>
  );
}
