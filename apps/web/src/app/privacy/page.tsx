import { GlassNav } from "@/components/Logo";

export const metadata = {
  title: "Privacy — ICD Mapper",
  description: "What ICD Mapper does with the text you search and the files you upload.",
};

const SECTIONS = [
  {
    title: "Please don't send patient details",
    body: "Leave out names, dates of birth, record numbers and anything else that could identify a person. ICD Mapper only needs the diagnosis text.",
  },
  {
    title: "Searches",
    body: "We don't save your searches. The server may keep recent results in memory for up to an hour so repeat searches are faster. Our request logs are set to leave out the search text.",
  },
  {
    title: "CSV uploads",
    body: "Your upload is processed in memory and is not saved. The result file, which includes your original columns, is saved so you can download it. The download stops working after 24 hours, and the file is deleted within about an hour after that. You can also delete it yourself as soon as you are done.",
  },
  {
    title: "Download links",
    body: "There is no login, so anyone who has a job's link can download its result until it is deleted. Treat the link like a password.",
  },
  {
    title: "Logs and other services",
    body: "The site runs on Cloudflare. Request logs, which can include your IP address and browser type, are kept for up to 7 days. Your IP address is also used to limit abusive traffic. Cloudflare Web Analytics may also count page views and loading times, without cookies. Fonts are loaded from Google, so Google receives your IP address when you open a page.",
  },
];

export default function PrivacyPage() {
  return (
    <main className="min-h-screen pb-16 text-ink-900">
      <GlassNav />
      <div className="mx-auto max-w-3xl space-y-6 px-6 py-12">
        <h1 className="text-4xl font-extrabold tracking-tight text-ink-900">Privacy</h1>
        {SECTIONS.map((s) => (
          <section key={s.title} className="card">
            <h2 className="text-lg font-semibold text-ink-900">{s.title}</h2>
            <p className="mt-2 text-sm text-ink-600">{s.body}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
